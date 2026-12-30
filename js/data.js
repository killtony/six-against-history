'use strict';
/* All game content: operators, perks, enemies, eras. No logic here. */

/* ---------- Operators ---------- */
// weapon: dmg, rate (shots/s), mag, rel (reload s), range, spread (rad), pellets, pierce, kb (knockback), v (bullet speed)
const OPS = [
  { id: 'vega', name: 'Vega', role: 'Squad leader', color: '#e5482d', hp: 125, spd: 6.4,
    w: { name: 'MK18 carbine', snd: 'rifle', dmg: 18, rate: 9, mag: 30, rel: 1.5, range: 12, spread: .05, pellets: 1, pierce: 0, kb: .6, v: 46 },
    sk: [
      { n: 'Rally', icon: 'rally', cd: 20, d: 'Everyone reloads, runs faster and fires 50% faster for 6 seconds.' },
      { n: 'Airstrike', icon: 'strike', cd: 42, d: 'A jet drops a line of bombs through the cursor.' }] },
  { id: 'rook', name: 'Rook', role: 'Breacher', color: '#2f7fd6', hp: 190, spd: 6,
    w: { name: 'M1014 shotgun', snd: 'shotgun', dmg: 17, rate: 1.7, mag: 8, rel: 1.8, range: 7.5, spread: .3, pellets: 9, pierce: 0, kb: 2.6, v: 40 },
    sk: [
      { n: 'Riot wall', icon: 'wall', cd: 16, d: 'Plants a ballistic barrier that stops enemies and their shots.' },
      { n: 'Breach', icon: 'breach', cd: 11, d: 'Rams forward. Damages, stuns and throws back whatever is in the way.' }] },
  { id: 'wraith', name: 'Wraith', role: 'Sniper', color: '#8f6ae0', hp: 95, spd: 6.4,
    w: { name: 'M107 .50 cal', snd: 'sniper', dmg: 135, rate: 1, mag: 6, rel: 2.2, range: 17, spread: .005, pellets: 1, pierce: 3, kb: 3, v: 80, ap: 20 },
    sk: [
      { n: 'Kill shot', icon: 'kill', cd: 13, d: 'One round straight through everything across the whole map.' },
      { n: 'Decoy', icon: 'decoy', cd: 20, d: 'Throws a hologram that enemies attack, while Wraith vanishes and hits twice as hard.' }] },
  { id: 'ox', name: 'Ox', role: 'Heavy gunner', color: '#f08a24', hp: 170, spd: 5.5,
    w: { name: 'M134 minigun', snd: 'mini', dmg: 10, rate: 20, mag: 160, rel: 3.2, range: 11, spread: .11, pellets: 1, pierce: 0, kb: .5, v: 44 },
    sk: [
      { n: 'Incendiary belt', icon: 'fire', cd: 20, d: 'Seven seconds of burning rounds with no reload.' },
      { n: 'Rocket swarm', icon: 'rockets', cd: 26, d: 'Twelve micro-missiles that find their own targets.' }] },
  { id: 'fuse', name: 'Fuse', role: 'Engineer', color: '#d9b91c', hp: 120, spd: 6.1,
    w: { name: 'M32 grenade launcher', snd: 'thump', lob: true, dmg: 62, rate: 1.6, mag: 6, rel: 2.4, range: 11.5, spread: .04, aoe: 2.5, kb: 3.5, ap: 12 },
    sk: [
      { n: 'Sentry gun', icon: 'turret', cd: 19, d: 'Builds an automatic turret that lasts 15 seconds.' },
      { n: 'Shock mines', icon: 'mines', cd: 17, d: 'Scatters six mines that stun and damage anything that steps on them.' }] },
  { id: 'suture', name: 'Suture', role: 'Combat medic', color: '#27b48a', hp: 125, spd: 6.7,
    w: { name: 'MP7 submachine gun', snd: 'smg', dmg: 14, rate: 13, mag: 40, rel: 1.3, range: 9.5, spread: .09, pellets: 1, pierce: 0, kb: .4, v: 44, leech: .05 },
    sk: [
      { n: 'Aid station', icon: 'heal', cd: 17, d: 'Drops a healing field that lasts 7 seconds.' },
      { n: 'Stim surge', icon: 'stim', cd: 44, d: 'Gets every downed operator up and heals the whole squad by half.' }] },
];

/* ---------- Perks (one of three after each era) ---------- */
const PERKS = [
  { id: 'dmg', n: 'Match-grade ammo', d: 'All squad damage +15%.', max: 5 },
  { id: 'rate', n: 'Tuned actions', d: 'All fire rates +10%.', max: 4 },
  { id: 'rel', n: 'Fast hands', d: 'Reloads 22% quicker, magazines 20% bigger.', max: 3 },
  { id: 'hp', n: 'Ceramic plates', d: 'Max health +20% for everyone.', max: 4 },
  { id: 'cd', n: 'Overclocked kit', d: 'All skills recharge 13% faster.', max: 4 },
  { id: 'ap', n: 'Tungsten core', d: 'Ignores 4 more armour, and bullets pass through one more target.', max: 3 },
  { id: 'crit', n: 'Vital charts', d: 'Critical chance +8%. Criticals do double damage.', max: 4 },
  { id: 'blast', n: 'Bigger charges', d: 'Explosions 18% wider and 18% stronger.', max: 4 },
  { id: 'spd', n: 'Light loadout', d: 'Everyone moves 8% faster, and dodge rolls recharge sooner.', max: 3 },
  { id: 'regen', n: 'Field dressings', d: 'The squad heals steadily, even under fire.', max: 3 },
  { id: 'scav', n: 'Scavengers', d: 'Enemies drop twice as many medkits and batteries.', max: 1 },
  { id: 'phoenix', n: 'Second wind', d: 'The first operator to go down each wave gets straight back up.', max: 1 },
  { id: 'vega', op: 0, n: 'Danger close', d: 'The airstrike drops five more bombs, and Rally lasts 3 seconds longer.', max: 1 },
  { id: 'rook', op: 1, n: 'Dragon’s breath', d: 'Rook’s shells set targets on fire, and the riot wall is wider.', max: 1 },
  { id: 'wraith', op: 2, n: 'One shot, one kill', d: 'Every kill with the rifle reloads a round and cuts Kill shot’s recharge by 2 seconds.', max: 1 },
  { id: 'ox', op: 3, n: 'Pre-spun barrels', d: 'The minigun starts at full speed, and Rocket swarm fires eight more missiles.', max: 1 },
  { id: 'fuse', op: 4, n: 'Twin sentries', d: 'Two turrets at a time, and grenades burst into bomblets.', max: 1 },
  { id: 'suture', op: 5, n: 'Bad medicine', d: 'The healing field is wider, and burns and slows enemies standing in it.', max: 1 },
];

