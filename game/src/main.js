// TALUNA CALDERA WING — an amphibious flight game over a tropical volcano
// archipelago. Fourteen sorties, three unlockable seaplanes, hangar upgrades.
// Pure canvas, procedural art and sound, no network, no external assets.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize); resize();

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
function angWrap(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }
function hash2(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- world ----
const ISLANDS = [
  { x: 0, z: -2600, r: 1750, h: 620, volcano: true, name: 'Mt Taluna' },
  { x: -2900, z: -600, r: 1000, h: 300, name: 'Kora Isle' },
  { x: 3000, z: -900, r: 950, h: 260, name: 'Sefra Isle' },
  { x: -1700, z: 2100, r: 1050, h: 210, name: 'Port Luma' },
  { x: 2200, z: 2300, r: 1000, h: 330, name: 'Vesskar' },
  { x: 200, z: 700, r: 520, h: 90, name: 'Atoll Ring' },
  { x: -4200, z: 2600, r: 700, h: 180, name: 'Niu Cay' },
  { x: 4600, z: 900, r: 720, h: 200, name: 'Brel Rock' },
  { x: 900, z: -5200, r: 850, h: 240, name: 'Far Sable' },
  { x: -3600, z: -3400, r: 800, h: 280, name: 'Orin Peak' },
];
function terrainH(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.hypot(dx, dz) / isl.r;
    if (d > 2.4) continue;
    let v = isl.h * Math.exp(-d * d * 2.4);
    v += isl.h * 0.1 * Math.exp(-Math.pow(d - 0.72, 2) * 9);
    v -= 22 * Math.exp(-d * d * 0.8);
    if (isl.volcano) v -= isl.h * 0.34 * Math.exp(-Math.pow(d / 0.17, 2));
    const ridge = Math.sin(Math.atan2(dz, dx) * 7 + isl.x * 0.001) * 0.5 + 0.5;
    if (v > 0) v *= 0.86 + ridge * 0.22 * clamp(d, 0, 1);
    v += Math.sin(x * 0.004 + z * 0.003) * 5 + Math.sin(x * 0.011 - z * 0.008) * 2.5;
    if (v > h) h = v;
  }
  // flatten the Port Luma airfield shelf
  const rd = dist2d(x, z, RUNWAY.x, RUNWAY.z);
  if (rd < 1050) h = lerp(14, h, clamp((rd - 540) / 510, 0, 1));
  return h;
}
const RUNWAY = { x: -1700, z: 1850, heading: 0.5, len: 780, wid: 64 };
const PORT = { x: -1150, z: 2550 };
const LIGHTHOUSE = { x: 250, z: 1150 };
const WATERFALL = { x: 620, z: -1550 };

const rng = mulberry(20261221);
const TREES = [], HOUSES = [], BOATS = [], CLOUDS = [], ROCKS = [];
for (let i = 0; i < 4600; i++) {
  const x = (rng() - 0.5) * 11500, z = (rng() - 0.5) * 11500;
  const h = terrainH(x, z);
  if (h > 4 && h < 300 && dist2d(x, z, RUNWAY.x, RUNWAY.z) > 420) {
    TREES.push({ x, z, h, s: 1.0 + rng() * 1.15, palm: h < 46, tone: rng() });
  }
}
for (let i = 0; i < 190; i++) { // Port Luma town, dense near the harbour
  const a = rng() * TAU, rr = Math.pow(rng(), 0.6) * 620;
  const x = PORT.x + Math.cos(a) * rr * 1.25, z = PORT.z + Math.sin(a) * rr * 0.8;
  const h = terrainH(x, z);
  if (h > 2 && h < 90 && dist2d(x, z, RUNWAY.x, RUNWAY.z) > 640) HOUSES.push({ x, z, h, s: 0.8 + rng() * 1.15, rot: rng() * TAU, tone: rng(), tall: rng() < 0.16 ? 2.4 : 1 });
}
for (let i = 0; i < 60; i++) { // village on Sefra + Vesskar shores
  const base = i < 32 ? { x: 2550, z: -350 } : { x: 1750, z: 2750 };
  const x = base.x + (rng() - 0.5) * 700, z = base.z + (rng() - 0.5) * 520;
  const h = terrainH(x, z);
  if (h > 2 && h < 80) HOUSES.push({ x, z, h, s: 0.75 + rng(), rot: rng() * TAU, tone: rng(), tall: 1 });
}
for (let i = 0; i < 46; i++) {
  const x = (rng() - 0.5) * 10000, z = (rng() - 0.5) * 10000;
  if (terrainH(x, z) < -8) BOATS.push({ x, z, rot: rng() * TAU, s: 0.8 + rng() * 1.3, tone: rng(), drift: rng() * TAU });
}
for (let i = 0; i < 90; i++) {
  CLOUDS.push({ x: (rng() - 0.5) * 14000, y: 620 + rng() * 520, z: (rng() - 0.5) * 14000, s: 260 + rng() * 520, tone: rng() });
}
for (let i = 0; i < 130; i++) {
  const x = (rng() - 0.5) * 11000, z = (rng() - 0.5) * 11000;
  const h = terrainH(x, z);
  if (h > -4 && h < 60) ROCKS.push({ x, z, h: Math.max(0, h), s: 0.6 + rng() * 1.6, tone: rng() });
}

// ------------------------------------------------------------- aircraft ----
const AIRCRAFT = [
  { id: 'pup', name: 'KESTREL PUP', role: 'single-engine amphibian', unlock: 0,
    thrust: 1.0, topSpeed: 74, agility: 1.0, hull: 100, cargo: 1, scale: 1.0,
    body: '#f4f1e6', stripe: '#e4572e', accent: '#0e7c86', wing: '#f8f4e8' },
  { id: 'marlin', name: 'MARLIN TWIN', role: 'twin-engine island hopper', unlock: 4,
    thrust: 1.28, topSpeed: 92, agility: 1.12, hull: 130, cargo: 2, scale: 1.12, twin: true,
    body: '#eef6f4', stripe: '#0e7c86', accent: '#f2b134', wing: '#e8f2ef' },
  { id: 'albatross', name: 'ALBATROSS GRAND', role: 'heavy scoop-and-rescue boat', unlock: 9,
    thrust: 1.5, topSpeed: 104, agility: 0.94, hull: 175, cargo: 4, scale: 1.3, twin: true,
    body: '#fdf3e3', stripe: '#c73e54', accent: '#274156', wing: '#f7ecd9' },
];
const UPGRADES = [
  { id: 'engine', name: 'Turbo Engine', desc: '+12% thrust per level', max: 3, cost: [220, 420, 700] },
  { id: 'hull', name: 'Reinforced Hull', desc: '+35 hull per level', max: 3, cost: [180, 360, 620] },
  { id: 'scoop', name: 'Rapid Scoop', desc: 'faster water pickup + wider douse', max: 3, cost: [160, 340, 580] },
  { id: 'tank', name: 'Long Tank', desc: '+40% fuel per level', max: 3, cost: [150, 320, 560] },
];

// -------------------------------------------------------------- sorties ----
// Objective kinds: ring, photo, drop, scoop, douse, pickup, land, gate(altitude)
function ring(x, y, z, r) { return { kind: 'ring', x, y, z, r: r || 95, label: 'Thread the golden ring' }; }
function photo(x, z, label) { return { kind: 'photo', x, y: terrainH(x, z) + 190, z, r: 420, label: 'Photograph ' + label }; }
function drop(x, z, label) { return { kind: 'drop', x, y: Math.max(0, terrainH(x, z)), z, r: 150, label: 'Drop cargo: ' + label }; }
function scoop(x, z) { return { kind: 'scoop', x, y: 0, z, r: 520, label: 'Scoop water low over the lagoon' }; }
function douse(x, z, label) { return { kind: 'douse', x, y: Math.max(0, terrainH(x, z)), z, r: 210, label: 'Douse the fire: ' + label }; }
function pickup(x, z, label) { return { kind: 'pickup', x, y: 0, z, r: 130, label: 'Land on water, pick up ' + label }; }
function land(water) { return water
  ? { kind: 'land', x: PORT.x + 250, y: 0, z: PORT.z + 420, r: 460, water: true, label: 'Splash down by Port Luma dock' }
  : { kind: 'land', x: RUNWAY.x, y: 14, z: RUNWAY.z, r: 430, water: false, label: 'Land on Port Luma runway' }; }

const SORTIES = [
  { name: 'First Light over Luma', par: 150, pay: 240, start: 'runway', brief: 'Take off, thread two harbour rings, land.',
    objs: [ring(-900, 240, 1300), ring(250, 300, 1150), land(false)] },
  { name: 'Lighthouse Postcard', par: 170, pay: 280, start: 'runway', brief: 'Photograph the lighthouse and the atoll.',
    objs: [photo(250, 1150, 'the lighthouse'), photo(200, 700, 'the atoll ring'), land(true)] },
  { name: 'Medicine for Sefra', par: 200, pay: 340, start: 'runway', brief: 'Drop medicine crates on Sefra village.',
    objs: [ring(900, 380, 300), drop(2550, -350, 'Sefra village'), land(false)] },
  { name: 'Lagoon Scoop School', par: 210, pay: 380, start: 'water', brief: 'Learn the scoop: fill the tank, soak the practice raft fire.',
    objs: [scoop(200, 1500), douse(700, 900, 'practice raft'), land(true)] },
  { name: 'Caldera Rim Run', par: 230, pay: 460, start: 'runway', brief: 'Four rings around Mt Taluna smoking rim. Marlin Twin unlocks after.',
    objs: [ring(-700, 760, -1900), ring(0, 860, -2600), ring(800, 780, -2000), ring(620, 520, -1300), land(false)] },
  { name: 'Raft in the Swell', par: 240, pay: 520, start: 'water', brief: 'Pick up a stranded fisher, bring them home.',
    objs: [ring(-300, 320, 1900), pickup(500, 3300, 'the fisher raft'), land(true)] },
  { name: 'Kora Hillside Fire', par: 250, pay: 580, start: 'runway', brief: 'Scoop, douse, scoop again, douse the second front.',
    objs: [scoop(-1750, -50), douse(-2600, -500, 'Kora hillside'), scoop(-1750, -50), douse(-3100, -900, 'Kora ridge'), land(false)] },
  { name: 'Waterfall Survey', par: 240, pay: 560, start: 'runway', brief: 'Photo the waterfall, the terraces and the caldera lake.',
    objs: [photo(620, -1550, 'the waterfall'), photo(-2900, -600, 'Kora terraces'), photo(0, -2600, 'the caldera'), land(false)] },
  { name: 'Night Ferry Crates', par: 260, pay: 640, start: 'water', brief: 'Two crate drops to ferries in the channel.',
    objs: [drop(600, 1800, 'ferry Aro'), ring(1500, 360, 1200), drop(2400, 600, 'ferry Bela'), land(true)] },
  { name: 'Vesskar Ridge Fire', par: 280, pay: 760, start: 'runway', brief: 'Big fire on Vesskar. Albatross Grand unlocks after.',
    objs: [scoop(700, 3050), douse(2200, 2300, 'Vesskar ridge'), scoop(700, 3050), douse(2600, 2000, 'Vesskar pines'), land(false)] },
  { name: 'Bridge Slalom', par: 250, pay: 720, start: 'runway', brief: 'Slalom the channel bridge and Brel Rock.',
    objs: [ring(300, 260, 1600), ring(1500, 300, 900), ring(3000, 340, 700), ring(4600, 420, 900), land(true)] },
  { name: 'Double Rescue', par: 300, pay: 880, start: 'water', brief: 'Two rafts, one rising swell. Bring both home.',
    objs: [pickup(-200, 3650, 'raft one'), land(true), pickup(1500, 3650, 'raft two'), land(true)] },
  { name: 'Ash Plume Delivery', par: 300, pay: 940, start: 'runway', brief: 'Drop sensors on the caldera rim through the ash plume.',
    objs: [ring(-500, 900, -2200), drop(350, -2350, 'rim sensor'), photo(0, -2600, 'the plume'), land(false)] },
  { name: 'Grand Archipelago Tour', par: 360, pay: 1400, start: 'runway', brief: 'Everything you know: rings, photo, scoop, douse, rescue, landing.',
    objs: [ring(-900, 300, 1300), photo(250, 1150, 'the lighthouse'), scoop(200, 1500),
           douse(700, 900, 'atoll scrub fire'), pickup(1100, 3350, 'the tour raft'), land(false)] },
];

