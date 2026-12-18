'use strict';
window.addEventListener('error', e => { const d = $('#errlog'); if (d) { d.style.display = 'block'; d.textContent += (e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno + '\n'); } });
window.addEventListener('unhandledrejection', e => { const d = $('#errlog'); if (d) { d.style.display = 'block'; d.textContent += 'promise: ' + (e.reason && e.reason.stack || e.reason) + '\n'; } });
loadSave();
FX.init();
document.body.classList.toggle('reduce', !!SAVE.settings.reduce);
document.addEventListener('pointerdown', () => { Audio_.init(); if (!G) Audio_.music('menu'); }, { once: false });
Screens.menu();
/* mode test : ?auto=1 joue tout seul */
if (/[?&]auto=/.test(location.search)) { const s = document.createElement('script'); s.src = 'js/autotest.js'; document.body.appendChild(s); }