/* ---------- Enemy projectiles ---------- */
const PROJ = {
  needle: { v: 10, c: '#d8ff7a', s: 'dart' }, silt: { v: 9, c: '#ffd9a0', s: 'orb' }, rock: { v: 10, c: '#8d857a', s: 'orb' },
  spear: { v: 12, c: '#8a5a33', s: 'spear' }, dart: { v: 14, c: '#a8703e', s: 'dart' }, arrow: { v: 13.5, c: '#6d4526', s: 'dart' },
  bolt: { v: 17, c: '#3d2b20', s: 'dart' }, bigbolt: { v: 19, c: '#5a3a22', s: 'spear' }, ball: { v: 16, c: '#ffcf7a', s: 'shot' },
  star: { v: 13, c: '#30343c', s: 'dart' }, bullet: { v: 19, c: '#ff9a4d', s: 'shot' }, rocket: { v: 11, c: '#4c5148', s: 'spear', aoe: 2.2 },
  laser: { v: 20, c: '#ff4d6a', s: 'shot' },
};

/* ---------- Enemy actions (short constructors) ---------- */
const A = {
  melee: (d, g = 1, c = 1.1, w = .3) => ({ k: 'melee', d, g, c, w }),
  shoot: (p, d, g, c, w = .5, x = {}) => ({ k: 'shoot', p, d, g, c, w, spr: .08, n: 1, ...x }),
  burst: (p, d, n, g, c, w = .6, x = {}) => ({ k: 'burst', p, d, n, g, c, w, spr: .14, ...x }),
  lob: (d, g, c, aoe, x = {}) => ({ k: 'lob', d, g, c, w: .5, aoe, ...x }),
  charge: (d, g, c, w = .75, len = 11, x = {}) => ({ k: 'charge', d, g, c, w, len, min: 3, v: 17, ...x }),
  slam: (d, r, c, w = .8) => ({ k: 'slam', d, r, g: r * .75, c, w }),
  heal: (d, g, c) => ({ k: 'heal', d, g, c, w: .6 }),
  buff: (g, c) => ({ k: 'buff', g, c, w: .6 }),
  summon: (e, n, c) => ({ k: 'summon', e, n, g: 99, c, w: .9 }),
  ring: (p, d, n, c) => ({ k: 'ring', p, d, n, g: 14, c, w: .8 }),
  barrage: (d, n, aoe, c, x = {}) => ({ k: 'barrage', d, n, aoe, g: 99, c, w: .5, ...x }),
  roar: c => ({ k: 'roar', g: 10, c, w: .8 }),
};

