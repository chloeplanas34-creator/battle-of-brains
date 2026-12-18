'use strict';
/* ================= Écrans & menus ================= */
const Screens = {};
const scr = () => $('#screen');
function setTheme(t, music) { document.body.className = 'th-' + t; if (music) Audio_.music(music); }
const backBtn = (to = 'menu') => `<button class="btn sm" id="back">◀ Retour</button>`;
function topBar(title, back = 'menu') {
  return `<div class="topbar">${backBtn()}<h2>${title}</h2></div>`;
}
function wireBack(fn) { const b = $('#back'); if (b) b.onclick = () => { sfx('click'); (fn || Screens.menu)(); }; }
function ranking() { const t = leagueTable(); return t.findIndex(r => r.me) + 1; }
function profileCard(click) {
  const V = levelInfo(SAVE.xp);
  return `<div class="card profile-card" ${click ? 'style="cursor:pointer" id="pc"' : ''}>${avatarHTML(SAVE.avatar)}
    <div class="grow"><div style="font-size:20px;font-weight:800">${esc(SAVE.name)} <span class="tag" style="margin-left:6px">${esc(titleName(SAVE.avatar.title))}</span></div>
    <div class="mut sm">Niveau ${V.lvl} · ${rankName(V.lvl)} · ${fmt(V.rest)}/${fmt(V.need)} XP</div><div class="bar" style="margin-top:6px"><i style="width:${V.pct * 100}%"></i></div></div>
    <div style="text-align:right"><div style="font-weight:800" class="gold">💰 ${fmt(SAVE.coins)}</div><div class="sm mut">🧠 ${fmt(SAVE.bp)} BP · #${ranking()}</div></div></div>`;
}

Screens.menu = function () {
  if (!SAVE.name) return Screens.profile(true);
  setTheme(1, 'menu'); G = null;
  scr().innerHTML = `<div class="wrap fadein">
    <div class="logo" style="margin-top:3vh"><span class="l1">Battle of Brains</span><span class="l2">LE TOURNOI CÉRÉBRAL</span></div>
    ${profileCard(true)}
    <div class="row center" style="margin-top:26px"><button class="btn pri big pulse" id="play">▶ JOUER</button></div>
    <div class="menu-grid">
      <button class="btn" data-go="leaderboard"><span class="ico">🏅</span>Classement</button>
      <button class="btn" data-go="stats"><span class="ico">📊</span>Statistiques</button>
      <button class="btn" data-go="trophies"><span class="ico">🏆</span>Trophées & succès</button>
      <button class="btn" data-go="shop"><span class="ico">🛍️</span>Boutique</button>
      <button class="btn" data-go="history"><span class="ico">📜</span>Historique</button>
      <button class="btn" data-go="profile"><span class="ico">🎭</span>Mon profil</button>
      <button class="btn" data-go="howto"><span class="ico">❓</span>Comment jouer</button>
      <button class="btn" data-go="settings"><span class="ico">⚙️</span>Réglages</button>
    </div>
    <p class="center mut tiny" style="margin-top:26px">${BANK.length} questions · 5 types de manches · 5 modes de jeu</p></div>`;
  $('#play').onclick = () => { sfx('whoosh'); Screens.modes(); };
  $('#pc').onclick = () => Screens.profile();
  $$('[data-go]').forEach(b => b.onclick = () => { sfx('click'); Screens[b.dataset.go](); });
};

Screens.modes = function () {
  setTheme(1);
  const best = m => { const r = SAVE.records.filter(x => x.mode === m).sort((a, b) => b.score - a.score)[0]; return r ? `🏅 Record : ${fmt(r.score)} pts` : 'Pas encore joué'; };
  const M = [
    ['tournoi', '🏆', 'Tournoi classique', '6 manches aux mécaniques différentes, éliminations, mini-boss et finale face au Maître du Jeu. Deviens le champion ultime !', '#22d3ee', best('tournoi')],
    ['chrono', '⏲️', 'Défi chronométré', 'Une seule horloge, un maximum de questions. Chaque erreur te coûte 4 secondes. Pur sprint !', '#facc15', SAVE.stats.chronoBest ? '🏅 Record : ' + SAVE.stats.chronoBest + ' bonnes réponses' : 'Pas encore joué'],
    ['train', '🎒', 'Entraînement par matière', 'Choisis ta matière et ton niveau, sans pression. Les explications t\'aident à progresser.', '#34e89e', SAVE.stats.trainQ + ' questions travaillées'],
    ['duel', '⚔️', 'Duel contre l\'IA', 'Affronte un adversaire virtuel, du rival amical aux boss redoutables. Le meilleur score gagne.', '#f43f5e', SAVE.stats.duelPlayed ? SAVE.stats.duelWins + ' victoires / ' + SAVE.stats.duelPlayed + ' duels' : 'Pas encore joué'],
    ['surv', '💀', 'Mode Survie', '3 vies. Des questions de plus en plus difficiles. Combien de temps tiendras-tu ?', '#fb923c', SAVE.stats.survBest ? '🏅 Record : ' + SAVE.stats.survBest + ' bonnes réponses' : 'Pas encore joué'],
  ];
  scr().innerHTML = `<div class="wrap fadein">${topBar('Choisis ton mode de jeu')}<div class="modes">${M.map(m => `<div class="mode" data-m="${m[0]}" style="--mc:${m[4]}"><div class="mi">${m[1]}</div><h3>${m[2]}</h3><p>${m[3]}</p><div class="best">${m[5]}</div></div>`).join('')}</div></div>`;
  wireBack(); $$('.mode').forEach(c => c.onclick = () => { sfx('click'); Screens.prep(c.dataset.m); });
};

