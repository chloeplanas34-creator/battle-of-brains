'use strict';
/* ================= Utilitaires ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LETTERS = ['A', 'B', 'C', 'D'];

const CATS = {
  culture: { name: 'Culture générale', icon: '🎭' },
  sciences: { name: 'Sciences', icon: '🔬' },
  histoire: { name: 'Histoire', icon: '🏛️' },
  geographie: { name: 'Géographie', icon: '🌍' },
  maths: { name: 'Mathématiques', icon: '➗' },
  francais: { name: 'Français', icon: '📖' },
  techno: { name: 'Technologie', icon: '💻' },
  logique: { name: 'Logique', icon: '🧩' },
  enigmes: { name: 'Énigmes', icon: '🕵️' },
};
const CAT_KEYS = Object.keys(CATS);
const TYPES = {
  qcm: 'QCM', vf: 'Vrai ou Faux', rapide: 'Réponse rapide', completer: 'À compléter', assoc: 'Association',
};

/* Normalisation des réponses saisies */
function norm(s, keepArticles) {
  let t = String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/['’`]/g, ' ').replace(/[^a-z0-9 ]/g, ' ');
  if (!keepArticles) t = t.replace(/\b(le|la|les|l|un|une|des|du|de|d|the)\b/g, ' ');
  return t.replace(/\s+/g, ' ').trim();
}
function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}
function matchAnswer(input, accepted) {
  const variants = x => { const a = norm(x), b = norm(x, true); return [...new Set([a || b, b])]; };
  const ins = variants(input).filter(Boolean);
  if (!ins.length) return false;
  for (const acc of accepted) {
    const accs = variants(acc).filter(Boolean);
    for (const a of accs) for (const i of ins) {
      if (a === i || a.replace(/ /g, '') === i.replace(/ /g, '')) return true;
      if (!/^[\d ]+$/.test(a) && a.length >= 7 && lev(a, i) <= (a.length >= 13 ? 2 : 1)) return true;
    }
  }
  return false;
}
function qid(q) { let h = 5381; const s = q.cat + '|' + q.q; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function answerText(q) {
  if (q.t === 'qcm') return q.a[q.c];
  if (q.t === 'vf') return q.c ? 'Vrai' : 'Faux';
  if (q.t === 'assoc') return q.p.map(p => p[0] + ' → ' + p[1]).join(' · ');
  return q.a[0];
}
const BANK = [];
function Q(o) { o.id = qid(o); BANK.push(o); }

/* ================= Sauvegarde ================= */
const SAVE_KEY = 'bob_save_v1';
function defaultSave() {
  return {
    v: 1, name: '', created: Date.now(),
    avatar: { emoji: '🧠', color: 0, frame: 'none', title: 'novice' },
    xp: 0, coins: 0, bp: 1000, owned: [], ach: {}, tick: 0,
    stats: {
      games: 0, tWon: 0, tPlayed: 0, podiums: 0, gold: 0, silver: 0, bronze: 0, qAns: 0, qOk: 0, ansTime: 0, fastest: 99,
      bestStreak: 0, jokers: 0, perfectRounds: 0, bossWins: {}, survBest: 0, survBestScore: 0, chronoBest: 0, chronoBestScore: 0,
      duelWins: 0, duelPlayed: 0, trainQ: 0, totalScore: 0, byCat: {}, byType: {}, byDiff: {}, bought: 0, playMs: 0, comeback: 0,
    },
    history: [], seen: {}, records: [],
    settings: { sound: true, music: true, vol: 0.7, reduce: false },
  };
}
let SAVE = defaultSave();
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const o = JSON.parse(raw), d = defaultSave();
      SAVE = Object.assign(d, o);
      SAVE.stats = Object.assign(d.stats, o.stats || {});
      SAVE.avatar = Object.assign(d.avatar, o.avatar || {});
      SAVE.settings = Object.assign(d.settings, o.settings || {});
    }
  } catch (e) { console.warn('save corrompue', e); SAVE = defaultSave(); }
}
function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* quota */ }
}
function levelInfo(xp) {
  let lvl = 1, need = 120, rest = xp;
  while (rest >= need && lvl < 99) { rest -= need; lvl++; need = 120 + (lvl - 1) * 45; }
  return { lvl, rest, need, pct: rest / need };
}

