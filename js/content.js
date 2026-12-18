'use strict';
/* ================= Contenu : avatars, boutique, adversaires, succès ================= */
const COLORS = [
  ['#6366f1', '#22d3ee'], ['#ec4899', '#f97316'], ['#10b981', '#84cc16'], ['#8b5cf6', '#ec4899'], ['#0ea5e9', '#6366f1'], ['#f59e0b', '#ef4444'],
  ['#14b8a6', '#3b82f6'], ['#f43f5e', '#a855f7'], ['#64748b', '#0f172a'], ['#facc15', '#f97316'], ['#22d3ee', '#a3e635'], ['#ff2e93', '#ffc83d'],
];
/* kind: avatar | color | frame | title ; lvl = débloqué au niveau ; cost = achetable ; ach = débloqué par succès */
const ITEMS = [];
(function () {
  const A = (emoji, o) => ITEMS.push(Object.assign({ id: 'av:' + emoji, kind: 'avatar', emoji, name: 'Avatar ' + emoji }, o));
  ['🧠', '🦊', '🐱', '🐼', '🦁', '🐸', '🤖', '👾', '🎓', '🦉', '😎', '🧙'].forEach(e => A(e, { lvl: 1 }));
  [['🐲', 3], ['🦄', 4], ['👽', 5], ['🥷', 6], ['🧛', 7], ['🦸', 8], ['🧞', 10], ['🐺', 12], ['🦅', 14], ['🐉', 16], ['👑', 20], ['🌟', 25]].forEach(([e, l]) => A(e, { lvl: l }));
  [['🚀', 150], ['🎩', 200], ['🐙', 180], ['🦖', 250], ['🧑‍🚀', 300], ['🤺', 350], ['🏴‍☠️', 400], ['🧪', 220], ['🎸', 260], ['💎', 800]].forEach(([e, c]) => A(e, { cost: c }));
  COLORS.forEach((c, i) => ITEMS.push({ id: 'co:' + i, kind: 'color', idx: i, name: 'Couleur ' + (i + 1), grad: c, lvl: i < 6 ? 1 : 0, cost: i < 6 ? 0 : 80 + (i - 6) * 40 }));
  const F = (id, name, o) => ITEMS.push(Object.assign({ id: 'fr:' + id, kind: 'frame', fr: id, name }, o));
  F('none', 'Aucun cadre', { lvl: 1 }); F('neon', 'Cadre Néon', { lvl: 2 }); F('gold', 'Cadre Or', { lvl: 6 });
  F('fire', 'Cadre Flammes', { cost: 300 }); F('glitch', 'Cadre Glitch', { cost: 500 }); F('rainbow', 'Cadre Arc-en-ciel', { cost: 600 }); F('diamond', 'Cadre Diamant', { cost: 1000 });
  const T = (id, name, o) => ITEMS.push(Object.assign({ id: 'ti:' + id, kind: 'title', ti: id, name }, o));
  T('novice', 'Novice', { lvl: 1 }); T('curieux', 'Curieux', { lvl: 2 }); T('erudit', 'Érudit', { lvl: 5 }); T('stratege', 'Stratège', { lvl: 8 });
  T('genie', 'Génie', { lvl: 12 }); T('legende', 'Légende', { lvl: 20 });
  T('champion', 'Champion', { ach: 'first_win' }); T('maitre', 'Maître du Quiz', { ach: 'wins5' }); T('boss', 'Briseur de Boss', { ach: 'boss2' });
  T('eclair', 'Éclair', { ach: 'speed' }); T('increvable', 'Increvable', { ach: 'surv15' }); T('encyclo', 'Encyclopédie vivante', { ach: 'ans2000' });
})();
const itemById = id => ITEMS.find(i => i.id === id);
function isUnlocked(it) {
  if (SAVE.owned.includes(it.id)) return true;
  if (it.lvl && levelInfo(SAVE.xp).lvl >= it.lvl) return true;
  if (it.ach && SAVE.ach[it.ach]) return true;
  return false;
}
function lockLabel(it) {
  if (it.ach) return '🏆';
  if (it.cost && it.lvl) return it.cost + '💰';
  if (it.cost) return it.cost + '💰';
  if (it.lvl) return 'Niv.' + it.lvl;
  return '🔒';
}
function titleName(id) { const t = ITEMS.find(i => i.ti === id); return t ? t.name : 'Novice'; }
const RANK_NAMES = ['Novice', 'Apprenti', 'Curieux', 'Challenger', 'Érudit', 'Stratège', 'Expert', 'Génie', 'Maître', 'Légende'];
function rankName(lvl) { return RANK_NAMES[Math.min(RANK_NAMES.length - 1, Math.floor((lvl - 1) / 3))]; }

