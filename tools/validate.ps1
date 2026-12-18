param([Parameter(Mandatory=$true)][string]$File)
# Valide un fichier de questions : une question par ligne, au format  Q({...JSON...});
$cats = 'culture','sciences','histoire','geographie','maths','francais','techno','logique','enigmes'
$errors = 0; $n = 0; $seen = @{}; $types=@{}
$lines = Get-Content -Encoding UTF8 $File
$ln = 0
foreach ($line in $lines) {
  $ln++
  $t = $line.Trim()
  if ($t -eq '' -or $t.StartsWith('//')) { continue }
  if (-not ($t.StartsWith('Q(') -and $t.EndsWith(');'))) { Write-Host "L$ln : ligne invalide (attendu Q({...});)"; $errors++; continue }
  $json = $t.Substring(2, $t.Length - 4)
  try { $o = $json | ConvertFrom-Json -ErrorAction Stop } catch { Write-Host "L$ln : JSON invalide"; $errors++; continue }
  $n++
  $p = "L$ln"
  if ($cats -notcontains $o.cat) { Write-Host "$p : cat invalide '$($o.cat)'"; $errors++ }
  if (-not $o.q -or $o.q.Length -lt 8) { Write-Host "$p : q manquante"; $errors++ }
  if (-not $o.e -or $o.e.Length -lt 15) { Write-Host "$p : explication (e) manquante/trop courte"; $errors++ }
  if ($o.d -notin 1,2,3) { Write-Host "$p : d doit valoir 1, 2 ou 3"; $errors++ }
  if ($seen.ContainsKey($o.q)) { Write-Host "$p : doublon de question"; $errors++ } else { $seen[$o.q] = 1 }
  $types[$o.t] = 1 + [int]$types[$o.t]
  switch ($o.t) {
    'qcm' {
      if ($o.a.Count -ne 4) { Write-Host "$p : qcm doit avoir 4 choix"; $errors++ }
      elseif (($o.a | Select-Object -Unique).Count -ne 4) { Write-Host "$p : choix en double"; $errors++ }
      if ($o.c -isnot [int] -or $o.c -lt 0 -or $o.c -gt 3) { Write-Host "$p : c doit etre un entier 0-3"; $errors++ }
    }
    'vf' { if ($o.c -isnot [bool]) { Write-Host "$p : vf -> c doit etre true/false"; $errors++ } }
    { $_ -in 'rapide','completer' } {
      if (-not $o.a -or $o.a.Count -lt 1) { Write-Host "$p : a (liste de reponses acceptees) manquante"; $errors++ }
      if ($o.t -eq 'completer' -and $o.q -notmatch '_{3,}') { Write-Host "$p : completer doit contenir ____"; $errors++ }
    }
    'assoc' {
      if (-not $o.p -or $o.p.Count -ne 4) { Write-Host "$p : assoc doit avoir p = 4 paires"; $errors++ }
      else { foreach ($pair in $o.p) { if ($pair.Count -ne 2) { Write-Host "$p : paire invalide"; $errors++ } } }
    }
    default { Write-Host "$p : type inconnu '$($o.t)'"; $errors++ }
  }
}
$summary = ($types.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join ' '
Write-Host "$File : $n questions ($summary), $errors erreur(s)"
if ($errors -gt 0) { exit 1 }
