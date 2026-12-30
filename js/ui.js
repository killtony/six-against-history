'use strict';
/* Screens, HUD, input and the main loop. */
{
const $ = id => document.getElementById(id), sheet = $('sheet'), card = sheet.firstElementChild, KEY = 'six-against-history';
const ICON = {
  rally: 'M4 3v18M4 4h13l-3 4 3 4H4', strike: 'M12 2v7M9 6l3 4 3-4M5 13l2 5M12 13v7M19 13l-2 5M3 21h18', wall: 'M3 5h18v14H3zM3 12h18M9 5v7M15 12v7', breach: 'M3 12h12M10 6l6 6-6 6M20 4v16',
  kill: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 12h.01M12 6a6 6 0 1 0 .01 0', decoy: 'M9 7a3 3 0 1 0 .01 0M4 21v-3q0-4 5-4t5 4v3M16 5q4 3 0 7M19 3q6 6 0 11', fire: 'M12 2q1 5 4 8t2 7a6 6 0 0 1-12 0q0-3 2-5 1 3 3 3-1-7 1-13z', rockets: 'M5 19l5-5M10 8l6-5-1 7-4 4-5 0zM13 20l3-3M16 13l5-3-2 6-3 2',
  turret: 'M7 21l5-8 5 8M12 13v-3M7 5h7v5H7zM14 7h7', mines: 'M12 8a4 4 0 1 0 .01 0M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2', heal: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', stim: 'M4 20l4-4M7 13l4 4M8 12l7-7 4 4-7 7zM14 3l7 7',
};
const svg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;

/* ---------- Saved progress (this browser only) ---------- */
let save = { far: 0, diff: 1, runs: {}, tally: {}, best: 0, won: false, snd: true, mus: true };
const load = d => { if (d && typeof d === 'object') for (const k in save) if (typeof d[k] === typeof save[k]) save[k] = d[k]; save.far = clamp(save.far | 0, 0, 16); save.diff = clamp(save.diff | 0, 0, 2); };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode: play without saving */ } };

let mode = 'boot', G = null, aim = null, touch = false, tipT = 0, tips = [], msgT = 0, scale = 1, auto = true, slowT = 0, bossMax = 0, hurtA = 0;
const keys = {}, sticks = {}, ui = { aim: null, sticks: [], foot: 170 };
const BLANK = OPS.map((o, i) => `<button data-i="${i}" style="--k:${o.color}" aria-label="Switch to ${o.name}, ${o.role}"><img alt=""><span class="k">${i + 1}</span><span class="s"><i></i><i></i></span><span class="n"><span>${o.name}</span><span class="m"></span></span><div class="b"><i></i></div><div class="b a"><i></i></div></button>`).join('');

/* ---------- Title ---------- */
function title() {
  mode = 'title'; document.body.dataset.mode = 'title'; $('hud').hidden = true; sheet.hidden = true; $('title').hidden = false; R.buildTitle(); Snd.music([92, 3, 'march']); renderTitle();
}
function renderTitle() {
  $('play').textContent = save.far > 0 ? (save.far >= 16 ? 'Enter the Timequake' : `Continue: ${ERAS[save.far].n}`) : 'Start at the beginning';
  $('diff').innerHTML = DIFFS.map((d, i) => `<button data-d="${i}" aria-pressed="${i === save.diff}">${d.n}</button>`).join('');
  $('line').innerHTML = [...ERAS, TIMEQUAKE].map((e, i) => `<button data-e="${i}" class="${i === save.far ? 'cur' : i < save.far ? 'ok' : ''}" ${i > save.far ? 'disabled' : ''}><b>${e.n}</b>${i <= save.far ? e.d : 'Locked'}</button>`).join('');
  $('hint').innerHTML = touch ? '<span>Left thumb moves, right thumb aims and fires.</span><span>Tap a teammate to switch to them.</span>' : [['WASD', 'move'], ['Mouse', 'aim and fire'], ['1–6', 'switch operator'], ['Q E', 'skills'], ['Space', 'roll']].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');
  const cur = $('line').querySelector('.cur'); if (cur) $('line').scrollLeft = Math.max(0, cur.offsetLeft - innerWidth / 2);
}