/* ---- Adversaires virtuels ---- */
const BOTS = [
  { id: 'lea', name: 'Léa', tag: 'La Sprinteuse', av: { emoji: '🦊', color: 1 }, skill: .52, speed: .36, strong: ['culture', 'geographie'], weak: ['maths', 'logique'], stars: 1, line: 'Plus vite que son ombre, mais parfois trop vite…' },
  { id: 'hugo', name: 'Hugo', tag: 'Le Parieur', av: { emoji: '🎲', color: 5 }, skill: .56, speed: .5, strong: ['culture'], weak: ['sciences', 'francais'], stars: 1, wild: .2, line: 'Il tente tout. Parfois ça passe.' },
  { id: 'camille', name: 'Camille', tag: 'La Globe-trotteuse', av: { emoji: '🧭', color: 6 }, skill: .62, speed: .55, strong: ['geographie', 'histoire'], weak: ['techno'], stars: 2, line: 'Elle connaît toutes les capitales. Et les fuseaux horaires.' },
  { id: 'max', name: 'Maxime', tag: 'Le Métronome', av: { emoji: '⏱️', color: 4 }, skill: .66, speed: .5, strong: [], weak: [], stars: 2, line: 'Régulier, constant, sans faille apparente.' },
  { id: 'ines', name: 'Inès', tag: 'La Bibliothèque', av: { emoji: '📚', color: 3 }, skill: .72, speed: .72, strong: ['histoire', 'francais', 'culture'], weak: ['techno'], stars: 3, line: 'Lente à répondre, rarement à côté.' },
  { id: 'karim', name: 'Karim', tag: 'Le Geek', av: { emoji: '🎮', color: 2 }, skill: .74, speed: .4, strong: ['techno', 'sciences', 'logique'], weak: ['francais', 'histoire'], stars: 3, line: 'Il a déjà googlé ta réponse… dans sa tête.' },
  { id: 'nova', name: 'NOVA', tag: 'Intelligence artificielle', av: { emoji: '🤖', color: 10 }, skill: .82, speed: .3, strong: ['maths', 'logique', 'techno', 'sciences'], weak: [], stars: 4, line: 'Calcule plus vite que toi. Littéralement.' },
  { id: 'sagace', name: 'Prof. Sagace', tag: 'L\'érudit', av: { emoji: '🎓', color: 8 }, skill: .86, speed: .6, strong: ['histoire', 'sciences', 'francais', 'culture'], weak: [], stars: 4, line: '40 ans de savoir et pas une once de pitié.' },
];
const BOSSES = [
  { id: 'enigma', name: 'Professeur Enigma', tag: 'Boss — Maître des énigmes', av: { emoji: '🎩', color: 7, frame: 'neon' }, skill: .84, speed: .5, strong: ['logique', 'enigmes', 'maths'], weak: [], stars: 5, boss: true, line: 'Aucune énigme ne lui résiste. Aucune.', intro: 'Il adore les casse-têtes… et ceux qui échouent.' },
  { id: 'maitre', name: 'Le Maître du Jeu', tag: 'Boss final', av: { emoji: '👁️', color: 11, frame: 'gold' }, skill: .92, speed: .38, strong: CAT_KEYS, weak: [], stars: 5, boss: true, line: 'Le champion en titre. Imbattu. Pour l\'instant.', intro: 'Il règne sur le plateau depuis des années.' },
  { id: 'titan', name: 'TITAN', tag: 'Boss légendaire', av: { emoji: '🗿', color: 8, frame: 'fire' }, skill: .97, speed: .3, strong: CAT_KEYS, weak: [], stars: 5, boss: true, secret: true, line: 'On raconte qu\'il n\'a jamais perdu un duel.', intro: 'Le dernier rempart avant la légende.' },
];
const botById = id => BOTS.concat(BOSSES).find(b => b.id === id);
/* Classement de la « Ligue des Cerveaux » : adversaires fixes */
const LEAGUE_EXTRA = [['Sofiane', '🦉', 1750], ['Margaux', '🦋', 1620], ['Théo', '🚀', 1540], ['Anaïs', '🌻', 1480], ['Baptiste', '🎯', 1390], ['Manon', '🐬', 1310], ['Yanis', '⚡', 1230], ['Clémence', '🍀', 1170], ['Lucas', '🥇', 1100], ['Jade', '🎧', 1020], ['Noah', '🛹', 940], ['Eva', '🎨', 870]];
function leagueTable() {
  const rows = [];
  BOTS.forEach(b => rows.push({ name: b.name, emoji: b.av.emoji, bp: Math.round(850 + b.skill * 1100 + (b.stars * 12)), bot: true }));
  BOSSES.forEach(b => rows.push({ name: b.name, emoji: b.av.emoji, bp: Math.round(1100 + b.skill * 1300), bot: true }));
  LEAGUE_EXTRA.forEach(([n, e, p]) => rows.push({ name: n, emoji: e, bp: p }));
  rows.push({ name: SAVE.name || 'Toi', emoji: SAVE.avatar.emoji, bp: Math.round(SAVE.bp), me: true });
  return rows.sort((a, b) => b.bp - a.bp);
}