/* ================= Audio ================= */
const Audio_ = (() => {
  let ctx = null, master = null, musicGain = null, sfxGain = null;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.connect(master);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
      setVol();
    } catch (e) { ctx = null; }
  }
  function setVol() { if (master) master.gain.value = SAVE.settings.vol * 0.9; }
  function tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slideTo = null, dest = null) {
    if (!ctx || !SAVE.settings.sound) return;
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxGain); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol = 0.2, when = 0, hp = 1000) {
    if (!ctx || !SAVE.settings.sound) return;
    const t = ctx.currentTime + when, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(sfxGain); s.start(t);
  }
  const N = m => 440 * Math.pow(2, (m - 69) / 12);
  const sfx = {
    click() { tone(660, .06, 'triangle', .15); },
    select() { tone(520, .08, 'square', .1); tone(780, .08, 'square', .08, .05); },
    correct() { [72, 76, 79, 84].forEach((m, i) => tone(N(m), .22, 'triangle', .26, i * .07)); },
    wrong() { tone(200, .35, 'sawtooth', .22, 0, 90); tone(150, .35, 'square', .12, .05, 70); },
    tick() { tone(1200, .04, 'square', .08); },
    tickLow() { tone(900, .07, 'square', .14); tone(450, .1, 'sine', .12); },
    whoosh() { noise(.7, .22, 0, 400); tone(120, .7, 'sawtooth', .08, 0, 900); },
    streak(n = 3) { [60, 64, 67, 72, 76].slice(0, Math.min(5, n)).forEach((m, i) => tone(N(m + 12), .18, 'square', .13, i * .06)); },
    joker() { tone(900, .15, 'sine', .22, 0, 1800); tone(1400, .2, 'triangle', .15, .1); },
    coin() { tone(N(88), .08, 'square', .12); tone(N(95), .25, 'square', .12, .07); },
    level() { [67, 71, 74, 79, 83, 86].forEach((m, i) => tone(N(m), .3, 'triangle', .25, i * .09)); },
    boss() { tone(80, 1.2, 'sawtooth', .3, 0, 50); tone(60, 1.4, 'square', .2, 0, 40); noise(1.2, .1, 0, 200); },
    elim() { tone(300, .6, 'sawtooth', .2, 0, 60); noise(.5, .15, 0, 300); },
    drum(n = 8) { for (let i = 0; i < n; i++) { tone(110 + i * 3, .1, 'triangle', .22, i * (.22 - i * .012), 60); noise(.06, .08, i * (.22 - i * .012), 2000); } },
    fanfare() { [[60, 0], [64, .14], [67, .28], [72, .42], [67, .62], [72, .76], [76, .9], [79, 1.1]].forEach(([m, w]) => { tone(N(m + 12), .5, 'sawtooth', .13, w); tone(N(m), .5, 'triangle', .18, w); }); },
    applause() { for (let i = 0; i < 26; i++) noise(.12, .09, i * .07 + Math.random() * .05, 1800); },
    defeat() { [67, 64, 60, 55].forEach((m, i) => tone(N(m), .45, 'triangle', .22, i * .22)); },
    count(go) { tone(go ? 1320 : 660, go ? .5 : .15, 'square', .2); },
  };
  /* ---- Musique générative par thème ---- */
  const THEMES = {
    menu: { bpm: 84, root: 57, scale: [0, 3, 7, 10], wave: 'triangle', bass: [0, 0, -5, -2] },
    1: { bpm: 100, root: 57, scale: [0, 2, 4, 7, 9], wave: 'triangle', bass: [0, 0, -3, -5] },
    2: { bpm: 132, root: 62, scale: [0, 2, 4, 7, 9], wave: 'square', bass: [0, 0, 0, 7] },
    3: { bpm: 120, root: 59, scale: [0, 2, 3, 7, 8], wave: 'sawtooth', bass: [0, -2, 0, -4] },
    4: { bpm: 108, root: 55, scale: [0, 3, 5, 7, 10], wave: 'square', bass: [0, 0, -2, 3] },
    5: { bpm: 76, root: 52, scale: [0, 1, 4, 5, 7, 8], wave: 'sawtooth', bass: [0, 0, 1, 0] },
    6: { bpm: 140, root: 55, scale: [0, 2, 4, 5, 7, 9, 11], wave: 'sawtooth', bass: [0, 0, 5, 7] },
    duel: { bpm: 118, root: 57, scale: [0, 3, 5, 7, 10], wave: 'sawtooth', bass: [0, 0, -2, 3] },
    surv: { bpm: 112, root: 53, scale: [0, 1, 3, 7, 8], wave: 'sawtooth', bass: [0, 0, -1, 0] },
    chrono: { bpm: 150, root: 60, scale: [0, 2, 4, 7, 9], wave: 'square', bass: [0, 5, 0, 7] },
    train: { bpm: 86, root: 60, scale: [0, 2, 4, 7, 9], wave: 'sine', bass: [0, -3, -5, -7] },
  };
  let mt = null, theme = null, step = 0, nextT = 0, cur = null;
  function sched() {
    if (!ctx || !cur) return;
    const sp = 60 / cur.bpm / 2;
    while (nextT < ctx.currentTime + .3) {
      const bar = Math.floor(step / 8) % 4, s = step % 8, t = nextT - ctx.currentTime;
      if (SAVE.settings.music && SAVE.settings.sound) {
        if (s % 2 === 0) tone(N(cur.root - 12 + cur.bass[bar]), sp * 1.8, 'sine', .55, t, null, musicGain);
        if (Math.random() < .75) { const nt = cur.root + 12 + cur.bass[bar] + cur.scale[Math.floor(Math.random() * cur.scale.length)]; tone(N(nt), sp * 1.4, cur.wave, .18, t, null, musicGain); }
        if (s === 0 || s === 4) { noise(.05, .1, t, 100); }
        if (s % 2 === 1 && cur.bpm > 110) noise(.025, .05, t, 5000);
      }
      nextT += sp; step++;
    }
  }
  function music(name) {
    if (!ctx) return;
    if (theme === name) return;
    theme = name; cur = THEMES[name] || THEMES.menu; step = 0; nextT = ctx.currentTime + .1;
    if (!mt) mt = setInterval(sched, 120);
  }
  function stopMusic() { cur = null; theme = null; }
  return { init, setVol, sfx, music, stopMusic, get ready() { return !!ctx; } };
})();
const sfx = n => { try { Audio_.sfx[n] && Audio_.sfx[n](); } catch (e) { } };