/* ---------- Briefing ---------- */
function brief(era) {
  // Each era remembers the perks and score you reached it with, so a retry picks up from there
  const perks = save.runs[era] || {}; G = Sim.create(save.diff, perks); G.autoSkill = auto; const c0 = save.tally[era]; if (c0 && Array.isArray(c0.ops)) { G.score = c0.score; G.kills = c0.kills; G.time = c0.time; c0.ops.forEach((d, i) => { G.ops[i].dealt = d[0]; G.ops[i].kills = d[1]; }); }
  Sim.startEra(era); G.ev.length = 0; const E = G.E; R.buildWorld(E, G.props); R.snap(0, 0); G.input.ax = 0; G.input.az = 5;
  const ids = E.endless ? ['raptor', 'legion', 'samurai', 'cannon', 'rex'] : [...new Set(E.waves.flatMap(w => Object.keys(w)))].sort((a, b) => (EN[a].boss || 0) - (EN[b].boss || 0)), mirror = era === 15;
  R.warm(ids.concat(ids.flatMap(id => (EN[id].split ? [EN[id].split[0]] : [])), ['wallseg', 'turret', 'med', 'bat', 'mine', 'jet'], OPS.map(o => o.id)));
  const list = (mirror ? ids.filter(i => !EN[i].op && EN[i].op !== 0).concat('xvega') : ids).map(id => { const e = EN[id], n = id === 'xvega' ? 'The other six' : e.n, t = id === 'xvega' ? 'They arrive in pairs, with your weapons and your skills.' : e.tip; return `<li class="${e.boss ? 'boss' : ''}"><img alt="" src="${R.portrait(id)}"><div><b>${n}</b>${t}</div></li>`; }).join('');
  mode = 'brief'; $('title').hidden = true; hudSetup(); $('hud').hidden = true;
  open(`<p class="when">${E.d}</p><h2>${E.n}</h2><p class="lead">${E.t}</p><ul class="foes">${list}</ul><div class="row"><button class="go" data-a="deploy">Deploy</button><button class="alt" data-a="title">Back to title</button></div>`);
  Snd.music(E.mu);
}
function open(html) { card.innerHTML = html; sheet.hidden = false; sheet.scrollTop = 0; const f = card.querySelector('.go,.perks button'); if (f && !touch) f.focus({ preventScroll: true }); }
function deploy() {
  sheet.hidden = true; $('hud').hidden = false; mode = 'play'; document.body.dataset.mode = 'play'; for (const k in keys) keys[k] = false; msg(G.E.n, G.E.d, 2);
  if (G.era === 0 && !save.runs[1]) tips = touch ? ['Left thumb to move. Let go of the right side and your operator fires on their own.', 'Tap a portrait to take control of that operator. The rest fight beside you.', 'The two big buttons are your operator’s skills.'] : ['WASD to move, hold the mouse button to fire. Your team fights beside you.', 'Press 1 to 6 to take control of another operator.', 'Q and E use your operator’s skills. Teammates use theirs on their own.', 'Space rolls through attacks. Red shapes on the ground are about to hurt.', 'Right-click sends the squad to hold a spot. F calls them back.'];
  tipT = 2.5;
}