/* ---- Succès ---- */
const ACHS = [];
(function () {
  const A = (id, icon, name, desc, coins, test) => ACHS.push({ id, icon, name, desc, coins, test });
  A('first_game', '🎬', 'Premier pas', 'Terminer une première partie.', 30, S => S.games >= 1);
  A('ans100', '💡', 'Neurones en éveil', '100 bonnes réponses au total.', 50, S => S.qOk >= 100);
  A('ans500', '🔥', 'Cerveau en feu', '500 bonnes réponses au total.', 120, S => S.qOk >= 500);
  A('ans2000', '📚', 'Encyclopédie vivante', '2 000 bonnes réponses au total.', 400, S => S.qOk >= 2000);
  A('streak5', '🔗', 'En série', '5 bonnes réponses d\'affilée.', 40, S => S.bestStreak >= 5);
  A('streak10', '⚡', 'Imparable', '10 bonnes réponses d\'affilée.', 100, S => S.bestStreak >= 10);
  A('streak20', '🌪️', 'Machine de guerre', '20 bonnes réponses d\'affilée.', 300, S => S.bestStreak >= 20);
  A('first_win', '🏆', 'Premier sacre', 'Remporter un tournoi.', 150, S => S.tWon >= 1);
  A('wins5', '🥇', 'Dynastie', 'Remporter 5 tournois.', 400, S => S.tWon >= 5);
  A('podium3', '🎖️', 'Habitué du podium', 'Finir 3 fois sur le podium.', 100, S => S.podiums >= 3);
  A('perfect', '💯', 'Manche parfaite', 'Réussir toutes les questions d\'une manche.', 100, S => S.perfectRounds >= 1);
  A('perfect5', '✨', 'Perfectionniste', '5 manches parfaites.', 250, S => S.perfectRounds >= 5);
  A('boss1', '🎩', 'Casseur d\'énigmes', 'Battre le Professeur Enigma.', 150, S => (S.bossWins.enigma || 0) >= 1);
  A('boss2', '👁️', 'Fin de règne', 'Battre le Maître du Jeu en finale.', 300, S => (S.bossWins.maitre || 0) >= 1);
  A('boss3', '🗿', 'Tueur de Titan', 'Battre TITAN en duel.', 600, S => (S.bossWins.titan || 0) >= 1);
  A('speed', '⏱️', 'Éclair', 'Bonne réponse en moins de 2 secondes.', 60, S => S.fastest <= 2);
  A('jokers25', '🃏', 'Joueur de cartes', 'Utiliser 25 jokers.', 60, S => S.jokers >= 25);
  A('surv15', '🛡️', 'Increvable', 'Atteindre 15 bonnes réponses en mode Survie.', 150, S => S.survBest >= 15);
  A('surv30', '🏔️', 'Survivant légendaire', 'Atteindre 30 bonnes réponses en mode Survie.', 400, S => S.survBest >= 30);
  A('chrono20', '⏲️', 'Sprinteur', '20 bonnes réponses dans un Défi chronométré.', 120, S => S.chronoBest >= 20);
  A('chrono35', '🚄', 'Vitesse lumière', '35 bonnes réponses dans un Défi chronométré.', 300, S => S.chronoBest >= 35);
  A('duel1', '⚔️', 'Duelliste', 'Gagner un duel contre l\'IA.', 60, S => S.duelWins >= 1);
  A('duel10', '🤺', 'Maître d\'armes', 'Gagner 10 duels.', 250, S => S.duelWins >= 10);
  A('train50', '🎒', 'Bon élève', '50 questions d\'entraînement.', 60, S => S.trainQ >= 50);
  A('allcats', '🌈', 'Touche-à-tout', '10 bonnes réponses dans chaque catégorie.', 150, S => CAT_KEYS.every(k => (S.byCat[k] || { c: 0 }).c >= 10));
  CAT_KEYS.forEach(k => A('master_' + k, CATS[k].icon, 'Expert · ' + CATS[k].name, '60 bonnes réponses en ' + CATS[k].name + '.', 120, S => (S.byCat[k] || { c: 0 }).c >= 60));
  A('lvl5', '⭐', 'Niveau 5', 'Atteindre le niveau 5.', 50, (S, V) => V.lvl >= 5);
  A('lvl10', '🌟', 'Niveau 10', 'Atteindre le niveau 10.', 150, (S, V) => V.lvl >= 10);
  A('lvl20', '💫', 'Niveau 20', 'Atteindre le niveau 20.', 400, (S, V) => V.lvl >= 20);
  A('shopper', '🛍️', 'Premier achat', 'Acheter un objet en boutique.', 20, S => S.bought >= 1);
  A('comeback', '📈', 'Remontada', 'Gagner un tournoi après avoir été dernier.', 200, S => S.comeback >= 1);
  A('explorer', '🧭', 'Explorateur', 'Rencontrer 300 questions différentes.', 100, () => Object.keys(SAVE.seen).length >= 300);
  A('flawless', '👑', 'Sans faute', 'Gagner un tournoi avec 90 % de bonnes réponses ou plus.', 500, (S, V, g) => !!(g && g.flawless));
  A('legend', '🔱', 'Mode Légendaire', 'Gagner un tournoi en difficulté Légendaire.', 500, (S, V, g) => !!(g && g.legendWin));
})();

/* ---- Paramètres des difficultés ---- */
const DIFFS = {
  facile: { name: 'Facile', botAdj: -.12, timeMul: 1.25, xp: .8, bp: .6, desc: 'Adversaires détendus, plus de temps.' },
  normal: { name: 'Normal', botAdj: 0, timeMul: 1, xp: 1, bp: 1, desc: 'L\'expérience du tournoi classique.' },
  difficile: { name: 'Difficile', botAdj: .07, timeMul: .85, xp: 1.3, bp: 1.4, desc: 'Adversaires affûtés, temps réduit.' },
  legende: { name: 'Légendaire', botAdj: .13, timeMul: .7, xp: 1.8, bp: 2, desc: 'Pour les vrais champions. Aucun cadeau.' },
};
