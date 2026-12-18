param([int]$Port=8765,[string]$Root='C:\Users\chloe\battle-of-brains')
$l=New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$Port/"); $l.Start()
$mime=@{'.html'='text/html; charset=utf-8';'.js'='application/javascript; charset=utf-8';'.css'='text/css; charset=utf-8'}
while($l.IsListening){ $c=$l.GetContext(); $p=$c.Request.Url.LocalPath; if($p -eq '/'){$p='/index.html'}
 $f=Join-Path $Root ($p.TrimStart('/') -replace '/','\'); 
 if(Test-Path $f -PathType Leaf){ $b=[IO.File]::ReadAllBytes($f); $e=[IO.Path]::GetExtension($f); $c.Response.ContentType=$(if($mime[$e]){$mime[$e]}else{'application/octet-stream'}); $c.Response.OutputStream.Write($b,0,$b.Length) } else { $c.Response.StatusCode=404 }
 $c.Response.Close() }
