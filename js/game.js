'use strict';
/* ================= Moteur de jeu ================= */
let G = null;
const TIME = { qcm: 20, vf: 10, rapide: 25, completer: 25, assoc: 35 };
const JOKER_DEF = {
  fifty: { icon: '🎯', name: '50/50', desc: 'QCM : retire 2 mauvaises réponses · Saisie : révèle la 1ʳᵉ lettre et la longueur · Association : place une paire' },
  time: { icon: '⏱️', name: '+10 s', desc: 'Ajoute du temps à la question en cours' },
  double: { icon: '✖️2', name: 'Double', desc: 'Les points de cette question sont doublés' },
  skip: { icon: '⏭️', name: 'Passer', desc: 'Passe la question sans pénalité ni point' },
  shield: { icon: '🛡️', name: 'Bouclier', desc: 'Annule une élimination (tournoi) ou une vie perdue (survie). Automatique.' },
};
function jokerSet(mode) {
  return ({
    tournoi: { fifty: 3, time: 2, double: 2, skip: 2, shield: 1 },
    duel: { fifty: 2, time: 2, double: 1, skip: 1, shield: 0 },
    surv: { fifty: 3, time: 2, double: 0, skip: 2, shield: 1 },
    chrono: { fifty: 2, time: 2, double: 0, skip: 3, shield: 0 },
    train: { fifty: 99, time: 99, double: 0, skip: 99, shield: 0 },
  })[mode];
}
const streakMult = s => s >= 12 ? 2.5 : s >= 8 ? 2 : s >= 5 ? 1.5 : s >= 3 ? 1.25 : 1;
const roll = dd => { const r = Math.random(); return r < dd[0] ? 1 : r < dd[0] + dd[1] ? 2 : 3; };

/* ---------- Sélection de questions (anti-répétition) ---------- */
function pickQuestion(slot, used, cats, catUse) {
  const types = Array.isArray(slot.t) ? slot.t : [slot.t];
  const okT = q => types.includes(q.t);
  let pool = BANK.filter(q => okT(q) && cats.includes(q.cat) && !used.has(q.id));
  if (!pool.length) pool = BANK.filter(q => okT(q) && !used.has(q.id));
  if (!pool.length) pool = BANK.filter(okT);
  if (!pool.length) pool = BANK.slice();
  const target = slot.d || roll(slot.dd || [.4, .4, .2]);
  let best = null, bk = 1e9;
  for (const q of pool) {
    const s = SAVE.seen[q.id];
    let k = Math.abs(q.d - target) * 7 + rnd(0, 6) + (catUse[q.cat] || 0) * 3.5;
    if (s) k += 15 + s.n * 3 + Math.max(0, 150 - (SAVE.tick - s.t)) * .25;
    if (k < bk) { bk = k; best = q; }
  }
  used.add(best.id); catUse[best.cat] = (catUse[best.cat] || 0) + 1;
  return best;
}
function markSeen(q) {
  SAVE.tick++; const s = SAVE.seen[q.id] || { n: 0, t: 0 }; s.n++; s.t = SAVE.tick; SAVE.seen[q.id] = s;
}

/* ---------- Adversaires ---------- */
function botOutcome(b, q, g, limit) {
  let p = b.skill + (DIFFS[g.opts.diff || 'normal'].botAdj);
  if (b.strong.includes(q.cat)) p += .12; if (b.weak.includes(q.cat)) p -= .14;
  p -= (q.d - 1) * .1;
  if (q.t === 'rapide' || q.t === 'completer') p -= .09; else if (q.t === 'assoc') p -= .07;
  if (b.wild) p += rnd(-b.wild, b.wild);
  p = clamp(p, .08, .96);
  if (q.t === 'vf') p = Math.max(.5 + (p - .5) * .8, .5); else if (q.t === 'qcm') p = Math.max(p, .25 + (p - .25) * .85);
  const correct = Math.random() < p;
  const frac = clamp(b.speed * rnd(.45, 1.15) * (1 + (q.d - 1) * .1) * (q.t === 'rapide' || q.t === 'completer' ? 1.15 : 1), .08, 1.05);
  return { correct, time: limit * frac };
}
function makeParticipants(g) {
  const me = { id: 'me', name: SAVE.name || 'Toi', av: SAVE.avatar, isMe: true, score: 0, roundScore: 0, streak: 0, alive: true, active: true, status: 'idle', ok: 0, out: 0 };
  g.me = me; g.parts = [me];
  (g.opts.bots || []).forEach(id => { const b = botById(id); g.parts.push({ id: b.id, name: b.name, av: b.av, bot: b, boss: false, score: 0, roundScore: 0, streak: 0, alive: true, active: true, status: 'idle', ok: 0, out: 0 }); });
}
function addBoss(g, id) {
  const b = botById(id), lead = Math.max(...g.parts.filter(p => p.alive && p.active).map(p => p.score));
  const p = { id: b.id, name: b.name, av: b.av, bot: b, boss: true, score: lead, roundScore: 0, streak: 0, alive: true, active: true, status: 'idle', ok: 0, out: 0 };
  g.parts.push(p); return p;
}