// ---------------------------------------------------------------- state ----
const save = (() => {
  try { return JSON.parse(localStorage.getItem('taluna-wing-v1') || 'null') || {}; }
  catch (e) { return {}; }
})();
const G = {
  mode: 'menu', // menu | fly | pause | help | debrief | over
  sortieIdx: clamp(save.sortieIdx || 0, 0, SORTIES.length - 1),
  cleared: save.cleared || 0,
  credits: save.credits || 0,
  aircraftIdx: clamp(save.aircraftIdx || 0, 0, AIRCRAFT.length - 1),
  upgrades: Object.assign({ engine: 0, hull: 0, scoop: 0, tank: 0 }, save.upgrades || {}),
  camera: 'chase', // chase | cockpit | orbit
  time: 0, menuScroll: 0, message: '', messageT: 0, flashT: 0,
  shot: null, orbitYaw: 0.6, mouseSteer: false,
};
function persist() {
  try {
    localStorage.setItem('taluna-wing-v1', JSON.stringify({
      sortieIdx: G.sortieIdx, cleared: G.cleared, credits: G.credits,
      aircraftIdx: G.aircraftIdx, upgrades: G.upgrades,
    }));
  } catch (e) { /* storage unavailable: play on without saving */ }
}
const P = { // plane
  x: RUNWAY.x, y: 20, z: RUNWAY.z, heading: RUNWAY.heading, pitch: 0, roll: 0,
  speed: 0, vy: 0, throttle: 0, gear: true, flaps: 0, onGround: true,
  hull: 100, fuel: 100, water: 0, cargo: 1, stall: false, spray: 0,
};
const M = { // mission runtime
  objIdx: 0, score: 0, timer: 0, hold: 0, done: false, result: null, crates: [], splashes: [],
};
function craft() { return AIRCRAFT[G.aircraftIdx]; }
function maxHull() { return craft().hull + G.upgrades.hull * 35; }
function maxFuel() { return 100 * (1 + G.upgrades.tank * 0.4); }
function sortie() { return SORTIES[G.sortieIdx]; }
function objective() { return sortie().objs[M.objIdx] || null; }
function say(text, secs) { G.message = text; G.messageT = secs || 3.2; announce(text); }
function announce(text) { if (statusEl) statusEl.textContent = text; }

function startSortie(idx) {
  G.sortieIdx = clamp(idx, 0, SORTIES.length - 1);
  const s = sortie();
  M.objIdx = 0; M.score = 0; M.timer = 0; M.hold = 0; M.done = false; M.result = null;
  M.crates = []; M.splashes = [];
  P.hull = maxHull(); P.fuel = maxFuel(); P.water = 0; P.cargo = craft().cargo + 2;
  P.throttle = 0; P.pitch = 0; P.roll = 0; P.vy = 0; P.gear = true; P.flaps = 1;
  if (s.start === 'water') {
    P.x = PORT.x + 250; P.z = PORT.z + 650; P.y = 3; P.heading = 2.6; P.speed = 0; P.onGround = true;
  } else {
    P.x = RUNWAY.x - Math.sin(RUNWAY.heading) * 300;
    P.z = RUNWAY.z - Math.cos(RUNWAY.heading) * 300;
    P.y = terrainH(P.x, P.z) + 4; P.heading = RUNWAY.heading; P.speed = 0; P.onGround = true;
  }
  G.mode = 'fly'; G.camera = 'chase';
  say('Sortie ' + (G.sortieIdx + 1) + ': ' + s.name + ' — ' + s.brief, 5);
  persist();
}
function completeObjective(points, text) {
  M.score += points; M.hold = 0; M.objIdx++;
  chime();
  if (M.objIdx >= sortie().objs.length) finishSortie(true);
  else say(text + '  Next: ' + objective().label, 4);
}
function finishSortie(won, reason) {
  if (M.done) return;
  M.done = true;
  const s = sortie();
  const timeBonus = won ? Math.max(0, Math.round((s.par - M.timer) * 4)) : 0;
  const hullBonus = won ? Math.round(P.hull * 1.5) : 0;
  const total = won ? M.score + timeBonus + hullBonus : M.score;
  const pay = won ? s.pay + Math.round(total * 0.12) : Math.round(total * 0.03);
  if (won) {
    G.credits += pay;
    if (G.sortieIdx + 1 > G.cleared) G.cleared = G.sortieIdx + 1;
  }
  M.result = { won, reason: reason || '', score: M.score, timeBonus, hullBonus, total, pay, time: M.timer };
  G.mode = won ? 'debrief' : 'over';
  persist();
  announce(won ? 'Sortie complete. Earned ' + pay + ' credits.' : 'Sortie failed. ' + (reason || ''));
}

// ---------------------------------------------------------------- audio ----
let AC = null, engineOsc = null, engineGain = null, engineFilter = null;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = AC.createOscillator(); engineOsc.type = 'sawtooth';
    engineFilter = AC.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 420;
    engineGain = AC.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(engineFilter); engineFilter.connect(engineGain); engineGain.connect(AC.destination);
    engineOsc.start();
  } catch (e) { AC = null; }
}
function beep(freq, dur, type, vol, slideTo) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
function chime() { beep(880, 0.16, 'sine', 0.14); setTimeout(() => beep(1318, 0.22, 'sine', 0.12), 90); }
function thud() { beep(90, 0.3, 'triangle', 0.25, 45); }
function splashSound() { beep(500, 0.35, 'sine', 0.08, 140); }
function shutter() { beep(1800, 0.05, 'square', 0.06); setTimeout(() => beep(900, 0.07, 'square', 0.05), 60); }
function audioUpdate() {
  if (!AC || !engineOsc) return;
  const on = G.mode === 'fly' && P.throttle > 0.02;
  engineOsc.frequency.value = 52 + P.throttle * 96 + P.speed * 0.35;
  engineFilter.frequency.value = 300 + P.throttle * 900;
  engineGain.gain.value = on ? 0.028 + P.throttle * 0.05 : 0;
}

// ---------------------------------------------------------------- input ----
const keys = {};
let mouseX = 0, mouseY = 0, mouseDown = false;
const buttons = []; // {x,y,w,h,label,action,disabled}
window.addEventListener('keydown', (e) => {
  audioInit();
  const k = e.key.toLowerCase();
  keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (G.mode === 'menu') {
    if (k === 'enter') startSortie(G.sortieIdx);
    if (k === 'arrowdown' || k === 's') G.sortieIdx = clamp(G.sortieIdx + 1, 0, Math.min(G.cleared, SORTIES.length - 1));
    if (k === 'arrowup' || k === 'w') G.sortieIdx = clamp(G.sortieIdx - 1, 0, SORTIES.length - 1);
    if (k === 'h') G.mode = 'help';
  } else if (G.mode === 'fly') {
    if (k === 'c') cycleCamera();
    if (k === 'p' || k === 'escape') G.mode = 'pause';
    if (k === 'h') G.mode = 'help';
    if (k === 'g') { P.gear = !P.gear; say(P.gear ? 'Gear down' : 'Gear up', 1.4); }
    if (k === 'f') tryPhoto();
    if (k === ' ' || k === 'b') tryDrop();
    if (k === 'm') { G.mouseSteer = !G.mouseSteer; say('Mouse steering ' + (G.mouseSteer ? 'on' : 'off'), 1.6); }
    if (k === 'r') startSortie(G.sortieIdx);
  } else if (G.mode === 'pause' || G.mode === 'help') {
    if (k === 'p' || k === 'escape' || k === 'h' || k === 'enter') G.mode = M.done ? 'debrief' : 'fly';
    if (k === 'q') G.mode = 'menu';
  } else if (G.mode === 'debrief' || G.mode === 'over') {
    if (k === 'enter') {
      if (M.result && M.result.won && G.sortieIdx < SORTIES.length - 1) startSortie(G.sortieIdx + 1);
      else G.mode = 'menu';
    }
    if (k === 'r') startSortie(G.sortieIdx);
    if (k === 'q' || k === 'escape') G.mode = 'menu';
  }
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', (e) => {
  mouseX = e.clientX; mouseY = e.clientY;
  if (mouseDown && G.camera === 'orbit') G.orbitYaw += e.movementX * 0.008;
});
canvas.addEventListener('mousedown', (e) => {
  audioInit(); mouseDown = true;
  for (const b of buttons) {
    if (!b.disabled && e.clientX >= b.x && e.clientX <= b.x + b.w && e.clientY >= b.y && e.clientY <= b.y + b.h) {
      b.action(); return;
    }
  }
});
window.addEventListener('mouseup', () => { mouseDown = false; });
canvas.addEventListener('wheel', (e) => {
  if (G.mode === 'menu') G.menuScroll = clamp(G.menuScroll + Math.sign(e.deltaY), 0, 6);
}, { passive: true });
function cycleCamera() {
  G.camera = G.camera === 'chase' ? 'cockpit' : G.camera === 'cockpit' ? 'orbit' : 'chase';
  say('Camera: ' + G.camera, 1.4);
}

// -------------------------------------------------------------- actions ----
function tryPhoto() {
  const o = objective();
  if (!o || o.kind !== 'photo') { say('No photo objective right now', 1.6); return; }
  const d = dist2d(P.x, P.z, o.x, o.z);
  if (d < o.r && !P.onGround) {
    G.flashT = 0.35; shutter();
    completeObjective(320, 'Photo captured!');
  } else say('Too far for the photo — get within ' + o.r + ' m', 2);
}
function tryDrop() {
  const o = objective();
  if (!o) return;
  if (o.kind === 'drop') {
    if (P.cargo <= 0) { say('No cargo left aboard', 2); return; }
    P.cargo--;
    M.crates.push({ x: P.x, y: P.y - 4, z: P.z, vx: Math.sin(P.heading) * P.speed, vz: Math.cos(P.heading) * P.speed, vy: 0, chute: false });
    say('Cargo away!', 1.6); beep(660, 0.12, 'sine', 0.1, 440);
  } else if (o.kind === 'douse') {
    if (P.water < 0.5) { say('Tank is empty — scoop water first', 2.2); return; }
    P.water = 0;
    M.splashes.push({ x: P.x, y: P.y - 6, z: P.z, vx: Math.sin(P.heading) * P.speed, vz: Math.cos(P.heading) * P.speed, vy: -4, r: 26 + G.upgrades.scoop * 9 });
    say('Water away!', 1.6); splashSound();
  }
}

