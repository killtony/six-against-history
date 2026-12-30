'use strict';
/* The rules of the game. No drawing or sound: it changes G and pushes events to G.ev,
   which the renderer, audio and HUD read. Runs headless for balance tests. */

// Global difficulty dials: how many units per wave, and how hard they hit
const TUNE = { count: 2.2, edmg: 1.7, boss: 2.8, bossFall: .1 };   // later bosses have more base health, so they need less of a boost
const HALF = 22;                       // the arena runs from -HALF to HALF on x and z
const TAU = Math.PI * 2;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* Scenery placement. Big things go on the two far edges, where they hide nothing. */
function layoutEra(era, seed) {
  const r = seeded(seed * 7919 + 13), out = [], R = (a, b) => a + r() * (b - a);
  const back = [];
  for (const [k, n] of era.back) for (let i = 0; i < n; i++) back.push(k);
  for (let i = back.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[back[i], back[j]] = [back[j], back[i]]; }
  const huge = { volcano: 7, ziggurat: 7, pyramid: 6, castle: 7, arch: 5, torii: 4.5, sphinx: 5, block: 4.4 };
  let s = -20;                         // walk along the L-shaped far edge: left side, then right side
  const total = back.reduce((a, k) => a + (huge[k] || 2 + (PROP_R[k] || 0)), 0), step = 82 / total;
  for (const k of back) {
    const w = (huge[k] || 2 + (PROP_R[k] || 0)) * step, m = s + w / 2 + R(-.3, .3), out2 = huge[k] ? 3.6 : R(0, 2.4);
    s += w;
    const along = m < 21 ? [-(HALF - .6) - out2 + 1.8, 20 - (m + 20)] : [m - 41 , -(HALF - .6) - out2 + 1.8];
    out.push({ k, x: along[0], z: along[1], rot: huge[k] ? (m < 21 ? Math.PI / 2 : 0) : R(0, TAU), s: huge[k] ? 1 : R(.9, 1.25), r: PROP_R[k] || 0 });
  }
  for (const [k, n] of era.mid) for (let i = 0; i < n; i++) for (let t = 0; t < 40; t++) {
    const x = R(-17, 18), z = R(-17, 18);
    if (Math.hypot(x, z) < 6 || out.some(o => Math.hypot(o.x - x, o.z - z) < 3.6 + o.r)) continue;
    out.push({ k, x, z, rot: R(0, TAU), s: R(.85, 1.1), r: PROP_R[k] || 0 }); break;
  }
  for (const [k, n] of era.decor) for (let i = 0; i < n; i++)
    out.push({ k, x: R(-21, 21), z: R(-21, 21), rot: R(0, TAU), s: R(.7, 1.3), r: 0 });
  return out;
}