/* ================= Effets visuels (canvas) ================= */
const FX = (() => {
  let cv, c, parts = [], run = false;
  function init() {
    cv = $('#fx'); c = cv.getContext('2d');
    const rs = () => { cv.width = innerWidth; cv.height = innerHeight; }; rs(); addEventListener('resize', rs);
  }
  function loop() {
    if (!parts.length) { run = false; c.clearRect(0, 0, cv.width, cv.height); return; }
    c.clearRect(0, 0, cv.width, cv.height);
    for (const p of parts) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.vx *= p.drag; p.rot += p.vr; p.life--;
      c.save(); c.globalAlpha = clamp(p.life / 30, 0, 1); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col;
      if (p.shape === 'r') c.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); else { c.beginPath(); c.arc(0, 0, p.s / 2, 0, 7); c.fill(); }
      c.restore();
    }
    parts = parts.filter(p => p.life > 0 && p.y < cv.height + 40);
    requestAnimationFrame(loop);
  }
  const go = () => { if (!run && !SAVE.settings.reduce) { run = true; requestAnimationFrame(loop); } };
  const COLS = ['#22d3ee', '#ffc83d', '#ff2e93', '#34e89e', '#a78bfa', '#fb923c', '#fff'];
  return {
    init,
    confetti(n = 160, big) {
      if (SAVE.settings.reduce) return;
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : 0;
        parts.push({ x: big ? Math.random() * cv.width : (side ? cv.width : 0), y: big ? -20 : cv.height * .7, vx: big ? rnd(-3, 3) : (side ? -1 : 1) * rnd(4, 15), vy: big ? rnd(2, 6) : rnd(-18, -7), g: .22, drag: .985, s: rnd(7, 14), rot: rnd(0, 6), vr: rnd(-.3, .3), col: pick(COLS), life: ri(120, 240), shape: Math.random() < .6 ? 'r' : 'c' });
      }
      go();
    },
    burst(x, y, col = '#34e89e', n = 36) {
      if (SAVE.settings.reduce) return;
      for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(2, 9); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .12, drag: .96, s: rnd(3, 7), rot: 0, vr: 0, col, life: ri(30, 60), shape: 'c' }); }
      go();
    },
  };
})();

/* ================= UI helpers ================= */
function toast(html, ms) {
  const z = $('#toasts'), t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html; z.appendChild(t); setTimeout(() => t.remove(), ms || 3300);
}
function floatPts(txt, el, ko) {
  const r = (el || document.body).getBoundingClientRect(), d = document.createElement('div');
  d.className = 'floatpts' + (ko ? ' ko' : ''); d.textContent = txt;
  d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1500);
}
/* compteur animé */
function countTo(el, to, ms = 900, pre = '', suf = '') {
  const from = parseFloat(el.dataset.v || '0') || 0; el.dataset.v = to;
  if (SAVE.settings.reduce || from === to) { el.textContent = pre + fmt(to) + suf; return; }
  const t0 = performance.now();
  (function f(t) {
    const k = clamp((t - t0) / ms, 0, 1), e = 1 - Math.pow(1 - k, 3);
    el.textContent = pre + fmt(from + (to - from) * e) + suf;
    if (k < 1 && el.isConnected) requestAnimationFrame(f);
  })(t0);
}
function avatarHTML(av, size = '', extra = '') {
  const col = COLORS[av.color] || COLORS[0];
  return `<div class="avatar ${size} ${av.frame && av.frame !== 'none' ? 'f-' + av.frame : ''}" style="--ac1:${col[0]};--ac2:${col[1]}" ${extra}>${av.emoji}</div>`;
}

/* Boîte de confirmation interne (confirm() natif indisponible dans certains cadres) */
function askConfirm(msg, yes = 'Confirmer', no = 'Annuler') {
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'overlay'; o.style.zIndex = 95;
    o.innerHTML = `<div class="card modal"><p style="font-size:18px;margin-top:0">${esc(msg)}</p><div class="row center"><button class="btn danger" id="cy">${esc(yes)}</button><button class="btn pri" id="cn">${esc(no)}</button></div></div>`;
    document.body.appendChild(o);
    const done = v => { o.remove(); res(v); };
    $('#cy', o).onclick = () => done(true); $('#cn', o).onclick = () => done(false);
  });
}