// -------------------------------------------------------------- physics ----
function update(dt) {
  G.time += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.flashT > 0) G.flashT -= dt;
  audioUpdate();
  if (G.mode !== 'fly' || G.shot) return;
  M.timer += dt;
  const c = craft();
  const up = keys['arrowup'] || keys['w'], down = keys['arrowdown'] || keys['s'];
  const left = keys['arrowleft'] || keys['a'], right = keys['arrowright'] || keys['d'];
  if (keys['shift']) P.throttle = clamp(P.throttle + dt * 0.55, 0, 1);
  if (keys['control']) P.throttle = clamp(P.throttle - dt * 0.7, 0, 1);
  if (keys['1']) P.throttle = 0.25; if (keys['2']) P.throttle = 0.55;
  if (keys['3']) P.throttle = 0.85; if (keys['4']) P.throttle = 1;
  if (keys['0']) P.throttle = 0;
  let pitchIn = (up ? 1 : 0) - (down ? 1 : 0);
  let rollIn = (right ? 1 : 0) - (left ? 1 : 0);
  if (G.mouseSteer && !P.onGround) {
    rollIn += clamp((mouseX - W / 2) / (W * 0.32), -1, 1);
    pitchIn += clamp((H / 2 - mouseY) / (H * 0.3), -1, 1);
  }
  const authority = clamp(P.speed / 34, 0.15, 1) * c.agility;
  P.roll = lerp(P.roll, clamp(rollIn, -1, 1) * 0.95, dt * 3.2);
  P.pitch = lerp(P.pitch, clamp(pitchIn, -1, 1) * 0.42, dt * 2.6);
  if (!P.onGround) P.heading += Math.sin(P.roll) * 0.62 * authority * dt * clamp(46 / Math.max(20, P.speed), 0.55, 1.5);
  else if (P.speed > 4) P.heading += rollIn * 0.24 * dt * clamp(P.speed / 30, 0, 1);

  const thrust = P.throttle * 26 * c.thrust * (1 + G.upgrades.engine * 0.12);
  const drag = 0.0038 * P.speed * P.speed + (P.gear ? 0.9 : 0) + P.flaps * 0.7;
  P.speed = clamp(P.speed + (thrust - drag - Math.sin(P.pitch) * 9.5) * dt, 0, c.topSpeed * 1.18);
  P.fuel -= P.throttle * dt * 0.55;
  if (P.fuel <= 0) { P.fuel = 0; P.throttle = 0; }
  const ground = Math.max(0, terrainH(P.x, P.z));
  const overWater = terrainH(P.x, P.z) < 0.5;
  const stallSpeed = 24 - P.flaps * 4;
  P.stall = !P.onGround && P.speed < stallSpeed;
  if (P.onGround) {
    P.y = ground + 3.2; P.vy = 0;
    if (P.speed > stallSpeed + 6 && pitchIn > 0.25) {
      P.onGround = false; P.vy = 4.5; say('Airborne!', 1.6);
    }
    if (P.speed > 26 && overWater) P.spray = 1;
    if (!overWater && terrainH(P.x, P.z) > 40 && P.speed > 16) damage(dt * 7, 'rough ground');
  } else {
    const lift = clamp((P.speed - stallSpeed) / 26, -0.6, 1);
    P.vy = lerp(P.vy, Math.sin(P.pitch) * P.speed * 0.62 * lift - (P.stall ? 13 : 1.6) - Math.abs(Math.sin(P.roll)) * 3.2, dt * 2.2);
    P.y += P.vy * dt;
    const wind = Math.sin(G.time * 0.23) * 2.4 + Math.sin(G.time * 0.71) * 1.3;
    P.x += Math.sin(P.heading) * P.speed * dt + wind * dt * 0.4;
    P.z += Math.cos(P.heading) * P.speed * dt;
    if (P.y <= ground + 3.2) touchdown(ground, overWater);
  }
  if (P.onGround) {
    P.x += Math.sin(P.heading) * P.speed * dt;
    P.z += Math.cos(P.heading) * P.speed * dt;
    P.speed = Math.max(0, P.speed - (P.throttle < 0.05 ? 7 : 0) * dt);
  }
  P.y = clamp(P.y, 2, 1900);
  P.spray = Math.max(0, P.spray - dt * 0.8);
  if (P.y < 26 && overWater && !P.onGround && P.speed > 30) P.spray = Math.max(P.spray, 0.55);
  updateCrates(dt);
  updateObjective(dt);
  if (P.hull <= 0) finishSortie(false, 'The hull gave out over the archipelago.');
  if (P.fuel <= 0 && P.onGround && P.speed < 2) finishSortie(false, 'Out of fuel, stranded short of home.');
}
function damage(amount, why) {
  P.hull -= amount;
  if (amount > 4) { thud(); say('Hull damage: ' + why, 2); }
}
function touchdown(ground, overWater) {
  const sink = -P.vy;
  P.y = ground + 3.2;
  if (sink > 11 || (P.speed > 52 && !overWater) || Math.abs(P.roll) > 0.75) {
    damage(20 + sink * 1.5, 'hard arrival');
    if (P.hull <= 0) return;
  } else if (sink > 6.5) damage(10, 'firm touchdown');
  P.onGround = true; P.vy = 0; P.pitch = 0;
  splashSound();
  say(overWater ? 'Splashdown!' : 'Touchdown!', 1.8);
}
function updateCrates(dt) {
  for (const cr of M.crates) {
    cr.vy -= (cr.chute ? 5.5 : 26) * dt;
    if (cr.vy < -13) cr.chute = true;
    cr.x += cr.vx * dt; cr.z += cr.vz * dt; cr.y += cr.vy * dt;
    cr.vx *= (1 - dt * (cr.chute ? 0.9 : 0.08)); cr.vz *= (1 - dt * (cr.chute ? 0.9 : 0.08));
    const g = Math.max(0, terrainH(cr.x, cr.z));
    if (cr.y <= g + 2 && !cr.landed) {
      cr.landed = true; cr.y = g + 2;
      const o = objective();
      if (o && o.kind === 'drop') {
        const d = dist2d(cr.x, cr.z, o.x, o.z);
        if (d < o.r) completeObjective(380, 'Cargo delivered!');
        else say('Cargo missed by ' + Math.round(d) + ' m — ' + P.cargo + ' left', 2.6);
      }
    }
  }
  for (const sp of M.splashes) {
    sp.vy -= 22 * dt; sp.x += sp.vx * dt; sp.z += sp.vz * dt; sp.y += sp.vy * dt;
    const g = Math.max(0, terrainH(sp.x, sp.z));
    if (sp.y <= g + 4 && !sp.landed) {
      sp.landed = true;
      const o = objective();
      if (o && o.kind === 'douse') {
        const d = dist2d(sp.x, sp.z, o.x, o.z);
        if (d < o.r + sp.r) completeObjective(420, 'Fire doused!');
        else say('Water missed the fire by ' + Math.round(d) + ' m — scoop again', 2.8);
      }
    }
  }
  M.crates = M.crates.filter((c) => !c.landed || G.time % 1 < 0.99);
}
function updateObjective(dt) {
  const o = objective();
  if (!o) return;
  const d = dist2d(P.x, P.z, o.x, o.z);
  if (o.kind === 'ring') {
    if (!P.onGround && d < o.r * 0.92 && Math.abs(P.y - o.y) < o.r * 0.92) {
      completeObjective(260, 'Ring threaded!');
    }
  } else if (o.kind === 'scoop') {
    const low = P.y < 30 && terrainH(P.x, P.z) < 0.5 && P.speed > 30 && P.speed < 78;
    if (low && d < o.r + 500) {
      M.hold += dt * (0.34 + G.upgrades.scoop * 0.16);
      P.spray = 1; P.water = clamp(M.hold, 0, 1);
      if (M.hold >= 1) { P.water = 1; completeObjective(240, 'Tank full of lagoon water!'); }
    } else if (d < o.r && P.y >= 30) say('Lower! Skim the lagoon to scoop', 1.2);
  } else if (o.kind === 'pickup') {
    if (P.onGround && terrainH(P.x, P.z) < 0.5 && d < o.r && P.speed < 9) {
      M.hold += dt / 3;
      if (M.hold >= 1) completeObjective(450, 'Survivor aboard!');
    } else if (d < o.r && !P.onGround) say('Splash down beside the raft, slow right down', 1.4);
  } else if (o.kind === 'land') {
    const onWater = terrainH(P.x, P.z) < 0.5;
    if (P.onGround && d < o.r && P.speed < 13 && onWater === !!o.water) {
      M.hold += dt / 1.6;
      if (M.hold >= 1) completeObjective(300, o.water ? 'Docked safely.' : 'Parked on the runway.');
    }
  } else if (o.kind === 'photo' && d < o.r && !P.onGround) {
    say('In frame — press F for the photo!', 0.9);
  }
}