/* ---------- Définition des manches ---------- */
function rep(n, o) { return Array.from({ length: n }, () => Object.assign({}, o)); }
function tournamentRounds(opts) {
  const k = opts.express ? .6 : 1, n = x => Math.max(3, Math.round(x * k));
  const L = ['logique', 'enigmes'];
  return [
    { n: 1, th: 1, icon: '🎯', name: 'L\'Échauffement', sub: 'Questions à choix multiples', desc: 'Quatre réponses, une seule bonne. Prenez vos marques et chauffez vos neurones !', slots: rep(n(8), { t: 'qcm', dd: [.65, .3, .05] }), mult: 1, elim: 0 },
    { n: 2, th: 2, icon: '⚡', name: 'Vrai ou Faux Flash', sub: 'Dix secondes par affirmation', desc: 'Pas le temps de douter ! Le dernier au classement est éliminé.', slots: rep(n(10), { t: 'vf', dd: [.5, .45, .05] }), mult: 1, elim: 1 },
    { n: 3, th: 3, icon: '⌨️', name: 'Réponses Éclair', sub: 'Tapez votre réponse', desc: 'Aucun choix proposé : écrivez la bonne réponse, vite et bien.', slots: rep(n(6), { t: 'rapide', dd: [.3, .5, .2] }), mult: 1.25, elim: 0 },
    { n: 4, th: 4, icon: '🧩', name: 'Complétez & Associez', sub: 'Phrases à trous et associations', desc: 'Complétez les phrases, reliez les paires. Un nouvel éliminé à la clé.', slots: shuffle([...rep(n(4), { t: 'completer', dd: [.25, .55, .2] }), ...rep(Math.max(2, Math.round(2 * k)), { t: 'assoc', dd: [.25, .55, .2] })]), mult: 1.25, elim: 1 },
    { n: 5, th: 5, icon: '🕵️', name: 'Énigmes & Logique', sub: 'Mini-boss : Professeur Enigma', desc: 'Réfléchissez, déduisez, démasquez. Le Professeur Enigma vous défie !', slots: rep(n(6), { t: ['qcm', 'rapide'], dd: [.1, .5, .4] }), cats: L, mult: 1.5, elim: 1, boss: 'enigma', bossLeaves: true },
    { n: 6, th: 6, icon: '👑', name: 'LA FINALE', sub: 'Face au Maître du Jeu', desc: 'Points doublés. Tous les types de questions. Un seul champion.', slots: shuffle([...rep(Math.round(n(10) * .4), { t: 'qcm', dd: [0, .5, .5] }), ...rep(Math.round(n(10) * .2), { t: 'vf', dd: [0, .5, .5] }), ...rep(Math.round(n(10) * .2), { t: 'rapide', dd: [0, .4, .6] }), ...rep(Math.max(1, Math.round(n(10) * .1)), { t: 'completer', dd: [0, .4, .6] }), ...rep(Math.max(1, Math.round(n(10) * .1)), { t: 'assoc', dd: [0, .4, .6] })]), mult: 2, elim: 0, boss: 'maitre', final: true },
  ];
}
function duelRounds(opts) {
  const n = opts.len || 10;
  const base = ['qcm', 'qcm', 'vf', 'rapide', 'qcm', 'completer', 'vf', 'qcm', 'assoc', 'rapide', 'qcm', 'vf', 'completer', 'qcm', 'rapide'];
  const b = botById(opts.opp), sk = b ? b.skill : .7, dd = sk > .85 ? [0, .35, .65] : sk > .7 ? [.1, .5, .4] : sk > .6 ? [.3, .5, .2] : [.5, .4, .1];
  return [{ n: 1, th: 'duel', icon: '⚔️', name: 'Duel', sub: 'Toi contre ' + (b ? b.name : 'l\'IA'), desc: n + ' questions, le meilleur score l\'emporte. Réponds plus vite et plus juste que ton adversaire !', slots: base.slice(0, n).map(t => ({ t, dd })), mult: 1, elim: 0, boss: null }];
}
function trainingRounds(opts) {
  const mix = opts.types && opts.types.length ? opts.types : ['qcm', 'vf', 'rapide', 'completer', 'assoc'];
  const w = { qcm: 5, vf: 2, rapide: 2, completer: 1, assoc: 1 }, bag = [];
  mix.forEach(t => { for (let i = 0; i < w[t]; i++) bag.push(t); });
  const dd = opts.d ? null : [.34, .4, .26];
  return [{ n: 1, th: 'train', icon: '🎒', name: 'Entraînement', sub: opts.cat === 'all' ? 'Toutes matières' : CATS[opts.cat].name, desc: 'Prends ton temps, lis les explications : c\'est comme ça qu\'on progresse.', slots: Array.from({ length: opts.len }, () => ({ t: pick(bag), d: opts.d || 0, dd })), mult: 1, elim: 0 }];
}
function survivalSlot(qn) {
  const dd = qn < 4 ? [1, 0, 0] : qn < 9 ? [.6, .4, 0] : qn < 15 ? [.2, .6, .2] : qn < 22 ? [0, .6, .4] : qn < 30 ? [0, .35, .65] : [0, 0, 1];
  const types = ['qcm', 'qcm', 'qcm', 'vf', 'rapide', 'completer', 'assoc'];
  return { t: qn < 3 ? 'qcm' : pick(types), dd };
}
function chronoSlot(qn, okCount) {
  const lvl = Math.min(2, Math.floor(okCount / 8));
  return { t: Math.random() < .35 ? 'vf' : 'qcm', dd: [[.7, .3, 0], [.3, .55, .15], [.1, .5, .4]][lvl] };
}

/* ---------- Création / lancement ---------- */
function startGame(mode, opts) {
  Audio_.init();
  const g = G = { mode, opts, id: Date.now(), ri: -1, qn: 0, log: [], aborted: false, paused: false, t0: performance.now(), jokers: Object.assign({}, jokerSet(mode)), jokersUsed: 0,
    lives: 3, streak: 0, bestStreak: 0, ok: 0, total: 0, xpAcc: 0, perfectRounds: 0, wasLast: false, eliminated: false, bossResults: {}, lastRanks: [], ansTime: 0, ansN: 0, fastest: 99 };
  if (mode === 'tournoi') {
    g.rounds = tournamentRounds(opts); makeParticipants(g);
  } else if (mode === 'duel') {
    opts.bots = [opts.opp]; g.rounds = duelRounds(opts); makeParticipants(g);
  } else if (mode === 'surv') {
    g.rounds = [{ n: 1, th: 'surv', icon: '💀', name: 'Survie', sub: '3 vies · difficulté croissante', desc: 'Chaque erreur coûte une vie. Les questions deviennent de plus en plus dures. Jusqu\'où iras-tu ?', slots: [], endless: true, mult: 1, elim: 0 }];
    makeParticipants(g); g.parts = [g.me];
  } else if (mode === 'chrono') {
    g.chronoTotal = opts.secs; g.chronoLeft = opts.secs;
    g.rounds = [{ n: 1, th: 'chrono', icon: '⏲️', name: 'Défi chronométré', sub: opts.secs + ' secondes', desc: 'Réponds à un maximum de questions avant la fin du temps. Chaque erreur te coûte 4 secondes !', slots: [], endless: true, mult: 1, elim: 0 }];
    makeParticipants(g); g.parts = [g.me];
  } else if (mode === 'train') {
    g.rounds = trainingRounds(opts); makeParticipants(g); g.parts = [g.me];
  }
  runGame(g);
}
async function runGame(g) {
  try {
    for (let i = 0; i < g.rounds.length; i++) {
      g.ri = i; const r = g.rounds[i];
      document.body.className = 'th-' + r.th;
      buildGameScreen(g, r);
      await roundIntro(g, r); if (g.aborted) return;
      await runRound(g, r); if (g.aborted) return;
      if (g.mode === 'tournoi') { await roundRecap(g, r); if (g.aborted) return; if (g.eliminated) break; }
    }
    if (!g.aborted) await finishGame(g);
  } catch (e) { console.error(e); window.__err = (window.__err || '') + e.stack + '\n'; showErr(e); }
}
function showErr(e) { const d = $('#errlog'); d.style.display = 'block'; d.textContent += (e && e.stack || e) + '\n'; }
function wait(g, setup) { return new Promise(res => { g._res = res; setup(res); }); }
function quitGame() {
  if (!G) return; G.aborted = true; if (G._res) G._res(null); G = null;
  $$('.overlay,.roundintro').forEach(e => e.remove()); Audio_.stopMusic();
  Screens.menu();
}