const Sim = (() => {
  let G = null;
  const emit = (t, o) => { G.ev.push(Object.assign({ t }, o)); };
  const later = (t, fn) => G.jobs.push({ t, fn });
  const lvl = id => G.perks[id] || 0;

  function mods() {
    G.m = {
      dmg: 1 + .15 * lvl('dmg'), rate: 1 + .1 * lvl('rate'), rel: Math.pow(.78, lvl('rel')), mag: 1 + .2 * lvl('rel'),
      hp: 1 + .2 * lvl('hp'), cd: Math.pow(.87, lvl('cd')), ap: 4 * lvl('ap'), pierce: lvl('ap'), crit: .06 + .08 * lvl('crit'),
      br: 1 + .18 * lvl('blast'), bd: 1 + .18 * lvl('blast'), spd: 1 + .08 * lvl('spd'), regen: 2.2 * lvl('regen'), drop: lvl('scav') ? 2 : 1,
    };
    for (const o of G.ops) {
      const mh = Math.round(o.d.hp * G.m.hp); o.hp += Math.max(0, mh - o.mhp); o.mhp = mh;
      o.mag = Math.round(o.d.w.mag * G.m.mag);
    }
  }

  function create(diff = 1, perks = {}) {
    G = {
      diff, perks: { ...perks }, m: null, ev: [], t: 0, era: 0, E: ERAS[0], wave: -1, waves: 3, phase: 'idle', ops: [], en: [], bul: [], eb: [], lob: [], zone: [],
      obs: [], wall: [], tur: [], decoy: [], pickup: [], jobs: [], queue: [], ctrl: 0, order: null, rally: 0, score: 0, kills: 0, eraKills: 0, spawnT: 0, lull: 0,
      auto: false, autoSkill: true, threat: 0, phoenix: false, loop: 0, time: 0, props: [],
      input: { mx: 0, mz: 0, ax: 0, az: 5, fire: false, auto: false },
    };
    G.ops = OPS.map((d, i) => ({
      i, d, x: 0, z: 0, vx: 0, vz: 0, yaw: 0, hp: d.hp, mhp: d.hp, ammo: d.w.mag, mag: d.w.mag, rel: 0, relT: 1, cool: 0, spin: 0, cds: [0, 0], cdm: [1, 1], down: false, bleed: 0, rev: 0,
      cloak: 0, fire: 0, roll: 0, rollCd: 0, rdx: 0, rdz: 0, dash: 0, hurtT: -9, flash: 0, recoil: 0, tgt: null, tgtT: 0, ph: 0, slow: 0, stunned: 0, kills: 0, dealt: 0, sayT: 0,
    }));
    mods();
    return G;
  }

  function startEra(i) {
    const E = i >= ERAS.length ? TIMEQUAKE : ERAS[i];
    Object.assign(G, { era: i, E, wave: -1, phase: 'lull', lull: 2.2, en: [], bul: [], eb: [], lob: [], zone: [], wall: [], tur: [], decoy: [], pickup: [], jobs: [], queue: [], order: null, rally: 0, eraKills: 0, loop: 0 });
    G.waves = E.endless ? Infinity : E.waves.length;
    G.props = layoutEra(E, i + 1);
    G.obs = G.props.filter(p => p.r > 0).map(p => ({ x: p.x, z: p.z, r: p.r * p.s }));
    G.ops.forEach((o, k) => {
      const a = k / 6 * TAU; o.x = Math.sin(a) * 2.4; o.z = Math.cos(a) * 2.4;
      Object.assign(o, { hp: o.mhp, down: false, bleed: 0, rev: 0, rel: 0, ammo: o.mag, cool: 0, cds: [0, 0], cloak: 0, fire: 0, roll: 0, dash: 0, slow: 0, stunned: 0, tgt: null, hurtT: -9, vx: 0, vz: 0, spin: 0 });
    });
    emit('era');
  }

  function waveSpec(w) {
    if (!G.E.endless) return G.E.waves[w];
    // Timequake: three random unit types from any era, and a boss every third wave
    const spec = {}, bossy = w % 3 === 2;
    for (let k = 0; k < 3 + (w > 5 ? 1 : 0); k++) {
      const e = ERAS[Math.random() * 15 | 0], ids = [...new Set(e.waves.flatMap(x => Object.keys(x)))].filter(id => !EN[id].boss), id = pick(ids);
      spec[id] = (spec[id] || 0) + Math.max(2, Math.round((EN[id].r > .9 ? 3 : 8) * (1 + w * .06)));
    }
    if (bossy) { const bosses = Object.keys(EN).filter(k => EN[k].boss && !EN[k].op); spec[pick(bosses)] = 1; }
    return spec;
  }
  // In Timequake early-era creatures are toughened up to match the late ones
  const eraOf = {}; ERAS.forEach((e, i) => e.waves.forEach(w => Object.keys(w).forEach(k => { if (eraOf[k] === undefined) eraOf[k] = i; })));
  eraOf.amoebite = 0;

  function startWave(w) {
    G.wave = w; G.phase = 'wave'; G.phoenix = !!lvl('phoenix');
    const spec = waveSpec(w), q = []; G.bossN = 0;
    let boss = false;
    for (const id in spec) {
      if (EN[id].boss) { boss = true; const n = spec[id]; for (let i = 0; i < n; i++) later(.6 + (EN[id].op === undefined ? 0 : (G.bossN++ >> 1) * 13), () => rift([id], true)); continue; }
      let n = Math.round(spec[id] * (EN[id].r > .9 ? 1 + (TUNE.count - 1) * .5 : TUNE.count));
      const g = EN[id].r > .9 ? 1 : EN[id].boss ? 1 : 4;
      while (n > 0) { const c = Math.min(n, g + (Math.random() * 3 | 0) * (g > 1 ? 1 : 0)); q.push({ id, c }); n -= c; }
    }
    for (let i = q.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[q[i], q[j]] = [q[j], q[i]]; }
    G.queue = q; G.spawnT = .3;
    for (const o of G.ops) if (o.down) { o.down = false; o.hp = o.mhp * .5; }
    emit('wave', { w, boss });
  }

  /* A time rift opens at the edge and a group steps out */
  function rift(ids, boss, at) {
    let x, z;
    if (at) { x = at.x; z = at.z; } else {
      const L = leader();
      for (let t = 0; t < 20; t++) {
        const s = Math.random() * 4 | 0, u = rnd(-18, 18), e = HALF - (boss ? 5 : 2.4);
        x = s === 0 ? -e : s === 1 ? e : u; z = s === 2 ? -e : s === 3 ? e : u;
        if (Math.hypot(x - L.x, z - L.z) > 11) break;
      }
    }
    emit('rift', { x, z, boss });
    ids.forEach((id, i) => later((boss ? 1.1 : .55) + i * .11, () => spawn(id, x + rnd(-1.2, 1.2), z + rnd(-1.2, 1.2))));
    G.pending += ids.length;
  }
  function spawn(id, x, z, free) {
    const d = EN[id]; if (!free) G.pending = Math.max(0, G.pending - 1);
    if (G.phase !== 'wave') return null;
    let hm = DIFFS[G.diff].hp;
    if (G.E.endless) { const e = eraOf[id] ?? 15; hm *= (1 + (15 - e) * (d.boss ? .17 : .33)) * (1 + G.wave * .07); }
    if (d.boss) hm *= d.op === undefined ? TUNE.boss - TUNE.bossFall * Math.min(15, G.era) : 1.2;
    const hp = d.hp * hm;
    const e = {
      id, d, x: clamp(x, -HALF, HALF), z: clamp(z, -HALF, HALF), kx: 0, kz: 0, hp, mhp: hp, yaw: Math.atan2(-x, -z), act: null, acd: d.a.map(a => rnd(.2, 1) * Math.min(a.c, d.boss ? 5 : 2)), gap: d.boss ? 1.6 : rnd(.2, .6),
      stun: 0, burn: 0, burnD: 0, slow: 0, haste: 0, flash: 0, ph: rnd(6), age: 0, mvT: 0, tgt: null, tgtT: 0, side: Math.random() < .5 ? 1 : -1, orb: rnd(TAU), dead: false, moving: 0, n: G.eid = (G.eid || 0) + 1,
    };
    G.en.push(e); emit('spawn', { e });
    return e;
  }

  const leader = () => G.ops[G.ctrl];
  const standing = () => G.ops.filter(o => !o.down);

  /* ---------- Damage ---------- */
  function hit(e, dmg, o, x = {}) {
    if (e.dead || e.age < .06) return 0;   // things that just split off survive the blast that made them
    let crit = false, blocked = false;
    if (o) { dmg *= G.m.dmg; if (o.cloak > 0 || x.cloak) dmg *= 2; if (!x.dot && Math.random() < G.m.crit) { dmg *= 2; crit = true; } }
    if (!x.dot) {
      if (e.d.sh && !x.blast && x.dx !== undefined && e.stun <= 0) {
        const face = -(Math.sin(e.yaw) * x.dx + Math.cos(e.yaw) * x.dz);
        if (face > .35 && !(x.ap >= 15)) { dmg *= .28; blocked = true; }
      }
      const ar = Math.max(0, (e.d.ar || 0) - (x.ap || 0) - G.m.ap);
      dmg = Math.max(dmg * .3, dmg - ar);
    }
    e.hp -= dmg; e.flash = .1;
    if (o) { o.dealt += dmg; if (o.d.w.leech && !x.skill) { let low = null; for (const p of G.ops) if (!p.down && p.hp < p.mhp && (!low || p.hp / p.mhp < low.hp / low.mhp)) low = p; if (low) low.hp = Math.min(low.mhp, low.hp + dmg * o.d.w.leech); } }
    if (x.kb) { const k = x.kb / (e.d.boss ? 14 : 1 + e.d.r * e.d.r * 1.6); e.kx += (x.dx || 0) * k; e.kz += (x.dz || 0) * k; }
    if (x.stun) { const s = x.stun * (e.d.boss ? .2 : 1); if (s > e.stun) e.stun = s; if (!e.d.boss) e.act = cancel(e); }
    if (x.burn) { e.burn = 3; e.burnD = Math.max(e.burnD, x.burn); e.burnO = o; }
    emit('hit', { e, x: e.x, z: e.z, y: (e.d.fly ? 2.6 : e.d.h * .6), n: dmg, crit, blocked, dot: x.dot, r: e.d.r });
    if (e.hp <= 0) kill(e, o, x);
    return dmg;
  }
  function cancel(e) { if (e.act) for (const z of G.zone) if (z.own === e && z.t < z.T) z.dead = true; return null; }

  function kill(e, o, x) {
    e.dead = true; cancel(e);
    G.kills++; G.eraKills++; if (o) o.kills++;
    G.score += Math.round((e.d.boss ? 2500 : 20 + e.d.hp * .15) * (G.diff + 1));
    emit('die', { e });
    if (o && o.i === 2 && lvl('wraith') && !x.skill) { o.ammo = Math.min(o.mag, o.ammo + 1); o.cds[0] = Math.max(0, o.cds[0] - 2); }
    if (e.d.split) for (let i = 0; i < e.d.split[1]; i++) { const a = i / e.d.split[1] * TAU, s = spawn(e.d.split[0], e.x + Math.sin(a) * e.d.r, e.z + Math.cos(a) * e.d.r, true); if (s) { s.kx = Math.sin(a) * 6; s.kz = Math.cos(a) * 6; } }
    if (Math.random() < (e.d.boss ? 1 : .035 + (e.d.hp > 600 ? .04 : 0)) * G.m.drop) G.pickup.push({ k: Math.random() < .55 ? 'med' : 'bat', x: e.x, z: e.z, t: 0 });
    // When the last boss falls, its army dissolves with it
    if (e.d.boss && !G.en.some(b => !b.dead && b.d.boss) && !G.E.endless) {
      G.queue = []; G.pending = 0; G.jobs = G.jobs.filter(j => j.keep); G.eb = []; G.zone = G.zone.filter(z => z.friend); G.lob = G.lob.filter(l => l.friend);
      emit('bossdown', { x: e.x, z: e.z });
      for (const m of G.en) if (!m.dead) { m.dead = true; G.kills++; emit('die', { e: m, soft: true }); }
    } else if (e.d.boss) emit('bossdown', { x: e.x, z: e.z, partial: true });
  }

  function explode(x, z, r, dmg, o, X = {}) {
    r *= G.m.br; dmg *= G.m.bd;
    emit('boom', { x, z, r, big: X.big });
    for (const e of G.en) {
      const dx = e.x - x, dz = e.z - z, D = Math.hypot(dx, dz) || .01;
      if (!e.dead && D < r + e.d.r) hit(e, dmg * (1 - .45 * clamp((D - e.d.r) / r, 0, 1)), o, { blast: 1, kb: 7, dx: dx / D, dz: dz / D, ap: 8, ...X });
    }
  }

  function hurt(o, dmg, x, z, force) {
    if (o.down || G.phase === 'fail') return;
    if (o.roll > 0 || o.dash > 0) { emit('dodge', { x: o.x, z: o.z }); return; }
    dmg *= TUNE.edmg * DIFFS[G.diff].dmg * (o.i === G.ctrl ? .8 : .55);
    if (o.cloak > 0 && !force) dmg *= .4;
    o.hp -= dmg; o.hurtT = G.t; o.flash = .14; o.rev = 0;
    emit('hurt', { o, n: dmg });
    if (o.hp <= 0) {
      if (G.phoenix) { G.phoenix = false; o.hp = o.mhp * .5; emit('revive', { o }); return; }
      o.hp = 0; o.down = true; o.bleed = 25; o.rev = 0; o.rel = 0; o.vx = o.vz = 0;
      emit('down', { o });
      if (!standing().length) { G.phase = 'fail'; emit('fail'); return; }
      if (o.i === G.ctrl) swap(standing().sort((a, b) => b.hp / b.mhp - a.hp / a.mhp)[0].i);
    }
  }
  const heal = (o, n) => { if (!o.down) o.hp = Math.min(o.mhp, o.hp + n); };
  function revive(o, f) { o.down = false; o.hp = o.mhp * f; o.hurtT = -9; o.ammo = o.mag; emit('revive', { o }); }

  /* ---------- Operator weapons and skills ---------- */
  function shoot(o, ax, az) {
    const w = o.d.w; if (o.down || o.rel > 0 || o.stunned > 0) return;
    const yaw = Math.atan2(ax - o.x, az - o.z);
    o.yaw = yaw; o.firing = .15;
    if (w.snd === 'mini') { o.spin = Math.min(1, o.spin + G.dt * (lvl('ox') ? 9 : 1.5)); }
    if (o.ammo <= 0 && o.fire <= 0) { reload(o); return; }
    let guard = 0;
    while (o.cool <= 0 && guard++ < 4) {
      const rate = w.rate * G.m.rate * (G.rally > 0 ? 1.5 : 1) * (w.snd === 'mini' ? .35 + .65 * o.spin : 1);
      o.cool += 1 / rate;
      if (o.fire <= 0) o.ammo--;
      const mx = o.x + Math.sin(yaw) * 1.25 - Math.cos(yaw) * .12, mz = o.z + Math.cos(yaw) * 1.25 + Math.sin(yaw) * .12;
      o.recoil = 1;
      if (w.lob) {
        const D = clamp(Math.hypot(ax - o.x, az - o.z), 1.5, w.range + 1);
        G.lob.push({ x0: mx, z0: mz, x1: o.x + Math.sin(yaw) * D, z1: o.z + Math.cos(yaw) * D, t: 0, T: .16 + D * .035, h: 1 + D * .12, aoe: w.aoe, dmg: w.dmg, friend: true, o, p: 'gren', ap: w.ap, cl: lvl('fuse') });
      } else for (let i = 0; i < w.pellets; i++) {
        const a = yaw + rnd(-1, 1) * w.spread, v = w.v * (w.pellets > 1 ? rnd(.85, 1.1) : 1);
        G.bul.push({ x: mx, z: mz, vx: Math.sin(a) * v, vz: Math.cos(a) * v, life: (w.range + 1.5) / v, dmg: w.dmg, pierce: w.pierce + G.m.pierce, kb: w.kb, o, ap: w.ap || 0, burn: o.fire > 0 ? 9 : w.pellets > 1 && lvl('rook') ? 12 : 0, w: w.snd, hit: null });
      }
      emit('shot', { o, x: mx, z: mz, yaw, w: w.snd });
      if (o.ammo <= 0 && o.fire <= 0) { reload(o); break; }
    }
  }
  function reload(o) { if (o.rel > 0 || o.ammo >= o.mag || o.down) return; o.rel = o.relT = o.d.w.rel * G.m.rel; emit('reload', { o }); }
  function swap(i) { const o = G.ops[i]; if (!o || o.down || i === G.ctrl) return false; G.ctrl = i; G.input.fire = false; emit('swap', { o }); return true; }
  function roll(o, dx, dz) {
    if (o.down || o.rollCd > 0 || o.roll > 0) return;
    const l = Math.hypot(dx, dz); if (l < .1) { dx = Math.sin(o.yaw); dz = Math.cos(o.yaw); } else { dx /= l; dz /= l; }
    o.roll = .36; o.rollCd = 1.5 * Math.pow(.85, lvl('spd')); o.rdx = dx; o.rdz = dz; emit('roll', { o });
  }

  function skill(o, k, ax, az) {
    if (o.down || o.cds[k] > 0 || o.stunned > 0 || G.phase === 'fail') return false;
    const yaw = Math.atan2(ax - o.x, az - o.z), sx = Math.sin(yaw), sz = Math.cos(yaw), key = o.i * 2 + k;
    const D = Math.hypot(ax - o.x, az - o.z), cap = m => { const d = Math.min(D, m); return [clamp(o.x + sx * d, -HALF, HALF), clamp(o.z + sz * d, -HALF, HALF)]; };
    o.cds[k] = o.cdm[k] = o.d.sk[k].cd * G.m.cd; o.yaw = yaw;
    emit('skill', { o, k, x: ax, z: az });
    if (key === 0) { G.rally = 6 + 3 * lvl('vega'); for (const p of G.ops) { p.ammo = p.mag; p.rel = 0; } emit('pulse', { x: o.x, z: o.z, r: 7, c: o.d.color }); }
    if (key === 1) {
      const n = 8 + 5 * lvl('vega'), px = sx, pz = sz; emit('jet', { x: ax, z: az, yaw });
      for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 1.9, bx = ax + px * u, bz = az + pz * u; G.zone.push({ k: 'warn', friend: true, x: bx, z: bz, r: 3, t: 0, T: 1 + i * .1 }); later(1 + i * .1, () => explode(bx, bz, 3.1, 270, o, { skill: 1, big: 1, ap: 20 })); }
    }
    if (key === 2) {
      const n = lvl('rook') ? 9 : 6, cx = o.x + sx * 2.2, cz = o.z + sz * 2.2;
      for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .95; G.wall.push({ x: cx + sz * u, z: cz - sx * u, r: .6, t: 9, T: 9, yaw }); }
    }
    if (key === 3) { o.dash = .34; o.rdx = sx; o.rdz = sz; o.dashHit = new Set(); }
    if (key === 4) {
      const L = 60, cloak = o.cloak > 0; o.recoil = 2;
      for (const e of G.en) { if (e.dead) continue; const rx = e.x - o.x, rz = e.z - o.z, u = rx * sx + rz * sz, s = Math.abs(rx * sz - rz * sx); if (u > 0 && s < e.d.r + .7) hit(e, 420, o, { kb: 9, dx: sx, dz: sz, ap: 30, skill: 1, cloak }); }
      emit('beam', { x: o.x + sx, z: o.z + sz, yaw, L, c: o.d.color });
    }
    if (key === 5) { const [x, z] = cap(9); G.decoy.push({ x, z, t: 7, T: 7, yaw, decoy: 1 }); o.cloak = 7; emit('pulse', { x, z, r: 3, c: o.d.color }); }
    if (key === 6) { o.fire = 7; o.rel = 0; o.ammo = o.mag; o.spin = 1; }
    if (key === 7) { const n = 12 + 8 * lvl('ox'); for (let i = 0; i < n; i++) later(i * .06, () => missile(o)); }
    if (key === 8) { const [x, z] = cap(4); while (G.tur.length > lvl('fuse')) G.tur.shift(); G.tur.push({ x, z, t: 15, T: 15, yaw, cool: 0, o, recoil: 0 }); emit('pulse', { x, z, r: 2, c: o.d.color }); }
    if (key === 9) { const [x, z] = cap(10); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, tx = clamp(x + Math.sin(a) * 1.9, -HALF, HALF), tz = clamp(z + Math.cos(a) * 1.9, -HALF, HALF); G.lob.push({ x0: o.x, z0: o.z, x1: tx, z1: tz, t: 0, T: .45, h: 2.5, friend: true, o, p: 'mine', mine: 1 }); } }
    if (key === 10) { const [x, z] = cap(7); G.zone.push({ k: 'heal', friend: true, x, z, r: lvl('suture') ? 5.6 : 4.4, t: 0, T: 7, o }); }
    if (key === 11) { for (const p of G.ops) { if (p.down) revive(p, .6); else heal(p, p.mhp * .5); } emit('pulse', { x: o.x, z: o.z, r: 14, c: o.d.color }); }
    return true;
  }
  function missile(o) {
    if (o.down) return;
    const c = G.en.filter(e => !e.dead); if (!c.length) return;
    c.sort((a, b) => dist(a, o) - dist(b, o));
    const e = c[Math.min(c.length - 1, Math.random() * Math.min(c.length, 9) | 0)], j = e.d.r * .5;
    G.lob.push({ x0: o.x, z0: o.z, x1: e.x + rnd(-j, j), z1: e.z + rnd(-j, j), t: 0, T: .75 + rnd(.2), h: 5, e, aoe: 2, dmg: 105, friend: true, o, p: 'missile', skill: 1, ap: 14 });
    emit('shot', { o, x: o.x, z: o.z, yaw: o.yaw, w: 'missile' });
  }

  /* ---------- Operators ---------- */
  const FORM = [[1.4, -2.1], [3, 0], [-2.6, .3], [1.5, 2.1], [-1.1, -2.6], [-1.2, 2.5]];  // forward, side

  function collide(o, r, foe) {
    if (foe && foe.shove > 0) { if (G.obs.some(b => Math.hypot(o.x - b.x, o.z - b.z) < b.r + r)) foe.shove = Math.max(foe.shove, .05); }
    else for (const b of G.obs) { const dx = o.x - b.x, dz = o.z - b.z, D = Math.hypot(dx, dz), m = b.r + r; if (D < m && D > .001) { o.x += dx / D * (m - D); o.z += dz / D * (m - D); } }
    if (foe && !foe.d.fly) for (const b of G.wall) { const dx = o.x - b.x, dz = o.z - b.z, D = Math.hypot(dx, dz), m = b.r + r; if (D < m && D > .001) { const f = foe.d.boss ? .25 : 1; o.x += dx / D * (m - D) * f; o.z += dz / D * (m - D) * f; } }
    o.x = clamp(o.x, -HALF + r * .5, HALF - r * .5); o.z = clamp(o.z, -HALF + r * .5, HALF - r * .5);
  }

  function chooseTarget(o) {
    const w = o.d.w, R = w.range; let best = null, bs = 1e9;
    for (const e of G.en) {
      if (e.dead || e.age < .3) continue;
      const D = dist(e, o) - e.d.r; if (D > R) continue;
      let s = D;
      if (w.snd === 'sniper') s = -e.hp * .02 + D * .3 - (e.d.mv === 'range' ? 6 : 0);
      else if (w.lob) { let n = 0; for (const f of G.en) if (!f.dead && Math.abs(f.x - e.x) < 2.5 && Math.abs(f.z - e.z) < 2.5) n++; s = D * .5 - n * 2.5 - (e.d.ar || 0); if (D < 2) s += 6; }
      else if (e.d.sh && w.snd !== 'shotgun') s += 3;
      if (e === o.tgt) s -= 1.2;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  function autoSkills(o) {
    // Teammates hold their big skills for crowds, bosses and trouble
    if (!G.autoSkill && !G.auto) return;
    if (Math.random() > G.dt * 2.2) return;
    let near = 0, boss = null, crowd = null, cn = 0; const live = G.en.filter(e => !e.dead && e.age > .5);
    for (const e of live) { const D = dist(e, o); if (D < 7) near++; if (e.d.boss) boss = e; if (D < 17) { let n = 0; for (const f of live) if (dist(e, f) < 3.4) n += f.d.hp > 500 ? 2 : 1; if (n > cn) { cn = n; crowd = e; } } }
    if (!live.length) return;
    const hurtN = G.ops.filter(p => !p.down && p.hp < p.mhp * .55).length, downN = G.ops.filter(p => p.down).length, T = o.tgt || crowd;
    const go = (k, t) => { if (o.cds[k] <= 0 && t) skill(o, k, t.x, t.z); };
    switch (o.i) {
      case 0: if (live.length > 8 || boss) go(0, T); if (cn >= 7 || boss) go(1, boss || crowd); break;
      case 1: if (near >= 5) go(0, T); if (T && dist(T, o) < 5.5 && near >= 3) go(1, T); break;
      case 2: if (T && (T.hp > 260 || cn >= 4)) go(0, boss || T); if (near >= 4) go(1, { x: o.x + (o.x - (T || o).x) * -.8, z: o.z + (o.z - (T || o).z) * -.8 }); break;
      case 3: if (T && (live.length > 8 || boss)) go(0, T); if (live.length > 10 || boss) go(1, T); break;
      case 4: if (T) go(0, T); if (cn >= 4 || near >= 3) go(1, crowd); break;
      case 5: if (hurtN >= 1) go(0, G.ops.filter(p => !p.down).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]); if (downN >= 2 || hurtN >= 4) go(1, o); break;
    }
  }

  function stepOps(dt) {
    const L = leader(), inp = G.input;
    // Threat direction, smoothed: the formation turns to face it
    let tx = 0, tz = 0; for (const e of G.en) { const D = dist(e, L); if (!e.dead && D < 18) { const k = 1 / (1 + D); tx += (e.x - L.x) / (D + .1) * k; tz += (e.z - L.z) / (D + .1) * k; } }
    if (tx || tz) G.threat += angDiff(Math.atan2(tx, tz), G.threat) * Math.min(1, dt * 1.6);
    const anchor = G.order || (G.auto ? (G.autoAt || (G.autoAt = { x: 0, z: 0 })) : L), fs = Math.sin(G.threat), fc = Math.cos(G.threat);
    // Nearest free teammate goes for each downed operator
    const helper = {};
    for (const d of G.ops) if (d.down) { let b = null, bd = 1e9; for (const o of G.ops) if (!o.down && (o !== L || G.auto) && helper[o.i] === undefined) { const D = dist(o, d) - (o.i === 5 ? 5 : 0) - (o.i === 1 ? 2 : 0); if (D < bd) { bd = D; b = o; } } if (b) helper[b.i] = d; }

    for (const o of G.ops) {
      o.cool = Math.max(o.cool - dt, o.firing > 0 ? -.2 : 0); o.firing = Math.max(0, (o.firing || 0) - dt); o.flash -= dt; o.recoil = Math.max(0, o.recoil - dt * 9);
      if (o.firing <= 0) o.spin = Math.max(0, o.spin - dt * .8);
      for (let k = 0; k < 2; k++) o.cds[k] = Math.max(0, o.cds[k] - dt);
      o.cloak = Math.max(0, o.cloak - dt); o.fire = Math.max(0, o.fire - dt); o.rollCd = Math.max(0, o.rollCd - dt); o.slow = Math.max(0, o.slow - dt); o.stunned = Math.max(0, o.stunned - dt);
      if (o.down) {
        if (G.phase === 'wave') o.bleed = Math.max(0, o.bleed - dt);
        const h = G.ops.find(p => !p.down && dist(p, o) < 2 && (p === L || helper[p.i] === o));
        if (h && o.bleed > 0) { o.rev += dt * (h.i === 5 ? .75 : .4); if (o.rev >= 1) revive(o, .45); } else o.rev = Math.max(0, o.rev - dt * .5);
        continue;
      }
      if (o.rel > 0) { o.rel -= dt * (G.rally > 0 ? 1.6 : 1); if (o.rel <= 0) { o.rel = 0; o.ammo = o.mag; emit('reloaded', { o }); } }
      if (G.t - o.hurtT > 5) heal(o, 4 * dt); if (G.m.regen) heal(o, G.m.regen * dt);
      const human = o === L && !G.auto;
      let vx = 0, vz = 0, sp = o.d.spd * G.m.spd * (G.rally > 0 ? 1.2 : 1) * (o.slow > 0 ? .6 : 1);

      if (human) {
        const l = Math.hypot(inp.mx, inp.mz); if (l > .05) { vx = inp.mx / Math.max(1, l) * sp; vz = inp.mz / Math.max(1, l) * sp; }
        if (inp.auto) { o.tgtT -= dt; if (o.tgtT <= 0 || !o.tgt || o.tgt.dead) { o.tgt = chooseTarget(o); o.tgtT = .2; } if (o.tgt && !inp.fire) { inp.ax = o.tgt.x; inp.az = o.tgt.z; shoot(o, o.tgt.x, o.tgt.z); } else if (!inp.fire && l > .1) { inp.ax = o.x + inp.mx * 6; inp.az = o.z + inp.mz * 6; } }
        o.yaw = Math.atan2(inp.ax - o.x, inp.az - o.z);
        if (inp.fire && o.roll <= 0) shoot(o, inp.ax, inp.az);
      } else {
        // Teammate: hold formation, dodge marked ground, keep a little distance, revive friends
        let gx, gz; const H = helper[o.i];
        if (H && H.bleed > 0) { gx = H.x + .8; gz = H.z + .6; }
        else { const f = FORM[o.i]; gx = anchor.x + fs * f[0] + fc * f[1]; gz = anchor.z + fc * f[0] - fs * f[1]; }
        gx = clamp(gx, -HALF + 1, HALF - 1); gz = clamp(gz, -HALF + 1, HALF - 1);
        const dx = gx - o.x, dz = gz - o.z, D = Math.hypot(dx, dz);
        if (D > .5) { const s = Math.min(sp * (D > 6 ? 1.35 : 1.08), D * 4); vx = dx / D * s; vz = dz / D * s; }
        let px = 0, pz = 0;
        for (const z of G.zone) {
          if (z.friend || z.dead) continue;
          if (z.k === 'line') { const rx = o.x - z.x, rz = o.z - z.z, s = Math.sin(z.yaw), c = Math.cos(z.yaw), u = rx * s + rz * c, v = rx * c - rz * s; if (u > -1 && u < z.len + 1 && Math.abs(v) < z.w + 1) { const k = v >= 0 ? 1 : -1; px += c * k * 2; pz -= s * k * 2; } }
          else { const rx = o.x - z.x, rz = o.z - z.z, d = Math.hypot(rx, rz); if (d < z.r + .7) { px += rx / (d + .1) * 2; pz += rz / (d + .1) * 2; } }
        }
        for (const e of G.en) { if (e.dead) continue; const rx = o.x - e.x, rz = o.z - e.z, d = Math.hypot(rx, rz) - e.d.r; const m = o.i === 1 ? .8 : e.d.boss ? 3.4 : 2; if (d < m) { px += rx / (d + e.d.r + .1) * .8; pz += rz / (d + e.d.r + .1) * .8; } }
        const pl = Math.hypot(px, pz); if (pl > .2) { const k = Math.min(1, pl); vx = vx * (1 - k * .8) + px / pl * sp * k; vz = vz * (1 - k * .8) + pz / pl * sp * k; }
        for (const p of G.ops) if (p !== o && !p.down) { const rx = o.x - p.x, rz = o.z - p.z, d = Math.hypot(rx, rz); if (d < 1.1 && d > .01) { vx += rx / d * 2.4; vz += rz / d * 2.4; } }
        o.tgtT -= dt; if (o.tgtT <= 0 || !o.tgt || o.tgt.dead) { o.tgt = chooseTarget(o); o.tgtT = rnd(.15, .35); }
        if (o.tgt) {
          const e = o.tgt, lead = o.d.w.lob ? .5 : dist(o, e) / (o.d.w.v || 40), ex = e.x + (e.vx || 0) * lead, ez = e.z + (e.vz || 0) * lead;
          shoot(o, ex, ez); o.idle = 0;
        } else { o.idle = (o.idle || 0) + dt; if (o.idle > 1 && o.ammo < o.mag * .6) reload(o); if (Math.hypot(vx, vz) > 1) o.yaw += angDiff(Math.atan2(vx, vz), o.yaw) * Math.min(1, dt * 8); }
        if (G.phase === 'wave') autoSkills(o);
      }
      if (o.stunned > 0) vx = vz = 0;
      if (o.d.w.snd === 'mini' && o.firing > 0) { vx *= .72; vz *= .72; }
      if (o.roll > 0) { o.roll -= dt; vx = o.rdx * 15; vz = o.rdz * 15; }
      if (o.dash > 0) {
        o.dash -= dt; vx = o.rdx * 24; vz = o.rdz * 24;
        for (const e of G.en) if (!e.dead && !o.dashHit.has(e) && dist(e, o) < e.d.r + 1.7) { o.dashHit.add(e); hit(e, 95, o, { kb: 15, stun: 1.6, dx: o.rdx, dz: o.rdz, blast: 1, ap: 10, skill: 1 }); emit('ram', { x: e.x, z: e.z }); }
      }
      o.vx = vx; o.vz = vz; o.x += vx * dt; o.z += vz * dt; o.ph += Math.hypot(vx, vz) * dt;
      collide(o, .45);
    }
  }

  /* ---------- Enemies ---------- */
  function foeTarget(e) {
    let b = null, bs = 1e9;
    for (const o of G.ops) if (!o.down && o.cloak <= 0) { const s = dist(e, o) * (o.i === 1 ? .8 : 1); if (s < bs) { bs = s; b = o; } }
    for (const o of G.decoy) { const s = dist(e, o) * .35; if (s < bs) { bs = s; b = o; } }
    if (!b) for (const o of G.ops) if (!o.down) { const s = dist(e, o); if (s < bs) { bs = s; b = o; } }
    return b;
  }
  function eshot(e, a, yaw, D) {
    const P = PROJ[a.p], v = P.v * (a.fast || 1) * (G.diff === 0 ? .85 : 1), m = e.d.r + .2;
    G.eb.push({ x: e.x + Math.sin(yaw) * m, z: e.z + Math.cos(yaw) * m, vx: Math.sin(yaw) * v, vz: Math.cos(yaw) * v, life: ((a.g || 14) + 5) / v, dmg: a.d, p: a.p, aoe: P.aoe || 0, y: e.d.fly ? 2.4 : 1 });
  }
  function warn(e, x, z, r, T, extra) { const w = { k: 'warn', x, z, r, t: 0, T, own: e, ...extra }; G.zone.push(w); return w; }
  function elob(e, a, x, z, w, T) {
    x = clamp(x, -HALF, HALF); z = clamp(z, -HALF, HALF);
    warn(e, x, z, a.aoe, w + T, { land: 1 });
    G.lob.push({ x0: e.x, z0: e.z, x1: x, z1: z, t: -w, T, h: 3 + T * 3.5, aoe: a.aoe, dmg: a.d, p: a.p || 'rock', gas: a.gas, y0: e.d.h * .6 });
  }
  const blast = (x, z, r, d) => { for (const o of G.ops) { const D = dist(o, { x, z }); if (!o.down && D < r + .3) hurt(o, d, x, z); } };

  function startAct(e, i) {
    const a = e.d.a[i], T = e.tgt; e.act = { a, i, t: 0, n: 0, w: a.w * (e.haste > 0 ? .75 : 1) }; e.acd[i] = a.c * rnd(.85, 1.2) * (e.d.boss && e.hp < e.mhp * .5 ? .68 : 1);
    const yaw = Math.atan2(T.x - e.x, T.z - e.z);
    if (a.k !== 'summon' && a.k !== 'heal' && a.k !== 'buff') e.yaw = yaw; e.act.yaw = yaw;
    if (a.k === 'charge') { const z = { k: 'line', x: e.x, z: e.z, yaw, len: a.len + e.d.r, w: e.d.r + .3, t: 0, T: e.act.w, own: e }; G.zone.push(z); e.act.z = z; e.act.hit = new Set(); }
    if (a.k === 'slam') warn(e, e.x, e.z, a.r, e.act.w);
    if (a.k === 'shoot' && a.aim) G.zone.push({ k: 'line', x: e.x, z: e.z, yaw, len: a.g + 4, w: .18, t: 0, T: e.act.w, own: e, thin: 1 });
    if (a.k === 'lob') { const j = rnd(.9), an = rnd(TAU); elob(e, a, T.x + (T.vx || 0) * .35 + Math.sin(an) * j, T.z + (T.vz || 0) * .35 + Math.cos(an) * j, e.act.w, .85 + dist(e, T) * .03); }
    if (e.d.boss || a.k === 'roar') emit('bossact', { e, k: a.k });
  }

  function stepAct(e, dt) {
    const c = e.act, a = c.a, done = () => { e.act = null; e.gap = e.d.boss ? rnd(.5, 1) * (e.hp < e.mhp * .5 ? .6 : 1) : .15; };
    const was = c.t; c.t += dt; const fired = was < c.w && c.t >= c.w;
    switch (a.k) {
      case 'melee': if (fired) { emit('swing', { e }); for (const o of G.ops) { const D = dist(o, e) - e.d.r; if (!o.down && D < a.g + .45 && Math.abs(angDiff(Math.atan2(o.x - e.x, o.z - e.z), e.yaw)) < (e.d.boss ? 1.5 : 1)) { hurt(o, a.d, e.x, e.z); if (!e.d.boss) break; } } } if (c.t > c.w + .22) done(); break;
      case 'shoot': if (c.t < c.w && !a.aim && e.tgt) c.yaw = e.yaw = Math.atan2(e.tgt.x - e.x, e.tgt.z - e.z);
        if (fired) { for (let i = 0; i < a.n; i++) eshot(e, a, c.yaw + (a.n > 1 ? (i / (a.n - 1) - .5) * a.fan : 0) + rnd(-1, 1) * a.spr); emit('eshot', { e, p: a.p }); } if (c.t > c.w + .2) done(); break;
      case 'burst': if (e.tgt) { const y = Math.atan2(e.tgt.x - e.x, e.tgt.z - e.z); e.yaw += clamp(angDiff(y, e.yaw), -dt * 1.7, dt * 1.7); }
        while (c.t > c.w + c.n * .085 && c.n < a.n) { c.n++; eshot(e, a, e.yaw + rnd(-1, 1) * a.spr); if (c.n % 2) emit('eshot', { e, p: a.p }); } if (c.n >= a.n) done(); break;
      case 'lob': if (fired) emit('eshot', { e, p: 'lob' }); if (c.t > c.w + .25) done(); break;
      case 'charge':
        if (c.t >= c.w) {
          const T = a.len / a.v; e.x += Math.sin(c.yaw) * a.v * dt; e.z += Math.cos(c.yaw) * a.v * dt; e.dashing = 1; e.ph += a.v * dt;
          for (const o of G.ops) if (!o.down && !c.hit.has(o) && dist(o, e) < e.d.r + .75) { c.hit.add(o); hurt(o, a.d, e.x, e.z); if (o.roll <= 0) { o.x += Math.cos(c.yaw) * 1.2; o.z -= Math.sin(c.yaw) * 1.2; } }
          if (fired) emit('charge', { e });
          if (c.t > c.w + T) { e.dashing = 0; done(); }
        } break;
      case 'slam': if (fired) { emit('slam', { x: e.x, z: e.z, r: a.r }); blast(e.x, e.z, a.r, a.d); } if (c.t > c.w + .35) done(); break;
      case 'heal': if (fired) { let b = null, m = 1; for (const f of G.en) if (!f.dead && f !== e && dist(e, f) < a.g && f.hp / f.mhp < m) { m = f.hp / f.mhp; b = f; } if (b) { b.hp = Math.min(b.mhp, b.hp + a.d * DIFFS[G.diff].hp); emit('eheal', { a: e, b }); } } if (c.t > c.w + .2) done(); break;
      case 'buff': if (fired) { for (const f of G.en) if (!f.dead && dist(e, f) < a.g) f.haste = 4.5; emit('pulse', { x: e.x, z: e.z, r: Math.min(a.g, 9), c: '#ff5a3c' }); } if (c.t > c.w + .2) done(); break;
      case 'roar': if (fired) { for (const f of G.en) if (!f.dead) f.haste = 5; for (const o of G.ops) if (!o.down && dist(o, e) < 9) o.slow = 2; emit('roar', { e }); } if (c.t > c.w + .5) done(); break;
      case 'summon': if (fired && G.en.length < 60) { let n = a.n; while (n > 0) { const k = Math.min(4, n); n -= k; const an = rnd(TAU); rift(Array(k).fill(a.e), false, { x: clamp(e.x + Math.sin(an) * 5, -19, 19), z: clamp(e.z + Math.cos(an) * 5, -19, 19) }); } } if (c.t > c.w + .3) done(); break;
      case 'ring': if (fired) { const o = rnd(TAU); for (let i = 0; i < a.n; i++) eshot(e, { ...a, g: 14 }, o + i / a.n * TAU); emit('eshot', { e, p: a.p }); } if (c.t > c.w + .3) done(); break;
      case 'barrage': if (fired) { const L = standing(); for (let i = 0; i < a.n; i++) { const o = pick(L) || e, j = i < 2 ? 1 : 4.5; const x = o.x + rnd(-j, j), z = o.z + rnd(-j, j); later(i * .13, () => { if (!e.dead) { elob(e, a, x, z, 0, 1.25); if (i % 2 === 0) emit('eshot', { e, p: 'lob' }); } }); } } if (c.t > c.w + .5) done(); break;
    }
  }

  function stepEnemies(dt) {
    const N = G.en.length;
    for (let i = 0; i < N; i++) {
      const e = G.en[i]; if (e.dead) continue;
      const d = e.d, ox = e.x, oz = e.z; e.age += dt; e.flash -= dt; e.gap -= dt; e.haste = Math.max(0, e.haste - dt); e.slow = Math.max(0, e.slow - dt);
      for (let k = 0; k < e.acd.length; k++) e.acd[k] -= dt;
      if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) + dt; if (e.bt > .33) { e.bt = 0; hit(e, e.burnD * (d.boss ? 1.6 : 1), e.burnO, { dot: 1 }); if (e.dead) continue; } } else e.burnD = 0;
      if (e.kx || e.kz) { e.x += e.kx * dt; e.z += e.kz * dt; const k = Math.exp(-7 * dt); e.kx *= k; e.kz *= k; if (Math.abs(e.kx) + Math.abs(e.kz) < .05) e.kx = e.kz = 0; }
      if (e.stun > 0) { e.stun -= dt; e.moving = 0; collide(e, d.r * .8, e); continue; }
      e.tgtT -= dt; if (e.tgtT <= 0 || !e.tgt || e.tgt.down || e.tgt.t <= 0) { e.tgt = foeTarget(e); e.tgtT = rnd(.3, .6); }
      const T = e.tgt; if (!T || e.age < .25) continue;
      const dx = T.x - e.x, dz = T.z - e.z, D = Math.hypot(dx, dz) || .01, gapD = D - d.r;
      if (e.act) stepAct(e, dt);
      else {
        if (e.gap <= 0) {
          const ready = [];
          for (let k = 0; k < d.a.length; k++) { const a = d.a[k]; if (e.acd[k] > 0 || gapD > a.g || gapD < (a.min || 0)) continue; if (a.sync && (G.t % 2.6) > .3) continue; if (a.k === 'heal' && !G.en.some(f => !f.dead && f !== e && f.hp < f.mhp * .9 && dist(e, f) < a.g)) continue; if (a.k === 'summon' && G.en.length > 34) continue; ready.push(k); }
          if (ready.length) startAct(e, d.boss ? pick(ready) : ready[0]);
        }
        if (!e.act) {
          let mx = 0, mz = 0; const ux = dx / D, uz = dz / D;
          if (d.mv === 'chase') { if (gapD > .55) { mx = ux; mz = uz; } }
          else if (d.mv === 'range') { const R = d.a[0].g * .78; if (gapD > R) { mx = ux; mz = uz; } else if (gapD < R * .42) { mx = -ux * .8; mz = -uz * .8; } else { mx = uz * e.side * .35; mz = -ux * e.side * .35; if (Math.random() < dt * .4) e.side *= -1; } }
          else if (d.mv === 'orbit') { const R = Math.min(9, d.a[0].g * .75); const k = clamp((D - R) / 3, -1, 1); mx = uz * e.side * (1 - Math.abs(k) * .6) + ux * k; mz = -ux * e.side * (1 - Math.abs(k) * .6) + uz * k; if (Math.abs(e.x) > HALF - 1.5 || Math.abs(e.z) > HALF - 1.5) { mx -= e.x / HALF * .8; mz -= e.z / HALF * .8; if (Math.random() < dt) e.side *= -1; } }
          // A big unit can wedge between scenery and the edge: if it is trying to close in and gets nowhere, let it shove through
          e.shove = Math.max(0, (e.shove || 0) - dt);
          if (!d.fly && mx * ux + mz * uz > .5) { e.stT = (e.stT || 0) + dt; if (e.stX === undefined) { e.stX = e.x; e.stZ = e.z; } if (e.stT > 1.2) { if (Math.hypot(e.x - e.stX, e.z - e.stZ) < d.v * .3) e.shove = 1.6; e.stT = 0; e.stX = e.x; e.stZ = e.z; } }
          // Steer around scenery
          if (!d.fly && !e.shove && (mx || mz)) for (const b of G.obs) { const rx = b.x - e.x, rz = b.z - e.z, q = Math.hypot(rx, rz), m = b.r + d.r + .5; if (q < m && rx * mx + rz * mz > 0) { const s = rz * mx - rx * mz >= 0 ? 1.1 : -1.1; mx += rz / q * s; mz -= rx / q * s; } }
          let inZone = 0; for (const z of G.zone) if (z.k === 'heal' && z.o && lvl('suture') && Math.hypot(z.x - e.x, z.z - e.z) < z.r) inZone = 1;
          const sp = d.v * (e.haste > 0 ? 1.35 : 1) * (e.slow > 0 || inZone ? .55 : 1), l = Math.hypot(mx, mz);
          if (l > .01) { const k = sp / Math.max(1, l); e.x += mx * k * dt; e.z += mz * k * dt; e.moving = 1; e.ph += sp * Math.min(1, l) * dt; } else e.moving = 0;
          const fy = d.mv === 'orbit' && !d.fly && d.r > 1 ? Math.atan2(mx, mz) : Math.atan2(dx, dz); e.yaw += angDiff(fy, e.yaw) * Math.min(1, dt * (d.sh ? 2.6 : d.boss ? 3.5 : 7));
        } else e.moving = 0;
      }
      // Keep units from stacking
      for (let j = i + 1; j < N; j++) { const f = G.en[j]; if (f.dead || !!f.d.fly !== !!d.fly) continue; const rx = e.x - f.x, rz = e.z - f.z, m = (d.r + f.d.r) * .92; if (Math.abs(rx) > m || Math.abs(rz) > m) continue; const q = Math.hypot(rx, rz); if (q < m && q > .001) { const p = (m - q) * .5, a = f.d.r * f.d.r, b = d.r * d.r, s = a + b; e.x += rx / q * p * 2 * a / s; e.z += rz / q * p * 2 * a / s; f.x -= rx / q * p * 2 * b / s; f.z -= rz / q * p * 2 * b / s; } }
      if (d.fly) { e.x = clamp(e.x, -HALF, HALF); e.z = clamp(e.z, -HALF, HALF); } else if (d.mv === 'static') { e.x = ox; e.z = oz; } else collide(e, d.r * .8, e);
      e.vx = (e.x - ox) / dt * .6 + (e.vx || 0) * .4; e.vz = (e.z - oz) / dt * .6 + (e.vz || 0) * .4;
    }
    if (G.en.some(e => e.dead)) G.en = G.en.filter(e => !e.dead);
  }

  /* ---------- Projectiles, zones, gadgets ---------- */
  function stepShots(dt) {
    for (const b of G.bul) {
      const x0 = b.x, z0 = b.z; b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      const sx = b.x - x0, sz = b.z - z0, L2 = sx * sx + sz * sz || 1e-6, L = Math.sqrt(L2);
      for (const e of G.en) {
        if (e.dead || (b.hit && b.hit.has(e))) continue;
        const u = clamp(((e.x - x0) * sx + (e.z - z0) * sz) / L2, 0, 1), px = x0 + sx * u - e.x, pz = z0 + sz * u - e.z, R = e.d.r + .18;
        if (px * px + pz * pz < R * R) {
          hit(e, b.dmg, b.o, { kb: b.kb, dx: sx / L, dz: sz / L, ap: b.ap, burn: b.burn, skill: b.tur });
          if (b.pierce-- > 0) (b.hit || (b.hit = new Set())).add(e); else { b.life = -1; break; }
        }
      }
      if (Math.abs(b.x) > HALF + 3 || Math.abs(b.z) > HALF + 3) b.life = -1;
    }
    G.bul = G.bul.filter(b => b.life > 0);
    for (const b of G.eb) {
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt; let gone = false;
      for (const w of G.wall) if (Math.hypot(b.x - w.x, b.z - w.z) < w.r + .15) { gone = true; emit('block', { x: b.x, z: b.z }); break; }
      if (!gone) for (const w of G.obs) if (Math.hypot(b.x - w.x, b.z - w.z) < w.r * .85) { gone = true; emit('spark', { x: b.x, z: b.z }); break; }
      if (!gone) for (const o of G.decoy) if (Math.hypot(b.x - o.x, b.z - o.z) < .7) { gone = true; break; }
      if (!gone) for (const o of G.ops) if (!o.down && Math.hypot(b.x - o.x, b.z - o.z) < .55) { if (o.roll > 0 || o.dash > 0) continue; if (!b.aoe) hurt(o, b.dmg, b.x, b.z); gone = true; break; }
      if (Math.abs(b.x) > HALF + 2 || Math.abs(b.z) > HALF + 2) b.life = -1;
      if (gone || b.life <= 0) { if (b.aoe) { emit('boom', { x: b.x, z: b.z, r: b.aoe, foe: 1 }); blast(b.x, b.z, b.aoe, b.dmg); } b.life = -1; }
    }
    G.eb = G.eb.filter(b => b.life > 0);
    for (const l of G.lob) {
      l.t += dt; if (l.e && !l.e.dead) { l.x1 += (l.e.x - l.x1) * Math.min(1, dt * 6); l.z1 += (l.e.z - l.z1) * Math.min(1, dt * 6); }
      if (l.t < l.T) continue; l.done = 1;
      if (l.mine) G.zone.push({ k: 'mine', friend: true, x: l.x1, z: l.z1, r: 1.3, t: 0, T: 22, o: l.o });
      else if (l.friend) {
        explode(l.x1, l.z1, l.aoe, l.dmg, l.o, { ap: l.ap, skill: l.skill });
        if (l.cl) for (let i = 0; i < 3; i++) { const a = rnd(TAU); G.lob.push({ x0: l.x1, z0: l.z1, x1: l.x1 + Math.sin(a) * 1.8, z1: l.z1 + Math.cos(a) * 1.8, t: 0, T: .3, h: 1.2, aoe: 1.5, dmg: 24, friend: true, o: l.o, p: 'gren', ap: 12 }); }
      } else {
        const hitWall = G.wall.some(w => Math.hypot(w.x - l.x1, w.z - l.z1) < 1);
        emit(l.p === 'arrow' || l.p === 'spear' ? 'stick' : 'boom', { x: l.x1, z: l.z1, r: l.aoe, foe: 1, p: l.p });
        if (!hitWall) blast(l.x1, l.z1, l.aoe, l.dmg);
        if (l.gas) G.zone.push({ k: 'gas', x: l.x1, z: l.z1, r: l.aoe, t: 0, T: l.gas, d: 13 });
      }
    }
    G.lob = G.lob.filter(l => !l.done);
    for (const z of G.zone) {
      z.t += dt;
      if (z.k === 'heal') { for (const o of G.ops) if (Math.hypot(o.x - z.x, o.z - z.z) < z.r) { if (o.down) o.rev += dt * .3; else heal(o, 15 * dt); } if (lvl('suture')) for (const e of G.en) if (!e.dead && Math.hypot(e.x - z.x, e.z - z.z) < z.r) { e.burn = .5; e.burnD = Math.max(e.burnD, 12); e.burnO = z.o; } }
      if (z.k === 'gas') for (const o of G.ops) if (!o.down && Math.hypot(o.x - z.x, o.z - z.z) < z.r) { z.tick = (z.tick || 0) + dt; if (z.tick > .4) { z.tick = 0; for (const p of G.ops) if (!p.down && Math.hypot(p.x - z.x, p.z - z.z) < z.r) hurt(p, z.d * .5, z.x, z.z, true); } break; }
      if (z.k === 'mine' && z.t > .3) for (const e of G.en) if (!e.dead && !e.d.fly && Math.hypot(e.x - z.x, e.z - z.z) < z.r + e.d.r * .7) { z.dead = true; explode(z.x, z.z, 2.4, 125, z.o, { stun: 2, skill: 1, ap: 12 }); emit('zap', { x: z.x, z: z.z }); break; }
      if (z.k === 'line' && z.own && z.own.dead) z.dead = true;
    }
    G.zone = G.zone.filter(z => !z.dead && z.t < z.T);
    for (const w of G.wall) w.t -= dt; G.wall = G.wall.filter(w => w.t > 0);
    for (const d of G.decoy) d.t -= dt; G.decoy = G.decoy.filter(d => d.t > 0);
    for (const t of G.tur) {
      t.t -= dt; t.cool -= dt; t.recoil = Math.max(0, t.recoil - dt * 9); let b = null, bd = 10.5;
      for (const e of G.en) { const D = dist(e, t) - e.d.r; if (!e.dead && e.age > .3 && D < bd) { bd = D; b = e; } }
      if (b) { const y = Math.atan2(b.x - t.x, b.z - t.z); t.yaw += angDiff(y, t.yaw) * Math.min(1, dt * 12); if (t.cool <= 0 && Math.abs(angDiff(y, t.yaw)) < .3) { t.cool = .11; t.recoil = 1; const a = t.yaw + rnd(-.05, .05), x = t.x + Math.sin(a) * .9, z = t.z + Math.cos(a) * .9; G.bul.push({ x, z, vx: Math.sin(a) * 44, vz: Math.cos(a) * 44, life: .32, dmg: 14, pierce: G.m.pierce, kb: .5, o: t.o, ap: 2, w: 'turret', hit: null, tur: 1 }); emit('shot', { o: t.o, x, z, yaw: a, w: 'turret' }); } }
    }
    G.tur = G.tur.filter(t => t.t > 0);
    for (const p of G.pickup) {
      p.t += dt; let b = null, bd = 2.6; for (const o of G.ops) { const D = dist(o, p); if (!o.down && D < bd) { bd = D; b = o; } }
      if (b) { p.x += (b.x - p.x) * dt * 9; p.z += (b.z - p.z) * dt * 9; if (bd < .8) { p.t = 99; if (p.k === 'med') for (const o of G.ops) heal(o, o.mhp * .22); else for (const o of G.ops) { o.cds[0] = Math.max(0, o.cds[0] - 6); o.cds[1] = Math.max(0, o.cds[1] - 6); } emit('pickup', { k: p.k, x: p.x, z: p.z }); } }
    }
    G.pickup = G.pickup.filter(p => p.t < 25);
  }

  /* ---------- Main step ---------- */
  function step(dt) {
    G.dt = dt; G.t += dt; G.time += dt; G.rally = Math.max(0, G.rally - dt);
    if (G.pending === undefined) { G.pending = 0; G.bossN = 0; }
    for (const j of G.jobs) j.t -= dt; const due = G.jobs.filter(j => j.t <= 0); if (due.length) { G.jobs = G.jobs.filter(j => j.t > 0); for (const j of due) j.fn(); }
    if (G.phase === 'lull') { G.lull -= dt; if (G.lull <= 0) { G.pending = 0; startWave(G.wave + 1); } }
    if (G.phase === 'wave') {
      G.spawnT -= dt;
      const cap = 32 + Math.min(10, G.era);
      if (G.queue.length && G.spawnT <= 0 && G.en.length + G.pending < cap) { const q = G.queue.shift(); rift(Array(q.c).fill(q.id)); G.spawnT = rnd(.7, 1.5); }
      if (!G.queue.length && !G.en.length && G.pending <= 0 && !G.jobs.length) {
        G.eb = []; G.zone = G.zone.filter(z => z.friend); G.lob = G.lob.filter(l => l.friend);
        for (const o of G.ops) { if (o.down) revive(o, .5); else heal(o, o.mhp * .4); }
        if (G.wave + 1 >= G.waves) { G.phase = 'won'; emit('won'); }
        else { G.phase = 'lull'; G.lull = 3.2; emit('clear', { w: G.wave }); }
      }
    }
    stepOps(dt); if (G.phase === 'fail') return;
    stepEnemies(dt); stepShots(dt);
  }

  return { create, startEra, step, skill, swap, roll, reload, mods, spawn: (id, x, z) => spawn(id, x, z, true), get G() { return G; }, lvl };
})();