/* ---------- HUD ---------- */
function hudSetup() {
  if (!$('squad').children.length) { $('squad').innerHTML = BLANK; [...$('squad').children].forEach((el, i) => { el.querySelector('img').src = R.portrait(OPS[i].id); }); }
  $('skills').innerHTML = [0, 1].map(k => `<button data-k="${k}"><div class="cd"></div><em></em><div class="ic"></div><span></span><div class="t"></div></button>`).join('') + '<button id="rollb" data-k="r" style="--k:#fff"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 12a8 8 0 1 1 3 6M4 12l-2-4M4 12l4-3"/></svg><span>Roll</span></button>';
  $('era').innerHTML = `<b>${G.E.n}</b><span></span><div id="pips">${G.E.endless ? '' : G.E.waves.map(() => '<i></i>').join('')}</div>`; hudOp = -1; boss(null);
}
let hudOp = -1; const cache = new Map();
const set = (el, k, v) => { let m = cache.get(el); if (!m) cache.set(el, m = {}); if (m[k] !== v) { m[k] = v; if (k === 'text') el.textContent = v; else if (k[0] === '-') el.style.setProperty(k, v); else if (k === 'w') el.style.width = v; else if (k === 'cls') el.className = v; else if (k === 'o') el.style.opacity = v; } };
function hud(dt) {
  const L = G.ops[G.ctrl];
  [...$('squad').children].forEach((el, i) => {
    const o = G.ops[i]; set(el, 'cls', (o === L ? 'me ' : '') + (o.down ? 'dn' : '')); if (!el._q) el._q = [...el.querySelectorAll('.b i, .s i, .m')];
    const [s0, s1, m, hp, am] = [el._q.find(x => x.parentNode.className === 's'), el._q.filter(x => x.parentNode.className === 's')[1], el._q.find(x => x.className === 'm'), el._q.find(x => x.parentNode.className === 'b'), el._q.find(x => x.parentNode.className === 'b a')];
    set(hp, 'w', Math.ceil(o.hp / o.mhp * 100) + '%'); set(am, 'w', Math.ceil((o.rel > 0 ? 1 - o.rel / o.relT : o.ammo / o.mag) * 100) + '%'); set(s0, 'cls', o.cds[0] <= 0 ? 'r' : ''); set(s1, 'cls', o.cds[1] <= 0 ? 'r' : ''); set(m, 'text', o.down ? 0 : Math.ceil(o.hp));
  });
  const sk = $('skills'); if (hudOp !== G.ctrl) { hudOp = G.ctrl; sk.style.setProperty('--k', L.d.color); L.d.sk.forEach((s, k) => { const el = sk.children[k]; el.querySelector('.ic').innerHTML = svg(s.icon); el.children[1].textContent = 'QE'[k]; el.children[3].textContent = s.n; el.title = s.d; el.setAttribute('aria-label', `${s.n}. ${s.d}`); }); }
  for (const k of [0, 1]) { const el = sk.children[k], c = L.cds[k]; set(el.children[0], '--p', c > 0 ? `${((1 - c / L.cdm[k]) * 100).toFixed(1)}%` : '100%'); set(el.children[4], 'text', c > 0 ? Math.ceil(c) : ''); set(el.children[2], 'o', c > 0 ? .35 : 1); }
  set($('wpn'), 'text', `${L.d.w.name}  ${L.rel > 0 ? 'reloading' : L.fire > 0 ? '∞' : L.ammo + ' / ' + L.mag}`);
  set($('score'), 'text', G.score.toLocaleString('en-US'));
  const w = Math.max(0, G.wave); set($('era').children[1], 'text', G.E.endless ? `Wave ${w + 1}` : `Wave ${w + 1} of ${G.waves}`); [...$('pips').children].forEach((p, i) => set(p, 'cls', i < G.wave || G.phase === 'won' ? 'd' : i === G.wave ? 'n' : ''));
  const bs = G.en.filter(e => e.d.boss); if (bs.length) boss(bs); else if (!$('boss').hidden) boss(null);
  hurtA = Math.max(0, hurtA - dt * 1.8); set($('dmg'), 'o', Math.max(hurtA, L.hp < L.mhp * .3 ? .35 + Math.sin(G.t * 6) * .12 : 0).toFixed(2));
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').className = '';
  tipT -= dt; if (tipT <= 0) { if (tips.length) { $('tip').textContent = tips.shift(); $('tip').hidden = false; tipT = 6.5; } else $('tip').hidden = true; }
  ui.foot = innerWidth < 860 ? 240 : 150;
}
function boss(bs) { const el = $('boss'); el.hidden = !bs; if (!bs) { bossMax = 0; return; } const hp = bs.reduce((a, e) => a + e.hp, 0), mx = bs.reduce((a, e) => a + e.mhp, 0); set(el.children[0], 'text', bs.length > 1 ? bs.map(e => e.d.n).join(' and ') : bs[0].d.n); set(el.children[1].firstChild, 'w', (hp / mx * 100).toFixed(1) + '%'); }
function msg(t, sub = '', d = 2) { const m = $('msg'); m.textContent = t; if (sub) { const s2 = document.createElement('small'); s2.textContent = sub; m.append(s2); } m.className = 'on'; msgT = d; }