/* ---------- Écran de jeu ---------- */
function buildGameScreen(g, r) {
  const solo = g.parts.length <= 1;
  $('#screen').innerHTML = `
  <div class="game ${solo ? 'solo' : ''}">
    <div class="ghead card">
      <div class="rn">${r.icon} ${esc(r.name)}<small>${esc(r.sub)}${g.mode === 'tournoi' ? ' · Manche ' + r.n + '/' + g.rounds.length : ''}</small></div>
      <div class="pips" id="pips"></div>
      ${g.mode === 'surv' ? '<div class="lives" id="lives"></div>' : ''}
      <div class="streak" id="streak">🔥 Série 0</div>
      <div class="score"><span id="score" data-v="0">0</span><small>POINTS</small></div>
      <button class="btn sm" id="pausebtn" title="Pause (Échap)">⏸</button>
    </div>
    <div class="main">
      <div class="card qcard" id="qcard"></div>
      <div id="feedback"></div>
      <div class="jokers" id="jokers"></div>
    </div>
    ${solo ? '' : '<div class="side card"><h4>Classement en direct</h4><div class="board" id="board"></div></div>'}
  </div>`;
  $('#pausebtn').onclick = () => pauseGame();
  g.parts.forEach(p => { p.roundScore = 0; });
  updatePips(g, r); updateHead(g); updateBoard(g);
  Audio_.music(r.th === 'train' ? 'train' : r.th);
}
function updatePips(g, r, cur) {
  const pips = $('#pips'); if (!pips) return;
  if (r.endless) { pips.innerHTML = `<span class="mut sm">Question ${g.qn + (g.cur && !g.cur.done ? 1 : 0)} · ✔ ${g.ok}</span>`; return; }
  pips.innerHTML = r.slots.map((_, i) => `<i class="${r.res && r.res[i] === 1 ? 'ok' : r.res && r.res[i] === 0 ? 'ko' : i === cur ? 'cur' : ''}"></i>`).join('');
}
function updateHead(g) {
  const sc = $('#score'); if (sc) countTo(sc, g.me.score, 700);
  const st = $('#streak'); if (st) { st.textContent = '🔥 Série ' + g.streak + (g.streak >= 3 ? ' · ×' + streakMult(g.streak) : ''); st.classList.toggle('hot', g.streak >= 3); }
  const lv = $('#lives'); if (lv) lv.textContent = '❤️'.repeat(Math.max(0, g.lives)) + '🖤'.repeat(Math.max(0, 3 - g.lives)) + (g.jokers.shield ? '🛡️' : '');
}
function boardOrder(g) {
  const act = g.parts.filter(p => p.active);
  return act.sort((a, b) => (b.alive - a.alive) || (b.alive ? b.score - a.score : (b.out - a.out) || b.score - a.score));
}
function updateBoard(g) {
  const b = $('#board'); if (!b) return;
  const order = boardOrder(g);
  b.style.height = order.length * 52 + 'px';
  order.forEach((p, i) => {
    let row = $('#row-' + p.id, b);
    if (!row) {
      row = document.createElement('div'); row.id = 'row-' + p.id; row.className = 'prow ' + (p.isMe ? 'me ' : '') + (p.boss ? 'boss' : '');
      row.innerHTML = `<span class="rk"></span>${avatarHTML(p.av, 's')}<span class="nm">${esc(p.name)}${p.boss ? ' 👹' : ''}</span><span class="st"></span><span class="pt" data-v="${p.score}">${fmt(p.score)}</span>`;
      row.style.transform = `translateY(${i * 52}px)`; b.appendChild(row);
    }
    row.style.transform = `translateY(${i * 52}px)`;
    row.classList.toggle('out', !p.alive);
    $('.rk', row).textContent = i + 1;
    const st = $('.st', row); st.className = 'st ' + (!p.alive ? 'eli' : p.status === 'think' ? 'think' : p.status === 'done' ? 'done' : '');
    countTo($('.pt', row), p.score, 900);
  });
}

/* ---------- Intro de manche ---------- */
async function roundIntro(g, r) {
  const boss = r.boss ? botById(r.boss) : null;
  if (boss && g.mode === 'tournoi') {
    const p = addBoss(g, r.boss); buildGameScreen(g, r); updateBoard(g);
  }
  const d = document.createElement('div'); d.className = 'roundintro';
  d.innerHTML = `<div><div class="ri-i">${r.icon}</div><div class="ri-n">${g.mode === 'tournoi' ? (r.final ? 'MANCHE FINALE' : 'MANCHE ' + r.n + ' / ' + g.rounds.length) : 'PRÊTS ?'}</div>
    <div class="ri-t ${r.final ? 'finale-title' : ''}">${esc(r.name)}</div><div class="ri-d">${esc(r.desc)}</div>
    ${boss ? `<div class="ri-boss">${avatarHTML(boss.av, 's')}<div style="text-align:left"><b>${esc(boss.name)}</b><br><span class="sm mut">${esc(boss.intro)}</span></div></div>` : ''}
    <div class="mut sm" style="margin-top:26px">Clique pour continuer</div></div>`;
  document.body.appendChild(d);
  sfx('whoosh'); if (boss) setTimeout(() => sfx('boss'), 500); if (r.final) { setTimeout(() => sfx('drum'), 900); }
  await wait(g, res => { const t = setTimeout(res, r.final ? 5200 : boss ? 4200 : 3000); d.onclick = () => { clearTimeout(t); res(); }; });
  if (g.aborted) { d.remove(); return; }
  d.remove(); if (r.final) FX.confetti(30, true);
  /* compte à rebours */
  const cd = document.createElement('div'); cd.className = 'overlay clear'; document.body.appendChild(cd);
  for (const n of ['3', '2', '1', 'GO !']) {
    if (g.aborted) { cd.remove(); return; }
    cd.innerHTML = `<div class="countdown">${n}</div>`; sfx_count(n === 'GO !'); await sleep(n === 'GO !' ? 500 : 650);
  }
  cd.remove();
}
const sfx_count = go => { try { Audio_.sfx.count(go); } catch (e) { } };

/* ---------- Manche ---------- */
async function runRound(g, r) {
  r.res = []; g.parts.forEach(p => { p.roundScore = 0; });
  const used = g.used || (g.used = new Set()), catUse = {};
  let cats = (g.opts.cats && g.opts.cats.length ? g.opts.cats : CAT_KEYS);
  if (r.cats) cats = r.cats;
  if (g.mode === 'train' && g.opts.cat && g.opts.cat !== 'all') cats = [g.opts.cat];
  if (!r.endless) r.qs = r.slots.map(s => pickQuestion(s, used, cats, catUse));
  let roundOk = 0, i = 0, roundN = 0;
  while (true) {
    let q;
    if (r.endless) {
      if (g.mode === 'surv') { if (g.lives <= 0) break; q = pickQuestion(survivalSlot(g.qn), used, cats, catUse); }
      else { if (g.chronoLeft <= 0) break; q = pickQuestion(chronoSlot(g.qn, g.ok), used, cats, catUse); }
    } else { if (i >= r.qs.length) break; q = r.qs[i]; }
    updatePips(g, r, i);
    const res = await askQuestion(g, r, q, i); if (g.aborted) return;
    if (!res) break;
    if (!res.skipped) { roundN++; if (res.correct) roundOk++; }
    r.res[i] = res.skipped ? 2 : res.correct ? 1 : 0;
    i++; if (res.end) break;
  }
  g.roundOk = roundOk; r.roundOk = roundOk; r.roundN = roundN;
  if (!r.endless && roundN >= 3 && roundOk === roundN) {
    g.perfectRounds++; const bonus = Math.round(300 * r.mult); g.me.score += bonus; g.me.roundScore += bonus; r.perfect = bonus;
    toast('💯 Manche parfaite ! +' + bonus + ' pts'); sfx('fanfare'); FX.confetti(80); updateHead(g); updateBoard(g); await sleep(900);
  }
  persist();
}