/* ---------- Préparation ---------- */
const catChips = sel => `<div class="row">${CAT_KEYS.map(k => `<span class="chip ${sel.includes(k) ? 'on' : ''}" data-cat="${k}">${CATS[k].icon} ${CATS[k].name}</span>`).join('')}</div>`;
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
Screens.prep = function (mode) {
  const P = { diff: 'normal', express: false, cats: CAT_KEYS.slice(), bots: pickBots().map(b => b.id), opp: 'lea', len: 10, secs: 90, cat: 'all', d: 0, types: ['qcm', 'vf', 'rapide', 'completer', 'assoc'], timer: false };
  if (mode === 'train') P.len = 10;
  const theme = { tournoi: 1, duel: 'duel', surv: 'surv', chrono: 'chrono', train: 'train' }[mode]; setTheme(theme);
  const titles = { tournoi: '🏆 Préparation du tournoi', duel: '⚔️ Duel contre l\'IA', surv: '💀 Mode Survie', chrono: '⏲️ Défi chronométré', train: '🎒 Entraînement' };
  function draw() {
    let h = '';
    if (mode === 'tournoi' || mode === 'duel') {
      h += `<div class="sect"><h3>Difficulté</h3><div class="row">${Object.entries(DIFFS).map(([k, d]) => `<span class="chip ${P.diff === k ? 'on' : ''}" data-diff="${k}" title="${d.desc}">${d.name}</span>`).join('')}</div><div class="mut sm" style="margin-top:6px">${DIFFS[P.diff].desc} · Récompenses ×${DIFFS[P.diff].xp}</div></div>`;
    }
    if (mode === 'tournoi') {
      h += `<div class="sect"><h3>Format</h3><div class="row"><span class="chip ${!P.express ? 'on' : ''}" data-ex="0">Complet · ~46 questions</span><span class="chip ${P.express ? 'on' : ''}" data-ex="1">Express · ~28 questions</span></div></div>`;
      h += `<div class="sect"><h3>Tes 5 adversaires <button class="btn sm" id="reroll" style="margin-left:8px">🔀 Tirer d'autres</button></h3><div class="opp-grid">${P.bots.map(id => { const b = botById(id); return `<div class="card opp">${avatarHTML(Object.assign({ frame: 'none' }, b.av), 's')}<div><b>${b.name}</b><span class="stars">${stars(b.stars)}</span><span class="mut tiny">${b.tag}</span></div></div>`; }).join('')}</div>
        <div class="mut sm" style="margin-top:8px">+ 👹 Boss de la manche 5 : <b>Professeur Enigma</b> · Boss final : <b>Le Maître du Jeu</b></div></div>`;
      h += `<div class="sect"><h3>Catégories (hors manche Énigmes & Logique)</h3>${catChips(P.cats)}<div class="mut sm" style="margin-top:6px"><span class="chip" id="allc" style="padding:2px 10px">Tout</span> <span class="chip" id="noc" style="padding:2px 10px">Rien</span></div></div>`;
      h += `<div class="sect"><h3>Les 6 manches</h3><div class="row" style="gap:8px">${tournamentRounds(P).map(r => `<div class="card pad" style="flex:1;min-width:150px;padding:10px"><div style="font-size:24px">${r.icon}</div><b class="sm">${r.n}. ${r.name}</b><div class="mut tiny">${r.slots.length} questions${r.elim ? ' · ❌ élimination' : ''}${r.boss ? ' · 👹 boss' : ''}</div></div>`).join('')}</div></div>`;
      h += `<div class="sect"><h3>Jokers de départ</h3><div class="row">${['fifty', 'time', 'double', 'skip', 'shield'].map(k => `<span class="chip" style="cursor:default" title="${esc(JOKER_DEF[k].desc)}">${JOKER_DEF[k].icon} ${JOKER_DEF[k].name} ×${jokerSet('tournoi')[k]}</span>`).join('')}</div></div>`;
    }
    if (mode === 'duel') {
      h += `<div class="sect"><h3>Choisis ton adversaire</h3><div class="opp-grid">${BOTS.concat(BOSSES).map(b => { const lock = b.secret && !(SAVE.stats.bossWins.maitre > 0); return `<div class="card opp pick ${P.opp === b.id ? 'on' : ''} ${lock ? 'lock' : ''}" data-opp="${b.id}" style="aspect-ratio:auto;display:flex;justify-content:flex-start;font-size:inherit">${avatarHTML(Object.assign({ frame: 'none' }, b.av), 's')}<div style="text-align:left"><b>${lock ? '???' : b.name}</b><span class="stars">${stars(b.stars)}</span><span class="mut tiny">${lock ? 'Bats le Maître du Jeu pour le débloquer' : b.tag}</span></div></div>`; }).join('')}</div></div>`;
      h += `<div class="sect"><h3>Longueur</h3><div class="row">${[10, 15].map(n => `<span class="chip ${P.len === n ? 'on' : ''}" data-len="${n}">${n} questions</span>`).join('')}</div></div>`;
      h += `<div class="sect"><h3>Catégories</h3>${catChips(P.cats)}</div>`;
    }
    if (mode === 'surv') {
      h += `<div class="sect card pad"><b>Règles :</b> 3 vies · une erreur ou un temps écoulé = une vie perdue · la difficulté monte toutes les quelques questions et le temps se réduit. Jokers : 3× 50/50, 2× +10 s, 2× Passer, 1× 🛡️ Bouclier.</div>`;
      h += `<div class="sect"><h3>Catégories</h3>${catChips(P.cats)}</div>`;
    }
    if (mode === 'chrono') {
      h += `<div class="sect"><h3>Durée</h3><div class="row">${[60, 90, 120, 180].map(n => `<span class="chip ${P.secs === n ? 'on' : ''}" data-secs="${n}">${n} s</span>`).join('')}</div></div>`;
      h += `<div class="sect card pad"><b>Règles :</b> QCM et Vrai/Faux enchaînés · bonne réponse = points × série · erreur = −4 s · jokers : 2× 50/50, 2× +5 s, 3× Passer.</div>`;
      h += `<div class="sect"><h3>Catégories</h3>${catChips(P.cats)}</div>`;
    }
    if (mode === 'train') {
      h += `<div class="sect"><h3>Matière</h3><div class="row"><span class="chip ${P.cat === 'all' ? 'on' : ''}" data-tcat="all">🎲 Toutes</span>${CAT_KEYS.map(k => `<span class="chip ${P.cat === k ? 'on' : ''}" data-tcat="${k}">${CATS[k].icon} ${CATS[k].name}</span>`).join('')}</div></div>`;
      h += `<div class="sect"><h3>Nombre de questions</h3><div class="row">${[10, 20, 30].map(n => `<span class="chip ${P.len === n ? 'on' : ''}" data-len="${n}">${n}</span>`).join('')}</div></div>`;
      h += `<div class="sect"><h3>Difficulté</h3><div class="row">${[[0, 'Mixte'], [1, '★ Ado'], [2, '★★ Adulte'], [3, '★★★ Expert']].map(([n, l]) => `<span class="chip ${P.d === n ? 'on' : ''}" data-d="${n}">${l}</span>`).join('')}</div></div>`;
      h += `<div class="sect"><h3>Types de questions</h3><div class="row">${Object.keys(TYPES).map(t => `<span class="chip ${P.types.includes(t) ? 'on' : ''}" data-type="${t}">${TYPES[t]}</span>`).join('')}</div></div>`;
      h += `<div class="sect"><h3>Options</h3><div class="row"><span class="chip ${P.timer ? 'on' : ''}" data-timer="1">⏱ Chronomètre détendu (temps ×2)</span></div><div class="mut sm" style="margin-top:6px">Jokers illimités. XP réduite de moitié en entraînement.</div></div>`;
    }
    scr().innerHTML = `<div class="wrap fadein narrow" style="max-width:900px">${topBar(titles[mode])}<div id="pbody">${h}</div>
      <div class="row center" style="margin-top:26px"><button class="btn pri big pulse" id="launch">🚀 ${mode === 'tournoi' ? 'Lancer le tournoi' : 'C\'est parti !'}</button></div></div>`;
    wireBack(Screens.modes);
    const rd = () => { sfx('click'); draw(); };
    $$('[data-diff]').forEach(c => c.onclick = () => { P.diff = c.dataset.diff; rd(); });
    $$('[data-ex]').forEach(c => c.onclick = () => { P.express = c.dataset.ex === '1'; rd(); });
    $$('[data-cat]').forEach(c => c.onclick = () => { const k = c.dataset.cat; P.cats = P.cats.includes(k) ? P.cats.filter(x => x !== k) : [...P.cats, k]; rd(); });
    $$('[data-opp]').forEach(c => c.onclick = () => { if (c.classList.contains('lock')) return toast('🔒 Bats d\'abord le Maître du Jeu !', 2000); P.opp = c.dataset.opp; rd(); });
    $$('[data-len]').forEach(c => c.onclick = () => { P.len = +c.dataset.len; rd(); });
    $$('[data-secs]').forEach(c => c.onclick = () => { P.secs = +c.dataset.secs; rd(); });
    $$('[data-tcat]').forEach(c => c.onclick = () => { P.cat = c.dataset.tcat; rd(); });
    $$('[data-d]').forEach(c => c.onclick = () => { P.d = +c.dataset.d; rd(); });
    $$('[data-type]').forEach(c => c.onclick = () => { const t = c.dataset.type; if (P.types.includes(t) && P.types.length === 1) return; P.types = P.types.includes(t) ? P.types.filter(x => x !== t) : [...P.types, t]; rd(); });
    $$('[data-timer]').forEach(c => c.onclick = () => { P.timer = !P.timer; rd(); });
    const rr = $('#reroll'); if (rr) rr.onclick = () => { P.bots = pickBots().map(b => b.id); rd(); };
    const ac = $('#allc'); if (ac) ac.onclick = () => { P.cats = CAT_KEYS.slice(); rd(); }; const nc = $('#noc'); if (nc) nc.onclick = () => { P.cats = []; rd(); };
    $('#launch').onclick = () => {
      if (!P.cats.length && mode !== 'train') { toast('Choisis au moins une catégorie', 2000); return; }
      sfx('whoosh');
      const o = { diff: P.diff, cats: P.cats.slice(), express: P.express, bots: P.bots, opp: P.opp, len: P.len, secs: P.secs, cat: P.cat, d: P.d, types: P.types, timer: P.timer };
      startGame(mode, o);
    };
  }
  draw();
};

