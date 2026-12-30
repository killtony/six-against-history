'use strict';
/* Draws the state in Sim.G. Every moving thing is instanced, so a crowd costs a few dozen draw calls. */

const R = (() => {
  let ren, scene, cam, sun, hemi, W = 1, Ht = 1, octx, world = null, shake = 0, zoom = 1, calm = false, lowQ = 0;
  const tgt = new THREE.Vector3(), pools = {}, fx = {}, parts = [], rings = [], beams = [], nums = [], flyers = [], ambient = [];
  const m4 = new THREE.Matrix4(), root = new THREE.Matrix4(), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), sc = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color();
  const MS = { rex: 2.35, raptor: .82, pachy: 1.05, quetz: 1, giganto: 2.3, gorilla: 1.25, slinga: 1.05, chief: 1.3, mammoth: .95, lugal: 1.35, pharaoh: 1.3, legate: 1.35, blackk: 1.4, daimyo: 1.35, emperor: 1.35, titan: 1.42, landship: 1.12, ltank: 1.05, gallow: 1.15, warwolf: 1, anom: .95, amoebite: .52, centurion: 1.1, trike: 1, bear: 1, xvega: 1.12, xrook: 1.16, xwraith: 1.12, xox: 1.2, xfuse: 1.12, xsuture: 1.12, drone: 1.05 };
  const OPSC = 1.08;
  const lit = () => new THREE.MeshLambertMaterial({ vertexColors: true });
  let mat;

  /* ---------- Unlit effect pools with per-instance colour and alpha ---------- */
  class Pool {
    constructor(geo, cap, order = 5, depth = true) {
      const mt = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide,
        vertexShader: 'attribute vec4 aC;varying vec4 vC;void main(){vC=aC;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 vC;void main(){gl_FragColor=vC;}' });
      this.m = new THREE.InstancedMesh(geo, mt, cap); this.cap = cap; this.n = 0; this.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.c.setUsage(THREE.DynamicDrawUsage); this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aC', this.c); this.m.frustumCulled = false; this.m.renderOrder = order; scene.add(this.m);
    }
    add(x, y, z, sx, sy, sz, rx, ry, rz, c, a) { if (this.n >= this.cap) return; eu.set(rx, ry, rz); q4.setFromEuler(eu); v3.set(x, y, z); sc.set(sx, sy, sz); m4.compose(v3, q4, sc); this.m.setMatrixAt(this.n, m4); col.set(c); this.c.setXYZW(this.n, col.r, col.g, col.b, a); this.n++; }
    flush() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = true; this.c.needsUpdate = true; } this.n = 0; }
  }

  /* ---------- Model pools ---------- */
  function pool(id) {
    if (pools[id]) return pools[id];
    const d = EN[id], src = (OPM[id] || M[(d && d.m) || id])(), cap = d ? (d.boss ? 8 : 80) : 12, P = { id, anim: src.anim, style: src.style, parts: [], n: 0, cap, pal: [], s: MS[id] || (OPM[id] ? OPSC : (d && d.sc) || 1), f: 3.3 / (.55 + (d ? d.r : .5) * .8) };
    for (const role in src.parts) {
      const p = src.parts[role], g = Geo.build(p.g), im = new THREE.InstancedMesh(g, mat, cap);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); im.castShadow = true; im.receiveShadow = false; im.frustumCulled = false; im.count = 0; im.visible = false; scene.add(im);
      P.parts.push({ role, p: p.p, im }); for (const q of p.g) if (P.pal.length < 40) P.pal.push(q.c);
    }
    return pools[id] = P;
  }
  const ez = t => t * t * (3 - 2 * t), O = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0, s: 1 };

  function pose(P, role, a) {
    O.rx = O.ry = O.rz = O.x = O.y = O.z = 0; O.s = 1;
    const w = Math.sin(a.ph * P.f), mv = a.mv, p = a.p, q = a.q, t = a.t, style = P.style;
    if (role[0] === 'r' && role.startsWith('rotor')) { O.ry = t * 40; return; }
    if (role.startsWith('wheel')) { O.rx = a.ph / .55; return; }
    switch (P.anim) {
      case 'biped': {
        const bob = Math.abs(Math.cos(a.ph * P.f)) * .06 * mv;
        if (role === 'legL') { O.rx = w * .8 * mv; O.ry = a.ly; } else if (role === 'legR') { O.rx = -w * .8 * mv; O.ry = a.ly; }
        else O.y = bob;
        if (role === 'body' || role === 'head') O.rx = mv * .06;
        if (role === 'arms') { O.z = -a.rec * .13; O.rx = -a.rec * .07 + Math.sin(t * 2) * .015; if (a.reload) O.rx = .45 + Math.sin(t * 14) * .08; }
        if (role === 'armL') O.rx = -.12 - w * .35 * mv;
        if (role === 'cape') O.rx = .12 + mv * .45 + Math.sin(t * 6) * .07;
        if (role === 'armR') armR(style, w, mv, p, q);
        break;
      }
      case 'quad':
        if (role === 'legFL' || role === 'legBR') O.rx = w * .65 * mv; else if (role === 'legFR' || role === 'legBL') O.rx = -w * .65 * mv;
        else if (role === 'head') { O.rx = Math.sin(a.ph * P.f + 1) * .09 * mv - p * .35 + q * .5; }
        else if (role === 'tail') O.ry = Math.sin(t * 4) * .3; else if (role === 'trunk') O.rx = Math.sin(t * 1.6) * .25 - p * .9 + q * .8;
        else if (role === 'armR') { armR(style, 0, 0, p, q); O.y += Math.abs(w) * .05 * mv; } else if (role === 'arms') O.z = -a.rec * .12; else if (role === 'armL') O.rx = -.3;
        else if (role === 'body' || role === 'rider') O.y = Math.abs(w) * .05 * mv;
        break;
      case 'ape':
        if (role === 'legL') O.rx = w * .6 * mv; else if (role === 'legR') O.rx = -w * .6 * mv;
        else if (role === 'armL') O.rx = -w * .6 * mv - ez(p) * 2.7 * (1 - q); else if (role === 'armR') O.rx = w * .6 * mv - ez(p) * 2.7 * (1 - q);
        else O.y = Math.abs(w) * .08 * mv + p * (1 - q) * .1;
        break;
      case 'theropod':
        if (role === 'legL') O.rx = w * .75 * mv; else if (role === 'legR') O.rx = -w * .75 * mv;
        else { O.y = Math.abs(w) * .07 * mv; if (role === 'tail') O.ry = Math.sin(t * 3 + a.ph) * .28; if (role === 'jaw') { O.rx = .08 + Math.max(0, Math.sin(t * 2.2)) * .12 + p * .7 * (1 - q); O.z = q * (1 - q) * 1.4; } if (role === 'head') { O.rx = -p * .3 * (1 - q); O.z = q * (1 - q) * 1.4; } }
        break;
      case 'swim': if (role === 'tail') O.ry = Math.sin(t * 13 + a.ph) * .55; else if (role === 'armL' || role === 'armR') O.rx = .1 + Math.sin(t * 3) * .12 + p * .6 - q * .5; O.y = Math.sin(t * 3 + a.ph) * .08; break;
      case 'crawl': O.rz = Math.sin(t * 16) * .05 * mv; O.y = .03; break;
      case 'hover': O.y = Math.sin(t * 4 + a.ph) * .1; O.rx = -p * .3 * (1 - q); break;
      case 'fly': if (role === 'wingL') O.rz = Math.sin(t * 7) * .5 + .1; else if (role === 'wingR') O.rz = -Math.sin(t * 7) * .5 - .1; O.y = Math.sin(t * 2.4) * .14; break;
      case 'blob': if (role === 'head') O.y = Math.sin(t * 3) * .06; break;
      case 'tank': if (role === 'turret') O.z = -a.rec * .25; else O.y = Math.sin(a.ph * 9) * .012 * mv; break;
      case 'treb': if (role === 'arm') { O.ry = PI; O.rx = .62 - ez(q) * 2.5 + (1 - a.set) * 0; } break;
    }
  }
  function armR(style, w, mv, p, q) {
    if (style === 'thrust') { O.rx = -.12 + w * .12 * mv; O.z = -ez(p) * .5 + ez(q) * 1.15 * (p >= 1 ? 1 : 0); }
    else if (style === 'lance') { O.rx = -.3 + mv * .22 - ez(p) * 1.4 * (1 - q) + q * .2; }
    else if (style === 'throw') O.rx = -.5 + w * .3 * mv - ez(p) * 2.3 * (1 - q) - q * (1 - q) * 1;
    else O.rx = -.35 + w * .3 * mv - ez(p) * 2.4 * (1 - q);
  }

  const AN = { ph: 0, mv: 0, p: 0, q: 0, t: 0, rec: 0, ly: 0, reload: 0, set: 0 };
  function draw(id, x, y, z, yaw, s, o = {}, flash = 0, tint) {
    const P = pool(id); if (P.n >= P.cap) return;
    AN.ph = o.ph || 0; AN.mv = o.mv || 0; AN.p = o.p || 0; AN.q = o.q || 0; AN.t = o.t ?? time; AN.rec = o.rec || 0; AN.ly = o.ly || 0; AN.reload = o.reload || 0;
    s *= P.s; let sx = s, sy = s;
    if (P.anim === 'blob') { const k = Math.sin(AN.t * 3.4 + AN.ph) * .07 + AN.p * .16 * (1 - AN.q); sx = s * (1 - k); sy = s * (1 + k * 1.4); }
    if (P.anim === 'fly') y += o.y0 ?? 2.6;
    eu.set(o.tx || 0, yaw, o.tz || 0); q4.setFromEuler(eu); v3.set(x, y, z); sc.set(sx, sy, sx); root.compose(v3, q4, sc);
    const i = P.n++;
    for (const pt of P.parts) {
      pose(P, pt.role, AN); eu.set(O.rx, O.ry, O.rz); q4.setFromEuler(eu); v3.set(pt.p[0] + O.x, pt.p[1] + O.y, pt.p[2] + O.z); sc.set(1, 1, 1); m4.compose(v3, q4, sc).premultiply(root); pt.im.setMatrixAt(i, m4);
      const c3 = pt.im.instanceColor; if (flash > 0) { const k = flash === 2 ? .55 : 1; c3.setXYZ(i, 1 + 1.6 * k, 1 + 1.4 * k, 1 + 1.2 * k); } else if (tint) c3.setXYZ(i, tint[0], tint[1], tint[2]); else c3.setXYZ(i, 1, 1, 1);
    }
  }
  function flushModels() { for (const k in pools) { const P = pools[k]; for (const pt of P.parts) { pt.im.count = P.n; pt.im.visible = P.n > 0; if (P.n) { pt.im.instanceMatrix.needsUpdate = true; pt.im.instanceColor.needsUpdate = true; } } P.n = 0; } }

  /* ---------- World ---------- */
  function buildWorld(E, props, size = 24) {
    if (world) { scene.remove(world); world.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    world = new THREE.Group(); scene.add(world); const r = seeded(E.n.length * 97 + E.gr[0].charCodeAt(2)), n = size, box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    { const c = new Float32Array(box.attributes.position.count * 3).fill(1); box.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    const inst = (g, cap, cast, recv) => { const im = new THREE.InstancedMesh(g, mat, cap); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); im.castShadow = cast; im.receiveShadow = recv; im.frustumCulled = false; world.add(im); return im; };
    const put = (im, i, x, y, z, sx, sy, sz, ry, c, k = 1) => { eu.set(0, ry, 0); q4.setFromEuler(eu); v3.set(x, y, z); sc.set(sx, sy, sz); m4.compose(v3, q4, sc); im.setMatrixAt(i, m4); col.set(c); im.instanceColor.setXYZ(i, col.r * k, col.g * k, col.b * k); };
    // Ground: square tiles, coloured in soft patches
    const tiles = inst(box, n * n, false, true), ns = Array.from({ length: 81 }, () => r());
    const noise = (x, z) => { const u = x / 4, v = z / 4, i = u | 0, j = v | 0, f = ez(u - i), g = ez(v - j), at = (a, b) => ns[(b % 9) * 9 + a % 9]; return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; };
    let i = 0;
    for (let a = 0; a < n; a++) for (let b2 = 0; b2 < n; b2++) {
      const x = (a - n / 2 + .5) * 2, z = (b2 - n / 2 + .5) * 2, v = noise(a, b2); let c = E.gr[clamp((v * 1.5 - .25) * E.gr.length + r() * .8, 0, E.gr.length - 1) | 0], k = .97 + r() * .06, h = -r() * .05;
      if (E.pat === 'road') { if (Math.abs(x) < 5) { c = '#3f444b'; h = -.08; } else if (Math.abs(x) < 7) { c = '#b9bec4'; h = 0; } }
      if (E.pat === 'plaza') { const D = Math.max(Math.abs(x), Math.abs(z)); if (D < 9) k = (a + b2) % 2 ? 1.07 : .95; if (D > 9 && D < 11) { c = shade(E.gr[3], .86); } }
      if (E.pat === 'mud' && v > .6) { c = shade(E.st[1], .95); h = -.1; }
      put(tiles, i++, x, -.5 + h, z, 1.97, 1, 1.97, 0, c, k);
    }
    // Strata: the block of ground this fight was cut out of
    const st = inst(box, 260, false, true); i = 0; const S = n * 2; let y = -1;
    E.st.forEach((c, l) => { const hh = [1.6, 2.2, 2.8][l]; put(st, i++, -l * .3, y - hh / 2, -l * .3, S - .1 - l * .9, hh, S - .1 - l * .9, 0, c); for (let k = 0; k < 40; k++) { const side = k % 2, u = (r() - .5) * (S - 3), w = 1 + r() * 2.6, h2 = hh * (.3 + r() * .5), off = S / 2 - l * .75 - .25 + r() * .3; put(st, i++, side ? off : u, y - r() * hh * .7 - h2 / 2, side ? u : off, side ? .7 : w, h2, side ? w : .7, 0, c, .84 + r() * .34); } y -= hh; });
    if (E.pat === 'road') for (let k = 0; k < 12; k++) put(st, i++, 0, -.07, (k - 5.5) * 4, .28, .03, 2, 0, '#efe9d8');
    st.count = i;
    // Scenery, one instanced mesh per kind
    const by = {}; for (const p of props) (by[p.k] = by[p.k] || []).push(p);
    const rk = new THREE.Color(E.rk);
    for (const k in by) {
      const src = PROP[k]().map(g => g.c === N ? { ...g, c: '#' + rk.getHexString() } : g), im = inst(Geo.build(src), by[k].length, !['pebble', 'puddle', 'crater', 'slime', 'grass', 'flower', 'shell'].includes(k), true);
      by[k].forEach((p, j) => put(im, j, p.x, -.02, p.z, p.s, p.s, p.s, p.rot, '#ffffff', .94 + r() * .12));
    }
    sun.color.set(E.sun); hemi.groundColor.set(E.st[0]).lerp(new THREE.Color('#ffffff'), .25);
    document.body.style.setProperty('--bg1', E.bg[0]); document.body.style.setProperty('--bg2', E.bg[1]);
    ambient.length = 0; const amb = E.amb; if (amb) for (let k = 0; k < 90; k++) ambient.push({ x: rnd(-24, 24), y: rnd(0, 11), z: rnd(-24, 24), s: rnd(.05, .15), v: rnd(.6, 1.4), k: amb[0], c: amb[1], p: rnd(TAU) });
    parts.length = rings.length = beams.length = nums.length = flyers.length = 0;
  }

  /* ---------- Effects ---------- */
  function puff(n, x, y, z, cs, o = {}) {
    const k = calm ? .5 : lowQ ? .6 : 1; n = Math.ceil(n * k);
    for (let i = 0; i < n && parts.length < 650; i++) { const a = rnd(TAU), sp = rnd(.2, 1) * (o.v || 5), T = rnd(.5, 1) * (o.T || .7); parts.push({ x: x + rnd(-1, 1) * (o.r || .1), y: y + rnd(-1, 1) * (o.r || .1) * .6, z: z + rnd(-1, 1) * (o.r || .1), vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: rnd(.2, 1) * (o.up ?? 5), t: 0, T, s: rnd(.5, 1) * (o.s || .2), c: Array.isArray(cs) ? pick(cs) : cs, g: o.g ?? 14, glow: o.glow, rot: rnd(6) }); }
  }
  const ringFx = (x, z, r, c, T = .45, r0 = .2, y = .07) => { if (rings.length < 60) rings.push({ x, y, z, r, r0, c, t: 0, T }); };
  const jolt = v => { if (!calm) shake = Math.min(1.1, Math.max(shake, v)); };
  const FIRE = ['#fff3c0', '#ffc84a', '#ff8a2a', '#e5482d'], SMOKE = ['#6b655e', '#857d74', '#544f4a'];

  function onEvent(v, G) {
    switch (v.t) {
      case 'shot': {
        const big = v.w === 'sniper' ? 1.5 : v.w === 'shotgun' ? 1.4 : v.w === 'mini' ? .7 : 1, sx = Math.sin(v.yaw), sz = Math.cos(v.yaw);
        if (v.w === 'missile') { puff(3, v.x, 1.8, v.z, SMOKE, { v: 1.5, up: 1, g: -1, s: .22 }); break; }
        beams.push({ x: v.x, y: 1.22, z: v.z, yaw: v.yaw, L: .7 * big, w: .24 * big, c: '#ffe79a', t: 0, T: .05 });
        if (v.w === 'sniper') { puff(6, v.x, 1.2, v.z, SMOKE, { v: 2, up: 1, g: -1, s: .18 }); if (v.o.i === G.ctrl) jolt(.16); }
        else if (v.w !== 'thump' && Math.random() < .5) parts.push({ x: v.x - sx * .9, y: 1.2, z: v.z - sz * .9, vx: -sz * rnd(1, 3), vy: rnd(2, 4), vz: sx * rnd(1, 3), t: 0, T: .5, s: .08, c: '#e0b040', g: 16, rot: 0 });
        if (v.w === 'shotgun' && v.o.i === G.ctrl) jolt(.1); break;
      }
      case 'hit': {
        const e = v.e, P = pool(e.id);
        if (!v.dot) { if (v.blocked) puff(2, v.x, v.y, v.z, '#fff6d8', { v: 6, up: 3, s: .09, T: .25, glow: 1 }); else puff(v.n > 60 ? 6 : 2, v.x, v.y, v.z, P.pal, { v: 4, up: 4, s: .15, T: .45 }); }
        let k = e.numFx; if (k && k.t < .22 && !v.crit && !k.crit) { k.n += v.n; k.t = Math.min(k.t, .1); } else if (nums.length < 70) { k = e.numFx = { e, x: v.x + rnd(-.4, .4), y: v.y + 1, z: v.z, n: v.n, t: 0, crit: v.crit, blocked: v.blocked }; nums.push(k); } break;
      }
      case 'die': { const e = v.e, P = pool(e.id), r = e.d.r, y = e.d.fly ? 2.6 : e.d.h * .4; puff(e.d.boss ? 90 : 10 + r * 9, e.x, y, e.z, P.pal, { v: 3 + r * 2.5, up: 6 + r, r: r * .7, s: .2 + r * .14, T: .9 }); puff(e.d.boss ? 40 : 5, e.x, y, e.z, ['#bff4ff', '#7fe3ff', '#ffffff'], { v: 1.4, up: 5, g: -3, r: r, s: .12, T: 1.1, glow: 1 }); ringFx(e.x, e.z, r * 2.2, '#bff4ff', .35); break; }
      case 'boom': { const r = v.r; beams.push({ ball: 1, x: v.x, y: .8, z: v.z, L: r * .8, c: '#fff0b8', t: 0, T: .13 }, { ball: 1, x: v.x, y: .7, z: v.z, L: r * .62, c: '#ff9a3a', t: 0, T: .24 }); ringFx(v.x, v.z, r * 1.15, v.foe ? '#ff6a4a' : '#ffe08a', .35, r * .4); puff(6 + r * 3, v.x, .6, v.z, FIRE, { v: r * 3.2, up: 6, s: .3, T: .5, glow: 1 }); puff(4 + r * 2, v.x, .6, v.z, SMOKE, { v: r * 1.4, up: 3.4, g: -1.5, s: .5, T: .95 }); jolt(v.big ? .5 : .1 + r * .04); break; }
      case 'stick': puff(3, v.x, .2, v.z, SMOKE, { v: 2, up: 2, s: .14, T: .4 }); for (let i = 0; i < 3; i++) flyers.push({ k: 'stuck', x: v.x + rnd(-.8, .8), z: v.z + rnd(-.8, .8), t: 0, T: 1.6, a: rnd(-.3, .3), b: rnd(-.3, .3) }); break;
      case 'rift': beams.push({ col: 1, x: v.x, y: 0, z: v.z, L: v.boss ? 11 : 5.5, w: v.boss ? 3 : 1.4, c: '#8ff0ff', t: 0, T: v.boss ? 2 : 1.2 }); for (let i = 0; i < 3; i++) setTimeout(() => ringFx(v.x, v.z, v.boss ? 5 : 2.6, '#8ff0ff', .6), i * 160); if (v.boss) jolt(.5); break;
      case 'spawn': puff(4, v.e.x, .8, v.e.z, ['#bff4ff', '#ffffff'], { v: 3, up: 4, s: .13, T: .4, glow: 1 }); break;
      case 'slam': ringFx(v.x, v.z, v.r * 1.1, '#ffd9b0', .4, 1); ringFx(v.x, v.z, v.r * .8, '#ffffff', .3, .5); puff(16, v.x, .2, v.z, [G.E.gr[0], G.E.gr[3], G.E.st[0]], { v: v.r * 2.4, up: 5, s: .36, T: .7, r: v.r * .4 }); jolt(.42); break;
      case 'charge': puff(8, v.e.x, .2, v.e.z, [G.E.gr[0], G.E.st[0]], { v: 4, up: 3, s: .3 }); if (v.e.d.boss) jolt(.3); break;
      case 'beam': beams.push({ x: v.x, y: 1.2, z: v.z, yaw: v.yaw, L: v.L, w: .5, c: v.c, t: 0, T: .4 }, { x: v.x, y: 1.2, z: v.z, yaw: v.yaw, L: v.L, w: .18, c: '#ffffff', t: 0, T: .3 }); jolt(.5); break;
      case 'pulse': ringFx(v.x, v.z, v.r, v.c, .6); ringFx(v.x, v.z, v.r * .7, '#ffffff', .45); break;
      case 'jet': flyers.push({ k: 'jet', x: v.x, z: v.z, yaw: v.yaw, t: 0, T: 2.2 }); break;
      case 'ram': puff(6, v.x, 1, v.z, '#ffffff', { v: 7, up: 3, s: .14, T: .3, glow: 1 }); jolt(.22); break;
      case 'zap': ringFx(v.x, v.z, 2.6, '#8ff0ff', .35); puff(10, v.x, .6, v.z, ['#8ff0ff', '#ffffff'], { v: 7, up: 5, s: .12, T: .4, glow: 1 }); break;
      case 'block': puff(2, v.x, 1, v.z, '#fff6d8', { v: 4, up: 3, s: .09, T: .25, glow: 1 }); break;
      case 'spark': puff(1, v.x, 1, v.z, '#d9d2c4', { v: 3, up: 3, s: .1, T: .3 }); break;
      case 'hurt': if (v.o.i === G.ctrl) { jolt(.12 + v.n * .006); } puff(2, v.o.x, 1.2, v.o.z, '#ff4d3a', { v: 3, up: 3, s: .12, T: .35 }); break;
      case 'down': ringFx(v.o.x, v.o.z, 3, '#ff4d3a', .7); break;
      case 'revive': ringFx(v.o.x, v.o.z, 2.6, '#6dffc4', .6); beams.push({ col: 1, x: v.o.x, y: 0, z: v.o.z, L: 4, w: .8, c: '#6dffc4', t: 0, T: .7 }); break;
      case 'pickup': ringFx(v.x, v.z, 2, v.k === 'med' ? '#6dffc4' : '#8ff0ff', .5); break;
      case 'eheal': beams.push({ link: 1, a: v.a, b: v.b, c: '#7dff9a', t: 0, T: .35 }); ringFx(v.b.x, v.b.z, 1.4, '#7dff9a', .4); break;
      case 'roar': for (let i = 0; i < 4; i++) setTimeout(() => ringFx(v.e.x, v.e.z, 9, '#ffb08a', .6), i * 110); jolt(.6); break;
      case 'bossdown': jolt(1); ringFx(v.x, v.z, 14, '#ffffff', .9); ringFx(v.x, v.z, 9, '#8ff0ff', .7); beams.push({ col: 1, x: v.x, y: 0, z: v.z, L: 16, w: 3, c: '#bff4ff', t: 0, T: 1.4 }); break;
      case 'roll': puff(5, v.o.x, .15, v.o.z, [G.E.gr[0], G.E.gr[2]], { v: 3, up: 1.6, s: .2, T: .4 }); break;
      case 'swap': ringFx(v.o.x, v.o.z, 1.9, v.o.d.color, .4); break;
    }
  }

  /* ---------- Frame ---------- */
  let time = 0;
  function stepFx(dt) {
    let j = 0; for (const p of parts) { p.t += dt; if (p.t >= p.T) continue; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const inside = Math.abs(p.x) < 24 && Math.abs(p.z) < 24; if (p.y < .08 && inside && p.g > 0) { p.y = .08; p.vy *= -.3; p.vx *= .6; p.vz *= .6; } p.vx *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6; const k = 1 - p.t / p.T, z = p.s * (k < .6 ? k / .6 : 1); fx.box.add(p.x, p.y, p.z, z, z, z, p.rot + p.t * 5, p.rot, 0, p.glow ? p.c : p.c, p.glow ? 1 : 1); parts[j++] = p; } parts.length = j;
    j = 0; for (const r of rings) { r.t += dt; if (r.t >= r.T) continue; const u = r.t / r.T, k = r.r0 + (r.r - r.r0) * (1 - (1 - u) * (1 - u)); fx.ring.add(r.x, r.y, r.z, k, 1, k, 0, 0, 0, r.c, (1 - u) * .9); rings[j++] = r; } rings.length = j;
    j = 0; for (const b of beams) {
      b.t += dt; if (b.t >= b.T) continue; const u = 1 - b.t / b.T;
      if (b.ball) fx.ball.add(b.x, b.y, b.z, b.L * (1.1 - u * .5), b.L * (1.1 - u * .5), b.L * (1.1 - u * .5), 0, time, 0, b.c, Math.min(1, u * 1.3));
      else if (b.col) { const w = b.w * (.5 + u * .5); fx.tube.add(b.x, 0, b.z, w, b.L, w, 0, time, 0, b.c, u * .42); fx.tube.add(b.x, 0, b.z, w * .5, b.L * 1.1, w * .5, 0, time, 0, '#ffffff', u * .5); }
      else if (b.link) { const dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, L = Math.hypot(dx, dz); fx.box.add(b.a.x + dx / 2, 1.4, b.a.z + dz / 2, .14 * u, .14 * u, L, 0, Math.atan2(dx, dz), 0, b.c, 1); }
      else fx.box.add(b.x + Math.sin(b.yaw) * b.L / 2, b.y, b.z + Math.cos(b.yaw) * b.L / 2, b.w * u, b.w * u, b.L, 0, b.yaw, 0, b.c, Math.min(1, u * 1.4));
      beams[j++] = b;
    } beams.length = j;
    j = 0; for (const f of flyers) {
      f.t += dt; if (f.t >= f.T) continue;
      if (f.k === 'jet') { const u = (f.t / f.T - .5) * 90; draw('jet', f.x + Math.sin(f.yaw) * u, 9, f.z + Math.cos(f.yaw) * u, f.yaw, 1.25); }
      else fx.box.add(f.x, .45, f.z, .05, .9, .05, f.a, 0, f.b, '#6d4526', Math.min(1, (f.T - f.t) * 3));
      flyers[j++] = f;
    } flyers.length = j;
    if (!lowQ) for (const a of ambient) {
      if (a.k === 'up') { a.y += a.v * dt * .8; a.x += Math.sin(time + a.p) * dt * .4; if (a.y > 11) a.y = 0; } else if (a.k === 'side') { a.x += a.v * dt * 2.2; a.y += Math.sin(time * 2 + a.p) * dt * .3; if (a.x > 24) a.x = -24; }
      else if (a.k === 'rain') { a.y -= dt * 17 * a.v; if (a.y < 0) a.y = 11; } else { a.y -= a.v * dt * (a.k === 'snow' ? 1.4 : .9); a.x += Math.sin(time * 1.4 + a.p) * dt * .7; if (a.y < 0) a.y = 11; }
      const r = a.k === 'rain'; fx.box.add(a.x, a.y, a.z, r ? .025 : a.s, r ? .8 : a.k === 'down' ? .03 : a.s, r ? .025 : a.s, r ? 0 : time + a.p, a.p, 0, a.c, r ? .5 : .75);
    }
  }

  function camera(x, z, half, dt, snap) {
    const asp = W / Ht; zoom = half; const hw = half * asp;
    cam.left = -hw; cam.right = hw; cam.top = half; cam.bottom = -half; cam.near = 1; cam.far = 160; cam.updateProjectionMatrix();
    if (snap) tgt.set(x, 0, z); else { const k = 1 - Math.exp(-dt * 6); tgt.x += (x - tgt.x) * k; tgt.z += (z - tgt.z) * k; }
    shake = Math.max(0, shake - dt * 1.9); const s2 = shake * shake * .9, ax = (Math.random() - .5) * s2, ay = (Math.random() - .5) * s2;
    cam.position.set(tgt.x + 46 + ax, 46 + ay, tgt.z + 46 - ax); cam.lookAt(tgt.x + ax, ay, tgt.z - ax);
    sun.position.set(tgt.x - 9, 27, tgt.z + 17); sun.target.position.set(tgt.x, 0, tgt.z); sun.target.updateMatrixWorld();
  }
  const project = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x * .5 + .5) * W, (-v3.y * .5 + .5) * Ht]; };

  function drawGame(G, dt, aimOn) {
    const L = G.ops[G.ctrl], inp = G.input;
    let ax = inp.ax - L.x, az = inp.az - L.z; const l = Math.hypot(ax, az) || 1, k = Math.min(l, 9) / l * .24;
    const half = Math.max(9.6, 7.6 / (W / Ht)), dn = half * .1;   // look a little below the player, so the HUD hides less ground
    camera(clamp(L.x + ax * k, -17, 17) + dn, clamp(L.z + az * k, -17, 17) + dn, half, dt);
    for (const o of G.ops) {
      const sp = Math.hypot(o.vx, o.vz), mv = Math.min(1, sp / 4), me = o === L;
      if (o.down) { draw(o.d.id, o.x, .32, o.z, o.yaw, 1, { tx: -H }, o.flash); fx.ring.add(o.x, .06, o.z, 1.1, 1, 1.1, 0, 0, 0, '#ff4d3a', .5 + Math.sin(time * 7) * .4); if (o.rev > 0) fx.disc.add(o.x, .05, o.z, o.rev * 1.1, 1, o.rev * 1.1, 0, 0, 0, '#6dffc4', .5); continue; }
      let ly = 0; if (sp > .5) { ly = angDiff(Math.atan2(o.vx, o.vz), o.yaw); if (Math.abs(ly) > H) ly = angDiff(ly + PI, 0); ly = clamp(ly, -1, 1); }
      const roll = o.roll > 0 ? (1 - o.roll / .36) * TAU : 0;
      draw(o.d.id, o.x, roll ? .75 - Math.cos(roll) * .4 : 0, o.z, roll ? Math.atan2(o.rdx, o.rdz) : o.yaw, roll ? .86 : 1, { ph: o.ph, mv, rec: o.recoil, ly, reload: o.rel > 0, tx: roll || (o.dash > 0 ? .4 : 0) }, o.flash, o.cloak > 0 ? [.75, .65, 1.5] : o.fire > 0 ? [1.35, 1.08, .85] : null);
      fx.ring.add(o.x, .05, o.z, me ? .85 : .62, 1, me ? .85 : .62, 0, 0, 0, o.d.color, me ? 1 : .7);
      if (me) { fx.ring.add(o.x, .05, o.z, 1.02 + Math.sin(time * 5) * .04, 1, 1.02 + Math.sin(time * 5) * .04, 0, 0, 0, '#ffffff', .85); if (aimOn) { const y = o.yaw; fx.tri.add(o.x + Math.sin(y) * 1.4, .06, o.z + Math.cos(y) * 1.4, .3, 1, .36, 0, y, 0, '#ffffff', .9); } }
      if (G.rally > 0 && Math.random() < dt * 9) puff(1, o.x, .4, o.z, '#ff9a5a', { v: 1, up: 4, g: -2, s: .13, T: .6, glow: 1 });
    }
    for (const e of G.en) {
      const c = e.act, p = c ? clamp(c.t / c.w, 0, 1) : 0, q = c ? clamp((c.t - c.w) / .2, 0, 1) : 0, born = clamp(e.age / .28, 0, 1), rec = c && (c.a.k === 'burst' ? (c.n % 2) * .8 : q ? 1 - q : 0);
      draw(e.id, e.x, 0, e.z, e.yaw, ez(born), { ph: e.ph, mv: e.dashing ? 1 : e.moving, p, q, rec: rec || 0, t: time + e.n * .7, tx: e.dashing ? .12 : 0, tz: e.stun > 0 ? Math.sin(time * 22) * .09 : 0 }, e.flash > 0 && !e.d.boss ? 1 : e.flash > .085 ? 2 : 0, e.haste > 0 ? [1.3, .95, .88] : e.burn > 0 ? (e.d.boss ? [1.12, .97, .88] : [1.3, .95, .75]) : null);
      if (e.burn > 0 && Math.random() < dt * 14) puff(1, e.x, e.d.h * .5, e.z, FIRE, { v: 1, up: 3, g: -3, r: e.d.r * .7, s: .2, T: .5, glow: 1 });
      if (e.stun > 0 && Math.random() < dt * 12) puff(1, e.x, e.d.h, e.z, '#8ff0ff', { v: 2, up: 2, r: e.d.r * .6, s: .1, T: .3, glow: 1 });
      if (e.d.fly) fx.disc.add(e.x, .05, e.z, e.d.r * .9, 1, e.d.r * .9, 0, 0, 0, '#000000', .25);
    }
    for (const z of G.zone) {
      const u = z.t / z.T;
      if (z.k === 'warn') { const c = z.friend ? '#fff0a8' : '#ff2f1f', a = z.friend ? .16 : .24; fx.disc.add(z.x, .035, z.z, z.r, 1, z.r, 0, 0, 0, c, a); fx.disc.add(z.x, .045, z.z, z.r * u, 1, z.r * u, 0, 0, 0, c, a + .1); fx.ring.add(z.x, .055, z.z, z.r, 1, z.r, 0, 0, 0, c, .95); }
      else if (z.k === 'line') { const a = z.thin ? .75 : .24; fx.rect.add(z.x, .035, z.z, z.w * 2, 1, z.len, 0, z.yaw, 0, '#ff2f1f', a); fx.rect.add(z.x, .045, z.z, z.w * 2, 1, z.len * u, 0, z.yaw, 0, '#ff2f1f', a + .1); if (!z.thin) for (const k of [1, -1]) fx.rect.add(z.x + Math.cos(z.yaw) * z.w * k, .055, z.z - Math.sin(z.yaw) * z.w * k, .09, 1, z.len, 0, z.yaw, 0, '#ff2f1f', .95); }
      else if (z.k === 'heal') { const a = Math.min(1, (z.T - z.t) * 2, z.t * 4); fx.disc.add(z.x, .035, z.z, z.r, 1, z.r, 0, 0, 0, '#5dffc0', .22 * a); fx.ring.add(z.x, .055, z.z, z.r, 1, z.r, 0, 0, 0, '#5dffc0', .9 * a); fx.ring.add(z.x, .05, z.z, z.r * ((time * .5) % 1), 1, z.r * ((time * .5) % 1), 0, 0, 0, '#5dffc0', .5 * a); if (Math.random() < dt * 16) puff(1, z.x, .2, z.z, '#8affd6', { v: .6, up: 3, g: -2, r: z.r * .7, s: .15, T: .8, glow: 1 }); draw('med', z.x, .3, z.z, time, 1.1); }
      else if (z.k === 'gas') { const a = Math.min(1, z.T - z.t); fx.disc.add(z.x, .05, z.z, z.r, 1, z.r, 0, 0, 0, '#b7d63a', .3 * a); if (Math.random() < dt * 30) puff(1, z.x, .4, z.z, ['#c3dc4a', '#a5bf36', '#d6ea78'], { v: .8, up: 1, g: -.6, r: z.r * .7, s: .55, T: 1.2 }); }
      else if (z.k === 'mine') { draw('mine', z.x, 0, z.z, 0, 1); fx.ring.add(z.x, .05, z.z, .45, 1, .45, 0, 0, 0, '#8ff0ff', .4 + Math.sin(time * 6) * .3); }
    }
    for (const w of G.wall) draw('wallseg', w.x, -1.6 * clamp(1 - (w.T - w.t) * 6, 0, 1) - 1.6 * clamp(1 - w.t * 4, 0, 1), w.z, w.yaw, 1);
    for (const t of G.tur) draw('turret', t.x, 0, t.z, t.yaw, clamp((t.T - t.t) * 5, .1, 1) * 1.15, { rec: t.recoil });
    for (const d of G.decoy) { draw('wraith', d.x, 0, d.z, d.yaw + Math.sin(time * 2) * .5, 1 + Math.sin(time * 31) * .02, { ph: time * 2, mv: .4 }, 0, Math.sin(time * 26) > -.4 ? [1.3, 1, 2.2] : [.7, .5, 1.3]); fx.ring.add(d.x, .05, d.z, 1, 1, 1, 0, 0, 0, '#c9a6ff', .8); }
    for (const p of G.pickup) { draw(p.k, p.x, .7 + Math.sin(time * 3 + p.x) * .12, p.z, time * 1.6, 1); fx.ring.add(p.x, .05, p.z, .6, 1, .6, 0, 0, 0, p.k === 'med' ? '#6dffc4' : '#8ff0ff', .8); }
    if (G.order) { const o = G.order; fx.ring.add(o.x, .06, o.z, 1.1 + Math.sin(time * 4) * .1, 1, 1.1 + Math.sin(time * 4) * .1, 0, 0, 0, '#ffffff', .9); fx.tube.add(o.x, 0, o.z, .05, 2.4, .05, 0, 0, 0, '#ffffff', .9); fx.box.add(o.x + .4, 2.1, o.z, .8, .5, .04, 0, -PI / 4, 0, L.d.color, 1); }
    // Projectiles
    for (const b of G.bul) { const y = Math.atan2(b.vx, b.vz), big = b.w === 'sniper', L2 = big ? 2.4 : b.w === 'shotgun' ? .55 : 1; fx.box.add(b.x, 1.2, b.z, big ? .13 : .075, big ? .13 : .075, L2, 0, y, 0, b.burn ? '#ff8a2a' : big ? '#e6d4ff' : b.w === 'smg' ? '#b8ffe2' : '#ffe58a', 1); }
    for (const b of G.eb) { const P = PROJ[b.p], y = Math.atan2(b.vx, b.vz); if (P.s === 'orb') { fx.box.add(b.x, b.y, b.z, .3, .3, .3, time * 8, y, 0, P.c, 1); } else if (P.s === 'shot') { fx.box.add(b.x, b.y, b.z, .24, .24, .5, 0, y, 0, P.c, 1); fx.box.add(b.x, b.y, b.z, .12, .12, .7, 0, y, 0, '#ffffff', 1); } else { const l2 = P.s === 'spear' ? 1.5 : .85; fx.box.add(b.x, b.y, b.z, .09, .09, l2, 0, y, 0, P.c, 1); fx.box.add(b.x + Math.sin(y) * l2 * .5, b.y, b.z + Math.cos(y) * l2 * .5, .16, .16, .26, 0, y, 0, b.p === 'rocket' ? '#ff5a3a' : '#e9edf0', 1); if (b.p === 'rocket' && Math.random() < .5) puff(1, b.x, b.y, b.z, SMOKE, { v: .5, up: .5, g: -1, s: .25, T: .5 }); } fx.disc.add(b.x, .04, b.z, .16, 1, .16, 0, 0, 0, '#000000', .3); }
    for (const l of G.lob) { if (l.t < 0) continue; const u = l.t / l.T, x = l.x0 + (l.x1 - l.x0) * u, z = l.z0 + (l.z1 - l.z0) * u, y = (l.y0 || 1.2) * (1 - u) + 4 * l.h * u * (1 - u) * (l.p === 'missile' ? .8 : .6), big = l.p === 'rock' ? .2 + l.aoe * .16 : .24; if (l.p === 'arrow' || l.p === 'spear') for (let i = 0; i < 4; i++) fx.box.add(x + Math.sin(i * 2) * .5, y + i * .1, z + Math.cos(i * 2) * .5, .06, .06, .9, u * 2.2 - 1.1, Math.atan2(l.x1 - l.x0, l.z1 - l.z0), 0, '#5a3a22', 1); else if (l.p === 'missile') { fx.box.add(x, y, z, .16, .16, .55, u * 2.4 - 1.2, Math.atan2(l.x1 - l.x0, l.z1 - l.z0), 0, '#f3efe4', 1); if (Math.random() < .7) puff(1, x, y, z, ['#ffb35a', '#8d857a'], { v: .4, up: .4, g: 0, s: .18, T: .35, glow: 1 }); } else fx.box.add(x, y, z, big, big, big, time * 9, time * 6, 0, l.gas ? '#b7c23a' : l.mine ? '#8ff0ff' : l.friend ? '#d9b91c' : '#6f675c', 1); fx.disc.add(x, .04, z, big, 1, big, 0, 0, 0, '#000000', .25); }
  }

  /* 2D overlay: health bars, numbers, off-screen arrows, crosshair */
  function overlay(G, dt, ui) {
    const x2 = octx; x2.clearRect(0, 0, W, Ht); if (!G) return;
    x2.textAlign = 'center'; x2.textBaseline = 'middle';
    const bar = (sx, sy, w, f, c, h = 5) => { x2.fillStyle = 'rgba(16,14,12,.72)'; x2.fillRect(sx - w / 2 - 1.5, sy - 1.5, w + 3, h + 3); x2.fillStyle = c; x2.fillRect(sx - w / 2, sy, w * clamp(f, 0, 1), h); };
    let off = 0;
    for (const e of G.en) {
      const [sx, sy] = project(e.x, (e.d.fly ? 3.6 : e.d.h) + .35, e.z);
      if (sx < -10 || sx > W + 10 || sy < -10 || sy > Ht + 10) { if (off++ < 14) { const cx = W / 2, cy = Ht / 2, a = Math.atan2(sy - cy, sx - cx), m = 26, k = Math.min((cx - m) / Math.abs(Math.cos(a) || .001), (cy - m) / Math.abs(Math.sin(a) || .001)), X = cx + Math.cos(a) * k, Y = clamp(cy + Math.sin(a) * k, 70, Ht - ui.foot); x2.save(); x2.translate(X, Y); x2.rotate(a); x2.fillStyle = e.d.boss ? '#ff2f1f' : 'rgba(255,255,255,.9)'; x2.strokeStyle = 'rgba(16,14,12,.8)'; x2.lineWidth = 2; const z = e.d.boss ? 13 : 7; x2.beginPath(); x2.moveTo(z, 0); x2.lineTo(-z * .7, z * .8); x2.lineTo(-z * .7, -z * .8); x2.closePath(); x2.stroke(); x2.fill(); x2.restore(); } continue; }
      if (!e.d.boss && e.hp < e.mhp && e.age > .3) bar(sx, sy, clamp(22 + e.d.r * 18, 24, 60), e.hp / e.mhp, e.burn > 0 ? '#ff9a3a' : '#ff5140', 4);
    }
    for (const o of G.ops) {
      const [sx, sy] = project(o.x, 2.75, o.z), me = o.i === G.ctrl;
      if (o.down) { x2.font = '700 14px Saira, sans-serif'; x2.lineWidth = 4; x2.strokeStyle = 'rgba(16,14,12,.85)'; const tx = o.rev > 0 ? 'Reviving' : o.bleed > 0 ? `${o.d.name} down ${Math.ceil(o.bleed)}` : `${o.d.name} is out`; x2.strokeText(tx, sx, sy + 34); x2.fillStyle = o.rev > 0 ? '#6dffc4' : '#ff8a7a'; x2.fillText(tx, sx, sy + 34); if (o.rev > 0) bar(sx, sy + 44, 46, o.rev, '#6dffc4'); continue; }
      bar(sx, sy, me ? 48 : 36, o.hp / o.mhp, o.hp < o.mhp * .3 ? '#ff5140' : o.d.color, me ? 6 : 4);
      if (o.rel > 0) bar(sx, sy + (me ? 9 : 7), me ? 48 : 36, 1 - o.rel / o.relT, '#ffffff', 2.5);
    }
    let j = 0; for (const n of nums) { n.t += dt; if (n.t > .75) { if (n.e.numFx === n) n.e.numFx = null; continue; } nums[j++] = n; if (n.n < 1) continue; const [sx, sy] = project(n.x, n.y + n.t * 2.2, n.z), big = n.crit ? 21 : n.n > 150 ? 19 : 14; x2.globalAlpha = Math.min(1, (0.75 - n.t) * 4); x2.font = `800 ${big}px Saira, sans-serif`; x2.lineWidth = 3.5; x2.strokeStyle = 'rgba(16,14,12,.8)'; const s = Math.round(n.n); x2.strokeText(s, sx, sy); x2.fillStyle = n.blocked ? '#b9c3cc' : n.crit ? '#ffd23a' : '#ffffff'; x2.fillText(s, sx, sy); } nums.length = j; x2.globalAlpha = 1;
    if (ui.aim) { const o = G.ops[G.ctrl], r = 13 + (o.recoil || 0) * 5, [mx, my] = ui.aim; x2.lineCap = 'butt'; for (const [c, w] of [['rgba(16,14,12,.75)', 5], [o.d.color, 2.4]]) { x2.strokeStyle = c === o.d.color ? '#fff' : c; x2.lineWidth = w; x2.beginPath(); for (let i = 0; i < 4; i++) { const a = i * H; x2.moveTo(mx + Math.cos(a) * r, my + Math.sin(a) * r); x2.lineTo(mx + Math.cos(a) * (r + 8), my + Math.sin(a) * (r + 8)); } x2.stroke(); } x2.fillStyle = o.d.color; x2.beginPath(); x2.arc(mx, my, 3, 0, TAU); x2.fill(); if (o.rel > 0) { x2.strokeStyle = '#fff'; x2.lineWidth = 3; x2.beginPath(); x2.arc(mx, my, r + 13, -H, -H + TAU * (1 - o.rel / o.relT)); x2.stroke(); } }
    for (const st of ui.sticks) { x2.strokeStyle = 'rgba(255,255,255,.55)'; x2.lineWidth = 3; x2.beginPath(); x2.arc(st.x0, st.y0, 46, 0, TAU); x2.stroke(); x2.fillStyle = 'rgba(255,255,255,.75)'; x2.beginPath(); x2.arc(st.x0 + st.dx * 46, st.y0 + st.dy * 46, 20, 0, TAU); x2.fill(); }
  }

  /* ---------- Title tableau: the six in front, everything they will fight behind them ---------- */
  const TITLE_E = { n: 'title', bg: ['#f2a516', '#ffd65c'], gr: ['#e9dcc0', '#e2d3b3', '#f0e5cc', '#d8c7a4'], st: ['#c79a55', '#a8603a', '#5b3a2e'], rk: '#b9a27c', sun: '#fff8e6', amb: ['up', '#fff3c4'] };
  const at = (u, v) => [(u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2];
  const cast = [];
  function buildTitle() {
    const props = [];
    for (const [k, u, v, s2] of [['column', 13.4, -1.2, 1.1], ['palm', 11.8, -4.4, 1.2], ['fern', -10.4, 4.6, 1.2], ['fern', 9.8, 5.4, 1.2], ['rock', -14.4, 1.4, 1], ['rock', 14.6, 1.6, .9], ['obelisk', 6.4, -9.8, 1], ['stump', -9.6, 1.2, 1]]) { const [x, z] = at(u, v); props.push({ k, x, z, rot: PI / 4, s: s2 }); }
    buildWorld(TITLE_E, props, 13); cast.length = 0;
    const add = (id, u, v, o = {}) => { const [x, z] = at(u, v + 3); cast.push({ id, x, z, yaw: PI / 4 + (o.y || 0) + rnd(-.12, .12), ph: rnd(9), s: o.s || 1, mv: o.mv ?? .55, y0: o.y0 }); };
    [['fuse', -5.1], ['rook', -3.1], ['wraith', -1.1], ['vega', 1], ['ox', 3.2], ['suture', 5.2]].forEach(([id, u], i) => add(id, u, 4.1 - Math.abs(u) * .16, { mv: 0, y: -u * .05, s: 1.18 }));
    [['trilo', -8.3, 2.2], ['bact', -6.8, 1.4], ['amoebite', 7.4, 1.8], ['raptor', 7.4, -.6], ['legion', -4.7, .2], ['khopesh', -2.7, .3], ['samurai', 2.4, .3], ['fusil', 4.6, .1], ['neaclub', -7, -1.5], ['tommy', -.2, .1], ['mana', -5.8, -3], ['phalanx', -3.6, -2.4], ['levy', -1.4, -2.6], ['chimp', 6.1, -2.9], ['hunter', 1.1, -2.4], ['storm', 3.6, -2.7], ['raptor', 9.3, -2.2], ['lancer', -8.4, -5], ['gorilla', -5.2, -6], ['pharaoh', 5.8, -6.6], ['trike', -2, -6.3], ['ltank', 9.7, -6.4]].forEach(([id, u, v]) => add(id, u, v));
    add('rex', 2.4, -10.4, { y: .1 }); add('mammoth', -4.6, -10.6, { y: .1 }); add('quetz', 9.6, -9.5, { y0: 6.5 });
  }
  function drawTitle(dt) {
    // Wide screens put the tableau right of the title; tall ones put it underneath
    const asp = W / Ht, wide = asp > 1.15, half = wide ? Math.max(10.4, 16.5 / asp) : Math.max(12.8, 8.2 / asp);
    const [x, z] = at(wide ? -half * asp * .13 : 0, wide ? -.6 : -half * .15);
    camera(x, z, half, dt, true);
    for (const a of cast) draw(a.id, a.x, 0, a.z, a.yaw, a.s, { ph: a.ph + time * (a.mv ? 1.8 : 0), mv: a.mv, y0: a.y0, t: time + a.ph });
  }

  /* ---------- Portraits for the HUD and era briefings ---------- */
  let pr = null; const pcache = {};
  function portrait(id, bg) {
    const key = id + bg; if (pcache[key]) return pcache[key];
    try {
      if (!pr) { const cv = document.createElement('canvas'); cv.width = cv.height = 176; pr = { r: new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true }), s: new THREE.Scene(), c: new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200), m: lit() }; pr.r.setSize(176, 176, false); const a = new THREE.HemisphereLight('#ffffff', '#a89c90', .72), d = new THREE.DirectionalLight('#ffffff', .62); d.position.set(-3, 7, 6); pr.s.add(a, d); }
      const src = (OPM[id] || M[(EN[id] && EN[id].m) || id])(), g = new THREE.Group(), box = new THREE.Box3(), isOp = !!OPM[id] || (EN[id] && EN[id].op !== undefined);
      for (const k in src.parts) { const p = src.parts[k], me = new THREE.Mesh(Geo.build(p.g), pr.m); me.position.set(...p.p); if (k === 'armR') me.rotation.x = -.7; if (k === 'wingL') me.rotation.z = .3; if (k === 'wingR') me.rotation.z = -.3; if (k === 'arm') me.rotation.set(-.5, PI, 0); g.add(me); }
      g.rotation.y = .5; g.updateMatrixWorld(true); box.setFromObject(g); pr.s.add(g);
      const c0 = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()); let h = Math.max(sz.y * .62, Math.max(sz.x, sz.z) * .47); if (isOp) { h = .62; c0.set(0, 1.45, .1); }
      pr.c.left = -h; pr.c.right = h; pr.c.top = h; pr.c.bottom = -h; pr.c.updateProjectionMatrix(); pr.c.position.set(c0.x + 3, c0.y + 5, c0.z + 12); if (isOp) pr.c.position.set(1.4, 2.7, 6); pr.c.lookAt(c0); pr.r.setClearColor(bg || '#000', bg ? 1 : 0); pr.r.render(pr.s, pr.c); pr.s.remove(g); g.traverse(o => o.geometry && o.geometry.dispose());
      return pcache[key] = pr.r.domElement.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  /* ---------- Setup ---------- */
  function init(canvas, over) {
    ren = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap;
    scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 160); mat = lit(); octx = over.getContext('2d');
    hemi = new THREE.HemisphereLight('#ffffff', '#b09a88', .58); sun = new THREE.DirectionalLight('#fff', .56); sun.castShadow = true; const mob = Math.min(innerWidth, innerHeight) < 600; sun.shadow.mapSize.set(mob ? 1024 : 2048, mob ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 80 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; scene.add(hemi, sun, sun.target);
    const flat = g => g.rotateX(-H);
    fx.disc = new Pool(flat(new THREE.CircleGeometry(1, 36)), 240, 2); fx.rect = new Pool(flat(new THREE.PlaneGeometry(1, 1)).translate(0, 0, .5), 80, 2); fx.ring = new Pool(flat(new THREE.RingGeometry(.9, 1, 40)), 260, 3); fx.tri = new Pool(flat(new THREE.CircleGeometry(1, 3)).rotateY(-H), 6, 3);
    fx.box = new Pool(new THREE.BoxGeometry(1, 1, 1), 1600, 5); fx.ball = new Pool(new THREE.IcosahedronGeometry(1, 2), 60, 6); fx.tube = new Pool(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, .5, 0), 60, 6);
    calm = matchMedia('(prefers-reduced-motion: reduce)').matches; resize();
  }
  function resize() {
    const cv = ren.domElement; W = cv.clientWidth || innerWidth; Ht = cv.clientHeight || innerHeight; const pr2 = Math.min(devicePixelRatio || 1, lowQ ? 1 : 2);
    ren.setPixelRatio(pr2); ren.setSize(W, Ht, false); const o = octx.canvas; o.width = W * pr2; o.height = Ht * pr2; octx.setTransform(pr2, 0, 0, pr2, 0, 0);
  }
  // Drop resolution, then shadows, if the device can't keep up
  let slow = 0; function watch(ms) { slow = ms > 27 ? slow + 1 : Math.max(0, slow - 2); if (slow > 100 && lowQ < 2) { slow = 0; lowQ++; if (lowQ === 2) { sun.castShadow = false; } resize(); } }

  function frame(G, dt, mode, ui) {
    time += dt;
    if (mode === 'title') drawTitle(dt); else drawGame(G, dt, ui.aim);
    stepFx(dt); flushModels(); for (const k in fx) fx[k].flush();
    ren.render(scene, cam); overlay(mode === 'title' ? null : G, dt, ui);
  }
  function ground(sx, sy) { // screen point to the plane at chest height
    const nx = sx / W * 2 - 1, ny = -(sy / Ht * 2 - 1); v3.set(nx, ny, -1).unproject(cam); const x = v3.x, y = v3.y, z = v3.z, t = (y - 1); return [x - t, z - t];
  }
  return { init, resize, frame, buildWorld, buildTitle, onEvent, portrait, project, ground, watch, warm: ids => ids.forEach(pool), snap: (x, z) => tgt.set(x, 0, z), get view() { return [W, Ht]; }, get info() { return ren.info.render; }, get low() { return lowQ; } };
})();