// ------------------------------------------------------------- renderer ----
let cam = { x: 0, y: 300, z: 0, heading: 0, pitch: 0, roll: 0 };
function setupCamera() {
  const back = G.camera === 'cockpit' ? 0 : 118;
  const up = G.camera === 'cockpit' ? 7 : 34;
  const yaw = G.camera === 'orbit' ? P.heading + G.orbitYaw : P.heading;
  cam = {
    x: P.x - Math.sin(yaw) * back, y: P.y + up, z: P.z - Math.cos(yaw) * back,
    heading: yaw, pitch: G.camera === 'cockpit' ? P.pitch * 0.55 - 0.03 : P.pitch * 0.34 - 0.055,
    roll: G.camera === 'cockpit' ? P.roll * 0.72 : P.roll * 0.42,
  };
}
function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  const fwd = dx * sh + dz * ch;
  const right = dx * ch - dz * sh;
  if (fwd < 6) return null;
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const up2 = dy * cp - fwd * sp;
  const fwd2 = dy * sp + fwd * cp;
  if (fwd2 < 6) return null;
  const focal = H * 1.12;
  let sx = W / 2 + (right / fwd2) * focal;
  let sy = H * 0.52 - (up2 / fwd2) * focal;
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  const ox = sx - W / 2, oy = sy - H * 0.52;
  sx = W / 2 + ox * cr - oy * sr;
  sy = H * 0.52 + ox * sr + oy * cr;
  return { x: sx, y: sy, depth: fwd2, scale: focal / fwd2 };
}
function poly(pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function terrainColor(h, slope, x, z) {
  const n = hash2(Math.round(x / 90), Math.round(z / 90)) * 0.055 - 0.027;
  let r, g, b;
  if (h < -14) { r = 12; g = 92; b = 128; }
  else if (h < -3) { r = 24; g = 158; b = 168; }        // lagoon turquoise
  else if (h < 3) { r = 64; g = 196; b = 182; }          // shallows
  else if (h < 9) { r = 240; g = 222; b = 170; }         // white sand
  else if (h < 60) { r = 86; g = 168; b = 84; }          // coastal green
  else if (h < 170) { r = 52; g = 138; b = 74; }         // jungle
  else if (h < 300) { r = 74; g = 128; b = 70; }         // highland
  else if (h < 430) { r = 122; g = 112; b = 88; }        // rock
  else { r = 96; g = 84; b = 80; }                       // volcanic ash
  const terrace = (h > 40 && h < 260 && Math.floor(h / 22) % 2 === 0) ? 1.045 : 1;
  const shade = clamp((1.02 - slope * 1.9 + n) * terrace, 0.5, 1.22);
  return 'rgb(' + Math.round(clamp(r * shade, 0, 255)) + ',' + Math.round(clamp(g * shade, 0, 255)) + ',' + Math.round(clamp(b * shade, 0, 255)) + ')';
}
function drawSky() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2e7fc2'); grad.addColorStop(0.42, '#7ec3e8');
  grad.addColorStop(0.62, '#cdeef2'); grad.addColorStop(0.72, '#f6e8c8');
  grad.addColorStop(1, '#0d6e8c');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // sun with halo, fixed to the north-east sky
  const sun = project(cam.x + Math.sin(0.7) * 9000, cam.y + 2600, cam.z + Math.cos(0.7) * 9000);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 260);
    halo.addColorStop(0, 'rgba(255,246,200,0.95)'); halo.addColorStop(0.25, 'rgba(255,230,160,0.45)');
    halo.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = halo; ctx.fillRect(sun.x - 260, sun.y - 260, 520, 520);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 34, 0, TAU); ctx.fillStyle = '#fff7d6'; ctx.fill();
  }
  for (const cl of CLOUDS) {
    const p = project(cl.x, cl.y, cl.z);
    if (!p || p.depth > 12000 || p.x < -500 || p.x > W + 500 || p.y < -200 || p.y > H * 0.75) continue;
    const s = cl.s * p.scale * 0.62;
    if (s < 6) continue;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.34 + cl.tone * 0.3) + ')';
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * s * 0.42, oy = Math.sin(i * 2.1 + cl.tone * 9) * s * 0.1;
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, s * (0.5 - Math.abs(i - 2) * 0.09), s * 0.17, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(180,205,225,0.16)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.13, s * 0.95, s * 0.12, 0, 0, TAU); ctx.fill();
  }
}
function drawTerrain() {
  // sea base with sun glitter lane
  const sea = ctx.createLinearGradient(0, H * 0.4, 0, H);
  sea.addColorStop(0, '#3fa8c9'); sea.addColorStop(0.5, '#12809f'); sea.addColorStop(1, '#0a5d7d');
  ctx.fillStyle = sea; ctx.fillRect(0, H * 0.38, W, H * 0.62);
  const step = 146, ext = 5110;
  const cx = Math.round(cam.x / step) * step, cz = Math.round(cam.z / step) * step;
  const n = Math.floor(ext / step);
  const pts = [];
  for (let j = -n; j <= n; j++) {
    pts.push([]);
    for (let i = -n; i <= n; i++) {
      const gx = cx + i * step, gz = cz + j * step;
      const x = gx + (hash2(gx, gz) - 0.5) * step * 0.72;
      const z = gz + (hash2(gz, gx) - 0.5) * step * 0.72;
      const h = terrainH(x, z);
      pts[j + n].push({ x, z, h, p: project(x, Math.max(h, -3), z) });
    }
  }
  const quads = [];
  for (let j = 0; j < 2 * n; j++) for (let i = 0; i < 2 * n; i++) {
    const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i + 1], d = pts[j + 1][i];
    if (!a.p || !b.p || !c.p || !d.p) continue;
    const hAvg = (a.h + b.h + c.h + d.h) / 4;
    if (hAvg < -16) continue;
    const depth = (a.p.depth + c.p.depth) / 2;
    if (depth > 9800) continue;
    const sx = Math.max(a.p.x, b.p.x, c.p.x, d.p.x), sxx = Math.min(a.p.x, b.p.x, c.p.x, d.p.x);
    if (sx < -80 || sxx > W + 80) continue;
    quads.push({ a, b, c, d, hAvg, depth });
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const slope = clamp(Math.abs(q.b.h - q.a.h) / step + Math.abs(q.d.h - q.a.h) / step, 0, 1);
    const fog = clamp((q.depth - 2600) / 6800, 0, 0.72);
    poly([q.a.p, q.b.p, q.c.p, q.d.p], terrainColor(q.hAvg, slope, q.a.x, q.a.z));
    if (fog > 0.03) {
      ctx.fillStyle = 'rgba(196,228,238,' + fog.toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(q.a.p.x, q.a.p.y);
      ctx.lineTo(q.b.p.x, q.b.p.y); ctx.lineTo(q.c.p.x, q.c.p.y); ctx.lineTo(q.d.p.x, q.d.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // wave sparkle on open water
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 70; i++) {
    const wx = cam.x + (hash2(i, 7) - 0.5) * 5200, wz = cam.z + (hash2(i, 13) - 0.5) * 5200;
    if (terrainH(wx, wz) > -6) continue;
    const p = project(wx, 0.4, wz);
    if (!p || p.depth > 4200) continue;
    const len = clamp(26 * p.scale, 2, 42) * (0.6 + 0.4 * Math.sin(G.time * 2 + i));
    ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
  }
}
function drawRunway() {
  const fx = Math.sin(RUNWAY.heading), fz = Math.cos(RUNWAY.heading);
  const rx = fz, rz = -fx;
  const corner = (along, side, y) => project(
    RUNWAY.x + fx * along + rx * side, y, RUNWAY.z + fz * along + rz * side);
  const y = 17.5;
  const a = corner(-RUNWAY.len / 2, -RUNWAY.wid / 2, y), b = corner(RUNWAY.len / 2, -RUNWAY.wid / 2, y);
  const c = corner(RUNWAY.len / 2, RUNWAY.wid / 2, y), d = corner(-RUNWAY.len / 2, RUNWAY.wid / 2, y);
  if (!a || !b || !c || !d) return;
  poly([a, b, c, d], '#3c4148');
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, 2.4 * a.scale);
  for (let s = -RUNWAY.len / 2 + 60; s < RUNWAY.len / 2 - 40; s += 92) {
    const p1 = corner(s, 0, y + 0.4), p2 = corner(s + 44, 0, y + 0.4);
    if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  for (const end of [-1, 1]) for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const p1 = corner(end * (RUNWAY.len / 2 - 26), i * 7.5, y + 0.4);
    const p2 = corner(end * (RUNWAY.len / 2 - 74), i * 7.5, y + 0.4);
    if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
  }
  // edge lights + hangars + windsock
  for (let s = -RUNWAY.len / 2; s <= RUNWAY.len / 2; s += 98) for (const side of [-1, 1]) {
    const p = corner(s, side * (RUNWAY.wid / 2 + 5), y + 2);
    if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.6 * p.scale, 1, 5), 0, TAU); ctx.fillStyle = '#ffd76a'; ctx.fill(); }
  }
  for (let i = 0; i < 3; i++) {
    const hx = RUNWAY.x + rx * 215 + fx * (i - 1) * 210, hz = RUNWAY.z + rz * 215 + fz * (i - 1) * 210;
    drawBox(hx, terrainH(hx, hz), hz, 56, 23, 74, RUNWAY.heading, ['#b8543e', '#0e7c86', '#e0a83c'][i], '#e8e2d4');
  }
  const wp = project(RUNWAY.x + rx * 90, 42, RUNWAY.z + rz * 90);
  const wb = project(RUNWAY.x + rx * 90, 15, RUNWAY.z + rz * 90);
  if (wp && wb) {
    ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(wb.x, wb.y); ctx.lineTo(wp.x, wp.y); ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.moveTo(wp.x, wp.y);
    ctx.lineTo(wp.x + 30 * wp.scale, wp.y + 5 * wp.scale);
    ctx.lineTo(wp.x, wp.y + 11 * wp.scale); ctx.closePath(); ctx.fill();
  }
}
function drawBox(x, y, z, w, h, d, rot, roof, wall) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const corner = (lx, ly, lz) => project(x + lx * cs - lz * sn, y + ly, z + lx * sn + lz * cs);
  const b1 = corner(-w / 2, 0, -d / 2), b2 = corner(w / 2, 0, -d / 2), b3 = corner(w / 2, 0, d / 2), b4 = corner(-w / 2, 0, d / 2);
  const t1 = corner(-w / 2, h, -d / 2), t2 = corner(w / 2, h, -d / 2), t3 = corner(w / 2, h, d / 2), t4 = corner(-w / 2, h, d / 2);
  if (!b1 || !b2 || !b3 || !b4 || !t1 || !t2 || !t3 || !t4) return;
  poly([b1, b2, t2, t1], shade(wall, 0.82));
  poly([b2, b3, t3, t2], shade(wall, 0.64));
  poly([b3, b4, t4, t3], shade(wall, 0.95));
  poly([b4, b1, t1, t4], shade(wall, 0.74));
  const r1 = corner(0, h * 1.42, -d / 2), r2 = corner(0, h * 1.42, d / 2);
  if (r1 && r2) {
    poly([t1, t2, r1], shade(roof, 0.8));
    poly([t2, t3, r2, r1], shade(roof, 1.05));
    poly([t3, t4, r2], shade(roof, 0.9));
    poly([t4, t1, r1, r2], shade(roof, 0.68));
  }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * f, 0, 255), g = clamp(((n >> 8) & 255) * f, 0, 255), b = clamp((n & 255) * f, 0, 255);
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
}
const HOUSE_WALLS = ['#f6ead2', '#f2d7b6', '#e8f0ea', '#f7e3c8', '#dfeef2', '#f3d9cf'];
const HOUSE_ROOFS = ['#c2513a', '#0e7c86', '#e0a83c', '#8a5a44', '#3e7d5a', '#c73e54'];
function drawObjects() {
  const items = [];
  const add = (x, y, z, fn) => {
    const p = project(x, y, z);
    if (p && p.depth < 5400 && p.x > -260 && p.x < W + 260 && p.y > -320 && p.y < H + 200) {
      items.push({ depth: p.depth, p, fn });
    }
  };
  for (const t of TREES) add(t.x, t.h, t.z, (p) => drawTree(t, p));
  for (const hs of HOUSES) add(hs.x, hs.h, hs.z, (p) => {
    if (p.depth < 85) return;
    drawBox(hs.x, hs.h, hs.z, 30 * hs.s, 21 * hs.s * hs.tall, 36 * hs.s, hs.rot,
      HOUSE_ROOFS[Math.floor(hs.tone * 6) % 6], HOUSE_WALLS[Math.floor(hs.tone * 11) % 6]);
    if (p.scale > 0.05) { // lit windows
      ctx.fillStyle = 'rgba(255,214,110,0.9)';
      const ww = clamp(3.4 * p.scale, 1, 5);
      ctx.fillRect(p.x - ww * 1.6, p.y - 15 * p.scale * hs.s, ww, ww * 1.3);
      ctx.fillRect(p.x + ww * 0.7, p.y - 15 * p.scale * hs.s, ww, ww * 1.3);
    }
  });
  for (const b of BOATS) add(b.x, 0, b.z, (p) => drawBoat(b, p));
  for (const r of ROCKS) add(r.x, r.h, r.z, (p) => {
    const s = 17 * r.s * p.scale;
    if (s < 1.5) return;
    ctx.fillStyle = r.tone > 0.5 ? '#7d7a72' : '#91897c';
    ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x - s * 0.3, p.y - s * 0.95);
    ctx.lineTo(p.x + s * 0.55, p.y - s * 0.6); ctx.lineTo(p.x + s, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, s * 1.15, s * 0.16, 0, 0, TAU); ctx.fill();
  });
  items.sort((a, b) => b.depth - a.depth);
  for (const it of items) it.fn(it.p);
  drawLighthouse(); drawBridge(); drawWaterfall(); drawSmoke(); drawBirds();
}
function drawTree(t, p) {
  const s = p.scale * t.s;
  if (s < 0.045 || p.depth < 58) return;
  if (t.palm) {
    const topY = p.y - 34 * s, lean = (t.tone - 0.5) * 14 * s;
    ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = clamp(3.4 * s, 0.6, 5);
    ctx.beginPath(); ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + lean * 0.4, p.y - 18 * s, p.x + lean, topY); ctx.stroke();
    ctx.strokeStyle = t.tone > 0.5 ? '#2e9e5b' : '#37b06a'; ctx.lineWidth = clamp(2.6 * s, 0.5, 4);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + t.tone * 3;
      ctx.beginPath(); ctx.moveTo(p.x + lean, topY);
      ctx.quadraticCurveTo(p.x + lean + Math.cos(a) * 15 * s, topY - 8 * s + Math.abs(Math.sin(a)) * 3 * s,
        p.x + lean + Math.cos(a) * 24 * s, topY + 7 * s);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#6d4c33'; ctx.lineWidth = clamp(3 * s, 0.6, 5);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 13 * s); ctx.stroke();
    const greens = ['#2f8f4e', '#3aa655', '#27804a', '#45b06a'];
    ctx.fillStyle = greens[Math.floor(t.tone * 4) % 4];
    for (let i = 0; i < 4; i++) {
      const ox = Math.sin(i * 2.4 + t.tone * 8) * 8 * s, oy = -20 * s - i * 6.5 * s;
      ctx.beginPath(); ctx.arc(p.x + ox, p.y + oy, (15 - i * 2.4) * s, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,220,0.22)';
    ctx.beginPath(); ctx.arc(p.x - 5 * s, p.y - 34 * s, 8 * s, 0, TAU); ctx.fill();
  }
}
function drawBoat(b, p) {
  const s = p.scale * b.s;
  if (s < 0.02) return;
  const bob = Math.sin(G.time * 1.3 + b.drift * 7) * 1.6 * s;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 2 * s, 30 * s, 4.5 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = ['#c2513a', '#0e7c86', '#e8e2d4', '#274156'][Math.floor(b.tone * 4) % 4];
  ctx.beginPath();
  ctx.moveTo(p.x - 26 * s, p.y + bob); ctx.lineTo(p.x + 26 * s, p.y + bob);
  ctx.lineTo(p.x + 17 * s, p.y + 8 * s + bob); ctx.lineTo(p.x - 17 * s, p.y + 8 * s + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = clamp(2.4 * s, 0.6, 4);
  ctx.beginPath(); ctx.moveTo(p.x, p.y + bob); ctx.lineTo(p.x, p.y - 38 * s + bob); ctx.stroke();
  ctx.fillStyle = 'rgba(255,252,244,0.96)';
  ctx.beginPath(); ctx.moveTo(p.x + 2 * s, p.y - 37 * s + bob);
  ctx.lineTo(p.x + 2 * s, p.y - 3 * s + bob); ctx.lineTo(p.x + 21 * s, p.y - 3 * s + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(240,230,210,0.9)';
  ctx.beginPath(); ctx.moveTo(p.x - 2 * s, p.y - 34 * s + bob);
  ctx.lineTo(p.x - 2 * s, p.y - 3 * s + bob); ctx.lineTo(p.x - 16 * s, p.y - 3 * s + bob);
  ctx.closePath(); ctx.fill();
}
function drawLighthouse() {
  const base = terrainH(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const p = project(LIGHTHOUSE.x, base, LIGHTHOUSE.z);
  if (!p || p.depth > 9000) return;
  const s = p.scale;
  const wBot = 26 * s, wTop = 17 * s, hgt = 128 * s;
  for (let i = 0; i < 5; i++) {
    const y0 = p.y - (hgt / 5) * i, y1 = p.y - (hgt / 5) * (i + 1);
    const wa = lerp(wBot, wTop, i / 5), wb = lerp(wBot, wTop, (i + 1) / 5);
    ctx.fillStyle = i % 2 ? '#f4f1e6' : '#d94f3d';
    ctx.beginPath(); ctx.moveTo(p.x - wa / 2, y0); ctx.lineTo(p.x + wa / 2, y0);
    ctx.lineTo(p.x + wb / 2, y1); ctx.lineTo(p.x - wb / 2, y1); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#274156';
  ctx.fillRect(p.x - wTop * 0.72, p.y - hgt - 13 * s, wTop * 1.44, 13 * s);
  ctx.beginPath(); ctx.moveTo(p.x - wTop * 0.85, p.y - hgt - 13 * s);
  ctx.lineTo(p.x, p.y - hgt - 34 * s); ctx.lineTo(p.x + wTop * 0.85, p.y - hgt - 13 * s);
  ctx.closePath(); ctx.fill();
  const lampY = p.y - hgt - 6 * s;
  const glow = ctx.createRadialGradient(p.x, lampY, 1, p.x, lampY, 60 * s + 8);
  glow.addColorStop(0, 'rgba(255,240,170,0.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = glow; ctx.fillRect(p.x - 70 * s - 8, lampY - 70 * s - 8, 140 * s + 16, 140 * s + 16);
  ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(p.x, lampY, Math.max(2, 6 * s), 0, TAU); ctx.fill();
}
function drawBridge() {
  const A = { x: -420, z: 1450 }, B = { x: 1150, z: 1250 };
  const segs = 22;
  let prev = null;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = lerp(A.x, B.x, t), z = lerp(A.z, B.z, t);
    const y = 52 + Math.sin(t * Math.PI) * 46;
    const p = project(x, y, z);
    if (p && prev) {
      ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = clamp(7 * p.scale, 1, 9);
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.strokeStyle = '#c2513a'; ctx.lineWidth = clamp(2.4 * p.scale, 0.6, 3.4);
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y - 9 * p.scale); ctx.lineTo(p.x, p.y - 9 * p.scale); ctx.stroke();
    }
    if (p && (i === 6 || i === 16)) {
      const foot = project(x, 0, z);
      if (foot) {
        ctx.strokeStyle = '#9a958a'; ctx.lineWidth = clamp(9 * p.scale, 1.4, 12);
        ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
    }
    prev = p;
  }
}
function drawWaterfall() {
  const top = project(WATERFALL.x, terrainH(WATERFALL.x, WATERFALL.z) + 6, WATERFALL.z);
  const bot = project(WATERFALL.x + 130, 2, WATERFALL.z + 260);
  if (!top || !bot || top.depth > 9000) return;
  const wdt = clamp(46 * top.scale, 2, 60);
  const grad = ctx.createLinearGradient(top.x, top.y, bot.x, bot.y);
  grad.addColorStop(0, 'rgba(230,250,255,0.95)'); grad.addColorStop(1, 'rgba(160,225,240,0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(top.x - wdt / 2, top.y); ctx.lineTo(top.x + wdt / 2, top.y);
  ctx.lineTo(bot.x + wdt * 0.85, bot.y); ctx.lineTo(bot.x - wdt * 0.85, bot.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const fx = (i / 4 - 0.5) * wdt * 0.8;
    const off = ((G.time * 0.7 + i * 0.23) % 1);
    ctx.beginPath();
    ctx.moveTo(lerp(top.x + fx, bot.x + fx * 1.6, off), lerp(top.y, bot.y, off));
    ctx.lineTo(lerp(top.x + fx, bot.x + fx * 1.6, off + 0.16), lerp(top.y, bot.y, off + 0.16));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(bot.x, bot.y, wdt * 1.5, wdt * 0.34, 0, 0, TAU); ctx.fill();
}
function drawSmoke() {
  const ventY = terrainH(0, -2600) + 26;
  for (let i = 0; i < 26; i++) {
    const t = ((G.time * 0.045 + i / 26) % 1);
    const x = Math.sin(i * 7.3) * 60 + t * 720, z = -2600 + Math.cos(i * 5.1) * 60 - t * 240;
    const y = ventY + t * 620;
    const p = project(x, y, z);
    if (!p || p.depth > 11000) continue;
    const s = (52 + t * 300) * p.scale;
    ctx.fillStyle = 'rgba(226,230,234,' + (0.52 * (1 - t) + 0.07) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(200,205,212,' + (0.2 * (1 - t)) + ')';
    ctx.beginPath(); ctx.arc(p.x + s * 0.4, p.y + s * 0.25, s * 0.7, 0, TAU); ctx.fill();
  }
  // glowing caldera lake hint
  const lake = project(0, ventY - 8, -2600);
  if (lake && lake.depth < 9000) {
    ctx.fillStyle = 'rgba(255,122,40,0.8)';
    ctx.beginPath(); ctx.ellipse(lake.x, lake.y, 120 * lake.scale, 30 * lake.scale, 0, 0, TAU); ctx.fill();
  }
}
function drawBirds() {
  ctx.strokeStyle = 'rgba(30,50,66,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const bx = cam.x + Math.sin(G.time * 0.11 + i * 2.4) * 900 + i * 90;
    const bz = cam.z + Math.cos(G.time * 0.09 + i * 1.7) * 900;
    const p = project(bx, P.y + 90 + Math.sin(i * 3) * 40, bz);
    if (!p || p.depth > 2600) continue;
    const s = clamp(9 * p.scale, 2, 13), flap = Math.sin(G.time * 9 + i * 2) * s * 0.55;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.3, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.3, p.x + s, p.y - flap);
    ctx.stroke();
  }
}

function drawObjectiveWorld() {
  const o = objective();
  // upcoming rings faint, active objective bright
  sortie().objs.forEach((ob, i) => {
    if (ob.kind !== 'ring' || i < M.objIdx) return;
    drawRing(ob, i === M.objIdx);
  });
  if (!o) return;
  if (o.kind !== 'ring') {
    const base = project(o.x, o.y, o.z);
    if (base && base.depth < 9000) {
      const pulse = 1 + Math.sin(G.time * 3.4) * 0.07;
      const rr = Math.min(Math.min(o.r, 300) * base.scale, 245) * pulse;
      ctx.strokeStyle = 'rgba(255,205,66,0.95)'; ctx.lineWidth = clamp(5 * base.scale, 2, 7);
      ctx.beginPath(); ctx.ellipse(base.x, base.y, rr, rr * 0.34, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,205,66,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(base.x, base.y, rr * 0.72, rr * 0.24, 0, 0, TAU); ctx.stroke();
      const beamTop = project(o.x, o.y + 340, o.z);
      if (beamTop) {
        const grad = ctx.createLinearGradient(base.x, base.y, beamTop.x, beamTop.y);
        grad.addColorStop(0, 'rgba(255,215,90,0.17)'); grad.addColorStop(1, 'rgba(255,215,90,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(base.x - rr * 0.4, base.y); ctx.lineTo(base.x + rr * 0.4, base.y);
        ctx.lineTo(beamTop.x + rr * 0.12, beamTop.y); ctx.lineTo(beamTop.x - rr * 0.12, beamTop.y);
        ctx.closePath(); ctx.fill();
      }
    }
    if (o.kind === 'douse') drawFire(o.x, o.y, o.z);
    if (o.kind === 'pickup') drawRaft(o.x, o.z);
    if (o.kind === 'photo') {
      const p = project(o.x, o.y + 60, o.z);
      if (p && p.depth < 9000) {
        const s = clamp(30 * p.scale, 10, 44);
        ctx.fillStyle = 'rgba(10,40,54,0.85)';
        roundRect(p.x - s, p.y - s * 0.62, s * 2, s * 1.24, 7); ctx.fill();
        ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, s * 0.4, 0, TAU);
        ctx.strokeStyle = '#bfeaf2'; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, s * 0.18, 0, TAU); ctx.fillStyle = '#7ec3e8'; ctx.fill();
      }
    }
  }
  for (const cr of M.crates) {
    const p = project(cr.x, cr.y, cr.z);
    if (!p) continue;
    const s = clamp(11 * p.scale, 3, 26);
    if (cr.chute && !cr.landed) {
      ctx.fillStyle = '#e4572e';
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.7, s * 1.5, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(40,40,40,0.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(p.x - s * 1.5, p.y - s * 1.7); ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x + s * 1.5, p.y - s * 1.7); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    ctx.fillStyle = '#a4713e'; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.strokeStyle = '#6d4c33'; ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  }
  for (const sp of M.splashes) {
    if (sp.landed) continue;
    const p = project(sp.x, sp.y, sp.z);
    if (!p) continue;
    const s = clamp(sp.r * p.scale, 6, 90);
    ctx.fillStyle = 'rgba(190,235,250,0.75)';
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(p.x + Math.sin(i * 2.7) * s * 0.6, p.y + Math.cos(i * 3.9) * s * 0.4, s * 0.3, 0, TAU);
      ctx.fill();
    }
  }
}
function drawRing(o, active) {
  const pts = [];
  const rxv = Math.cos(cam.heading), rzv = -Math.sin(cam.heading);
  for (let i = 0; i <= 44; i++) {
    const a = (i / 44) * TAU;
    const p = project(o.x + Math.cos(a) * o.r * rxv, o.y + Math.sin(a) * o.r, o.z + Math.cos(a) * o.r * rzv);
    if (!p) return;
    pts.push(p);
  }
  if (active) {
    ctx.strokeStyle = 'rgba(255,180,40,0.32)'; ctx.lineWidth = clamp(30 * pts[0].scale, 5, 34);
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  }
  ctx.strokeStyle = active ? '#ffc93c' : 'rgba(255,201,60,0.4)';
  ctx.lineWidth = clamp((active ? 11 : 6) * pts[0].scale, 2, 15);
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  ctx.strokeStyle = active ? '#fff3c4' : 'rgba(255,243,196,0.4)';
  ctx.lineWidth = clamp(3.4 * pts[0].scale, 1, 4.5);
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
  if (active) { // chevrons pointing through
    const c = project(o.x, o.y, o.z);
    if (c) {
      const s = clamp(26 * c.scale, 7, 40);
      ctx.fillStyle = 'rgba(255,220,110,0.92)';
      for (let k = 0; k < 2; k++) {
        const yy = c.y + (k - 0.5) * s * 1.5 + Math.sin(G.time * 4) * 3;
        ctx.beginPath();
        ctx.moveTo(c.x - s, yy - s * 0.55); ctx.lineTo(c.x, yy + s * 0.35); ctx.lineTo(c.x + s, yy - s * 0.55);
        ctx.lineTo(c.x + s, yy - s * 0.12); ctx.lineTo(c.x, yy + s * 0.78); ctx.lineTo(c.x - s, yy - s * 0.12);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}
function drawFire(x, y, z) {
  const p = project(x, y, z);
  if (!p || p.depth > 9000) return;
  const s = p.scale;
  for (let i = 0; i < 16; i++) {
    const fx = (hash2(i, 31) - 0.5) * 190, fz = (hash2(i, 47) - 0.5) * 120;
    const fp = project(x + fx, terrainH(x + fx, z + fz), z + fz);
    if (!fp) continue;
    const fh = (44 + hash2(i, 59) * 60) * fp.scale * (1 + Math.sin(G.time * 11 + i * 2.2) * 0.22);
    const fw = 17 * fp.scale;
    const grad = ctx.createLinearGradient(fp.x, fp.y, fp.x, fp.y - fh);
    grad.addColorStop(0, 'rgba(255,90,20,0.95)'); grad.addColorStop(0.55, 'rgba(255,160,30,0.9)');
    grad.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fp.x - fw, fp.y);
    ctx.quadraticCurveTo(fp.x - fw * 0.4, fp.y - fh * 0.6, fp.x + Math.sin(G.time * 7 + i) * fw * 0.5, fp.y - fh);
    ctx.quadraticCurveTo(fp.x + fw * 0.5, fp.y - fh * 0.55, fp.x + fw, fp.y);
    ctx.closePath(); ctx.fill();
  }
  for (let i = 0; i < 8; i++) {
    const t = ((G.time * 0.16 + i / 8) % 1);
    const sp = project(x + t * 160, y + 60 + t * 300, z - t * 60);
    if (!sp) continue;
    ctx.fillStyle = 'rgba(70,66,64,' + (0.4 * (1 - t)) + ')';
    ctx.beginPath(); ctx.arc(sp.x, sp.y, (26 + t * 90) * sp.scale, 0, TAU); ctx.fill();
  }
  void s;
}
function drawRaft(x, z) {
  const p = project(x, 1, z);
  if (!p || p.depth > 9000) return;
  const s = p.scale;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 3 * s, 42 * s, 7 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, 34 * s, 10 * s, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - 2 * s, 24 * s, 7 * s, 0, 0, TAU); ctx.fill();
  // survivor waving
  const wave = Math.sin(G.time * 6) * 8 * s;
  ctx.strokeStyle = '#274156'; ctx.lineWidth = clamp(3.4 * s, 1, 5);
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 4 * s); ctx.lineTo(p.x, p.y - 24 * s);
  ctx.moveTo(p.x, p.y - 20 * s); ctx.lineTo(p.x + 13 * s, p.y - 32 * s + wave);
  ctx.moveTo(p.x, p.y - 20 * s); ctx.lineTo(p.x - 11 * s, p.y - 12 * s); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(p.x, p.y - 29 * s, Math.max(1.6, 5 * s), 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(p.x, p.y - 31 * s, Math.max(1.8, 5.6 * s), Math.PI, 0); ctx.fill();
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ------------------------------------------------------------ the plane ----
function drawPlaneShadow() {
  const g = Math.max(0, terrainH(P.x, P.z));
  const p = project(P.x, g + 1, P.z);
  if (!p) return;
  const alt = P.y - g;
  const s = clamp(120 * p.scale * clamp(1 - alt / 900, 0.25, 1), 8, 190);
  ctx.fillStyle = 'rgba(8,30,40,' + clamp(0.42 - alt / 1600, 0.08, 0.42) + ')';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, s, s * 0.24, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.4, s * 0.3, 0, 0, TAU); ctx.fill();
}
function drawPlane() {
  if (G.camera === 'cockpit') return;
  const c = craft();
  const cx = W / 2, cy = H * 0.6 + Math.sin(G.time * 1.7) * 3 - P.pitch * 46;
  const S = (Math.min(W, H) / 720) * 1.06 * c.scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-P.roll * 0.62);
  ctx.scale(S, S * (1 - Math.abs(P.pitch) * 0.24));
  const propAngle = G.time * (6 + P.throttle * 46);
  // spray / wake behind floats
  if (P.spray > 0.05) {
    ctx.fillStyle = 'rgba(235,250,255,' + (0.55 * P.spray) + ')';
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const t = hash2(i, Math.floor(G.time * 9));
      ctx.beginPath();
      ctx.arc(side * (58 + t * 90), 96 + t * 46, 5 + t * 15, 0, TAU); ctx.fill();
    }
  }
  // tail fin + stabiliser (behind fuselage)
  ctx.fillStyle = c.stripe;
  ctx.beginPath();
  ctx.moveTo(-13, -38); ctx.quadraticCurveTo(-9, -104, 6, -118);
  ctx.quadraticCurveTo(20, -104, 17, -40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(-13, -84); ctx.quadraticCurveTo(2, -96, 17, -86);
  ctx.lineTo(17, -70); ctx.quadraticCurveTo(2, -80, -13, -68); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(c.wing, 0.92);
  ctx.beginPath();
  ctx.moveTo(-96, -30); ctx.lineTo(-30, -42); ctx.lineTo(30, -42); ctx.lineTo(96, -30);
  ctx.lineTo(88, -16); ctx.lineTo(-88, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.stripe;
  ctx.fillRect(-96, -31, 17, 13); ctx.fillRect(79, -31, 17, 13);
  // floats + struts
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#5a6a72'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 26, 34); ctx.lineTo(side * 62, 84);
    ctx.moveTo(side * 8, 46); ctx.lineTo(side * 62, 84);
    ctx.moveTo(side * 30, 20); ctx.lineTo(side * 70, 80);
    ctx.stroke();
    const fg = ctx.createLinearGradient(0, 78, 0, 112);
    fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.45, c.body); fg.addColorStop(1, shade(c.accent, 0.75));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(side * 34, 92);
    ctx.quadraticCurveTo(side * 40, 76, side * 66, 76);
    ctx.quadraticCurveTo(side * 96, 78, side * 94, 94);
    ctx.quadraticCurveTo(side * 92, 110, side * 62, 111);
    ctx.quadraticCurveTo(side * 38, 110, side * 34, 92);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c.stripe;
    ctx.fillRect(side > 0 ? 40 : -92, 88, 52, 7);
    if (P.gear) {
      ctx.fillStyle = '#22282e';
      ctx.beginPath(); ctx.arc(side * 64, 114, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#aeb8be';
      ctx.beginPath(); ctx.arc(side * 64, 114, 4.4, 0, TAU); ctx.fill();
    }
  }
  // main wing (high wing, slight dihedral)
  const wingGrad = ctx.createLinearGradient(-262, 0, 262, 0);
  wingGrad.addColorStop(0, shade(c.wing, 0.8)); wingGrad.addColorStop(0.5, '#ffffff');
  wingGrad.addColorStop(1, shade(c.wing, 0.82));
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-262, -58); ctx.quadraticCurveTo(-140, -74, -34, -70);
  ctx.lineTo(34, -70); ctx.quadraticCurveTo(140, -74, 262, -58);
  ctx.lineTo(252, -34); ctx.quadraticCurveTo(130, -46, 30, -44);
  ctx.lineTo(-30, -44); ctx.quadraticCurveTo(-130, -46, -252, -34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,80,92,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = c.stripe;
  ctx.beginPath(); ctx.moveTo(-262, -58); ctx.lineTo(-216, -63); ctx.lineTo(-212, -40); ctx.lineTo(-252, -34); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(262, -58); ctx.lineTo(216, -63); ctx.lineTo(212, -40); ctx.lineTo(252, -34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,80,92,0.4)'; ctx.lineWidth = 2;
  for (const ax of [-190, -120, 120, 190]) {
    ctx.beginPath(); ctx.moveTo(ax, -66 + Math.abs(ax) * 0.03); ctx.lineTo(ax, -42); ctx.stroke();
  }
  // nav lights
  const blink = (G.time % 1.1) < 0.14;
  ctx.fillStyle = '#ff4040'; ctx.beginPath(); ctx.arc(-258, -46, blink ? 6 : 3.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2ee66b'; ctx.beginPath(); ctx.arc(258, -46, blink ? 6 : 3.6, 0, TAU); ctx.fill();
  // fuselage
  const bodyGrad = ctx.createLinearGradient(-52, 0, 52, 0);
  bodyGrad.addColorStop(0, shade(c.body, 0.78)); bodyGrad.addColorStop(0.32, '#ffffff');
  bodyGrad.addColorStop(0.62, c.body); bodyGrad.addColorStop(1, shade(c.body, 0.72));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-30, -66);
  ctx.quadraticCurveTo(-52, -30, -50, 22);
  ctx.quadraticCurveTo(-48, 58, -24, 72);
  ctx.quadraticCurveTo(0, 82, 24, 72);
  ctx.quadraticCurveTo(48, 58, 50, 22);
  ctx.quadraticCurveTo(52, -30, 30, -66);
  ctx.quadraticCurveTo(0, -78, -30, -66);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,80,92,0.3)'; ctx.lineWidth = 1.6; ctx.stroke();
  // livery swoosh + cheatline
  ctx.fillStyle = c.stripe;
  ctx.beginPath();
  ctx.moveTo(-50, 30); ctx.quadraticCurveTo(0, 52, 50, 30);
  ctx.lineTo(49, 48); ctx.quadraticCurveTo(0, 70, -49, 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(-50, 18); ctx.quadraticCurveTo(0, 38, 50, 18);
  ctx.lineTo(50, 27); ctx.quadraticCurveTo(0, 47, -50, 27); ctx.closePath(); ctx.fill();
  // cabin windows, glossy
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const wx = side * (17 + i * 0.5), wy = -34 + i * 21;
      const wg = ctx.createLinearGradient(wx - 12, wy, wx + 12, wy + 15);
      wg.addColorStop(0, '#cfeef8'); wg.addColorStop(0.45, '#2c5d78'); wg.addColorStop(1, '#16384e');
      ctx.fillStyle = wg;
      roundRect(wx - 10, wy, 20, 14, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.ellipse(wx - 4, wy + 4.5, 6.5, 2.6, -0.5, 0, TAU); ctx.fill();
    }
  }
  // windscreen
  const wsGrad = ctx.createLinearGradient(-30, -70, 30, -38);
  wsGrad.addColorStop(0, '#dff6fd'); wsGrad.addColorStop(0.4, '#3d7ea6'); wsGrad.addColorStop(1, '#1b4258');
  ctx.fillStyle = wsGrad;
  ctx.beginPath();
  ctx.moveTo(-29, -62); ctx.quadraticCurveTo(0, -76, 29, -62);
  ctx.quadraticCurveTo(27, -40, 12, -36); ctx.lineTo(-12, -36);
  ctx.quadraticCurveTo(-27, -40, -29, -62); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,54,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -72); ctx.lineTo(0, -37); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-13, -58, 10, 4, -0.45, 0, TAU); ctx.fill();
  // registration + door outline
  ctx.fillStyle = c.accent; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('TL-' + (G.sortieIdx + 1) + ' · TALUNA', 0, 66);
  ctx.strokeStyle = 'rgba(60,80,92,0.4)'; ctx.lineWidth = 1.6;
  roundRect(-44, -8, 26, 44, 7); ctx.stroke();
  // engine(s) + propeller(s)
  const engines = c.twin ? [-118, 118] : [0];
  for (const ex of engines) {
    if (c.twin) {
      const ng = ctx.createLinearGradient(ex - 24, 0, ex + 24, 0);
      ng.addColorStop(0, shade(c.body, 0.75)); ng.addColorStop(0.5, '#ffffff'); ng.addColorStop(1, shade(c.body, 0.7));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.moveTo(ex - 23, -62); ctx.quadraticCurveTo(ex, -74, ex + 23, -62);
      ctx.quadraticCurveTo(ex + 25, -22, ex + 13, -6);
      ctx.quadraticCurveTo(ex, 2, ex - 13, -6);
      ctx.quadraticCurveTo(ex - 25, -22, ex - 23, -62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c.stripe; ctx.fillRect(ex - 23, -34, 46, 8);
    }
    const py = c.twin ? -44 : -6, pr = c.twin ? 62 : 86;
    ctx.fillStyle = 'rgba(210,228,238,0.16)';
    ctx.beginPath(); ctx.ellipse(ex, py, pr, pr * 0.94, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(240,248,252,0.4)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(ex, py, pr, pr * 0.94, 0, 0, TAU); ctx.stroke();
    for (let bIdx = 0; bIdx < 3; bIdx++) {
      const a = propAngle + (bIdx / 3) * TAU;
      ctx.save(); ctx.translate(ex, py); ctx.rotate(a);
      const bg = ctx.createLinearGradient(0, 0, 0, -pr);
      bg.addColorStop(0, '#2b333a'); bg.addColorStop(0.82, '#3d4750'); bg.addColorStop(1, '#ffd76a');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-5.5, -8); ctx.quadraticCurveTo(-8, -pr * 0.62, -3.4, -pr);
      ctx.lineTo(3.4, -pr); ctx.quadraticCurveTo(8, -pr * 0.62, 5.5, -8);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const sg = ctx.createRadialGradient(ex - 4, py - 5, 2, ex, py, 15);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, c.stripe);
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(ex, py, c.twin ? 11 : 14, 0, TAU); ctx.fill();
  }
  // wing struts
  ctx.strokeStyle = 'rgba(70,88,98,0.85)'; ctx.lineWidth = 4.4;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 44, 26); ctx.lineTo(side * 150, -52); ctx.stroke();
  }
  ctx.restore();
}