/* ---------- Profil ---------- */
Screens.profile = function (first) {
  setTheme(1, 'menu');
  const A = JSON.parse(JSON.stringify(SAVE.avatar)); let name = SAVE.name || ''; let tab = 'avatar';
  function draw() {
    const kinds = { avatar: 'Avatar', color: 'Couleur', frame: 'Cadre', title: 'Titre' };
    const its = ITEMS.filter(i => i.kind === tab);
    const sel = it => tab === 'avatar' ? A.emoji === it.emoji : tab === 'color' ? A.color === it.idx : tab === 'frame' ? A.frame === it.fr : A.title === it.ti;
    let grid;
    if (tab === 'title') grid = `<div class="row">${its.map(it => { const u = isUnlocked(it); return `<span class="chip ${sel(it) ? 'on' : ''}" data-it="${it.id}" style="${u ? '' : 'opacity:.4'}">${u ? '' : '🔒 '}${it.name}</span>`; }).join('')}</div>`;
    else if (tab === 'color') grid = `<div class="row">${its.map(it => { const u = isUnlocked(it); return `<div class="swatch ${sel(it) ? 'on' : ''} ${u ? '' : 'lock'}" data-it="${it.id}" style="background:linear-gradient(135deg,${it.grad[0]},${it.grad[1]})" title="${u ? '' : lockLabel(it)}"></div>`; }).join('')}</div>`;
    else grid = `<div class="pick-grid">${its.map(it => { const u = isUnlocked(it); return `<div class="pick ${sel(it) ? 'on' : ''} ${u ? '' : 'lock'}" data-it="${it.id}">${tab === 'avatar' ? it.emoji : `<span class="sm">${it.name.replace('Cadre ', '')}</span>`}${u ? '' : `<small>${lockLabel(it)}</small>`}</div>`; }).join('')}</div>`;
    scr().innerHTML = `<div class="narrow fadein">${first ? '<div class="logo" style="margin:3vh 0"><span class="l1">Battle of Brains</span><span class="l2">LE TOURNOI CÉRÉBRAL</span></div>' : top('🎭 Mon profil')}
      <div class="card pad center" style="flex-direction:column;display:flex;gap:12px;align-items:center">
        <div id="prev">${avatarHTML(A, 'l')}</div>
        <div style="width:100%;max-width:360px"><label class="mut sm">Ton pseudo</label><input class="input" id="pseudo" maxlength="14" value="${esc(name)}" placeholder="Ex : BrainMaster" autocomplete="off" style="text-align:center"></div>
        <div class="tag">${esc(titleName(A.title))}</div></div>
      <div class="tabs" style="margin-top:16px">${Object.entries(kinds).map(([k, l]) => `<span class="chip ${tab === k ? 'on' : ''}" data-tab="${k}">${l}</span>`).join('')}</div>
      <div class="card pad">${grid}<div class="mut sm" style="margin-top:10px">Les objets verrouillés se débloquent avec le niveau, les succès ou la boutique 🛍️.</div></div>
      <div class="row center" style="margin-top:20px"><button class="btn pri big" id="save">${first ? '⚔️ Entrer dans l\'arène' : '💾 Enregistrer'}</button></div></div>`;
    if (!first) wireBack();
    $('#pseudo').oninput = e => { name = e.target.value; };
    $$('[data-tab]').forEach(c => c.onclick = () => { sfx('click'); tab = c.dataset.tab; draw(); });
    $$('[data-it]').forEach(c => c.onclick = () => {
      const it = itemById(c.dataset.it);
      if (!isUnlocked(it)) { toast(`🔒 ${it.name} : ${it.ach ? 'à débloquer via un succès' : (it.lvl ? 'niveau ' + it.lvl : '') + (it.cost ? ' ou ' + it.cost + '💰 en boutique' : '')}`, 2600); return; }
      sfx('select'); if (tab === 'avatar') A.emoji = it.emoji; else if (tab === 'color') A.color = it.idx; else if (tab === 'frame') A.frame = it.fr; else A.title = it.ti; draw();
    });
    $('#save').onclick = () => {
      const n = name.trim(); if (n.length < 2) { toast('Choisis un pseudo (2 caractères minimum)', 2200); $('#pseudo').focus(); return; }
      SAVE.name = n; SAVE.avatar = A; persist(); sfx('level'); Screens.menu();
    };
    if (first && !name) setTimeout(() => $('#pseudo') && $('#pseudo').focus(), 100);
  }
  draw();
};