/* ---------- Between eras ---------- */
function statsHtml() { return `<div class="stats">${G.ops.map(o => `<div><img alt="" src="${R.portrait(o.d.id)}" style="background:${o.d.color}"><b>${o.d.name}</b>${o.kills} kill${o.kills === 1 ? '' : 's'}</div>`).join('')}</div>`; }
function won() {
  const n = G.era + 1; mode = 'perk'; save.best = Math.max(save.best, G.score); Snd.play('win');
  if (n >= 16) { save.far = 16; save.won = true; save.runs[16] = { ...G.perks }; store(); const mins = Math.round(G.time / 60); mode = 'end'; open(`<p class="when">Today</p><h2>You are home</h2><p class="lead">Three and a half billion years of armies, and six of you left standing. ${G.kills.toLocaleString('en-US')} enemies beaten in ${mins} minutes, for ${G.score.toLocaleString('en-US')} points. The gate is still open, and it doesn’t look stable.</p>${statsHtml()}<div class="row"><button class="go" data-a="quake">Enter the Timequake</button><button class="alt" data-a="title">Back to title</button></div>`); return; }
  let pool = PERKS.filter(p => (G.perks[p.id] || 0) < p.max); const pick3 = []; while (pick3.length < 3 && pool.length) { const opFirst = pick3.length === 0 && G.era % 2 === 1 ? pool.filter(p => p.op !== undefined) : pool, p = pick(opFirst.length ? opFirst : pool); pick3.push(p); pool = pool.filter(q => q !== p); }
  open(`<p class="when">${G.E.n} cleared</p><h2>Pick an upgrade</h2><p class="lead">Next stop: ${ERAS[n].n}, ${ERAS[n].d[0].match(/\d/) ? ERAS[n].d : 'at ' + ERAS[n].d}.</p><div class="perks">${pick3.map(p => { const o = p.op !== undefined ? OPS[p.op] : null, l = G.perks[p.id] || 0; return `<button data-p="${p.id}" style="--k:${o ? o.color : '#6b5f49'}"><i>${o ? `<img alt="" src="${R.portrait(o.id)}">${o.name} only` : p.max > 1 ? `Whole squad, level ${l + 1} of ${p.max}` : 'Whole squad'}</i><b>${p.n}</b><span>${p.d}</span></button>`; }).join('')}</div>${statsHtml()}`);
}
const tally = n => { save.tally[n] = { score: G.score, kills: G.kills, time: Math.round(G.time), ops: G.ops.map(o => [Math.round(o.dealt), o.kills]) }; };
function takePerk(id) { const n = G.era + 1; G.perks[id] = (G.perks[id] || 0) + 1; save.far = Math.max(save.far, n); save.runs[n] = { ...G.perks }; tally(n); store(); brief(n); }
function failed() {
  mode = 'end'; Snd.play('fail'); save.best = Math.max(save.best, G.score); store(); const E = G.E;
  open(E.endless ? `<p class="when">Timequake</p><h2>Held for ${G.wave} wave${G.wave === 1 ? '' : 's'}</h2><p class="lead">${G.score.toLocaleString('en-US')} points. Your best is ${save.best.toLocaleString('en-US')}.</p>${statsHtml()}<div class="row"><button class="go" data-a="retry">Go again</button><button class="alt" data-a="title">Back to title</button></div>` : `<p class="when">${E.d}</p><h2>History holds</h2><p class="lead">All six are down, on wave ${G.wave + 1} of ${G.waves}. You keep your upgrades and can take this era again.</p>${statsHtml()}<div class="row"><button class="go" data-a="retry">Try this era again</button><button class="alt" data-a="title">Back to title</button></div>`);
}
function pause() {
  if (mode === 'pause') { mode = 'play'; sheet.hidden = true; Snd.hold(false); return; } if (mode !== 'play') return; mode = 'pause'; Snd.hold(true);
  open(`<h2>Paused</h2><div class="keys">${[['WASD', 'Move'], ['Mouse', 'Aim, hold to fire'], ['1–6', 'Switch operator'], ['Q', 'First skill'], ['E', 'Second skill'], ['Space', 'Dodge roll'], ['R', 'Reload'], ['Right-click', 'Squad holds that spot'], ['F', 'Squad regroups on you'], ['T', 'Teammates use skills: ' + (G.autoSkill ? 'on' : 'off')], ['M', 'Sound'], ['Esc', 'Pause']].map(([k, t]) => `<span><kbd>${k}</kbd> ${t}</span>`).join('')}</div><p class="lead">Stand next to a downed teammate to get them up. Suture does it fastest.</p><div class="row" style="margin-top:20px"><button class="go" data-a="resume">Resume</button><button class="alt" data-a="auto">Teammate skills: ${G.autoSkill ? 'on' : 'off'}</button><button class="alt" data-a="restart">Restart era</button><button class="alt" data-a="title">Quit to title</button></div>`);
}