/* ---------- Enemies ---------- */
// hp, v speed, r radius, mv chase|range|orbit|static, a actions, ar armour, sh frontal shield, h height for the health bar
const EN = {
  // 1 Primordial soup
  bact: { n: 'Bacterium', hp: 34, v: 4.7, r: .45, h: 1, mv: 'chase', a: [A.melee(6, .9)], tip: 'Tiny, fast, and never alone.' },
  amoeba: { n: 'Amoeba', hp: 170, v: 2.4, r: .95, h: 1.4, mv: 'chase', a: [A.melee(12, 1.1, 1.3)], split: ['amoebite', 3], tip: 'Splits into three when it dies.' },
  amoebite: { n: 'Amoebite', hp: 44, v: 3.7, r: .5, h: .9, mv: 'chase', a: [A.melee(6, .8)], m: 'amoeba', sc: .5 },
  phage: { n: 'Bacteriophage', hp: 85, v: 2.9, r: .5, h: 2, mv: 'range', a: [A.shoot('needle', 9, 9, 2.3)], tip: 'Fires needles from a distance.' },
  luca: { n: 'LUCA, the first cell', boss: 1, hp: 4300, v: 1.9, r: 2.3, h: 4, mv: 'chase', split: ['amoeba', 3], a: [A.slam(24, 4.6, 5), A.summon('bact', 7, 9), A.ring('needle', 10, 14, 6)], tip: 'The ancestor of everything alive.' },
  // 2 Cambrian
  trilo: { n: 'Trilobite', hp: 110, v: 3.6, r: .65, h: .9, mv: 'chase', ar: 2, sh: 1, a: [A.melee(9, .9)], tip: 'Armoured from the front. Flank it.' },
  halluc: { n: 'Hallucigenia', hp: 80, v: 4.6, r: .5, h: 1.4, mv: 'chase', a: [A.melee(10, .9, .9)], tip: 'All spikes, no manners.' },
  opab: { n: 'Opabinia', hp: 100, v: 3, r: .6, h: 1.2, mv: 'range', a: [A.shoot('silt', 10, 9.5, 2.2, .5, { n: 3, fan: .3 })], tip: 'Spits a spread of silt from its trunk.' },
  titano: { n: 'Titanokorys', hp: 460, v: 3.1, r: 1.15, h: 1.5, mv: 'chase', ar: 4, a: [A.charge(20, 9, 4.5), A.melee(14, 1.1)], tip: 'Lines up, then rams. Sidestep the red lane.' },
  anom: { n: 'Anomalocaris', boss: 1, hp: 6200, v: 3.6, r: 2, h: 2.8, mv: 'chase', ar: 2, a: [A.charge(28, 13, 4.5, .8, 14), A.slam(24, 4.4, 6), A.summon('trilo', 5, 11), A.ring('silt', 11, 16, 7)], tip: 'The first apex predator.' },
  // 3 Dinosaurs
  raptor: { n: 'Raptor', hp: 105, v: 6.4, r: .55, h: 1.6, mv: 'chase', a: [A.melee(10, 1, .9, .25)], tip: 'Packs run down stragglers.' },
  pachy: { n: 'Pachycephalosaurus', hp: 230, v: 4.6, r: .75, h: 2, mv: 'chase', ar: 2, a: [A.charge(18, 8, 3.6, .6, 9), A.melee(11, 1)], tip: 'Headbutts from mid range.' },
  quetz: { n: 'Quetzalcoatlus', hp: 150, v: 6, r: .8, h: 3.6, mv: 'orbit', fly: 1, a: [A.charge(15, 11, 3.4, .7, 12)], tip: 'Circles overhead, then dives.' },
  trike: { n: 'Triceratops', hp: 900, v: 3.1, r: 1.45, h: 2.6, mv: 'chase', ar: 4, sh: 1, a: [A.charge(30, 12, 5, .95, 13), A.melee(20, 1.3, 1.6)], tip: 'The frill stops bullets. Hit it from behind.' },
  rex: { n: 'Tyrannosaurus rex', boss: 1, hp: 9200, v: 4.1, r: 2, h: 5.4, mv: 'chase', ar: 3, a: [A.melee(30, 2, 1.8, .5), A.charge(34, 14, 6, .9, 14), A.slam(26, 5, 7), A.roar(12), A.summon('raptor', 5, 13)], tip: 'You know this one.' },
  // 4 Apes
  chimp: { n: 'Forest ape', hp: 125, v: 5.8, r: .55, h: 1.4, mv: 'chase', a: [A.melee(10, 1, .9)], tip: 'Quick, loud and in numbers.' },
  slinga: { n: 'Stone-throwing ape', hp: 140, v: 3.8, r: .6, h: 1.7, mv: 'range', a: [A.lob(15, 11, 2.9, 1.7, { p: 'rock' })], tip: 'Lobs rocks. Leave the red circle.' },
  gorilla: { n: 'Silverback', hp: 720, v: 4.1, r: 1.05, h: 2.3, mv: 'chase', ar: 2, a: [A.slam(24, 3.2, 3.2, .75), A.charge(20, 9, 6)], tip: 'Pounds the ground around itself.' },
  giganto: { n: 'Gigantopithecus', boss: 1, hp: 11500, v: 3.6, r: 2, h: 5, mv: 'chase', ar: 3, a: [A.slam(30, 5.2, 4.5), A.barrage(20, 6, 2.2, 6, { p: 'rock' }), A.charge(28, 13, 7), A.summon('chimp', 6, 12), A.roar(14)], tip: 'Three metres of ape.' },
  // 5 Neanderthals
  neaclub: { n: 'Neanderthal brute', hp: 230, v: 4.4, r: .6, h: 2, mv: 'chase', ar: 1, a: [A.melee(14, 1.1, 1.2, .35)], tip: 'Tougher than they look.' },
  neaspear: { n: 'Spear hunter', hp: 180, v: 4.8, r: .55, h: 2, mv: 'chase', a: [A.melee(12, 2, 1.3, .4)], tip: 'Long thrusting reach.' },
  neastone: { n: 'Stone thrower', hp: 150, v: 3.9, r: .55, h: 2, mv: 'range', a: [A.shoot('rock', 12, 9.5, 2, .45)], tip: 'Flat, fast rock throws.' },
  bear: { n: 'Cave bear', hp: 1050, v: 4.4, r: 1.25, h: 2.2, mv: 'chase', ar: 2, a: [A.melee(22, 1.3, 1.3, .4), A.charge(26, 11, 5)], tip: 'Big, angry and faster than you.' },
  chief: { n: 'Clan chief on cave bear', boss: 1, hp: 13500, v: 4.3, r: 1.9, h: 4.4, mv: 'chase', ar: 3, a: [A.melee(28, 1.8, 1.7, .45), A.charge(32, 14, 5, .8, 14), A.slam(28, 5, 6.5), A.summon('neaclub', 5, 11), A.roar(13)], tip: 'He tamed it himself.' },
  // 6 Early humans
  hunter: { n: 'Atlatl hunter', hp: 170, v: 4.4, r: .55, h: 2, mv: 'range', a: [A.shoot('dart', 14, 12, 2.3, .5)], tip: 'Spear-throwers with real range.' },
  tribes: { n: 'Tribal spearman', hp: 230, v: 5, r: .55, h: 2, mv: 'chase', a: [A.melee(14, 1.9, 1.2, .35)], tip: 'Rushes in groups.' },
  dog: { n: 'War dog', hp: 120, v: 7.2, r: .5, h: 1.1, mv: 'chase', a: [A.melee(9, .9, .8, .2)], tip: 'First friend, first problem.' },
  shaman: { n: 'Shaman', hp: 230, v: 3.6, r: .55, h: 2.4, mv: 'range', a: [A.heal(120, 9, 3), A.shoot('silt', 10, 10, 2.4)], tip: 'Heals the others. Shoot first.' },
  mammoth: { n: 'War mammoth', boss: 1, hp: 16500, v: 3.3, r: 2.6, h: 5.6, mv: 'chase', ar: 4, a: [A.charge(38, 15, 5, 1, 16), A.slam(32, 6, 5.5), A.summon('tribes', 5, 12), A.barrage(18, 6, 1.9, 8, { p: 'spear' })], tip: 'Ridden by three archers.' },
  // 7 Sumer
  phalanx: { n: 'Phalanx spearman', hp: 290, v: 3.7, r: .6, h: 2.1, mv: 'chase', sh: 1, ar: 1, a: [A.melee(15, 2.1, 1.3, .4)], tip: 'Shields lock at the front.' },
  slinger: { n: 'Slinger', hp: 180, v: 4.3, r: .55, h: 2, mv: 'range', a: [A.shoot('rock', 13, 12, 1.9, .5)], tip: 'Steady long-range stones.' },
  axeman: { n: 'Bronze axeman', hp: 330, v: 5, r: .6, h: 2, mv: 'chase', ar: 2, a: [A.melee(17, 1.1, 1.1, .3)], tip: 'Runs past the shields to reach you.' },
  wagon: { n: 'Onager battle wagon', hp: 1100, v: 4.6, r: 1.5, h: 2.4, mv: 'chase', ar: 3, a: [A.charge(28, 13, 4, .8, 15), A.shoot('spear', 15, 9, 3)], tip: 'Four donkeys and a bad idea.' },
  lugal: { n: 'The Lugal of Lagash', boss: 1, hp: 18500, v: 4, r: 2, h: 3.8, mv: 'chase', ar: 4, a: [A.charge(34, 15, 4.5, .8, 16), A.shoot('spear', 18, 13, 3, .5, { n: 5, fan: .7 }), A.summon('phalanx', 6, 10), A.barrage(20, 7, 1.9, 8, { p: 'spear' })], tip: 'King of the first real army.' },
  // 8 Egypt
  khopesh: { n: 'Khopesh warrior', hp: 370, v: 5.1, r: .6, h: 2, mv: 'chase', ar: 1, a: [A.melee(17, 1.1, 1)], tip: 'Fast swordsmen.' },
  egarcher: { n: 'Nile archer', hp: 220, v: 4.4, r: .55, h: 2, mv: 'range', a: [A.shoot('arrow', 14, 13, 2, .55, { n: 2, fan: .12 })], tip: 'Two arrows at a time.' },
  hide: { n: 'Hide-shield spearman', hp: 400, v: 3.9, r: .6, h: 2.1, mv: 'chase', sh: 1, ar: 1, a: [A.melee(17, 2.1, 1.3, .4)], tip: 'Tall shields. Use explosives.' },
  chariot: { n: 'War chariot', hp: 900, v: 7.2, r: 1.4, h: 2.4, mv: 'orbit', ar: 2, a: [A.shoot('arrow', 15, 13, 1.7, .4, { n: 3, fan: .2 })], tip: 'Circles you, shooting.' },
  pharaoh: { n: 'Pharaoh in golden chariot', boss: 1, hp: 21500, v: 6.6, r: 1.9, h: 3.4, mv: 'orbit', ar: 4, a: [A.shoot('arrow', 17, 16, 2.4, .5, { n: 7, fan: .8 }), A.charge(36, 15, 5.5, .8, 17), A.summon('khopesh', 5, 11), A.barrage(22, 9, 1.8, 7, { p: 'arrow' })], tip: 'A living god, by his own account.' },
  // 9 Rome
  legion: { n: 'Legionary', hp: 460, v: 3.9, r: .6, h: 2.1, mv: 'chase', sh: 1, ar: 3, a: [A.melee(18, 1.1, 1, .3)], tip: 'Scutum up front, sword behind it.' },
  velite: { n: 'Pilum thrower', hp: 280, v: 4.6, r: .55, h: 2, mv: 'range', a: [A.shoot('spear', 19, 11, 2.4, .5)], tip: 'Heavy javelins that hurt.' },
  centurion: { n: 'Centurion', hp: 680, v: 4.3, r: .65, h: 2.4, mv: 'chase', ar: 4, a: [A.buff(9, 6), A.melee(21, 1.2, 1.1)], tip: 'Speeds up everyone nearby.' },
  ballista: { n: 'Scorpio bolt-thrower', hp: 650, v: 1.6, r: .95, h: 1.8, mv: 'range', ar: 3, a: [A.shoot('bigbolt', 28, 18, 3.2, 1.1, { spr: .02, aim: 1 })], tip: 'Long wind-up, then a very fast bolt.' },
  legate: { n: 'Legate of the Eagle', boss: 1, hp: 25000, v: 5, r: 1.7, h: 3.8, mv: 'chase', ar: 5, a: [A.charge(36, 14, 5, .75, 15), A.barrage(22, 10, 1.7, 6, { p: 'spear' }), A.summon('legion', 6, 10), A.melee(28, 1.8, 1.4, .4), A.buff(20, 9)], tip: 'Carries the standard. Will not retreat.' },
  // 10 Medieval
  levy: { n: 'Levy spearman', hp: 390, v: 4.6, r: .55, h: 2, mv: 'chase', ar: 1, a: [A.melee(16, 1.9, 1.2, .35)], tip: 'Not trained, but there are many.' },
  longbow: { n: 'Longbowman', hp: 270, v: 4.2, r: .55, h: 2, mv: 'range', a: [A.lob(18, 16, 2.5, 1.5, { p: 'arrow', sync: 1 })], tip: 'Arrows fall in volleys. Keep moving.' },
  gallow: { n: 'Gallowglass', hp: 850, v: 5.3, r: .7, h: 2.2, mv: 'chase', ar: 4, a: [A.melee(30, 1.5, 1.5, .5)], tip: 'Two-handed axe. One hit is plenty.' },
  chaplain: { n: 'War chaplain', hp: 400, v: 3.8, r: .55, h: 2.1, mv: 'range', a: [A.heal(260, 9, 3)], tip: 'Heals the line. Shoot first.' },
  warwolf: { n: 'Warwolf, the great trebuchet', boss: 1, hp: 21000, v: 0, r: 3, h: 7, mv: 'static', ar: 4, a: [A.barrage(34, 6, 3, 4, { p: 'rock' }), A.summon('levy', 8, 8), A.summon('gallow', 2, 14), A.barrage(20, 14, 1.8, 9, { p: 'arrow' })], tip: 'Cannot move. Does not need to.' },
  // 11 Knights
  mana: { n: 'Man-at-arms', hp: 700, v: 4.3, r: .65, h: 2.1, mv: 'chase', ar: 6, a: [A.melee(23, 1.3, 1.1)], tip: 'Full plate shrugs off small calibres.' },
  xbow: { n: 'Crossbowman', hp: 340, v: 4, r: .55, h: 2, mv: 'range', ar: 1, a: [A.shoot('bolt', 21, 14, 2.6, .7, { spr: .03 })], tip: 'Slow to load, hard to dodge.' },
  lancer: { n: 'Mounted knight', hp: 1350, v: 6, r: 1.15, h: 3, mv: 'chase', ar: 6, a: [A.charge(38, 14, 3.4, .8, 16), A.melee(22, 1.4, 1.2)], tip: 'Couched lance. Get out of the lane.' },
  pavise: { n: 'Pavise bearer', hp: 760, v: 3.5, r: .7, h: 2.2, mv: 'chase', ar: 4, sh: 1, a: [A.melee(20, 1.2, 1.2)], tip: 'A walking wall for the crossbows.' },
  blackk: { n: 'The Black Knight', boss: 1, hp: 31000, v: 6, r: 1.6, h: 3.8, mv: 'chase', ar: 7, a: [A.charge(42, 16, 2.6, .65, 17), A.slam(34, 4.6, 5.5), A.melee(32, 1.9, 1.3, .4), A.summon('lancer', 2, 13), A.summon('mana', 4, 15)], tip: 'Charges again before you recover.' },
  // 12 Sengoku
  ashi: { n: 'Ashigaru pikeman', hp: 520, v: 4.6, r: .55, h: 2.1, mv: 'chase', ar: 2, a: [A.melee(20, 2.5, 1.2, .4)], tip: 'The longest reach yet.' },
  arque: { n: 'Arquebusier', hp: 390, v: 4, r: .55, h: 2, mv: 'range', ar: 1, a: [A.shoot('ball', 21, 14, 2.6, .8, { sync: 1 })], tip: 'Fires in ranks. The first guns.' },
  samurai: { n: 'Samurai', hp: 900, v: 5.7, r: .65, h: 2.2, mv: 'chase', ar: 5, a: [A.charge(27, 8, 3, .45, 9, { v: 24 }), A.melee(25, 1.4, .9, .25)], tip: 'Dashes across the gap in one cut.' },
  shinobi: { n: 'Shinobi', hp: 360, v: 7, r: .5, h: 1.9, mv: 'orbit', a: [A.shoot('star', 14, 9, 1.6, .25, { n: 3, fan: .4 })], tip: 'Never stands still.' },
  daimyo: { n: 'The Daimyo', boss: 1, hp: 35000, v: 5.6, r: 1.6, h: 3.9, mv: 'chase', ar: 6, a: [A.charge(38, 15, 3, .5, 15, { v: 24 }), A.melee(32, 2, 1.1, .3), A.ring('arrow', 20, 20, 6), A.summon('samurai', 3, 13), A.summon('arque', 5, 13)], tip: 'Fast blade, faster horse.' },
  // 13 Napoleonic
  fusil: { n: 'Line fusilier', hp: 540, v: 4.1, r: .55, h: 2.2, mv: 'range', ar: 1, a: [A.shoot('ball', 21, 13, 2.8, .8, { sync: 1 }), A.melee(18, 1.6, 1.1)], tip: 'The whole line fires together. Roll through it.' },
  volti: { n: 'Voltigeur', hp: 430, v: 6, r: .55, h: 2.2, mv: 'orbit', a: [A.shoot('ball', 18, 14, 1.9, .45)], tip: 'Skirmishers that never stop moving.' },
  cuira: { n: 'Cuirassier', hp: 1500, v: 6.6, r: 1.15, h: 3, mv: 'chase', ar: 5, a: [A.charge(38, 14, 3.2, .7, 16), A.melee(26, 1.5, 1)], tip: 'Heavy cavalry with steel breastplates.' },
  cannon: { n: 'Twelve-pounder', hp: 1100, v: 1.5, r: 1.1, h: 1.6, mv: 'range', ar: 4, a: [A.lob(36, 19, 3.6, 2.8, { p: 'rock', w: .8 })], tip: 'Kill the guns before the infantry.' },
  emperor: { n: 'L’Empereur', boss: 1, hp: 32000, v: 5.4, r: 1.6, h: 3.8, mv: 'orbit', ar: 5, a: [A.barrage(36, 9, 2.6, 5, { p: 'rock' }), A.summon('fusil', 7, 9), A.summon('cuira', 2, 13), A.shoot('ball', 21, 16, 3, .5, { n: 9, fan: .9 }), A.buff(22, 10)], tip: 'He brought the Grand Battery.' },
  // 14 Great War
  tommy: { n: 'Trench rifleman', hp: 580, v: 4.4, r: .55, h: 2.1, mv: 'range', ar: 1, a: [A.shoot('bullet', 18, 14, 2.1, .55)], tip: 'Bolt-action and accurate.' },
  storm: { n: 'Stormtrooper', hp: 720, v: 5.8, r: .6, h: 2.1, mv: 'chase', ar: 3, a: [A.lob(30, 9, 3.4, 2.3, { p: 'rock' }), A.melee(24, 1.2, 1)], tip: 'Closes in throwing grenades.' },
  mgnest: { n: 'Machine-gun crew', hp: 900, v: 1.8, r: .9, h: 1.6, mv: 'range', ar: 4, a: [A.burst('bullet', 10, 14, 14, 3.6, 1)], tip: 'Long bursts. Use cover or the riot wall.' },
  gasser: { n: 'Gas thrower', hp: 640, v: 4, r: .6, h: 2.1, mv: 'range', ar: 1, a: [A.lob(8, 13, 4.2, 2.8, { p: 'rock', gas: 5 })], tip: 'Leaves clouds you must walk out of.' },
  landship: { n: 'Landship', boss: 1, hp: 37000, v: 2.2, r: 2.7, h: 3.4, mv: 'chase', ar: 10, a: [A.burst('bullet', 11, 22, 17, 4, .8, { spr: .32 }), A.barrage(32, 6, 2.8, 5.5, { p: 'rock' }), A.charge(46, 10, 8, 1.1, 10, { v: 11 }), A.summon('tommy', 6, 11), A.summon('storm', 4, 14)], tip: 'Bullets barely scratch it. Bring explosives.' },
  // 15 WWII
  rifle44: { n: 'Rifle infantry', hp: 680, v: 4.8, r: .55, h: 2.1, mv: 'range', ar: 1, a: [A.shoot('bullet', 13, 13, 2, .55)], tip: 'Semi-automatic now. Keep your distance.' },
  mg44: { n: 'Light machine gunner', hp: 900, v: 3.7, r: .65, h: 2.1, mv: 'range', ar: 2, a: [A.burst('bullet', 9, 10, 14, 3.1, .7)], tip: 'Walks its bursts onto you.' },
  zook: { n: 'Rocket trooper', hp: 640, v: 4.4, r: .55, h: 2.1, mv: 'range', ar: 1, a: [A.shoot('rocket', 24, 14, 4, 1, { spr: .03 })], tip: 'Rockets splash. Spread out.' },
  ltank: { n: 'Medium tank', hp: 4200, v: 3, r: 1.8, h: 2.4, mv: 'range', ar: 9, a: [A.shoot('rocket', 30, 16, 3.8, 1.1, { spr: .02, aim: 1 }), A.burst('bullet', 9, 9, 12, 3.6)], tip: 'Wraith, Fuse and rockets go first.' },
  titan: { n: 'Heavy tank “Iron Titan”', boss: 1, hp: 42000, v: 2.5, r: 2.7, h: 3.4, mv: 'chase', ar: 11, a: [A.shoot('rocket', 32, 18, 3.6, 1, { n: 3, fan: .4 }), A.barrage(30, 9, 2.4, 7, { p: 'rock' }), A.burst('bullet', 10, 22, 16, 4.6, .7, { spr: .32 }), A.summon('rifle44', 6, 11), A.summon('ltank', 1, 32)], tip: 'With dive bombers overhead.' },
  // 16 Present day
  drone: { n: 'Attack drone', hp: 380, v: 7.2, r: .5, h: 3.2, mv: 'orbit', fly: 1, a: [A.shoot('laser', 9, 10, 1.7, .35, { n: 2, fan: .1 })], tip: 'Swarms overhead.' },
  merc: { n: 'Contractor', hp: 820, v: 5.4, r: .55, h: 2.1, mv: 'range', ar: 3, a: [A.burst('laser', 10, 5, 13, 2.2, .45, { spr: .07 })], tip: 'Your training, your tactics.' },
  riot: { n: 'Shield contractor', hp: 1150, v: 4.7, r: .7, h: 2.1, mv: 'chase', sh: 1, ar: 4, a: [A.shoot('laser', 8, 7, 2, .45, { n: 6, fan: .5 }), A.melee(26, 1.2, 1)], tip: 'Rook’s shield, on the wrong side.' },
  xvega: { n: 'Other Vega', boss: 1, hp: 11500, v: 5.8, r: .7, h: 2.3, mv: 'range', ar: 4, op: 0, a: [A.burst('laser', 10, 9, 14, 2, .3, { spr: .06 }), A.barrage(38, 8, 2.6, 9, { p: 'rock' })] },
  xrook: { n: 'Other Rook', boss: 1, hp: 15000, v: 5.6, r: .8, h: 2.3, mv: 'chase', ar: 6, sh: 1, op: 1, a: [A.shoot('laser', 9, 8, 1.7, .4, { n: 9, fan: .6 }), A.charge(34, 12, 4.5, .55, 12)] },
  xwraith: { n: 'Other Wraith', boss: 1, hp: 9000, v: 6, r: .7, h: 2.3, mv: 'range', ar: 3, op: 2, a: [A.shoot('laser', 38, 20, 3.4, 1.1, { spr: 0, aim: 1, fast: 1.8 })] },
  xox: { n: 'Other Ox', boss: 1, hp: 15000, v: 4.6, r: .85, h: 2.5, mv: 'range', ar: 6, op: 3, a: [A.burst('laser', 8.5, 24, 13, 3.2, .8, { spr: .22 }), A.ring('rocket', 18, 9, 10)] },
  xfuse: { n: 'Other Fuse', boss: 1, hp: 10500, v: 5.4, r: .7, h: 2.3, mv: 'range', ar: 4, op: 4, a: [A.lob(24, 13, 2, 2.4, { p: 'rock' }), A.summon('drone', 4, 10)] },
  xsuture: { n: 'Other Suture', boss: 1, hp: 10500, v: 6.2, r: .7, h: 2.3, mv: 'range', ar: 3, op: 5, a: [A.heal(900, 12, 5), A.burst('laser', 8, 8, 12, 1.9, .25, { spr: .1 })] },
};