/* ---------- Classement ---------- */
Screens.leaderboard = function (tab = 'ligue') {
  setTheme(1);
  let body = '';
  if (tab === 'ligue') {
    const t = leagueTable();
    body = `<div class="card pad"><p class="mut sm" style="margin-top:0">La <b>Ligue des Cerveaux</b> : ton score de Brain Points (BP) évolue à chaque tournoi et duel. Grimpe pour dépasser les adversaires !</p>
    <table><thead><tr><th>#</th><th>Joueur</th><th>Brain Points</th></tr></thead><tbody>${t.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</td><td>${r.emoji} ${esc(r.name)}${r.bot ? ' <span class="tag">IA</span>' : ''}</td><td>${fmt(r.bp)}</td></tr>`).join('')}</tbody></table></div>`;
  } else {
    const m = { tournoi: '🏆 Tournoi', chrono: '⏲️ Chrono', duel: '⚔️ Duel', surv: '💀 Survie' }[tab];
    const rows = SAVE.records.filter(r => r.mode === tab).sort((a, b) => b.score - a.score).slice(0, 10);
    body = `<div class="card pad"><h3>${m} — tes meilleurs scores</h3>${rows.length ? `<table><thead><tr><th>#</th><th>Score</th><th>Bonnes rép.</th><th>Détail</th><th>Date</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td><b>${fmt(r.score)}</b></td><td>${r.ok}</td><td>${r.mode === 'tournoi' || r.mode === 'duel' ? 'Rang ' + r.rank + ' · ' + DIFFS[r.diff || 'normal'].name : ''}</td><td>${new Date(r.date).toLocaleDateString('fr-FR')}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">Aucun score pour l\'instant — à toi de jouer !</p>'}</div>`;
  }
  scr().innerHTML = `<div class="wrap fadein narrow">${topBar('🏅 Classements')}<div class="tabs">${[['ligue', '🧠 Ligue des Cerveaux'], ['tournoi', '🏆 Tournoi'], ['chrono', '⏲️ Chrono'], ['duel', '⚔️ Duel'], ['surv', '💀 Survie']].map(([k, l]) => `<span class="chip ${tab === k ? 'on' : ''}" data-t="${k}">${l}</span>`).join('')}</div>${body}</div>`;
  wireBack(); $$('[data-t]').forEach(c => c.onclick = () => { sfx('click'); Screens.leaderboard(c.dataset.t); });
};