/* ---------- Actions ---------- */
function act(a) {
  Snd.boot(); Snd.hold(false); Snd.play('ui');
  if (a === 'deploy') deploy(); else if (a === 'title') title(); else if (a === 'retry' || a === 'restart') brief(G.era); else if (a === 'resume') pause(); else if (a === 'quake') brief(16);
  else if (a === 'auto') { auto = G.autoSkill = !G.autoSkill; mode = 'play'; pause(); }
}
card.addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.p) { Snd.boot(); Snd.play('pickup'); takePerk(t.dataset.p); } else if (t.dataset.a) act(t.dataset.a); });
$('play').onclick = () => { Snd.boot(); Snd.play('ui'); brief(save.far); };
$('line').onclick = e => { const t = e.target.closest('button'); if (t && !t.disabled) { Snd.boot(); Snd.play('ui'); brief(+t.dataset.e); } };
$('diff').onclick = e => { const t = e.target.closest('button'); if (t) { save.diff = +t.dataset.d; store(); Snd.boot(); Snd.play('ui'); renderTitle(); } };
$('pau').onclick = pause; $('snd').onclick = () => { save.snd = Snd.toggle(); store(); syncSnd(); }; $('mus').onclick = () => { save.mus = Snd.toggleMusic(); store(); syncSnd(); };
const syncSnd = () => { $('snd').setAttribute('aria-pressed', Snd.on); $('mus').setAttribute('aria-pressed', Snd.musicOn); };
const useSkill = k => { if (mode !== 'play') return; const o = G.ops[G.ctrl]; if (k === 'r') doRoll(); else if (!Sim.skill(o, k, G.input.ax, G.input.az) && o.cds[k] > 0) Snd.play('ui', .5); };
const doRoll = () => { if (mode === 'play') Sim.roll(G.ops[G.ctrl], G.input.mx, G.input.mz); };
$('squad').addEventListener('pointerdown', e => { const t = e.target.closest('button'); if (t && mode === 'play') { e.preventDefault(); Sim.swap(+t.dataset.i); } });
$('squad').addEventListener('click', e => { const t = e.target.closest('button'); if (t && mode === 'play' && e.detail === 0) Sim.swap(+t.dataset.i); });
$('skills').addEventListener('pointerdown', e => { const t = e.target.closest('button'); if (t) { e.preventDefault(); useSkill(t.dataset.k === 'r' ? 'r' : +t.dataset.k); } });

/* ---------- Input ---------- */
const gl = $('gl');
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code;
  if (k === 'Escape' || k === 'KeyP') { if (mode === 'play' || mode === 'pause') { e.preventDefault(); pause(); } return; }
  if (mode !== 'play') return;
  if (/^(Space|Arrow|Tab)/.test(k)) e.preventDefault(); if (e.repeat) return; keys[k] = true;
  if (/^(Digit|Numpad)[1-6]$/.test(k)) Sim.swap(+k.slice(-1) - 1); else if (k === 'KeyQ') useSkill(0); else if (k === 'KeyE') useSkill(1); else if (k === 'Space') doRoll(); else if (k === 'KeyR') Sim.reload(G.ops[G.ctrl]);
  else if (k === 'KeyF') { if (G.order) { G.order = null; msg('Regroup', '', 1); } } else if (k === 'KeyT') { auto = G.autoSkill = !G.autoSkill; msg(`Teammate skills ${G.autoSkill ? 'on' : 'off'}`, '', 1.2); } else if (k === 'KeyM') $('snd').onclick();
  else if (k === 'Tab') { for (let i = 1; i < 6; i++) if (Sim.swap((G.ctrl + i) % 6)) break; }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G) G.input.fire = false; if (mode === 'play' && !window.__noPause) pause(); });