/* ---------- Scenery: collision radius (0 = walk through) ---------- */
const PROP_R = {
  vent: 1.1, coral: .8, blobrock: 1, rock: .9, bigrock: 1.6, sponge: .7, fern: 0, cycad: .5, jungle: .7, volcano: 0, pine: .6, deadtree: .4, ribs: 0, ice: 1.2,
  bonehut: 1.8, hidetent: 1.5, campfire: .6, mudwall: 1.3, ziggurat: 0, palm: .4, obelisk: .8, pyramid: 0, sphinx: 0, column: .6, stump: .7, romtent: 1.7, arch: 0,
  banner: .2, cottage: 2.2, palisade: 1.3, hay: 1, stakes: .8, tower: 2, castle: 0, torii: 0, sakura: .5, lantern: .4, bamboo: .5, windmill: 2, farmhouse: 2.4, gabion: .8,
  crates: .9, sandbag: 1.1, wire: .7, ruin: 2, hedgehog: .7, container: 1.8, barrier: 1, car: 1.4, block: 0, lamp: .2, tree: .6,
  slime: 0, pebble: 0, grass: 0, shell: 0, bone: 0, flower: 0, crater: 0, puddle: 0,
};

/* ---------- Eras ---------- */
// bg: backdrop, gr: ground tiles, st: strata, rk: rock tint, sun: light, amb: drifting particles, pat: ground pattern
const ERAS = [
  { n: 'Primordial soup', d: '3.5 billion years ago', t: 'Life has only just started and it already wants you gone. Everything here is one cell big, and the cells are the size of dogs.',
    bg: ['#0c5f68', '#3fbf9f'], gr: ['#2f988c', '#2a8b83', '#3cab98', '#247a75'], st: ['#1f625f', '#7a4b3c', '#40292c'], rk: '#5d7f7a', sun: '#f0fff4', amb: ['up', '#d4fff0'],
    back: [['vent', 6], ['coral', 5]], mid: [['blobrock', 8]], decor: [['slime', 22], ['pebble', 20]],
    waves: [{ bact: 30 }, { bact: 22, amoeba: 6, phage: 4 }, { luca: 1, bact: 18, phage: 6 }], mu: [84, 0, 'soft'] },
  { n: 'Cambrian seas', d: '508 million years ago', t: 'Evolution discovered eyes, armour and teeth within a few million years, then used all three on its neighbours.',
    bg: ['#123f7a', '#3aa6d8'], gr: ['#d9c08a', '#cfb47c', '#e3cd9b', '#c4a870'], st: ['#b08d58', '#7c6a8a', '#3d3a5c'], rk: '#8a7f9c', sun: '#e6f7ff', amb: ['up', '#e2f6ff'],
    back: [['sponge', 7], ['coral', 7], ['bigrock', 2]], mid: [['rock', 5], ['sponge', 4]], decor: [['shell', 20], ['pebble', 20]],
    waves: [{ trilo: 14, halluc: 12 }, { trilo: 12, opab: 9, titano: 2 }, { anom: 1, halluc: 14, opab: 5, titano: 2 }], mu: [88, 0, 'soft'] },
  { n: 'Age of dinosaurs', d: '67 million years ago', t: 'Hell Creek, one million years before the asteroid. You will wish it came early.',
    bg: ['#f0713a', '#ffc36b'], gr: ['#7d9b45', '#728f3e', '#8aa94f', '#66823a'], st: ['#8a5a34', '#b3764a', '#5a3527'], rk: '#8f7a68', sun: '#fff0d0', amb: ['up', '#ffb35a'],
    back: [['volcano', 1], ['jungle', 7], ['cycad', 6]], mid: [['rock', 5], ['cycad', 4]], decor: [['fern', 26], ['bone', 6]],
    waves: [{ raptor: 22 }, { raptor: 12, pachy: 8, quetz: 5 }, { rex: 1, raptor: 10, trike: 2, quetz: 4 }], mu: [100, 1, 'tribal'] },
  { n: 'Rise of the apes', d: '2 million years ago', t: 'Somewhere in these forests is your great-great-grandparent. Try not to hit anyone important.',
    bg: ['#1f7a55', '#b9d977'], gr: ['#5f8f3c', '#558436', '#6d9d46', '#4b7631'], st: ['#6b4a2c', '#8f6a3f', '#40301f'], rk: '#7b8270', sun: '#fbffe0', amb: ['down', '#d8f09a'],
    back: [['jungle', 11], ['bigrock', 3]], mid: [['stump', 5], ['rock', 5]], decor: [['fern', 24], ['flower', 14]],
    waves: [{ chimp: 24 }, { chimp: 14, slinga: 8, gorilla: 2 }, { giganto: 1, chimp: 14, slinga: 5, gorilla: 2 }], mu: [106, 1, 'tribal'] },
  { n: 'Neanderthals', d: '60,000 years ago', t: 'Stronger than you, better adapted to the cold, and very much not extinct yet.',
    bg: ['#5f8fc0', '#dcebf5'], gr: ['#e6eef2', '#dbe6ec', '#f2f7f9', '#cddbe3'], st: ['#a9bccb', '#6d7f92', '#3f4a5c'], rk: '#8d9aa6', sun: '#ffffff', amb: ['snow', '#ffffff'],
    back: [['pine', 9], ['ice', 4], ['bigrock', 2]], mid: [['rock', 5], ['ice', 3], ['campfire', 2]], decor: [['bone', 12], ['pebble', 16]],
    waves: [{ neaclub: 14, neaspear: 10 }, { neaclub: 10, neastone: 10, bear: 2 }, { chief: 1, neaspear: 12, neastone: 6, bear: 1 }], mu: [92, 1, 'tribal'] },
  { n: 'Early humans', d: '20,000 years ago', t: 'They have dogs, spear-throwers and a plan. This is the first enemy that will learn from you.',
    bg: ['#d98a4a', '#f7dcae'], gr: ['#b8a35c', '#ac9752', '#c5b06a', '#9d8948'], st: ['#8a6b3e', '#a5814f', '#5a4430'], rk: '#94846c', sun: '#fff2d8', amb: ['side', '#f7e3b8'],
    back: [['bonehut', 3], ['hidetent', 4], ['deadtree', 5]], mid: [['campfire', 3], ['rock', 5], ['hidetent', 1]], decor: [['grass', 28], ['bone', 10]],
    waves: [{ tribes: 16, dog: 12 }, { tribes: 12, hunter: 10, shaman: 3, dog: 8 }, { mammoth: 1, hunter: 8, dog: 10, shaman: 2 }], mu: [110, 1, 'tribal'] },
  { n: 'The first armies', d: 'Sumer, 2450 BCE', t: 'Someone finally told the men with spears to stand in a line. It changed everything.',
    bg: ['#e0a13c', '#fbe3a6'], gr: ['#d8b070', '#cca363', '#e2bd80', '#bf9658'], st: ['#a87a44', '#8c5f38', '#5c3d2a'], rk: '#b08d62', sun: '#fff3d2', amb: ['side', '#ffe9b5'],
    back: [['ziggurat', 1], ['mudwall', 6], ['palm', 5]], mid: [['mudwall', 4], ['palm', 3], ['crates', 2]], decor: [['grass', 14], ['pebble', 18]],
    waves: [{ phalanx: 14, axeman: 8 }, { phalanx: 10, slinger: 10, wagon: 2 }, { lugal: 1, phalanx: 10, slinger: 6, axeman: 6 }], mu: [96, 2, 'march'] },
  { n: 'Egypt', d: 'Kadesh, 1274 BCE', t: 'The largest chariot battle ever fought. You are standing in the middle of it.',
    bg: ['#2f9fc4', '#ffe2a0'], gr: ['#ecc987', '#e2bd78', '#f4d599', '#d6b06b'], st: ['#c49450', '#a06f3c', '#694529'], rk: '#c9a56c', sun: '#fff6da', amb: ['side', '#fff0c4'], pat: 'plaza',
    back: [['pyramid', 2], ['obelisk', 4], ['palm', 5], ['sphinx', 1]], mid: [['column', 4], ['palm', 3], ['stump', 2]], decor: [['grass', 8], ['pebble', 20]],
    waves: [{ khopesh: 14, egarcher: 8 }, { hide: 10, egarcher: 8, chariot: 3 }, { pharaoh: 1, khopesh: 10, egarcher: 6, chariot: 2 }], mu: [102, 2, 'march'] },
  { n: 'Rome', d: '106 CE', t: 'The best-drilled army in the ancient world. They have fought elephants. They have not fought a minigun.',
    bg: ['#c0392f', '#f6c9a0'], gr: ['#c9c0ac', '#beb49f', '#d6cebc', '#b2a892'], st: ['#968a74', '#a5634a', '#5b3a33'], rk: '#cfc7b6', sun: '#fff5e4', amb: ['side', '#ffe6cc'], pat: 'plaza',
    back: [['arch', 1], ['column', 8], ['romtent', 3]], mid: [['column', 4], ['stakes', 4], ['crates', 2]], decor: [['pebble', 14], ['grass', 10]],
    waves: [{ legion: 14, velite: 8 }, { legion: 12, velite: 6, centurion: 2, ballista: 2 }, { legate: 1, legion: 10, velite: 6, ballista: 2 }], mu: [104, 3, 'march'] },
  { n: 'Medieval hosts', d: 'Stirling, 1304', t: 'Mud, axes and the largest siege engine ever built, pointed at you.',
    bg: ['#5a7d8c', '#c9d6c0'], gr: ['#76894a', '#6b7e42', '#84965a', '#7a6a45'], st: ['#5f4b30', '#7d6444', '#3b2f24'], rk: '#878a80', sun: '#f4f6ea', amb: ['rain', '#dbe6ea'], pat: 'mud',
    back: [['cottage', 4], ['palisade', 6], ['tree', 4]], mid: [['hay', 4], ['palisade', 3], ['stakes', 3]], decor: [['grass', 26], ['puddle', 8]],
    waves: [{ levy: 20, longbow: 6 }, { levy: 12, longbow: 8, gallow: 4, chaplain: 2 }, { warwolf: 1, levy: 10, longbow: 6, gallow: 2 }], mu: [98, 3, 'march'] },
  { n: 'Knights', d: 'Agincourt, 1415', t: 'Forty kilos of steel plate on five hundred kilos of horse. Small calibres will bounce.',
    bg: ['#3d5fa8', '#e9c9a8'], gr: ['#6f9448', '#648840', '#7da254', '#5a7b3a'], st: ['#6b5232', '#8b8f96', '#444a55'], rk: '#9a9da3', sun: '#fff4e0', amb: ['side', '#fff0d8'],
    back: [['castle', 1], ['tower', 3], ['banner', 6], ['tree', 3]], mid: [['stakes', 4], ['rock', 3], ['banner', 3]], decor: [['grass', 24], ['flower', 16]],
    waves: [{ mana: 12, xbow: 8 }, { pavise: 6, xbow: 8, lancer: 4 }, { blackk: 1, mana: 8, xbow: 6 }], mu: [112, 3, 'march'] },
  { n: 'Warring states', d: 'Nagashino, 1575', t: 'Three thousand arquebuses firing in rotation. This is where gunpowder starts to win.',
    bg: ['#d9587a', '#ffd9d4'], gr: ['#7ea05a', '#739551', '#8cae67', '#c9b88c'], st: ['#6d5038', '#8d6f52', '#40302c'], rk: '#83868a', sun: '#fff0ee', amb: ['down', '#ffc4d4'],
    back: [['torii', 1], ['sakura', 8], ['bamboo', 6]], mid: [['lantern', 4], ['bamboo', 3], ['palisade', 3]], decor: [['grass', 18], ['flower', 18]],
    waves: [{ ashi: 16, arque: 8 }, { ashi: 8, arque: 8, samurai: 5, shinobi: 5 }, { daimyo: 1, ashi: 10, arque: 6, shinobi: 3 }], mu: [116, 4, 'march'] },
  { n: 'Napoleonic wars', d: 'Waterloo, 1815', t: 'Lines, columns, cavalry and cannon, all at once and all in very smart coats.',
    bg: ['#4f7fc4', '#f3dfc0'], gr: ['#a9ab52', '#9d9f49', '#b8ba61', '#8c9443'], st: ['#75592f', '#93744a', '#4a3827'], rk: '#8f8b80', sun: '#fff6e2', amb: ['side', '#f2f0ea'],
    back: [['windmill', 1], ['farmhouse', 3], ['tree', 6]], mid: [['gabion', 5], ['hay', 3], ['crates', 2]], decor: [['grass', 30], ['flower', 10]],
    waves: [{ fusil: 18 }, { fusil: 10, volti: 6, cuira: 3, cannon: 2 }, { emperor: 1, fusil: 10, volti: 4, cannon: 2 }], mu: [118, 5, 'march'] },
  { n: 'The Great War', d: 'The Western Front, 1917', t: 'Machine guns, gas and the first tanks. They have caught up with you faster than you expected.',
    bg: ['#6f6a5c', '#cfc3a2'], gr: ['#7d6a4c', '#725f43', '#897556', '#64533a'], st: ['#54432f', '#6b5844', '#33291f'], rk: '#6f675b', sun: '#f3ead4', amb: ['up', '#b9ad94'], pat: 'mud',
    back: [['deadtree', 9], ['ruin', 3]], mid: [['sandbag', 7], ['wire', 5]], decor: [['crater', 12], ['puddle', 10]],
    waves: [{ tommy: 16, storm: 4 }, { tommy: 8, storm: 6, mgnest: 3, gasser: 3 }, { landship: 1, tommy: 8, mgnest: 2, gasser: 2 }], mu: [120, 5, 'steel'] },
  { n: 'The Second World War', d: 'Europe, 1944', t: 'Automatic weapons, armour and air support. For the first time it is close to a fair fight.',
    bg: ['#47586b', '#d8a97c'], gr: ['#8b8a80', '#807f75', '#98978d', '#74736a'], st: ['#5c5950', '#7a5a48', '#38332f'], rk: '#8a877e', sun: '#ffeeda', amb: ['up', '#d8c4a8'], pat: 'road',
    back: [['ruin', 6], ['lamp', 4]], mid: [['sandbag', 4], ['hedgehog', 5], ['crates', 3]], decor: [['pebble', 26], ['crater', 6]],
    waves: [{ rifle44: 12, mg44: 3 }, { rifle44: 7, mg44: 3, zook: 4, ltank: 1 }, { titan: 1, rifle44: 5, mg44: 1, zook: 2 }], mu: [126, 5, 'steel'] },
  { n: 'Present day', d: 'Today', t: 'You made it home. Somebody else came through the gate first, and they are wearing your faces.',
    bg: ['#e9edf0', '#ffffff'], gr: ['#5b626b', '#535a63', '#656c76', '#4b525a'], st: ['#3c4148', '#8d949c', '#2a2e33'], rk: '#8b9299', sun: '#ffffff', amb: ['side', '#c9d2da'], pat: 'road',
    back: [['block', 7], ['lamp', 4]], mid: [['barrier', 6], ['container', 2], ['car', 3], ['crates', 2]], decor: [['pebble', 10]],
    waves: [{ merc: 11, drone: 6 }, { merc: 7, riot: 5, drone: 6 }, { xvega: 1, xrook: 1, xwraith: 1, xox: 1, xfuse: 1, xsuture: 1 }], mu: [130, 5, 'steel'] },
];

const TIMEQUAKE = { n: 'Timequake', d: 'All of them, all at once', t: 'The gate broke. Every army you have beaten is pouring back through, mixed together, and it does not stop.',
  bg: ['#7a1f4a', '#ff8a5c'], gr: ['#6b5a72', '#604f67', '#786680', '#54455b'], st: ['#4a3550', '#a3445c', '#2b2033'], rk: '#857a8c', sun: '#ffe9e0', amb: ['up', '#ffb0a0'], pat: 'plaza',
  back: [['pyramid', 1], ['castle', 1], ['column', 3], ['palm', 2], ['obelisk', 2], ['torii', 1]], mid: [['rock', 4], ['column', 3], ['sandbag', 3]], decor: [['bone', 10], ['pebble', 20]], waves: [], mu: [128, 5, 'steel'], endless: true };

const DIFFS = [
  { n: 'Recruit', dmg: .55, hp: .75 }, { n: 'Operator', dmg: 1, hp: 1 }, { n: 'Legend', dmg: 1.3, hp: 1.2 },
];