/* ---------- Statistiques ---------- */
Screens.stats = function () {
  setTheme(1); const S = SAVE.stats, pct = (c, a) => a ? Math.round(c / a * 100) : 0;
  const bar = (label, c, a, col) => `<div class="cbar"><span>${label}</span><div class="bar"><i style="width:${pct(c, a)}%;${col ? 'background:' + col : ''}"></i></div><span class="mut sm">${pct(c, a)}% (${c}/${a})</span></div>`;
  const seenBy = k => BANK.filter(q => q.cat === k && SAVE.seen[q.id]).length, totBy = k => BANK.filter(q => q.cat === k).length;
  scr().innerHTML = `<div class="wrap fadein narrow">${topBar('📊 Statistiques détaillées')}
    <div class="kpis">
      <div class="card kpi"><b>${S.games}</b><span>Parties jouées</span></div>
      <div class="card kpi"><b>${S.tWon}/${S.tPlayed}</b><span>Tournois gagnés</span></div>
      <div class="card kpi"><b>${pct(S.qOk, S.qAns)}%</b><span>Réussite globale</span></div>
      <div class="card kpi"><b>${S.qOk}</b><span>Bonnes réponses</span></div>
      <div class="card kpi"><b>${S.bestStreak}</b><span>Meilleure série</span></div>
      <div class="card kpi"><b>${S.qAns ? (S.ansTime / S.qAns).toFixed(1) + 's' : '–'}</b><span>Temps moyen</span></div>
      <div class="card kpi"><b>${S.fastest < 99 ? S.fastest.toFixed(1) + 's' : '–'}</b><span>Réponse la + rapide</span></div>
      <div class="card kpi"><b>${fmt(S.totalScore)}</b><span>Points cumulés</span></div>
      <div class="card kpi"><b>${S.jokers}</b><span>Jokers utilisés</span></div>
      <div class="card kpi"><b>${Math.round(S.playMs / 60000)} min</b><span>Temps de jeu</span></div>
    </div>
    <div class="card pad sect"><h3>Réussite par catégorie</h3>${CAT_KEYS.map(k => { const b = S.byCat[k] || { a: 0, c: 0 }; return bar(CATS[k].icon + ' ' + CATS[k].name, b.c, b.a); }).join('')}</div>
    <div class="card pad sect"><h3>Réussite par type de question</h3>${Object.keys(TYPES).map(t => { const b = S.byType[t] || { a: 0, c: 0 }; return bar(TYPES[t], b.c, b.a, 'linear-gradient(90deg,#ffc83d,#ff2e93)'); }).join('')}</div>
    <div class="card pad sect"><h3>Réussite par difficulté</h3>${[1, 2, 3].map(d => { const b = S.byDiff[d] || { a: 0, c: 0 }; return bar(['★ Ado', '★★ Adulte', '★★★ Expert'][d - 1], b.c, b.a, 'linear-gradient(90deg,#34e89e,#22d3ee)'); }).join('')}</div>
    <div class="card pad sect"><h3>Questions rencontrées (${Object.keys(SAVE.seen).length}/${BANK.length})</h3>${CAT_KEYS.map(k => bar(CATS[k].icon + ' ' + CATS[k].name, seenBy(k), totBy(k), 'linear-gradient(90deg,#a78bfa,#22d3ee)')).join('')}</div>
    <div class="card pad sect"><h3>Par mode</h3><table><tbody>
      <tr><td>🏆 Tournois</td><td>${S.tWon} victoires · 🥇 ${S.gold} 🥈 ${S.silver} 🥉 ${S.bronze}</td></tr>
      <tr><td>⚔️ Duels</td><td>${S.duelWins} victoires / ${S.duelPlayed}</td></tr>
      <tr><td>💀 Survie</td><td>Record : ${S.survBest} bonnes réponses (${fmt(S.survBestScore)} pts)</td></tr>
      <tr><td>⏲️ Chrono</td><td>Record : ${S.chronoBest} bonnes réponses (${fmt(S.chronoBestScore)} pts)</td></tr>
      <tr><td>🎒 Entraînement</td><td>${S.trainQ} questions</td></tr>
      <tr><td>💯 Manches parfaites</td><td>${S.perfectRounds}</td></tr></tbody></table></div></div>`;
  wireBack();
};