addEventListener('contextmenu', e => e.preventDefault());
gl.addEventListener('pointerdown', e => {
  if (mode !== 'play') return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (e.pointerType === 'touch') { if (!touch) { touch = true; document.body.classList.add('touch'); } sticks[e.pointerId] = { side: e.clientX < innerWidth * .5 ? 'L' : 'R', x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; gl.setPointerCapture(e.pointerId); return; }
  aim = [e.clientX, e.clientY]; if (e.button === 0) G.input.fire = true; if (e.button === 2) { const [x, z] = R.ground(...aim); G.order = { x: clamp(x, -HALF + 1, HALF - 1), z: clamp(z, -HALF + 1, HALF - 1) }; Snd.play('ui'); }
});
addEventListener('pointermove', e => { if (e.pointerType === 'touch') { const s2 = sticks[e.pointerId]; if (s2) { const dx = (e.clientX - s2.x0) / 46, dy = (e.clientY - s2.y0) / 46, l = Math.max(1, Math.hypot(dx, dy)); s2.dx = dx / l; s2.dy = dy / l; } } else aim = [e.clientX, e.clientY]; });
const lift = e => { if (sticks[e.pointerId]) { delete sticks[e.pointerId]; if (G) G.input.fire = false; } else if (e.button === 0 && G) G.input.fire = false; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
if (matchMedia('(hover: none) and (pointer: coarse)').matches) { touch = true; document.body.classList.add('touch'); }

function readInput() {
  const I = G.input, L = G.ops[G.ctrl]; let sx = 0, sy = 0;
  if (keys.KeyW || keys.ArrowUp) sy -= 1; if (keys.KeyS || keys.ArrowDown) sy += 1; if (keys.KeyA || keys.ArrowLeft) sx -= 1; if (keys.KeyD || keys.ArrowRight) sx += 1;
  let aimS = null; for (const id in sticks) { const s2 = sticks[id]; if (s2.side === 'L') { sx = s2.dx; sy = s2.dy; } else aimS = s2; }
  // Screen directions to the isometric ground: right is (+x,-z), down is (+x,+z)
  const l = Math.hypot(sx, sy), n = l > 1 ? l : 1; sx /= n; sy /= n; I.mx = (sx + sy) * Math.SQRT1_2; I.mz = (sy - sx) * Math.SQRT1_2; I.auto = touch;
  if (touch) { if (aimS && Math.hypot(aimS.dx, aimS.dy) > .25) { const ax = (aimS.dx + aimS.dy), az = (aimS.dy - aimS.dx), q = Math.hypot(ax, az), r = 9 * Math.min(1, Math.hypot(aimS.dx, aimS.dy)); I.ax = L.x + ax / q * r; I.az = L.z + az / q * r; I.fire = true; } else if (!aimS) I.fire = false; }
  else if (aim) { const [x, z] = R.ground(...aim); I.ax = x; I.az = z; }
  ui.aim = touch || !aim ? null : aim; ui.sticks = Object.values(sticks);
}

/* ---------- Events to sound, messages and flow ---------- */
const near = v => { const L = G.ops[G.ctrl], d = Math.hypot(v.x - L.x, v.z - L.z); return clamp(1.15 - d / 34, .3, 1); };
function events() {
  for (const v of G.ev) {
    R.onEvent(v, G);
    switch (v.t) {
      case 'shot': Snd.play(v.w, v.o.i === G.ctrl ? 1 : .42); break; case 'hit': if (!v.dot) Snd.play(v.blocked ? 'clang' : 'hit', .9); break; case 'die': Snd.play('die', near(v.e)); break; case 'boom': Snd.play('boom', near(v) * (v.r > 2.4 ? 1 : .6)); break;
      case 'eshot': Snd.play(v.p === 'laser' ? 'laser' : v.p === 'ball' || v.p === 'bullet' || v.p === 'rocket' ? 'musket' : v.p === 'lob' ? 'thump' : 'arrow', near(v.e) * .7); break; case 'swing': Snd.play('swing', near(v.e)); break; case 'slam': Snd.play('slam'); break; case 'roar': Snd.play('roar'); break; case 'charge': if (v.e.d.boss) Snd.play('roar'); break;
      case 'hurt': if (v.o.i === G.ctrl) { hurtA = Math.min(.8, hurtA + .12 + v.n * .012); Snd.play('hurt', .8); } break; case 'down': Snd.play('down'); break; case 'revive': Snd.play('revive'); break; case 'skill': Snd.play('skill', v.o.i === G.ctrl ? 1 : .4); break; case 'jet': Snd.play('jet'); break; case 'beam': Snd.play('sniper'); break;
      case 'rift': Snd.play('rift', near(v)); break; case 'reload': if (v.o.i === G.ctrl) Snd.play('reload'); break; case 'reloaded': if (v.o.i === G.ctrl) Snd.play('reload', .7); break; case 'roll': Snd.play('roll'); break; case 'pickup': Snd.play('pickup'); break; case 'block': Snd.play('clang', .5); break; case 'swap': Snd.play('ui'); break; case 'ram': case 'zap': Snd.play('boom', .4); break;
      case 'wave': if (v.boss) { Snd.play('boss'); const id = !G.E.endless && Object.keys(G.E.waves[v.w]).find(k => EN[k].boss); msg(id ? (EN[id].op !== undefined ? 'The other six' : EN[id].n) : 'Something big', G.E.endless ? `Wave ${v.w + 1}` : 'Final wave', 2.8); } else { Snd.play('wave'); msg(`Wave ${v.w + 1}`, '', 1.6); } break;
      case 'clear': msg('Wave cleared', 'The squad patches up', 2); break; case 'bossdown': Snd.play('boom'); Snd.play('slam'); if (!v.partial) slowT = 1.1; break;
      case 'won': setTimeout(() => { if (mode === 'play') won(); }, 1500); msg('Era cleared', '', 1.5); break; case 'fail': setTimeout(() => { if (mode === 'play') failed(); }, 1300); slowT = 1.2; break;
    }
  }
  G.ev.length = 0;
}

/* ---------- Loop ---------- */
let prev = 0, acc = 0;
function tick(now) {
  requestAnimationFrame(tick); const raw = Math.min(100, now - prev || 16); prev = now; frame(raw / 1000); if (mode === 'play' && !document.hidden) R.watch(raw);
}
function frame(dt) {
  dt = Math.min(dt, .05);
  if (mode === 'play') {
    readInput(); slowT = Math.max(0, slowT - dt); scale = slowT > 0 ? .3 : 1; acc += dt * scale; let n = 0; while (acc >= 1 / 60 && n++ < 4) { Sim.step(1 / 60); acc -= 1 / 60; } if (n > 4) acc = 0;
    events(); Snd.heat(G.phase === 'wave' ? .3 + Math.min(.7, G.en.length / 24) : 0); hud(dt);
  }
  if (mode !== 'boot') R.frame(G, mode === 'pause' ? 0 : dt * (mode === 'play' ? scale : 1), mode === 'title' ? 'title' : 'game', ui);
}
let rsz = 0; addEventListener('resize', () => { cancelAnimationFrame(rsz); rsz = requestAnimationFrame(() => R.resize()); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !window.__noPause) pause(); });

function boot(hot) {
  try { load(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { /* first visit or storage blocked */ } if (hot && hot.save) load(hot.save);
  if (!window.THREE) { $('load').textContent = 'The 3D library did not load. Check your connection and reload the page.'; return; }
  try { R.init(gl, $('ov')); } catch (e) { $('load').textContent = 'This game needs WebGL, and this browser has it turned off.'; console.error(e); return; }
  Snd.set(save.snd, save.mus); syncSnd(); $('load').remove(); title(); requestAnimationFrame(tick);
}
// Keep progress when a new version of the page loads underneath a player
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.__six = { get G() { return G; }, get mode() { return mode; }, frame, brief, deploy, won, failed, title, save, step(n = 60) { for (let i = 0; i < n; i++) frame(1 / 60); } };
}