/* ---------- Une question ---------- */
function timeFor(g, q) {
  if (g.mode === 'chrono') return Infinity;
  if (g.mode === 'train' && !g.opts.timer) return Infinity;
  let t = TIME[q.t]; if (q.d === 3) t += q.t === 'vf' ? 2 : 4;
  if (g.mode === 'train') t *= 2;
  if (g.mode === 'surv') t = Math.max(8, t - Math.floor(g.qn / 7) * 2);
  return Math.round(t * DIFFS[g.opts.diff || 'normal'].timeMul);
}
function points(q, frac, streakAfter, mult, doubled, timed) {
  const typeMul = q.t === 'rapide' || q.t === 'completer' ? 1.3 : q.t === 'assoc' ? 1.5 : 1;
  const base = Math.round((100 + 40 * (q.d - 1)) * typeMul);
  const tb = timed ? Math.round(base * .5 * clamp(frac, 0, 1)) : 0, sm = streakMult(streakAfter);
  const total = Math.round((base + tb) * sm * mult * (doubled ? 2 : 1));
  return { base, tb, sm, mult, doubled, total };
}
function askQuestion(g, r, q, idx) {
  return wait(g, outer => {
    markSeen(q);
    const limit = timeFor(g, q), timed = isFinite(limit);
    const cur = g.cur = { q, limit, el: 0, done: false, hidden: new Set(), doubled: false, bots: {}, keyfn: null, extraTime: 0, getAns: null };
    g.parts.forEach(p => { if (p.bot && p.alive && p.active) { cur.bots[p.id] = botOutcome(p.bot, q, g, timed ? limit : 18); p.status = 'think'; } else if (p.bot) p.status = 'idle'; });
    updateBoard(g); $('#feedback').innerHTML = '';
    renderQuestion(g, r, cur, idx);
    renderJokers(g);
    updatePips(g, r, idx); updateHead(g);
    const tnum = $('#tnum'), tbar = $('#tbar i');
    let last = performance.now(), lastSec = -1;
    function frame(now) {
      if (g.aborted || cur.done) return;
      const dt = clamp((now - last) / 1000, 0, .1); last = now;
      if (!g.paused) {
        cur.el += dt;
        if (g.mode === 'chrono') { g.chronoLeft -= dt; if (g.chronoLeft <= 0) { g.chronoLeft = 0; return cur.finish({ timeout: true, end: true }); } }
        const left = g.mode === 'chrono' ? g.chronoLeft : (limit + cur.extraTime) - cur.el;
        const tot = g.mode === 'chrono' ? g.chronoTotal : (limit + cur.extraTime);
        if (timed || g.mode === 'chrono') {
          if (tbar) tbar.style.transform = `scaleX(${clamp(left / tot, 0, 1)})`;
          if (tbar) tbar.style.backgroundPosition = `${(1 - clamp(left / tot, 0, 1)) * 100}% 0`;
          const sec = Math.ceil(left);
          if (tnum) { tnum.textContent = sec; tnum.classList.toggle('low', left <= 5); }
          if (sec !== lastSec) { lastSec = sec; if (left <= 5 && left > 0) sfx('tickLow'); else if (left <= 10 && sec % 2 === 0 && left > 0 && g.mode !== 'chrono') sfx('tick'); }
          if (g.mode !== 'chrono' && left <= 0) return cur.finish({ timeout: true });
        }
        g.parts.forEach(p => { const o = cur.bots[p.id]; if (o && p.status === 'think' && cur.el >= o.time) { p.status = 'done'; updateBoard(g); } });
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    cur.finish = ans => {
      if (cur.done) return; cur.done = true;
      resolveQuestion(g, r, cur, ans, idx, outer);
    };
  });
}
function renderQuestion(g, r, cur, idx) {
  const q = cur.q, timed = isFinite(cur.limit) || g.mode === 'chrono';
  const card = $('#qcard');
  let body = '';
  const textHTML = esc(q.q).replace(/_{3,}/g, '<span class="blank">_______</span>');
  if (q.t === 'qcm') {
    const keep = q.a.some(a => /toutes|aucune|les deux|a et b|b et c/i.test(a));
    cur.perm = keep ? [0, 1, 2, 3] : shuffle([0, 1, 2, 3]);
    body = `<div class="answers">${cur.perm.map((oi, pos) => `<button class="ans" data-i="${oi}"><span class="k">${LETTERS[pos]}</span><span>${esc(q.a[oi])}</span></button>`).join('')}</div>`;
  } else if (q.t === 'vf') {
    body = `<div class="vf"><button class="ans" data-v="1">✔ VRAI</button><button class="ans" data-v="0">✘ FAUX</button></div>`;
  } else if (q.t === 'rapide' || q.t === 'completer') {
    body = `<div class="hintline" id="hint"></div><div class="typed"><input class="input" id="typed" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Votre réponse…"><button class="btn pri" id="valid">Valider ⏎</button></div>`;
  } else if (q.t === 'assoc') {
    cur.leftOrder = shuffle([0, 1, 2, 3]); cur.rightOrder = shuffle([0, 1, 2, 3]); cur.pairs = {}; cur.sel = null; cur.locked = new Set();
    body = `<div class="assoc"><div id="al" style="display:grid;gap:10px">${cur.leftOrder.map(i => `<button class="ans" data-l="${i}">${esc(q.p[i][0])}</button>`).join('')}</div>
      <div id="ar" style="display:grid;gap:10px">${cur.rightOrder.map(i => `<button class="ans" data-r="${i}">${esc(q.p[i][1])}</button>`).join('')}</div></div>
      <div class="row center" style="margin-top:14px"><button class="btn pri" id="valid" disabled>Valider les paires</button></div>`;
  }
  card.innerHTML = `
    <div class="timer">${timed ? `<div class="tbar" id="tbar"><i></i></div><div class="tnum" id="tnum">${g.mode === 'chrono' ? Math.ceil(g.chronoLeft) : cur.limit}</div>` : '<div class="mut sm">⏳ Pas de limite de temps</div>'}</div>
    <div class="qmeta"><span class="tag cat">${CATS[q.cat].icon} ${CATS[q.cat].name}</span><span class="tag">${TYPES[q.t]}</span><span class="tag" title="Difficulté">${'★'.repeat(q.d)}${'☆'.repeat(3 - q.d)}</span>${r.mult > 1 ? `<span class="tag" style="color:var(--gold)">×${r.mult} points</span>` : ''}<span class="tag" id="dbl" style="display:none;color:var(--gold)">✖️2 actif</span></div>
    <div class="qtext">${textHTML}</div>${body}`;
  if (g.mode === 'chrono' && $('#tbar')) { /* barre globale */ }
  const lock = () => $$('button.ans,#typed,#valid', card).forEach(b => b.disabled = true);
  cur.lock = lock;
  if (q.t === 'qcm') {
    $$('.ans', card).forEach(b => b.onclick = () => { sfx('select'); cur.finish({ i: +b.dataset.i }); });
    cur.keyfn = e => { const k = 'abcd1234'.indexOf(e.key.toLowerCase()); if (k >= 0) { const b = $$('.ans', card)[k % 4]; if (b && !b.classList.contains('gone')) b.click(); } };
  } else if (q.t === 'vf') {
    $$('.ans', card).forEach(b => b.onclick = () => { sfx('select'); cur.finish({ v: b.dataset.v === '1' }); });
    cur.keyfn = e => { const k = e.key.toLowerCase(); if (k === 'v' || k === 'arrowleft' || k === '1') $$('.ans', card)[0].click(); else if (k === 'f' || k === 'arrowright' || k === '2') $$('.ans', card)[1].click(); };
  } else if (q.t === 'rapide' || q.t === 'completer') {
    const inp = $('#typed'); setTimeout(() => inp.focus(), 60);
    const go = () => { if (!inp.value.trim()) return; cur.finish({ s: inp.value }); };
    $('#valid').onclick = go; inp.onkeydown = e => { if (e.key === 'Enter') go(); e.stopPropagation(); };
  } else if (q.t === 'assoc') {
    const colors = ['#22d3ee', '#ffc83d', '#ff2e93', '#34e89e'];
    const refresh = () => {
      $$('[data-l]', card).forEach(b => { const l = +b.dataset.l; b.classList.remove('paired', 'sel'); b.style.removeProperty('--pc'); b.classList.toggle('locked', cur.locked.has(l)); if (l in cur.pairs) { b.classList.add('paired'); b.style.setProperty('--pc', colors[l]); } if (cur.sel === l) b.classList.add('sel'); });
      $$('[data-r]', card).forEach(b => { const rr = +b.dataset.r; b.classList.remove('paired'); b.style.removeProperty('--pc'); const l = Object.keys(cur.pairs).find(k => cur.pairs[k] === rr); if (l !== undefined) { b.classList.add('paired'); b.style.setProperty('--pc', colors[l]); b.classList.toggle('locked', cur.locked.has(+l)); } });
      $('#valid').disabled = Object.keys(cur.pairs).length < 4;
    };
    cur.refresh = refresh;
    $$('[data-l]', card).forEach(b => b.onclick = () => {
      const l = +b.dataset.l; if (cur.locked.has(l) || cur.done) return; sfx('click');
      if (l in cur.pairs) { delete cur.pairs[l]; cur.sel = l; } else cur.sel = cur.sel === l ? null : l; refresh();
    });
    $$('[data-r]', card).forEach(b => b.onclick = () => {
      const rr = +b.dataset.r; if (cur.done) return; sfx('click');
      const owner = Object.keys(cur.pairs).find(k => cur.pairs[k] === rr);
      if (owner !== undefined) { if (cur.locked.has(+owner)) return; delete cur.pairs[owner]; refresh(); return; }
      if (cur.sel === null) { toast('Choisis d\'abord un élément à gauche', 1800); return; }
      cur.pairs[cur.sel] = rr; cur.sel = null; refresh();
    });
    $('#valid').onclick = () => { if (Object.keys(cur.pairs).length === 4) cur.finish({ pairs: Object.assign({}, cur.pairs) }); };
    cur.keyfn = e => { if (e.key === 'Enter' && !$('#valid').disabled) $('#valid').click(); };
  }
}

/* ---------- Jokers ---------- */
function renderJokers(g) {
  const z = $('#jokers'); if (!z) return;
  const cur = g.cur, jk = g.jokers, unlimited = g.mode === 'train';
  const defs = ['fifty', 'time', 'double', 'skip'].filter(k => jokerSet(g.mode)[k] > 0);
  z.innerHTML = '<span class="mut sm">Jokers :</span>' + defs.map(k => {
    const d = JOKER_DEF[k], n = jk[k];
    let dis = !cur || cur.done || n <= 0;
    if (!dis && k === 'fifty' && cur.q.t === 'vf') dis = true;
    if (!dis && k === 'fifty' && cur.fiftyUsed) dis = true;
    if (!dis && k === 'double' && cur.doubled) dis = true;
    if (!dis && k === 'time' && (g.mode === 'chrono' ? false : !isFinite(cur.limit))) dis = true;
    return `<button class="joker ${k === 'double' && cur && cur.doubled ? 'armed' : ''}" data-j="${k}" title="${esc(d.desc)}" ${dis ? 'disabled' : ''}>${d.icon} ${d.name} ${unlimited ? '' : `<b>${n}</b>`}</button>`;
  }).join('') + (jk.shield > 0 ? `<span class="joker" title="${esc(JOKER_DEF.shield.desc)}" style="opacity:.9">🛡️ Bouclier <b>${jk.shield}</b></span>` : '');
  $$('.joker[data-j]', z).forEach(b => b.onclick = () => useJoker(g, b.dataset.j));
}
function useJoker(g, k) {
  const cur = g.cur; if (!cur || cur.done || g.paused) return;
  if (g.mode !== 'train') g.jokers[k]--; g.jokersUsed++; SAVE.stats.jokers++;
  sfx('joker'); const q = cur.q, card = $('#qcard');
  if (k === 'fifty') {
    cur.fiftyUsed = true;
    if (q.t === 'qcm') {
      const wrong = shuffle([0, 1, 2, 3].filter(i => i !== q.c)).slice(0, 2);
      wrong.forEach(i => { cur.hidden.add(i); const b = $(`.ans[data-i="${i}"]`, card); if (b) b.classList.add('gone'); });
    } else if (q.t === 'rapide' || q.t === 'completer') {
      const a = q.a[0]; cur.hint = true;
      $('#hint').textContent = a[0].toUpperCase() + a.slice(1).replace(/[^\s'’\-]/g, ' _').replace(/ /g, ' ').replace(/^ /, '');
      $('#hint').textContent = [...a].map((c, i) => i === 0 ? c.toUpperCase() : /[\s'’\-]/.test(c) ? c : '_').join(' ');
    } else if (q.t === 'assoc') {
      const free = [0, 1, 2, 3].filter(l => !(l in cur.pairs) || cur.pairs[l] !== l);
      const l = pick(free); Object.keys(cur.pairs).forEach(k2 => { if (cur.pairs[k2] === l) delete cur.pairs[k2]; });
      cur.pairs[l] = l; cur.locked.add(l); cur.sel = null; cur.refresh();
    }
  } else if (k === 'time') {
    if (g.mode === 'chrono') { g.chronoLeft += 5; toast('⏱️ +5 secondes !', 1500); }
    else { cur.extraTime += 10; toast('⏱️ +10 secondes !', 1500); }
  } else if (k === 'double') { cur.doubled = true; $('#dbl').style.display = ''; toast('✖️2 Points doublés sur cette question !', 1800); }
  else if (k === 'skip') { cur.finish({ skipped: true }); return; }
  renderJokers(g);
}

/* ---------- Résolution ---------- */
function evaluate(cur, ans) {
  const q = cur.q;
  if (ans.skipped) return { skipped: true, correct: false };
  if (ans.timeout) return { correct: false, timeout: true };
  if (q.t === 'qcm') return { correct: ans.i === q.c, given: q.a[ans.i] };
  if (q.t === 'vf') return { correct: ans.v === q.c, given: ans.v ? 'Vrai' : 'Faux' };
  if (q.t === 'rapide' || q.t === 'completer') return { correct: matchAnswer(ans.s, q.a), given: ans.s };
  if (q.t === 'assoc') { const okp = Object.keys(ans.pairs).filter(l => ans.pairs[l] === +l).length; return { correct: okp === 4, partial: okp, given: okp + '/4 paires justes' }; }
}
function resolveQuestion(g, r, cur, ans, idx, outer) {
  if (ans.end) { cur.lock && cur.lock(); g.cur = null; updateBoard(g); return outer({ correct: false, skipped: true, end: true }); }
  const q = cur.q, timed = isFinite(cur.limit) && g.mode !== 'chrono';
  const ev = evaluate(cur, ans), me = g.me;
  const frac = timed ? 1 - cur.el / (cur.limit + cur.extraTime) : 0;
  cur.lock && cur.lock();
  let pts = null, gain = 0;
  if (ev.skipped) { /* rien */ }
  else {
    g.total++; g.qn++;
    const S = SAVE.stats; S.qAns++; const bc = S.byCat[q.cat] || (S.byCat[q.cat] = { a: 0, c: 0 }), bt = S.byType[q.t] || (S.byType[q.t] = { a: 0, c: 0 }), bd = S.byDiff[q.d] || (S.byDiff[q.d] = { a: 0, c: 0 });
    bc.a++; bt.a++; bd.a++; if (g.mode === 'train') S.trainQ++;
    if (!ans.timeout) { S.ansTime += cur.el; g.ansTime += cur.el; g.ansN++; }
    if (ev.correct) {
      g.streak++; g.ok++; me.ok++; g.bestStreak = Math.max(g.bestStreak, g.streak); S.qOk++; bc.c++; bt.c++; bd.c++;
      S.bestStreak = Math.max(S.bestStreak, g.streak); if (cur.el < S.fastest) S.fastest = cur.el; if (cur.el < g.fastest) g.fastest = cur.el;
      pts = points(q, frac, g.streak, r.mult, cur.doubled, timed); gain = g.mode === 'train' ? pts.base : pts.total;
      me.score += gain; me.roundScore += gain; g.xpAcc += 6 + 3 * q.d;
    } else {
      g.streak = 0;
      if (g.mode === 'surv') {
        if (g.jokers.shield > 0) { g.jokers.shield--; ev.shielded = true; } else g.lives--;
      }
      if (g.mode === 'chrono') g.chronoLeft = Math.max(0, g.chronoLeft - 4);
    }
    /* adversaires */
    g.parts.forEach(p => {
      const o = cur.bots[p.id]; if (!o) return;
      const okb = o.correct && o.time <= (timed ? cur.limit : 18);
      if (okb) { p.streak++; p.ok++; const pp = points(q, timed ? 1 - o.time / cur.limit : 0, p.streak, r.mult, false, timed); p.score += pp.total; p.roundScore += pp.total; }
      else p.streak = 0;
      p.status = 'done';
    });
    g.log.push({ id: q.id, cat: q.cat, t: q.t, q: q.q, ok: ev.correct, given: ev.timeout ? '(temps écoulé)' : ev.given, right: answerText(q), e: q.e });
  }
  /* feedback visuel */
  const card = $('#qcard');
  if (q.t === 'qcm') { $$('.ans', card).forEach(b => { if (+b.dataset.i === q.c) b.classList.add('ok'); else if (ans.i !== undefined && +b.dataset.i === ans.i) b.classList.add('ko'); }); }
  else if (q.t === 'vf') { $$('.ans', card).forEach(b => { const v = b.dataset.v === '1'; if (v === q.c) b.classList.add('ok'); else if (ans.v !== undefined && v === ans.v) b.classList.add('ko'); }); }
  else if (q.t === 'rapide' || q.t === 'completer') { const inp = $('#typed'); if (inp) inp.style.borderColor = ev.correct ? 'var(--ok)' : 'var(--ko)'; }
  else if (q.t === 'assoc') {
    $$('[data-l]', card).forEach(b => { const l = +b.dataset.l; b.classList.remove('sel'); if (ans.pairs) { b.classList.remove('paired'); b.classList.add(ans.pairs[l] === l ? 'ok' : 'ko'); } });
    $$('[data-r]', card).forEach(b => { b.classList.remove('paired'); const l = ans.pairs ? Object.keys(ans.pairs).find(k => ans.pairs[k] === +b.dataset.r) : undefined; if (l !== undefined) b.classList.add(+l === +b.dataset.r ? 'ok' : 'ko'); });
  }
  if (ev.skipped) toast('⏭️ Question passée', 1400);
  else if (ev.correct) {
    sfx('correct'); const sc = $('#score'); floatPts('+' + fmt(gain), sc.parentElement); const rect = card.getBoundingClientRect(); FX.burst(rect.left + rect.width / 2, rect.top + 60, '#34e89e');
    if (g.streak === 3 || g.streak === 5 || g.streak === 8 || g.streak === 12 || g.streak === 20) { sfx('streak'); toast(`🔥 Série de ${g.streak} ! Multiplicateur ×${streakMult(g.streak)}`); }
  } else { sfx('wrong'); card.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 300 }); if (g.mode === 'chrono') toast('−4 secondes ⏱️', 1200); }
  updateHead(g); updateBoard(g); renderJokers(g);
  g.cur = null; /* question terminée */
  const done = () => { if (ans.end && ev.timeout) { } outer({ correct: !!ev.correct, skipped: !!ev.skipped, end: !!ans.end || (g.mode === 'surv' && g.lives <= 0) }); };
  if (ans.end) { return outer({ correct: false, skipped: true, end: true }); }
  /* panneau explication */
  const fb = $('#feedback');
  const bdn = pts ? `<div class="pts-break"><span>Base ${pts.base}</span>${pts.tb ? `<span>⏱ Bonus temps +${pts.tb}</span>` : ''}${pts.sm > 1 ? `<span>🔥 Série ×${pts.sm}</span>` : ''}${pts.mult > 1 ? `<span>Manche ×${pts.mult}</span>` : ''}${pts.doubled ? '<span>✖️2 Double</span>' : ''}${g.mode === 'train' ? '<span>(entraînement : points de base)</span>' : ''}</div>` : '';
  const head = ev.skipped ? '⏭️ Question passée' : ev.correct ? '✔ Bonne réponse ! +' + fmt(gain) + ' pts' : ev.timeout ? '⌛ Temps écoulé !' : '✘ Raté…';
  const lostLife = g.mode === 'surv' && !ev.correct && !ev.skipped ? (ev.shielded ? '<div class="sm gold">🛡️ Le bouclier absorbe l\'erreur !</div>' : '<div class="sm" style="color:var(--ko)">💔 Une vie perdue</div>') : '';
  const rightLine = ev.correct ? '' : `<div>Bonne réponse : <b>${esc(answerText(q))}</b></div>${ev.given && !ev.timeout ? `<div class="mut sm">Ta réponse : ${esc(ev.given)}</div>` : ''}`;
  const last = g.mode === 'chrono';
  if (last) {
    fb.innerHTML = `<div class="feedback ${ev.correct ? '' : 'ko'}"><h4>${head}</h4>${rightLine}</div>`;
    return void setTimeout(() => { if (!g.aborted) outer({ correct: !!ev.correct, skipped: !!ev.skipped, end: g.chronoLeft <= 0 }); }, ev.correct || ev.skipped ? 350 : 1500);
  }
  const lastQ = !r.endless && idx >= r.slots.length - 1;
  const over = g.mode === 'surv' && g.lives <= 0;
  fb.innerHTML = `<div class="feedback ${ev.correct || ev.skipped ? '' : 'ko'}"><h4>${head}</h4>${rightLine}${lostLife}${bdn}<div class="expl">💡 ${esc(q.e)}</div>
    <div class="row center" style="margin-top:12px"><button class="btn pri" id="next">${over ? 'Voir mon résultat' : lastQ ? 'Terminer la manche' : 'Question suivante'} ⏎</button></div></div>`;
  fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  const nx = $('#next'); nx.focus();
  const go = () => { document.removeEventListener('keydown', kd); if (!g.aborted) outer({ correct: !!ev.correct, skipped: !!ev.skipped, end: over }); };
  const kd = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
  setTimeout(() => document.addEventListener('keydown', kd), 250);
  nx.onclick = go;
  g._cleanup = () => document.removeEventListener('keydown', kd);
}

/* ---------- Pause ---------- */
function pauseGame() {
  const g = G; if (!g || g.paused || g.aborted) return; g.paused = true;
  const o = document.createElement('div'); o.className = 'overlay'; o.id = 'pauseov';
  o.innerHTML = `<div class="card modal"><h2>⏸ Pause</h2><p class="mut">Le chronomètre est suspendu.</p><div class="row center" style="margin-top:14px"><button class="btn pri" id="resume">▶ Reprendre</button><button class="btn danger" id="quit">Abandonner la partie</button></div></div>`;
  document.body.appendChild(o);
  $('#resume').onclick = resumeGame; $('#quit').onclick = async () => { if (await askConfirm('Abandonner la partie ? Elle ne sera pas enregistrée.', 'Abandonner', 'Continuer')) { g.paused = false; o.remove(); quitGame(); } };
}
function resumeGame() { if (!G) return; G.paused = false; const o = $('#pauseov'); if (o) o.remove(); }
document.addEventListener('keydown', e => {
  if (!G) return;
  if (e.key === 'Escape') { G.paused ? resumeGame() : pauseGame(); return; }
  if (G.cur && !G.cur.done && !G.paused && G.cur.keyfn && document.activeElement.tagName !== 'INPUT') G.cur.keyfn(e);
});

/* ---------- Récap de manche (tournoi) + éliminations ---------- */
async function roundRecap(g, r) {
  const rows = boardOrder(g).filter(p => !(p.boss && r.bossLeaves && p.id === r.boss && false));
  let elimMsg = '', bossMsg = '';
  /* Boss : battu ? */
  if (r.boss) {
    const bp = g.parts.find(p => p.id === r.boss);
    if (bp) {
      const beaten = g.me.score > bp.score; g.bossResults[r.boss] = beaten;
      if (beaten) { SAVE.stats.bossWins[r.boss] = (SAVE.stats.bossWins[r.boss] || 0) + (r.bossLeaves ? 1 : 0); }
      bossMsg = beaten ? `<div class="sm" style="color:var(--ok);margin-top:8px">⚔️ Tu as battu <b>${esc(bp.name)}</b> sur cette manche !</div>` : `<div class="sm" style="color:var(--ko);margin-top:8px">👹 <b>${esc(bp.name)}</b> reste devant toi…</div>`;
    }
  }
  if (r.elim) {
    const cand = g.parts.filter(p => p.alive && p.active && !p.boss).sort((a, b) => a.score - b.score);
    let out = cand[0];
    if (out.isMe && g.jokers.shield > 0) { g.jokers.shield--; elimMsg = '<div class="gold" style="margin-top:10px">🛡️ Ton bouclier t\'a sauvé de l\'élimination !</div>'; out = cand[1]; }
    if (out) {
      out.alive = false; out.out = r.n; out.status = 'out';
      elimMsg += `<div style="margin-top:10px;color:var(--ko);font-weight:800">❌ ${esc(out.name)} est éliminé${out.isMe ? ' !' : '.'}</div>`;
      if (out.isMe) g.eliminated = true;
      sfx('elim');
    }
  }
  /* « dernier » pour le succès remontada */
  const alive = g.parts.filter(p => p.alive && !p.boss);
  if (alive.length > 1 && alive.sort((a, b) => a.score - b.score)[0].isMe) g.wasLast = true;
  if (r.bossLeaves) { const bp = g.parts.find(p => p.id === r.boss); if (bp) { bp.active = false; } }
  const ord = boardOrder(g);
  const html = `<div class="card modal"><h2>${r.icon} ${esc(r.name)} — terminé</h2>
    <div class="mut sm" style="margin-bottom:10px">Réussite : ${g.roundOk}/${r.roundN || r.slots.length}${r.perfect ? ' · 💯 Bonus manche parfaite +' + r.perfect : ''}</div>
    <table><thead><tr><th>#</th><th>Joueur</th><th>Manche</th><th>Total</th></tr></thead><tbody>${ord.map((p, i) => `<tr class="${p.isMe ? 'me' : ''}" style="${!p.alive ? 'opacity:.45' : ''}"><td>${i + 1}</td><td>${p.av.emoji} ${esc(p.name)}${p.boss ? ' 👹' : ''}${!p.alive ? ' ❌' : ''}</td><td>+${fmt(p.roundScore)}</td><td><b>${fmt(p.score)}</b></td></tr>`).join('')}</tbody></table>
    ${bossMsg}${elimMsg}
    <div class="row center" style="margin-top:16px"><button class="btn pri big" id="rcont">${g.eliminated ? 'Voir mon résultat' : r.final ? 'Voir le résultat final' : 'Manche suivante ▶'}</button></div></div>`;
  const o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = html; document.body.appendChild(o);
  updateBoard(g);
  await wait(g, res => { $('#rcont').onclick = res; });
  o.remove();
  persist();
}

/* ---------- Fin de partie ---------- */
function finalStandings(g) {
  const list = g.parts.filter(p => p.active || p.out || (p.boss && p.id === 'maitre'));
  const arr = g.parts.filter(p => !(p.boss && !p.active && p.id !== 'maitre'));
  return arr.sort((a, b) => (b.alive - a.alive) || (b.alive ? b.score - a.score : (b.out - a.out) || b.score - a.score));
}
async function finishGame(g) {
  const S = SAVE.stats, mode = g.mode, me = g.me;
  const dur = (performance.now() - g.t0) / 1000;
  let st = null, rank = 1, of = 1;
  if (mode === 'tournoi' || mode === 'duel') { st = finalStandings(g); rank = st.findIndex(p => p.isMe) + 1; of = st.length; }
  const won = (mode === 'tournoi' || mode === 'duel') ? rank === 1 : false;
  const acc = g.total ? g.ok / g.total : 0, diff = g.opts.diff || 'normal', D = DIFFS[diff];
  /* récompenses */
  let xp = g.xpAcc, coins = 0, bp = 0;
  if (mode === 'tournoi') {
    xp += [250, 150, 100][rank - 1] || 60; xp += 40; coins = Math.round(me.score / 70) + ([150, 90, 50][rank - 1] || 15);
    bp = rank === 1 ? 30 : rank === 2 ? 15 : rank === 3 ? 5 : -8 * (rank - 3 > 2 ? 1.5 : 1); bp = Math.round(bp * D.bp * (g.opts.express ? .6 : 1)); if (g.eliminated) bp = Math.min(bp, -10);
    S.tPlayed++; if (rank === 1) { S.tWon++; S.gold++; } else if (rank === 2) S.silver++; else if (rank === 3) S.bronze++; if (rank <= 3) S.podiums++;
    if (won && g.wasLast) S.comeback++;
    if (g.bossResults.maitre) { /* battu le Maître à l'arrivée */ }
    if (rank === 1 && g.parts.some(p => p.id === 'maitre')) S.bossWins.maitre = (S.bossWins.maitre || 0) + 1;
  } else if (mode === 'duel') {
    S.duelPlayed++; const opp = botById(g.opts.opp);
    xp += won ? 90 : 30; coins = won ? 50 + opp.stars * 10 : 10; bp = Math.round((won ? 12 + opp.stars * 3 : -6) * D.bp);
    if (won) { S.duelWins++; if (opp.boss) S.bossWins[opp.id] = (S.bossWins[opp.id] || 0) + 1; }
  } else if (mode === 'surv') { xp += g.ok * 2; coins = g.ok * 3; S.survBest = Math.max(S.survBest, g.ok); S.survBestScore = Math.max(S.survBestScore, me.score); }
  else if (mode === 'chrono') { xp += g.ok * 2; coins = g.ok * 3; S.chronoBest = Math.max(S.chronoBest, g.ok); S.chronoBestScore = Math.max(S.chronoBestScore, me.score); }
  else if (mode === 'train') { xp = Math.round(xp * .5); coins = g.ok; }
  if (mode !== 'train') { xp = Math.round(xp * D.xp); }
  S.games++; S.totalScore += me.score; S.perfectRounds += g.perfectRounds; S.playMs += dur * 1000;
  const lv0 = levelInfo(SAVE.xp).lvl;
  SAVE.xp += xp; SAVE.coins += coins; SAVE.bp = Math.max(100, SAVE.bp + bp);
  const lv1 = levelInfo(SAVE.xp).lvl, levelRewards = [];
  for (let l = lv0 + 1; l <= lv1; l++) { const c = 40 + l * 10; SAVE.coins += c; coins += c; levelRewards.push({ lvl: l, coins: c, items: ITEMS.filter(i => i.lvl === l).map(i => i.emoji || i.name) }); }
  const summary = { mode, score: me.score, rank, of, ok: g.ok, total: g.total, acc, best: g.bestStreak, dur, diff, won, xp, coins, bp, jokers: g.jokersUsed, date: Date.now(), flawless: mode === 'tournoi' && won && acc >= .9, legendWin: mode === 'tournoi' && won && diff === 'legende', survived: g.ok, opp: g.opts.opp };
  const newAch = checkAchs(summary);
  /* historique & records */
  SAVE.history.unshift({ id: g.id, date: summary.date, mode, score: me.score, rank, of, ok: g.ok, total: g.total, dur: Math.round(dur), diff, opp: g.opts.opp, cat: g.opts.cat, secs: g.opts.secs });
  SAVE.history = SAVE.history.slice(0, 60);
  if (mode !== 'train') { SAVE.records.push({ mode, score: me.score, ok: g.ok, date: summary.date, rank, diff }); SAVE.records = ['tournoi', 'duel', 'surv', 'chrono'].flatMap(m => SAVE.records.filter(r => r.mode === m).sort((a, b) => b.score - a.score).slice(0, 15)); }
  persist();
  G = null;
  renderResults(g, summary, st, newAch, levelRewards);
}
function checkAchs(summary) {
  const out = [], V = levelInfo(SAVE.xp);
  ACHS.forEach(a => { if (!SAVE.ach[a.id] && a.test(SAVE.stats, V, summary)) { SAVE.ach[a.id] = Date.now(); SAVE.coins += a.coins; out.push(a); } });
  /* niveaux gagnés via les succès */
  return out;
}

/* ---------- Écran des résultats ---------- */
function renderResults(g, s, st, newAch, levelRewards) {
  document.body.className = 'th-' + (s.mode === 'tournoi' ? (s.won ? 6 : 1) : s.mode === 'duel' ? 'duel' : s.mode);
  Audio_.music('menu');
  const mname = { tournoi: 'Tournoi classique', duel: 'Duel contre l\'IA', surv: 'Mode Survie', chrono: 'Défi chronométré', train: 'Entraînement' }[s.mode];
  let title, sub, icon;
  if (s.mode === 'tournoi') { icon = s.won ? '🏆' : s.rank <= 3 ? '🥈' : '🎗️'; title = s.won ? 'CHAMPION DU TOURNOI !' : g.eliminated ? 'ÉLIMINÉ…' : s.rank <= 3 ? 'SUR LE PODIUM !' : 'TOURNOI TERMINÉ'; sub = `Tu termines ${s.rank}${s.rank === 1 ? 'er' : 'e'} sur ${s.of}`; }
  else if (s.mode === 'duel') { icon = s.won ? '⚔️' : '💀'; title = s.won ? 'VICTOIRE !' : 'DÉFAITE'; sub = 'Duel contre ' + botById(s.opp).name; }
  else if (s.mode === 'surv') { icon = '💀'; title = s.ok + ' QUESTIONS SURVÉCUES'; sub = s.ok >= SAVE.stats.survBest && s.ok > 0 ? '🎉 Nouveau record personnel !' : 'Record : ' + SAVE.stats.survBest; }
  else if (s.mode === 'chrono') { icon = '⏲️'; title = 'TEMPS ÉCOULÉ !'; sub = s.ok + ' bonnes réponses' + (s.ok >= SAVE.stats.chronoBest && s.ok > 0 ? ' — 🎉 record !' : ''); }
  else { icon = '🎒'; title = 'SÉANCE TERMINÉE'; sub = Math.round(s.acc * 100) + ' % de réussite'; }
  const podium = st && s.mode === 'tournoi' ? `<div class="podium">${[1, 0, 2].map(i => { const p = st[i]; if (!p) return ''; const h = [150, 190, 110][[1, 0, 2].indexOf(i)]; return `<div class="pod">${avatarHTML(p.av, p.isMe ? 'l' : '', '')}<div style="font-weight:800;margin-top:4px">${esc(p.name)}</div><div class="mut sm">${fmt(p.score)} pts</div><div class="blk" style="--pc:${['#ffc83d', '#cbd5e1', '#d97706'][i]};height:${h}px">${i + 1}</div></div>`; }).join('')}</div>` : '';
  const duelBox = s.mode === 'duel' ? `<div class="row center" style="gap:30px;margin:10px 0">${[g.me, g.parts[1]].map(p => `<div>${avatarHTML(p.av, 'l')}<div style="font-weight:800">${esc(p.name)}</div><div class="bigscore" style="font-size:44px">${fmt(p.score)}</div></div>`).join('<div style="font-size:40px">⚔️</div>')}</div>` : '';
  const errs = g.log.filter(l => !l.ok);
  $('#screen').innerHTML = `<div class="narrow fadein" style="text-align:center">
    <div style="font-size:80px;animation:pulse 2s infinite">${icon}</div>
    <h1 style="font-size:clamp(28px,6vw,54px);letter-spacing:.04em" class="${s.won ? 'finale-title' : ''}">${title}</h1>
    <div class="mut">${mname} · ${sub}</div>
    ${duelBox}${podium}
    <div class="bigscore" id="rscore" data-v="0">0</div><div class="mut sm" style="letter-spacing:.3em">POINTS</div>
    <div class="kpis">
      <div class="card kpi"><b>${s.ok}/${s.total}</b><span>Bonnes réponses</span></div>
      <div class="card kpi"><b>${Math.round(s.acc * 100)}%</b><span>Réussite</span></div>
      <div class="card kpi"><b>${s.best}</b><span>Meilleure série</span></div>
      <div class="card kpi"><b>${g.ansN ? (g.ansTime / g.ansN).toFixed(1) + 's' : '–'}</b><span>Temps moyen</span></div>
    </div>
    <div class="card pad" style="margin-top:6px"><h3>🎁 Récompenses</h3>
      <div class="row center" style="margin-top:10px;font-size:20px;font-weight:800"><span>✨ +${fmt(s.xp)} XP</span><span>💰 +${fmt(s.coins)}</span>${s.bp ? `<span style="color:${s.bp > 0 ? 'var(--ok)' : 'var(--ko)'}">🧠 ${s.bp > 0 ? '+' : ''}${s.bp} BP</span>` : ''}</div>
      ${levelRewards.map(l => `<div class="gold" style="margin-top:10px;font-weight:800">⭐ NIVEAU ${l.lvl} atteint ! +${l.coins}💰 ${l.items.length ? '· Débloqué : ' + l.items.join(' ') : ''}</div>`).join('')}
      ${newAch.map(a => `<div style="margin-top:8px">${a.icon} <b>Succès débloqué :</b> ${esc(a.name)} <span class="gold">+${a.coins}💰</span></div>`).join('')}
    </div>
    ${errs.length ? `<div class="card pad" style="margin-top:12px;text-align:left"><h3>📝 À revoir (${errs.length})</h3><div style="margin-top:8px;max-height:340px;overflow:auto">${errs.map(l => `<div class="review-item"><b>${CATS[l.cat].icon} ${esc(l.q)}</b><div>✔ ${esc(l.right)}</div><div class="mut sm">Ta réponse : ${esc(l.given || '—')}</div><div class="sm" style="margin-top:4px">💡 ${esc(l.e)}</div></div>`).join('')}</div></div>` : (g.total ? '<div class="card pad" style="margin-top:12px">🎉 Aucune erreur, bravo !</div>' : '')}
    <div class="row center" style="margin-top:20px"><button class="btn pri big" id="again">🔁 Rejouer</button><button class="btn big" id="tomenu">🏠 Menu</button></div></div>`;
  countTo($('#rscore'), s.score, 1800);
  $('#again').onclick = () => { const o = JSON.parse(JSON.stringify(g.opts)); if (s.mode === 'tournoi') o.bots = pickBots(); startGame(s.mode, o); };
  $('#tomenu').onclick = () => Screens.menu();
  if (s.won || (s.mode !== 'tournoi' && s.mode !== 'duel' && s.ok >= 10)) { sfx('fanfare'); setTimeout(() => { sfx('applause'); FX.confetti(240); setTimeout(() => FX.confetti(160, true), 900); }, 600); }
  else if (s.mode === 'tournoi' || s.mode === 'duel') sfx('defeat'); else sfx('level');
  if (levelRewards.length) setTimeout(() => sfx('level'), 1400);
  newAch.forEach((a, i) => setTimeout(() => { toast(`${a.icon} Succès : <b>${esc(a.name)}</b>`); sfx('coin'); }, 1500 + i * 900));
}
function pickBots() {
  const s = shuffle(BOTS); return s.slice(0, 5);
}