/* ---------- Trophées ---------- */
Screens.trophies = function () {
  setTheme(1); const S = SAVE.stats, n = ACHS.filter(a => SAVE.ach[a.id]).length;
  const sorted = ACHS.slice().sort((a, b) => (!!SAVE.ach[b.id]) - (!!SAVE.ach[a.id]));
  scr().innerHTML = `<div class="wrap fadein">${topBar('🏆 Trophées & succès')}
    <div class="trophy-grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
      <div class="card cup"><div class="ci">🥇</div><b>${S.gold}</b><div class="mut sm">Tournois gagnés</div></div>
      <div class="card cup"><div class="ci">🥈</div><b>${S.silver}</b><div class="mut sm">2ᵉ places</div></div>
      <div class="card cup"><div class="ci">🥉</div><b>${S.bronze}</b><div class="mut sm">3ᵉ places</div></div>
      <div class="card cup"><div class="ci">🎩</div><b>${S.bossWins.enigma || 0}</b><div class="mut sm">Prof. Enigma battu</div></div>
      <div class="card cup"><div class="ci">👁️</div><b>${S.bossWins.maitre || 0}</b><div class="mut sm">Maître du Jeu battu</div></div>
      <div class="card cup"><div class="ci">🗿</div><b>${S.bossWins.titan || 0}</b><div class="mut sm">TITAN battu</div></div></div>
    <div class="sect"><h3>Succès · ${n}/${ACHS.length}</h3><div class="bar" style="margin-bottom:12px"><i style="width:${n / ACHS.length * 100}%"></i></div>
    <div class="trophy-grid">${sorted.map(a => `<div class="card ach ${SAVE.ach[a.id] ? '' : 'lock'}"><div class="ai">${a.icon}</div><div><b>${esc(a.name)}</b><div class="mut sm">${esc(a.desc)}</div><div class="tiny gold">${SAVE.ach[a.id] ? '✔ Obtenu le ' + new Date(SAVE.ach[a.id]).toLocaleDateString('fr-FR') : '+' + a.coins + ' 💰'}</div></div></div>`).join('')}</div></div></div>`;
  wireBack();
};

