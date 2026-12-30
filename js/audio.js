'use strict';
/* All sound is synthesised: no files. Snd.play(name) for effects, Snd.music(spec) for the era loop. */

const Snd = (() => {
  let ac = null, out, sfx, mus, noise, on = true, musicOn = true, spec = null, step = 0, next = 0, timer = 0, heat = 0;
  const last = {};
  function boot() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(ac.destination);
      sfx = ac.createGain(); sfx.gain.value = .5; sfx.connect(out); mus = ac.createGain(); mus.gain.value = .26; mus.connect(out);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      timer = setInterval(sched, 60); apply();
    } catch (e) { ac = null; }
  }
  const apply = () => { if (!ac) return; sfx.gain.value = on ? .5 : 0; mus.gain.value = on && musicOn ? .26 : 0; };
  // noise burst through a filter
  function nz(t, dur, vol, type, f0, f1, q = .8, bus = sfx) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + .02); }
  // pitched tone with a slide
  function tn(t, dur, vol, type, f0, f1, bus = sfx, att = .004) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0008, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02); }

  const FX = {   // [min gap in seconds, player]
    rifle: [.05, (t, v) => { nz(t, .09, .3 * v, 'bandpass', 2400, 700); tn(t, .07, .22 * v, 'square', 190, 60); }],
    smg: [.05, (t, v) => { nz(t, .06, .22 * v, 'bandpass', 3200, 1100); tn(t, .05, .12 * v, 'square', 240, 90); }],
    mini: [.055, (t, v) => { nz(t, .06, .24 * v, 'bandpass', 1500, 500); tn(t, .05, .2 * v, 'sawtooth', 130, 55); }],
    turret: [.08, (t, v) => { nz(t, .05, .14 * v, 'bandpass', 2800, 1200); }],
    shotgun: [.1, (t, v) => { nz(t, .26, .6 * v, 'lowpass', 3600, 260); tn(t, .16, .45 * v, 'sine', 150, 40); nz(t + .3, .05, .1 * v, 'highpass', 3000, 2000); }],
    sniper: [.12, (t, v) => { nz(t, .5, .6 * v, 'lowpass', 5200, 180); tn(t, .24, .5 * v, 'sine', 170, 34); nz(t + .06, .7, .1 * v, 'bandpass', 900, 200); }],
    thump: [.08, (t, v) => { tn(t, .16, .5 * v, 'sine', 240, 70); nz(t, .08, .16 * v, 'lowpass', 900, 200); }],
    missile: [.06, (t, v) => { nz(t, .4, .16 * v, 'bandpass', 700, 2600, 2); }],
    boom: [.06, (t, v) => { nz(t, .7, .75 * v, 'lowpass', 1500, 60); tn(t, .5, .7 * v, 'sine', 110, 26); }],
    hit: [.05, (t, v) => { nz(t, .04, .08 * v, 'bandpass', 1500, 700, 2); }],
    clang: [.07, (t, v) => { tn(t, .12, .1 * v, 'triangle', 1900, 1500); tn(t, .09, .07 * v, 'square', 2870, 2400); }],
    die: [.06, (t, v) => { nz(t, .16, .2 * v, 'bandpass', 700, 220, 1.4); tn(t, .14, .12 * v, 'triangle', 330, 90); }],
    hurt: [.12, (t, v) => { tn(t, .16, .3 * v, 'sawtooth', 210, 80); nz(t, .08, .18 * v, 'lowpass', 900, 300); }],
    down: [.3, t => { tn(t, .3, .32, 'square', 440, 300); tn(t + .2, .5, .32, 'square', 300, 110); }],
    revive: [.2, t => { [0, 4, 7, 12].forEach((n, i) => tn(t + i * .07, .22, .2, 'triangle', 440 * 2 ** (n / 12), 440 * 2 ** (n / 12))); }],
    skill: [.08, (t, v) => { tn(t, .22, .24 * v, 'triangle', 320, 960); nz(t, .2, .1 * v, 'highpass', 1200, 4200); }],
    jet: [1, t => { nz(t, 2, .5, 'bandpass', 300, 2200, .8); nz(t + .8, 1.4, .4, 'lowpass', 2400, 200); }],
    arrow: [.07, (t, v) => { nz(t, .12, .12 * v, 'bandpass', 2600, 900, 3); }],
    musket: [.06, (t, v) => { nz(t, .24, .3 * v, 'lowpass', 2200, 200); tn(t, .1, .2 * v, 'sine', 130, 50); }],
    laser: [.06, (t, v) => { tn(t, .1, .09 * v, 'square', 1200, 300); }],
    swing: [.08, (t, v) => { nz(t, .1, .1 * v, 'bandpass', 900, 2200, 1.4); }],
    slam: [.1, t => { tn(t, .5, .75, 'sine', 95, 24); nz(t, .4, .45, 'lowpass', 700, 70); }],
    roar: [.6, t => { for (const d of [0, 7, 13]) tn(t, 1.2, .2, 'sawtooth', 128 + d, 46 + d * .5, sfx, .12); nz(t, 1.1, .32, 'bandpass', 620, 170, 1.2); }],
    rift: [.14, (t, v) => { tn(t, .6, .1 * v, 'sine', 180, 760); nz(t, .5, .07 * v, 'bandpass', 500, 3200, 4); }],
    reload: [.1, (t, v) => { nz(t, .03, .16 * v, 'highpass', 2600, 2000); nz(t + .14, .04, .2 * v, 'highpass', 1800, 1400); }],
    roll: [.1, t => { nz(t, .22, .18, 'bandpass', 400, 1300, 1); }],
    pickup: [.1, t => { tn(t, .1, .22, 'triangle', 660, 700); tn(t + .08, .18, .22, 'triangle', 990, 1000); }],
    ui: [.03, t => { tn(t, .05, .16, 'square', 520, 400); nz(t, .02, .08, 'highpass', 3000, 2000); }],
    wave: [.5, t => { [0, 7, 12].forEach((n, i) => tn(t + i * .13, .5, .2, 'sawtooth', 110 * 2 ** (n / 12), 110 * 2 ** (n / 12), sfx, .03)); }],
    boss: [1, t => { for (const n of [0, 1, 6]) tn(t, 1.8, .22, 'sawtooth', 55 * 2 ** (n / 12), 52 * 2 ** (n / 12), sfx, .2); tn(t, 1, .6, 'sine', 80, 30); }],
    win: [1, t => { [0, 4, 7, 12, 16, 19].forEach((n, i) => { tn(t + i * .1, .7, .17, 'triangle', 262 * 2 ** (n / 12), 262 * 2 ** (n / 12)); tn(t + i * .1, .5, .07, 'square', 131 * 2 ** (n / 12), 131 * 2 ** (n / 12)); }); }],
    fail: [1, t => { [0, -2, -5, -12].forEach((n, i) => tn(t + i * .28, .8, .24, 'sawtooth', 196 * 2 ** (n / 12), 190 * 2 ** (n / 12), sfx, .03)); }],
  };
  function play(n, v = 1) { if (!ac || !on || ac.state !== 'running') return; const f = FX[n], t = ac.currentTime; if (!f || t - (last[n] || -9) < f[0]) return; last[n] = t; f[1](t, v); }

  /* Music: a 16-step loop. Scale and drum kit come from the era; it gets busier as the fight does. */
  const SC = [[0, 3, 5, 7, 10], [0, 3, 5, 7, 10], [0, 1, 4, 5, 7, 8, 10], [0, 2, 3, 5, 7, 8, 10], [0, 1, 5, 7, 8], [0, 2, 3, 5, 7, 8, 11]];
  const KIT = { soft: ['x.......x.......', '....x.......x...', '..x...x...x...x.'], tribal: ['x..x..x.x..x..x.', '..x..x.x..x..x.x', 'x.xxx.x.x.xxx.x.'], march: ['x...x...x...x.x.', '..xx..x...xx..xx', 'x.x.x.x.x.x.x.x.'], steel: ['x..x..x...x.x...', '....x.......x..x', 'xxxxxxxxxxxxxxxx'] };
  const LEAD = [[0, -1, 2, -1, 4, -1, 2, 1], [0, -1, -1, 3, -1, 2, 0, -1], [4, -1, 3, -1, 2, 1, -1, 0], [0, 2, 4, -1, 3, -1, 1, -1]];
  function sched() {
    if (!ac || !spec || ac.state !== 'running') return; const [bpm, sc, kit] = spec, dt = 60 / bpm / 4; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .16) {
      const i = step % 16, bar = step >> 4, K = KIT[kit], t = next, S = SC[sc], root = [55, 58.3, 49, 51.9, 55, 46.2][sc], nt = d => root * 2 ** ((S[((d % S.length) + S.length) % S.length] + 12 * Math.floor(d / S.length)) / 12);
      const low = kit === 'soft';
      if (K[0][i] === 'x') tn(t, low ? .3 : .2, low ? .5 : .85, 'sine', kit === 'tribal' ? 130 : 105, 42, mus);
      if (K[1][i] === 'x' && (bar % 4 > 0 || heat > .3)) { if (kit === 'tribal') tn(t, .16, .4, 'sine', 230, 120, mus); else nz(t, kit === 'march' ? .09 : .13, .3, 'bandpass', 1900, 900, .8, mus); }
      if (K[2][i] === 'x' && heat > .15) nz(t, .03, .1 + heat * .1, 'highpass', 6500, 5000, .8, mus);
      if (i % 4 === 0) { const ch = [0, 0, 3, 4][bar % 4]; tn(t, dt * 3.4, .34, kit === 'steel' ? 'sawtooth' : 'triangle', nt(ch), nt(ch), mus, .01); }
      if (i % 2 === 0) { const l = LEAD[(bar + sc) % 4][i / 2]; if (l >= 0 && (bar % 8 > 1 || heat > .5)) { const f = nt(l + S.length * (low ? 3 : 2)); tn(t, dt * (low ? 6 : 2.6), low ? .11 : .13, low ? 'sine' : kit === 'march' ? 'square' : 'triangle', f, f, mus, .012); } }
      if (i === 0 && low) tn(t, dt * 15, .1, 'sine', nt(S.length + [0, 2, 3, 1][bar % 4]), nt(S.length + [0, 2, 3, 1][bar % 4]), mus, .5);
      step++; next += dt;
    }
  }
  return {
    boot, play, music(m) { spec = m; step = 0; next = 0; }, heat(h) { heat += (h - heat) * .02; },
    toggle() { on = !on; apply(); return on; }, toggleMusic() { musicOn = !musicOn; apply(); return musicOn; }, set(a, b) { on = a; musicOn = b; apply(); }, get on() { return on; }, get musicOn() { return musicOn; },
    hold(p) { if (ac) p ? ac.suspend() : ac.resume(); },
  };
})();