function gauge(cx, cy, r, label, frac, text, color) {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  g.addColorStop(0, '#2c3e4a'); g.addColorStop(1, '#101c24');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#8fa5b0'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(190,225,238,0.75)'; ctx.lineWidth = 1.6;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = color || '#ffb03a'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * r * 0.8, cy + Math.sin(na) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#e8f2f6'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#bfe0ec'; ctx.font = 'bold ' + Math.round(r * 0.3) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(text, cx, cy + r * 0.52);
  ctx.fillStyle = '#7fa3b3'; ctx.font = Math.round(r * 0.24) + 'px system-ui, sans-serif';
  ctx.fillText(label, cx, cy - r * 0.42);
}
function drawCockpit() {
  if (G.camera !== 'cockpit') return;
  const panelY = H * 0.755;
  // slim pillars + glareshield, outside view stays dominant
  ctx.fillStyle = '#1d2b34';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.055, 0); ctx.lineTo(W * 0.13, panelY); ctx.lineTo(0, panelY + 30); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.945, 0); ctx.lineTo(W * 0.87, panelY); ctx.lineTo(W, panelY + 30); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 16);
  ctx.strokeStyle = 'rgba(20,40,54,0.85)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(W / 2, 16); ctx.lineTo(W / 2, panelY * 0.2); ctx.stroke();
  const pg = ctx.createLinearGradient(0, panelY, 0, H);
  pg.addColorStop(0, '#31434f'); pg.addColorStop(0.16, '#22333e'); pg.addColorStop(1, '#131f27');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, panelY + 26);
  ctx.quadraticCurveTo(W * 0.5, panelY - 30, W, panelY + 26);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(160,200,216,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, panelY + 26);
  ctx.quadraticCurveTo(W * 0.5, panelY - 30, W, panelY + 26); ctx.stroke();
  const cy = panelY + (H - panelY) * 0.52, r = Math.min(56, H * 0.082);
  const knots = Math.round(P.speed * 1.94);
  const feet = Math.round(Math.max(0, P.y - Math.max(0, terrainH(P.x, P.z))) * 3.28);
  const hdg = Math.round(((P.heading * 180 / Math.PI) % 360 + 360) % 360);
  gauge(W * 0.2, cy, r, 'KNOTS', knots / 220, String(knots));
  // attitude indicator
  const ax = W * 0.335, ay = cy;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-P.roll);
  ctx.fillStyle = '#4d9fd6'; ctx.fillRect(-r * 1.4, -r * 1.4 + P.pitch * r * 1.5, r * 2.8, r * 1.4);
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(-r * 1.4, P.pitch * r * 1.5, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r * 1.4, P.pitch * r * 1.5); ctx.lineTo(r * 1.4, P.pitch * r * 1.5); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#8fa5b0'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(ax - r * 0.62, ay); ctx.lineTo(ax - r * 0.2, ay); ctx.lineTo(ax - r * 0.2, ay + r * 0.16);
  ctx.moveTo(ax + r * 0.62, ay); ctx.lineTo(ax + r * 0.2, ay); ctx.lineTo(ax + r * 0.2, ay + r * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#bfe0ec'; ctx.font = 'bold ' + Math.round(r * 0.27) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('ATTITUDE', ax, ay + r * 0.78);
  gauge(W * 0.47, cy, r, 'ALT FT', feet / 6000, String(feet));
  gauge(W * 0.605, cy, r, 'HEADING', hdg / 360, String(hdg).padStart(3, '0') + '°', '#7ee2a8');
  gauge(W * 0.72, cy, r * 0.82, 'V/S', clamp(0.5 + P.vy / 36, 0, 1), String(Math.round(P.vy * 197)), '#7ec3e8');
  gauge(W * 0.815, cy, r * 0.82, 'RPM', P.throttle, String(Math.round(P.throttle * 100)) + '%', '#ff8a5c');
  // GPS screen
  const gx = W * 0.045, gy = panelY + 22, gw = W * 0.105, gh = H - gy - 16;
  ctx.fillStyle = '#0a2e3a'; roundRect(gx, gy, gw, gh, 9); ctx.fill();
  ctx.strokeStyle = '#3d7ea6'; ctx.lineWidth = 2; ctx.stroke();
  drawMinimap(gx + gw / 2, gy + gh / 2, Math.min(gw, gh) * 0.46, true);
  // yoke + throttle quadrant
  const yx = W * 0.335, yy = H - 6;
  ctx.strokeStyle = '#0e171e'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(yx, H); ctx.lineTo(yx, yy - 34); ctx.stroke();
  ctx.save(); ctx.translate(yx, yy - 40); ctx.rotate(-P.roll * 0.8);
  ctx.strokeStyle = '#1d2b34'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(0, 0, 44, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.fillStyle = '#31434f'; roundRect(-17, -13, 34, 24, 6); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('TALUNA', 0, 3);
  ctx.restore();
  ctx.fillStyle = '#1d2b34'; roundRect(W * 0.885, panelY + 26, 58, H - panelY - 42, 9); ctx.fill();
  ctx.strokeStyle = '#8fa5b0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W * 0.885 + 29, H - 34); ctx.lineTo(W * 0.885 + 29, panelY + 44); ctx.stroke();
  const ty = lerp(H - 40, panelY + 50, P.throttle);
  ctx.fillStyle = '#e4572e'; roundRect(W * 0.885 + 9, ty - 10, 40, 20, 7); ctx.fill();
  ctx.fillStyle = '#bfe0ec'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('THR', W * 0.885 + 29, panelY + 40);
  // warning lamps
  const lamps = [
    ['STALL', P.stall, '#ff4040'], ['GEAR', P.gear, '#7ee2a8'],
    ['FUEL', P.fuel < 22, '#ffb03a'], ['WATER', P.water > 0.5, '#7ec3e8'],
  ];
  lamps.forEach((lamp, i) => {
    const lx = W * 0.545 + i * 62, ly = panelY + 16;
    ctx.fillStyle = lamp[1] ? lamp[2] : 'rgba(90,110,120,0.4)';
    roundRect(lx - 27, ly - 10, 54, 20, 5); ctx.fill();
    ctx.fillStyle = lamp[1] ? '#14242e' : '#9db6c1';
    ctx.font = 'bold 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(lamp[0], lx, ly + 3.5);
  });
  // prop arc hint at top of panel
  ctx.fillStyle = 'rgba(215,235,244,0.1)';
  ctx.beginPath(); ctx.ellipse(W / 2, panelY - 6, W * 0.16, 52, 0, Math.PI, 0); ctx.fill();
}

// ------------------------------------------------------------------ HUD ----
function drawMinimap(cx, cy, r, inPanel) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
  ctx.fillStyle = '#0d5d7d'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const scale = r / 6200;
  for (const isl of ISLANDS) {
    ctx.fillStyle = isl.volcano ? '#7d8a6a' : '#4d9e63';
    ctx.beginPath();
    ctx.arc(cx + (isl.x - P.x) * scale, cy + (isl.z - P.z) * scale, isl.r * scale * 0.92, 0, TAU);
    ctx.fill();
    if (isl.volcano) {
      ctx.fillStyle = '#ff7a28';
      ctx.beginPath(); ctx.arc(cx + (isl.x - P.x) * scale, cy + (isl.z - P.z) * scale, 4.5, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(cx + (RUNWAY.x - P.x) * scale - 2, cy + (RUNWAY.z - P.z) * scale - 2, 4, 4);
  const o = objective();
  if (o) {
    const ox = cx + (o.x - P.x) * scale, oy = cy + (o.z - P.z) * scale;
    ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(ox, oy, 6 + Math.sin(G.time * 4) * 1.6, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.arc(ox, oy, 2.6, 0, TAU); ctx.fill();
  }
  ctx.translate(cx, cy); ctx.rotate(P.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.6); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = inPanel ? 'rgba(126,195,232,0.7)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
}
function hudPanel(x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(8,34,46,' + (alpha || 0.62) + ')';
  roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(160,216,232,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
}
function drawHUD() {
  if (G.mode === 'menu') return;
  const o = objective();
  const knots = Math.round(P.speed * 1.94);
  const feet = Math.round(Math.max(0, P.y - Math.max(0, terrainH(P.x, P.z))) * 3.28);
  const hdgDeg = ((P.heading * 180 / Math.PI) % 360 + 360) % 360;
  // top mission bar
  hudPanel(W / 2 - 330, 14, 660, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('SORTIE ' + (G.sortieIdx + 1) + '/14 · ' + sortie().name.toUpperCase(), W / 2, 38);
  ctx.fillStyle = '#eaf6fa'; ctx.font = '15px system-ui, sans-serif';
  const objText = o ? ('Objective ' + (M.objIdx + 1) + '/' + sortie().objs.length + ': ' + o.label) : 'Sortie complete';
  ctx.fillText(objText, W / 2, 60);
  // compass strip
  const compY = 86, compW = 380;
  hudPanel(W / 2 - compW / 2, compY - 15, compW, 30, 0.5);
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (let d = -60; d <= 60; d += 15) {
    const deg = Math.round(((hdgDeg + d) % 360 + 360) % 360);
    const x = W / 2 + d * (compW / 130);
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(Math.round(deg / 10));
    ctx.fillStyle = (deg % 90 === 0) ? '#ffd76a' : '#cfe8f0';
    ctx.fillText(label, x, compY + 5);
  }
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, compY - 15); ctx.lineTo(W / 2 + 7, compY - 15); ctx.lineTo(W / 2, compY - 5); ctx.closePath(); ctx.fill();
  if (o) { // objective bearing tick on compass
    const bearing = Math.atan2(o.x - P.x, o.z - P.z) * 180 / Math.PI;
    const rel = ((bearing - hdgDeg + 540) % 360) - 180;
    if (Math.abs(rel) < 62) {
      ctx.fillStyle = '#ffc93c';
      ctx.beginPath(); ctx.arc(W / 2 + rel * (compW / 130), compY + 9, 4.4, 0, TAU); ctx.fill();
    }
  }
  // left flight data, big and readable
  hudPanel(16, 120, 196, 186);
  ctx.textAlign = 'left';
  const rows = [
    ['ALTITUDE', feet + ' ft'], ['AIRSPEED', knots + ' kt'],
    ['HEADING', String(Math.round(hdgDeg)).padStart(3, '0') + '°'],
    ['THROTTLE', Math.round(P.throttle * 100) + '%'],
  ];
  rows.forEach((row, i) => {
    ctx.fillStyle = '#8fc3d4'; ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(row[0], 32, 146 + i * 44);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.fillText(row[1], 32, 172 + i * 44);
  });
  if (P.stall) {
    ctx.fillStyle = (G.time % 0.7) < 0.42 ? '#ff4040' : '#7d1616';
    roundRect(16, 316, 196, 36, 9); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL', 114, 340);
  }
  // right status
  hudPanel(W - 216, 120, 200, 228);
  ctx.textAlign = 'left';
  const mins = Math.floor(M.timer / 60), secs = Math.floor(M.timer % 60);
  const statRows = [
    ['SCORE', String(M.score)], ['TIME', mins + ':' + String(secs).padStart(2, '0') + ' / par ' + Math.floor(sortie().par / 60) + ':' + String(sortie().par % 60).padStart(2, '0')],
    ['CREDITS', String(G.credits)], ['CARGO', String(P.cargo) + ' crates'],
  ];
  statRows.forEach((row, i) => {
    ctx.fillStyle = '#8fc3d4'; ctx.font = 'bold 11.5px system-ui, sans-serif';
    ctx.fillText(row[0], W - 200, 146 + i * 34);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(row[1], W - 200, 168 + i * 34);
  });
  const bar = (label, frac, color, yy) => {
    ctx.fillStyle = '#8fc3d4'; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(label, W - 200, yy);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(W - 200, yy + 5, 168, 10, 5); ctx.fill();
    ctx.fillStyle = color; roundRect(W - 200, yy + 5, 168 * clamp(frac, 0, 1), 10, 5); ctx.fill();
  };
  bar('HULL', P.hull / maxHull(), P.hull > 45 ? '#7ee2a8' : '#ff8a5c', 284);
  bar('FUEL', P.fuel / maxFuel(), '#ffd76a', 316);
  if (G.camera !== 'cockpit') drawMinimap(W - 104, H - 104, 82, false);
  // objective marker + distance + hold progress
  if (o && G.mode === 'fly') {
    const d = Math.round(dist2d(P.x, P.z, o.x, o.z));
    const p = project(o.x, o.y + 40, o.z);
    let mx, my;
    if (p && p.x > 40 && p.x < W - 40 && p.y > 110 && p.y < H - 60) { mx = p.x; my = p.y; }
    else {
      const bearing = angWrap(Math.atan2(o.x - P.x, o.z - P.z) - P.heading);
      mx = clamp(W / 2 + Math.sin(bearing) * W * 0.42, 60, W - 60);
      my = clamp(H * 0.44 - Math.cos(bearing) * 60, 140, H - 120);
    }
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(255,201,60,0.92)'; ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeStyle = '#7d5410'; ctx.lineWidth = 2.4; ctx.strokeRect(-11, -11, 22, 22);
    ctx.restore();
    ctx.fillStyle = '#14242e'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', mx, my + 4.5);
    hudPanel(mx - 52, my + 20, 104, 27, 0.66);
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 14.5px system-ui, sans-serif';
    ctx.fillText(d + ' m', mx, my + 38.5);
    if (M.hold > 0.01) {
      hudPanel(W / 2 - 150, H - 128, 300, 40, 0.7);
      ctx.fillStyle = '#bfe0ec'; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(o.kind === 'scoop' ? 'SCOOPING…' : o.kind === 'pickup' ? 'BOARDING…' : 'HOLD POSITION…', W / 2, H - 112);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(W / 2 - 132, H - 104, 264, 11, 5); ctx.fill();
      ctx.fillStyle = '#7ee2a8'; roundRect(W / 2 - 132, H - 104, 264 * clamp(M.hold, 0, 1), 11, 5); ctx.fill();
    }
  }
  // controls hint + message
  ctx.fillStyle = 'rgba(8,34,46,0.55)'; roundRect(16, H - 44, 560, 30, 9); ctx.fill();
  ctx.fillStyle = '#d7edf4'; ctx.font = '13.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Shift/Ctrl throttle · WASD/arrows fly · C camera · Space drop/douse · F photo · G gear · P pause · H help', 28, H - 24);
  if (G.messageT > 0 && G.message) {
    ctx.font = 'bold 19px system-ui, sans-serif';
    const tw = ctx.measureText(G.message).width + 44;
    const msgY = G.camera === 'cockpit' ? H * 0.665 : H - 104;
    hudPanel(W / 2 - tw / 2, msgY, tw, 42, 0.74);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(G.message, W / 2, msgY + 28);
  }
  if (G.flashT > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + (G.flashT * 1.7) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

// -------------------------------------------------------------- screens ----
function button(x, y, w, h, label, action, opts) {
  const o = opts || {};
  const hover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
  ctx.fillStyle = o.disabled ? 'rgba(90,110,120,0.45)' : o.primary ? (hover ? '#ff7a45' : '#e4572e') : (hover ? 'rgba(30,90,112,0.92)' : 'rgba(14,60,80,0.85)');
  roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = o.primary ? '#ffd9c4' : 'rgba(160,216,232,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = o.disabled ? '#9db6c1' : '#ffffff';
  ctx.font = 'bold ' + (o.font || 15) + 'px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5.5);
  buttons.push({ x, y, w, h, label, action, disabled: !!o.disabled });
}
function drawMenu() {
  const grad = ctx.createLinearGradient(0, 0, W * 0.62, 0);
  grad.addColorStop(0, 'rgba(6,36,50,0.9)'); grad.addColorStop(0.75, 'rgba(6,36,50,0.72)');
  grad.addColorStop(1, 'rgba(6,36,50,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W * 0.66, H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('AMPHIBIOUS AIR SERVICE · PORT LUMA', 44, 52);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('TALUNA', 42, 106);
  ctx.fillStyle = '#7ee2c8';
  ctx.fillText('CALDERA WING', 42, 160);
  ctx.fillStyle = '#eaf6fa'; ctx.font = '16.5px system-ui, sans-serif';
  ctx.fillText('14 sorties · 3 amphibians · rings, photos, cargo drops,', 44, 190);
  ctx.fillText('water scooping, fire dousing and raft rescues over a', 44, 212);
  ctx.fillText('smoking volcano archipelago.', 44, 234);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Credits: ' + G.credits + '   ·   Cleared: ' + G.cleared + '/14', 44, 258);
  // sortie list
  const listX = 44, listY = 292, rowH = 24.5;
  ctx.fillStyle = '#8fc3d4'; ctx.font = 'bold 12.5px system-ui, sans-serif';
  ctx.fillText('SORTIES  (click or ↑↓, Enter to fly)', listX, listY - 16);
  SORTIES.forEach((s, i) => {
    const y = listY + i * rowH;
    if (y > H - 96) return;
    const locked = i > G.cleared;
    const selected = i === G.sortieIdx;
    if (selected) { ctx.fillStyle = 'rgba(255,183,71,0.22)'; roundRect(listX - 8, y - 18, 452, 25, 7); ctx.fill(); }
    ctx.fillStyle = locked ? '#6d8a96' : selected ? '#ffffff' : '#cfe8f0';
    ctx.font = (selected ? 'bold ' : '') + '14.5px system-ui, sans-serif';
    ctx.fillText((i + 1) + '. ' + s.name + (i < G.cleared ? '  ✓' : locked ? '  🔒' : '') +
      '   · ' + s.objs.length + ' objectives · ' + s.pay + ' cr', listX, y);
    if (!locked) buttons.push({ x: listX - 8, y: y - 18, w: 452, h: 25, label: s.name,
      action: () => { G.sortieIdx = i; } });
  });
  const s = sortie();
  ctx.fillStyle = '#eaf6fa'; ctx.font = '14.5px system-ui, sans-serif';
  ctx.fillText('Brief: ' + s.brief, 44, H - 76);
  button(44, H - 62, 230, 46, '✈  FLY SORTIE ' + (G.sortieIdx + 1), () => startSortie(G.sortieIdx), { primary: true, font: 17 });
  button(288, H - 62, 150, 46, 'HOW TO FLY', () => { G.mode = 'help'; });
  // aircraft + upgrades, right side
  const rx = W - 392;
  hudPanel(rx, 96, 356, 250, 0.78);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('HANGAR — AIRCRAFT', rx + 18, 124);
  AIRCRAFT.forEach((a, i) => {
    const y = 138 + i * 66;
    const locked = G.cleared <= a.unlock && i > 0 && G.cleared < a.unlock + 1;
    const sel = i === G.aircraftIdx;
    ctx.fillStyle = sel ? 'rgba(255,183,71,0.2)' : 'rgba(255,255,255,0.06)';
    roundRect(rx + 14, y, 328, 58, 9); ctx.fill();
    ctx.fillStyle = a.stripe; ctx.fillRect(rx + 14, y, 9, 58);
    ctx.fillStyle = locked ? '#8aa5b1' : '#ffffff'; ctx.font = 'bold 16.5px system-ui, sans-serif';
    ctx.fillText(a.name + (locked ? '  🔒 after sortie ' + (a.unlock + 1) : ''), rx + 34, y + 23);
    ctx.fillStyle = '#bfe0ec'; ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(a.role + ' · ' + Math.round(a.topSpeed * 1.94) + ' kt · hull ' + a.hull, rx + 34, y + 43);
    if (!locked) buttons.push({ x: rx + 14, y, w: 328, h: 58, label: a.name,
      action: () => { G.aircraftIdx = i; persist(); } });
  });
  hudPanel(rx, 362, 356, 218, 0.78);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('UPGRADES', rx + 18, 390);
  UPGRADES.forEach((u, i) => {
    const y = 404 + i * 42;
    const lvl = G.upgrades[u.id];
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 14.5px system-ui, sans-serif';
    ctx.fillText(u.name, rx + 18, y + 15);
    ctx.fillStyle = '#bfe0ec'; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(u.desc, rx + 18, y + 31);
    for (let k = 0; k < u.max; k++) {
      ctx.fillStyle = k < lvl ? '#7ee2a8' : 'rgba(255,255,255,0.18)';
      roundRect(rx + 196 + k * 20, y + 2, 15, 11, 3); ctx.fill();
    }
    const maxed = lvl >= u.max;
    const cost = maxed ? 0 : u.cost[lvl];
    button(rx + 262, y - 2, 80, 32, maxed ? 'MAX' : cost + ' cr', () => {
      if (G.credits >= cost && !maxed) { G.credits -= cost; G.upgrades[u.id]++; persist(); chime(); }
      else say('Not enough credits yet', 1.8);
    }, { disabled: maxed || G.credits < cost, font: 13.5 });
  });
  ctx.fillStyle = 'rgba(8,34,46,0.6)'; roundRect(rx, H - 62, 356, 46, 10); ctx.fill();
  ctx.fillStyle = '#d7edf4'; ctx.font = '13.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('Shift throttle up · WASD fly · C camera · Space drop', rx + 178, H - 34);
}
function drawOverlayPanel(title, lines, btns) {
  ctx.fillStyle = 'rgba(5,28,40,0.55)'; ctx.fillRect(0, 0, W, H);
  const pw = 640, ph = 150 + lines.length * 30 + 84;
  const px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  hudPanel(px, py, pw, ph, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(title, W / 2, py + 58);
  ctx.font = '16.5px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillStyle = line.startsWith('★') ? '#7ee2a8' : '#eaf6fa';
    ctx.fillText(line, W / 2, py + 102 + i * 30);
  });
  const bw = 190, total = btns.length * bw + (btns.length - 1) * 16;
  btns.forEach((b, i) => {
    button(W / 2 - total / 2 + i * (bw + 16), py + ph - 70, bw, 46, b[0], b[1], { primary: i === 0, font: 15.5 });
  });
}
function drawScreens() {
  if (G.mode === 'pause') {
    drawOverlayPanel('PAUSED', [
      'Sortie ' + (G.sortieIdx + 1) + ': ' + sortie().name,
      'Objective: ' + (objective() ? objective().label : '—'),
      'Score ' + M.score + ' · Hull ' + Math.round(P.hull) + ' · Fuel ' + Math.round(P.fuel),
    ], [['RESUME (P)', () => { G.mode = 'fly'; }],
        ['RESTART (R)', () => startSortie(G.sortieIdx)],
        ['HANGAR (Q)', () => { G.mode = 'menu'; }]]);
  } else if (G.mode === 'help') {
    drawOverlayPanel('HOW TO FLY', [
      'Shift / Ctrl — throttle up / down      0–4 — throttle presets',
      'W S or ↑ ↓ — pitch      A D or ← → — bank and turn',
      'C — chase / cockpit / orbit camera (drag in orbit)',
      'Space / B — drop cargo or release scooped water',
      'F — take the photo      G — gear      M — mouse steering',
      'Take off: full throttle, then hold W past 60 kt.',
      'Land slow and level: runway, or splash down on water.',
      'Scoop: skim a lagoon low and fast. Douse: Space over fire.',
      'Pickup: splash down beside the raft and stop.',
      'P pause · R restart sortie · H this help',
    ], [['BACK', () => { G.mode = M.done ? 'debrief' : (G.mode === 'help' && M.timer > 0 ? 'fly' : 'menu'); }]]);
  } else if ((G.mode === 'debrief' || G.mode === 'over') && M.result) {
    const r = M.result;
    const lines = r.won ? [
      '★ Sortie ' + (G.sortieIdx + 1) + ' complete: ' + sortie().name,
      'Objective score ' + r.score + ' · time bonus ' + r.timeBonus + ' · hull bonus ' + r.hullBonus,
      'Total ' + r.total + ' points in ' + Math.floor(r.time / 60) + ':' + String(Math.floor(r.time % 60)).padStart(2, '0'),
      '★ Earned ' + r.pay + ' credits — spend them in the hangar.',
      G.sortieIdx === 4 ? '★ MARLIN TWIN unlocked in the hangar!' :
        G.sortieIdx === 9 ? '★ ALBATROSS GRAND unlocked in the hangar!' :
        G.sortieIdx === SORTIES.length - 1 ? '★ All 14 sorties cleared. The archipelago is yours.' : '',
    ] : [
      r.reason || 'The sortie ended early.',
      'Score banked: ' + r.score + ' · objectives done: ' + M.objIdx + '/' + sortie().objs.length,
      'The Taluna service fishes you out. Try again, pilot.',
    ];
    drawOverlayPanel(r.won ? 'SORTIE COMPLETE' : 'SORTIE LOST', lines.filter(Boolean),
      r.won && G.sortieIdx < SORTIES.length - 1
        ? [['NEXT SORTIE ⏎', () => startSortie(G.sortieIdx + 1)],
           ['REPLAY (R)', () => startSortie(G.sortieIdx)],
           ['HANGAR (Q)', () => { G.mode = 'menu'; }]]
        : [['RETRY (R)', () => startSortie(G.sortieIdx)],
           ['HANGAR (Q)', () => { G.mode = 'menu'; }]]);
  }
}

// ------------------------------------------------------- shot staging ----
function stageShot(name) {
  G.shot = name;
  G.mode = 'fly';
  const set = (x, y, z, heading, speed, throttle, roll, pitch) => {
    P.x = x; P.y = y; P.z = z; P.heading = heading; P.speed = speed;
    P.throttle = throttle; P.roll = roll; P.pitch = pitch; P.onGround = false;
    P.gear = false; P.flaps = 0; P.vy = 0; P.stall = false;
  };
  if (name === 'hero') {
    G.sortieIdx = 4; M.objIdx = 0; M.score = 1240; M.timer = 64;
    G.credits = 960; G.cleared = 4;
    G.aircraftIdx = 1; P.hull = 118; P.fuel = 74; P.water = 0; P.cargo = 3;
    set(-1380, 545, -820, 2.42, 68, 0.92, 0.27, 0.07);
    G.camera = 'chase';
    say('Caldera rim run — golden ring over Mt Taluna!', 99);
  } else if (name === 'cockpit') {
    G.sortieIdx = 4; M.objIdx = 4; M.score = 1680; M.timer = 188;
    G.credits = 1240; G.cleared = 4;
    G.aircraftIdx = 1; P.hull = 104; P.fuel = 58; P.water = 0; P.cargo = 2;
    const fx = Math.sin(RUNWAY.heading), fz = Math.cos(RUNWAY.heading);
    set(RUNWAY.x - fx * 565, 108, RUNWAY.z - fz * 565, RUNWAY.heading, 40, 0.42, 0.04, -0.05);
    P.gear = true; P.flaps = 1;
    G.camera = 'cockpit';
    say('Final approach — Port Luma runway in sight', 99);
  } else if (name === 'mission') {
    G.sortieIdx = 9; M.objIdx = 1; M.score = 2210; M.timer = 142;
    G.credits = 2380; G.cleared = 9;
    G.aircraftIdx = 2; P.hull = 156; P.fuel = 81; P.water = 1; P.cargo = 4;
    set(1400, 520, 1500, 0.55, 58, 0.8, -0.26, -0.04);
    G.camera = 'chase';
    M.splashes = [{ x: 1880, y: 390, z: 1980, vx: 0, vz: 0, vy: 0, r: 46, landed: false }];
    say('Water away — Vesskar ridge fire below!', 99);
  } else if (name === 'lowpass') {
    G.sortieIdx = 13; M.objIdx = 2; M.score = 3120; M.timer = 121;
    G.credits = 3110; G.cleared = 13;
    G.aircraftIdx = 2; P.hull = 168; P.fuel = 88; P.water = 0.4; P.cargo = 5;
    set(-150, 32, 2780, 2.87, 82, 1, 0.34, 0.03);
    P.spray = 0.9;
    G.camera = 'chase';
    say('Low pass over the lagoon — scooping at 160 kt!', 99);
  }
}
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(shotParam);
else {
  // menu backdrop: slow orbit over the lagoon toward the volcano
  P.x = -900; P.y = 380; P.z = 1500; P.heading = 2.9; P.speed = 58; P.throttle = 0.8;
  P.onGround = false; P.gear = false;
}

// ----------------------------------------------------------------- loop ----
let lastT = performance.now();
function frame(now) {
  const dt = clamp((now - lastT) / 1000, 0, 0.085);
  lastT = now;
  buttons.length = 0;
  if (G.mode === 'menu' && !G.shot) {
    G.time += dt;
    P.heading += dt * 0.045;
    P.x += Math.sin(P.heading) * 34 * dt;
    P.z += Math.cos(P.heading) * 34 * dt;
    P.y = 380 + Math.sin(G.time * 0.24) * 46;
    P.roll = 0.22;
    if (dist2d(P.x, P.z, 0, 0) > 3400) P.heading = Math.atan2(-P.x, -P.z);
  } else {
    update(dt);
  }
  setupCamera();
  drawSky();
  drawTerrain();
  drawRunway();
  drawObjects();
  drawObjectiveWorld();
  drawPlaneShadow();
  drawPlane();
  drawCockpit();
  drawHUD();
  if (G.mode === 'menu') drawMenu();
  drawScreens();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Headless playtest hooks: state inspection + scripted control for tests.
window.__taluna = {
  state: () => ({
    mode: G.mode, camera: G.camera, sortie: G.sortieIdx, objIdx: M.objIdx,
    score: M.score, credits: G.credits, cleared: G.cleared,
    x: Math.round(P.x), y: Math.round(P.y), z: Math.round(P.z),
    speed: Math.round(P.speed), throttle: P.throttle, onGround: P.onGround,
    hull: Math.round(P.hull), fuel: Math.round(P.fuel), water: P.water,
    objective: objective() ? objective().kind : null,
    result: M.result ? { won: M.result.won, pay: M.result.pay } : null,
  }),
  start: (i) => startSortie(i || 0),
  setThrottle: (v) => { P.throttle = clamp(v, 0, 1); },
  key: (k, down) => { keys[k] = !!down; },
  camera: () => cycleCamera(),
  drop: () => tryDrop(),
  photo: () => tryPhoto(),
  teleport: (x, y, z, heading, speed) => {
    P.x = x; P.y = y; P.z = z; P.heading = heading || 0;
    P.speed = speed || 55; P.onGround = false; P.vy = 0;
  },
  sorties: SORTIES.length, aircraft: AIRCRAFT.length,
};
announce('Taluna Caldera Wing. Press Enter to fly sortie ' + (G.sortieIdx + 1) + '.');