/* ---------- Historique ---------- */
Screens.history = function () {
  setTheme(1); const mn = { tournoi: '🏆 Tournoi', duel: '⚔️ Duel', surv: '💀 Survie', chrono: '⏲️ Chrono', train: '🎒 Entraînement' };
  scr().innerHTML = `<div class="wrap fadein narrow">${topBar('📜 Historique des parties')}<div class="card pad">${SAVE.history.length ? `<table><thead><tr><th>Date</th><th>Mode</th><th>Score</th><th>Résultat</th><th>Réussite</th><th>Durée</th></tr></thead><tbody>${SAVE.history.map(h => `<tr><td>${new Date(h.date).toLocaleDateString('fr-FR')} ${new Date(h.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</td><td>${mn[h.mode]}${h.mode === 'duel' && botById(h.opp) ? ' vs ' + botById(h.opp).name : ''}${h.mode === 'train' ? ' · ' + (h.cat === 'all' || !h.cat ? 'Toutes' : CATS[h.cat].name) : ''}</td><td><b>${fmt(h.score)}</b></td><td>${h.mode === 'tournoi' ? h.rank + 'ᵉ/' + h.of : h.mode === 'duel' ? (h.rank === 1 ? '✔ Victoire' : '✘ Défaite') : h.ok + ' ✔'}</td><td>${h.total ? Math.round(h.ok / h.total * 100) + '%' : '–'}</td><td>${Math.floor(h.dur / 60)}m${String(h.dur % 60).padStart(2, '0')}</td></tr>`).join('')}</tbody></table>` : '<p class="mut">Aucune partie pour l\'instant.</p>'}</div></div>`;
  wireBack();
};

/* ---------- Boutique ---------- */
Screens.shop = function (tab = 'avatar') {
  setTheme(4); const V = levelInfo(SAVE.xp);
  const kinds = { avatar: 'Avatars', color: 'Couleurs', frame: 'Cadres', title: 'Titres' };
  const its = ITEMS.filter(i => i.kind === tab);
  scr().innerHTML = `<div class="wrap fadein narrow">${topBar('🛍️ Boutique & récompenses')}
    <div class="row between" style="margin-bottom:12px"><div class="gold" style="font-size:22px;font-weight:800">💰 ${fmt(SAVE.coins)} pièces</div><div class="mut sm">Niveau ${V.lvl} — gagne des pièces en jouant !</div></div>
    <div class="tabs">${Object.entries(kinds).map(([k, l]) => `<span class="chip ${tab === k ? 'on' : ''}" data-tab="${k}">${l}</span>`).join('')}</div>
    <div class="trophy-grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${its.map(it => {
    const u = isUnlocked(it), canBuy = !u && it.cost;
    const vis = tab === 'avatar' ? `<div style="font-size:42px">${it.emoji}</div>` : tab === 'color' ? `<div class="swatch" style="width:48px;height:48px;margin:auto;background:linear-gradient(135deg,${it.grad[0]},${it.grad[1]})"></div>` : tab === 'frame' ? avatarHTML({ emoji: SAVE.avatar.emoji, color: SAVE.avatar.color, frame: it.fr }, '', 'style="margin:auto"').replace('class="avatar', 'class="avatar') : `<div class="tag" style="margin:8px auto">${it.name}</div>`;
    return `<div class="card pad center" style="text-align:center;${u ? '' : 'opacity:.92'}">${vis}<div class="sm" style="margin:6px 0">${it.name}</div>${u ? '<div class="tiny" style="color:var(--ok)">✔ Débloqué</div>' : canBuy ? `<button class="btn sm pri" data-buy="${it.id}" ${SAVE.coins < it.cost ? 'disabled' : ''}>${it.cost} 💰</button>${it.lvl ? `<div class="tiny mut">ou niveau ${it.lvl}</div>` : ''}` : `<div class="tiny mut">${it.ach ? '🏆 Succès : ' + (ACHS.find(a => a.id === it.ach) || { name: '' }).name : 'Niveau ' + it.lvl}</div>`}</div>`;
  }).join('')}</div>
    <div class="card pad sect"><h3>Récompenses par niveau</h3><div class="mut sm">${[3, 4, 5, 6, 7, 8, 10, 12, 14, 16, 20, 25].map(l => `Niv. ${l} : ${ITEMS.filter(i => i.lvl === l).map(i => i.emoji || i.name).join(' ')}`).join(' · ')}<br>Chaque niveau rapporte aussi des pièces bonus.</div></div></div>`;
  wireBack();
  $$('[data-tab]').forEach(c => c.onclick = () => { sfx('click'); Screens.shop(c.dataset.tab); });
  $$('[data-buy]').forEach(b => b.onclick = () => {
    const it = itemById(b.dataset.buy); if (SAVE.coins < it.cost) return;
    SAVE.coins -= it.cost; SAVE.owned.push(it.id); SAVE.stats.bought++; const na = checkAchs(null); persist(); sfx('coin');
    toast(`🎉 ${it.name} acheté !`); na.forEach(a => toast(`${a.icon} Succès : <b>${esc(a.name)}</b>`)); persist(); Screens.shop(tab);
  });
};

