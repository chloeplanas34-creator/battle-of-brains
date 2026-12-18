'use strict';
/* Pilote automatique de test : ?auto=tournoi|duel|surv|chrono|train  (non utilisé en jeu normal) */
(function () {
  const mode = (location.search.match(/auto=(\w+)/) || [])[1] || 'tournoi';
  const hold = (location.search.match(/hold=(\w+)/) || [])[1] || '';
  const acc = parseFloat((location.search.match(/acc=([\d.]+)/) || [])[1] || '0.7');
  if (mode.startsWith('view_')) {
    SAVE.name = 'Testeur'; SAVE.xp = 900; SAVE.coins = 420; SAVE.stats.games = 12; SAVE.stats.qAns = 200; SAVE.stats.qOk = 140; SAVE.stats.byCat = { culture: { a: 30, c: 24 }, sciences: { a: 20, c: 11 }, maths: { a: 25, c: 20 } }; SAVE.stats.tWon = 2; SAVE.stats.gold = 2; SAVE.stats.tPlayed = 5; persist();
    const v = mode.slice(5); const [fn, arg] = v.split('_'); Screens[fn](arg); return;
  }
  const log = document.createElement('pre'); log.id = 'autolog'; document.body.appendChild(log);
  const L = s => { log.textContent += s + '\n'; };
  SAVE.name = 'Testeur'; persist();
  const opts = {
    tournoi: { diff: 'normal', cats: CAT_KEYS.slice(), express: true, bots: pickBots().map(b => b.id) },
    duel: { diff: 'normal', cats: CAT_KEYS.slice(), opp: 'nova', len: 10 },
    surv: { cats: CAT_KEYS.slice() }, chrono: { cats: CAT_KEYS.slice(), secs: 25 },
    train: { cat: 'all', len: 10, d: 0, types: ['qcm', 'vf', 'rapide', 'completer', 'assoc'], timer: false },
  }[mode];
  const typesSeen = {}, qs = [];
  startGame(mode, opts);
  let done = false;
  const t = setInterval(() => {
    if (done) return;
    const ri = $('.roundintro'); if (ri) { ri.click(); return; }
    const rc = $('#rcont'); if (rc) { rc.click(); return; }
    const nx = $('#next'); if (nx) { if (hold !== 'fb') nx.click(); return; }
    if ($('#again')) {
      done = true; clearInterval(t);
      const h = SAVE.history[0];
      L('DONE mode=' + mode + ' score=' + h.score + ' rank=' + h.rank + '/' + h.of + ' ok=' + h.ok + '/' + h.total);
      L('types vus: ' + JSON.stringify(typesSeen) + ' questions=' + qs.length);
      L('xp=' + SAVE.xp + ' coins=' + SAVE.coins + ' bp=' + SAVE.bp + ' ach=' + Object.keys(SAVE.ach).join(','));
      document.body.dataset.done = '1'; return;
    }
    const g = G; if (hold === 'q' || !g || !g.cur || g.cur.done || g.paused || g.cur._acted) return;
    const cur = g.cur, q = cur.q; cur._acted = true;
    typesSeen[q.t] = (typesSeen[q.t] || 0) + 1; qs.push(q.id);
    if (Math.random() < .25) { const j = $('.joker[data-j="fifty"]:not([disabled])'); if (j) j.click(); }
    if (Math.random() < .1) { const j = $('.joker[data-j="double"]:not([disabled])'); if (j) j.click(); }
    if (Math.random() < .06) { const j = $('.joker[data-j="skip"]:not([disabled])'); if (j) { j.click(); return; } }
    const good = Math.random() < acc;
    setTimeout(() => {
      if (!g.cur || g.cur !== cur || cur.done) return;
      if (q.t === 'qcm') { let i = q.c; if (!good) { const w = [0, 1, 2, 3].filter(x => x !== q.c && !cur.hidden.has(x)); i = pick(w); } $(`.ans[data-i="${i}"]`).click(); }
      else if (q.t === 'vf') { $(`.ans[data-v="${(good ? q.c : !q.c) ? 1 : 0}"]`).click(); }
      else if (q.t === 'rapide' || q.t === 'completer') { $('#typed').value = good ? q.a[0].toUpperCase() : 'zzzz'; $('#valid').click(); }
      else if (q.t === 'assoc') {
        [0, 1, 2, 3].forEach(l => { if (cur.locked.has(l)) return; $(`[data-l="${l}"]`).click(); $(`[data-r="${good ? l : (l + 1) % 4}"]`).click(); });
        const v = $('#valid'); if (!v.disabled) v.click(); else { /* paires en conflit */ cur.pairs = { 0: 0, 1: 1, 2: 2, 3: 3 }; v.disabled = false; v.click(); }
      }
    }, 40);
  }, 70);
})();