/* ---------- Réglages ---------- */
Screens.settings = function () {
  setTheme(1); const s = SAVE.settings;
  scr().innerHTML = `<div class="wrap fadein narrow" style="max-width:640px">${topBar('⚙️ Réglages')}<div class="card pad">
    <div class="row between" style="margin:10px 0"><span>🔊 Effets sonores</span><button class="sw ${s.sound ? 'on' : ''}" data-sw="sound"></button></div>
    <div class="row between" style="margin:10px 0"><span>🎵 Musique d'ambiance</span><button class="sw ${s.music ? 'on' : ''}" data-sw="music"></button></div>
    <div class="row between" style="margin:10px 0"><span>🔉 Volume</span><input type="range" min="0" max="1" step=".05" value="${s.vol}" id="vol"></div>
    <div class="row between" style="margin:10px 0"><span>🐢 Réduire les animations</span><button class="sw ${s.reduce ? 'on' : ''}" data-sw="reduce"></button></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><div class="row between"><div><b>Réinitialiser la progression</b><div class="mut sm">Efface profil, niveaux, succès et historique.</div></div><button class="btn danger sm" id="reset">Réinitialiser</button></div></div></div>`;
  wireBack();
  $$('[data-sw]').forEach(b => b.onclick = () => { const k = b.dataset.sw; s[k] = !s[k]; b.classList.toggle('on', s[k]); document.body.classList.toggle('reduce', s.reduce); persist(); if (s[k]) sfx('click'); });
  $('#vol').oninput = e => { s.vol = +e.target.value; Audio_.setVol(); persist(); sfx('click'); };
  $('#reset').onclick = async () => { if (await askConfirm('Tout effacer ? Cette action est définitive.', 'Tout effacer', 'Annuler')) { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } SAVE = defaultSave(); persist(); Screens.menu(); } };
};

Screens.howto = function () {
  setTheme(1);
  scr().innerHTML = `<div class="wrap fadein narrow">${topBar('❓ Comment jouer')}<div class="card pad help"><ul>
    <li><b>🏆 Tournoi classique</b> : 6 manches (QCM, Vrai/Faux, réponses saisies, à compléter & associations, énigmes avec mini-boss, grande finale). Le dernier est éliminé à la fin des manches 2, 4 et 5. Termine premier pour devenir champion !</li>
    <li><b>Points</b> : base selon la difficulté (★ à ★★★) + bonus de rapidité. Les <b>séries</b> de bonnes réponses multiplient tes points (×1,25 dès 3, ×1,5 dès 5, ×2 dès 8, ×2,5 dès 12). Une manche parfaite rapporte un gros bonus.</li>
    <li><b>Jokers</b> : 🎯 50/50 (retire 2 mauvaises réponses ou donne un indice), ⏱️ +10 s, ✖️2 (points doublés), ⏭️ Passer, 🛡️ Bouclier (te sauve d'une élimination ou d'une vie perdue).</li>
    <li><b>Saisie</b> : accents, majuscules et petites fautes de frappe sont tolérés.</li>
    <li><b>Clavier</b> : touches 1-4 ou A-D pour les QCM, V / F pour Vrai/Faux, Entrée pour valider/continuer, Échap pour la pause.</li>
    <li><b>Progression</b> : gagne de l'XP pour monter de niveau, des pièces pour la boutique, des Brain Points pour grimper dans la Ligue, et débloque trophées et succès.</li>
    <li><b>Apprendre</b> : après chaque réponse, une explication te donne l'info clé. À la fin de la partie, retrouve la liste de tes erreurs à revoir.</li>
    <li>Les questions ne reviennent qu'une fois toute la bibliothèque (${BANK.length} questions) parcourue ou presque.</li></ul></div></div>`;
  wireBack();
};
