// Neon Rush: corrida antigravidade em pistas suspensas no vazio.
// Usa o motor de estrada pseudo-3D (road.js). 4 pistas que liberam em sequência
// (terminar entre os 3 primeiros). Energia = escudo e nitro. Em 640x360.
import { createScreen, rect, box, text, stext, shade, lo as L } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted, createEngine } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { SEG, mod, buildTrack, createRoad, segAt, centrifugal, cornerLimit, STEER, blit, span, makeCanvas } from '../../engine/road.js';
import { TRACKS, RIVALS, BOSS, SONGS } from './tracks.js';
import { shipImages, kit, backdrop } from './art.js';

const ID = 'neon-rush';
const { ctx, w: W, h: H } = createScreen(640, 360);
const scene = makeCanvas(W, H, () => {});
const sctx = scene.getContext('2d');
const HORIZON = 140, GROUND = 350, ROADW = 2000;
const road = createRoad(sctx, { W, H, horizon: HORIZON, groundY: GROUND, camH: 900, road: ROADW, draw: 240, fov: 100 });
const COLORS = ['#ff3ea5', '#33d6ff', '#ffd23f', '#b05cff', '#4ade80', '#ff9f1c'];
const MAXV = SEG * 60 * 1.4;
const KMH = 720, DT = 1 / 60, LAPS = 4;
const SHIP_PX = 160;
const SHIP_WORLD = SHIP_PX / ((road.depth / road.playerZ) * road.F);
const HALF = SHIP_WORLD / ROADW / 2;
const SHIP_LEN = 700, GRIP = 1.15, BANK = 0.55, GRAV = 1.9, HOVER = 70;
const AI_CORNER = 0.92;
const STRETCH = 1.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (a, b) => a + Math.random() * (b - a);
const ord = (n) => `${n}º`;
const fmt = (f) => {
  if (f == null) return '-:--.--';
  const s = f / 60, m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
};

// ---------- Estado ----------
let mode = 'profile'; // profile | select | ready | race | pause | over | win | victory
let session = null, prog = null, sel = 0;
let t = 0, modeT = 0, shake = 0, pauseSel = 0;
let race = null, results = [], outcome = {};
let msg = '', msgT = 0, msgCol = '#ffffff';
let particles = [];
const engine = createEngine({ wave: 'square', cutoff: 1500, sub: 0.35 });
const setMode = (m) => { mode = m; modeT = 0; };
const flash = (s, col = '#ffffff', time = 90) => { msg = s; msgCol = col; msgT = time; };

// ---------- Pistas ----------
const built = [];
function getTrack(i) {
  if (built[i]) return built[i];
  const T = TRACKS[i];
  // retas mais longas que nas pistas de F1: as naves andam muito mais rápido
  const track = buildTrack(T.ops.map((o) => (o.s && !o.gap ? { ...o, s: o.s * STRETCH } : o)));
  const { segments, N } = track;
  const K = kit(T);
  let seed = i * 4241 + 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const add = (k, sp) => { segments[mod(k, N)].sprites.push(sp); return sp; };
  const opStart = [];
  segments.forEach((s) => { if (opStart[s.op] === undefined) opStart[s.op] = s.i; });

  for (const s of segments) {
    s.block = Math.floor(s.i / 12);
    s.charge = s.i >= N - 90 && s.i < N - 20;
  }
  // rampas antes dos vãos e altura do arco dentro do vão (para os rivais)
  for (let k = 0; k < N; k++) {
    const s = segments[k];
    if (!s.gap || segments[mod(k - 1, N)].gap) continue;
    let len = 0;
    while (segments[(k + len) % N].gap) len++;
    for (let j = 0; j < len; j++) segments[(k + j) % N].gapFrac = (j + 0.5) / len;
    for (let j = 1; j <= 8; j++) segments[mod(k - j, N)].ramp = true;
    segments[mod(k - 1, N)].launch = true;
  }
  // faixas de turbo
  T.ops.forEach((op, k) => { if (op.pad !== undefined) for (let j = 8; j < 18; j++) segments[(opStart[k] + j) % N].pad = op.pad; });

  // cenário
  add(0, { img: K.arch, x: 0, w: ROADW * 2.6, align: -0.5 });
  const mines = [];
  const pattern = [-0.6, 0.2, -0.15, 0.6, -0.45, 0.35, 0, -0.7, 0.7];
  for (let k = 0; k < N; k++) {
    const s = segments[k];
    if (s.tunnel && k % 5 === 0) add(k, { img: K.ring, x: 0, w: ROADW * 2.7, align: -0.5 });
    if (!s.open && !s.gap && !s.tunnel && k % 3 === 0) {
      add(k, { img: K.pylon, x: -1.14, w: 160, align: -0.5 });
      add(k, { img: K.pylon, x: 1.14, w: 160, align: -0.5 });
    }
    if (s.mines && k % 24 === 0 && k - opStart[s.op] > 10) {
      mines.push(add(k, { img: K.mine[0], x: pattern[mines.length % pattern.length], w: 300, align: -0.5, y: 40, mine: true, seg: k }));
    }
    if (k % 70 === 35) add(k, { img: K.holo[Math.floor(rnd() * K.holo.length)], x: (rnd() < 0.5 ? -1 : 1) * 1.7, w: 2400, y: 300 });
    if (k % 17 === 0) add(k, { img: K.crystal[Math.floor(rnd() * 3)], x: (rnd() < 0.5 ? -1 : 1) * (2.4 + rnd() * 4), w: 900, y: -900 - rnd() * 1500 });
  }

  // minimapa
  const xs = track.map.map((p) => p.x), ys = track.map.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), sc = Math.min(104 / (Math.max(...xs) - x0), 76 / (Math.max(...ys) - y0));
  const mw = (Math.max(...xs) - x0) * sc, mh = (Math.max(...ys) - y0) * sc;
  const mp = track.map.map((p) => ({ x: Math.round(3 + (p.x - x0) * sc + (104 - mw) / 2), y: Math.round(3 + (p.y - y0) * sc + (76 - mh) / 2) }));
  const minimap = makeCanvas(110, 82, (g) => {
    mp.forEach((p, k) => {
      const s = segments[k];
      g.fillStyle = s.gap ? '#000000' : s.fade ? T.line : s.mines ? '#ff4d6d' : T.edge;
      g.fillRect(p.x, p.y, s.gap ? 1 : 2, s.gap ? 1 : 2);
    });
    g.fillStyle = '#ffffff'; g.fillRect(mp[0].x - 1, mp[0].y - 1, 4, 4);
  });
  const sky = makeCanvas(1, HORIZON + 30, (g, w, h) => {
    const a = parseInt(T.sky[0].slice(1), 16), b = parseInt(T.sky[1].slice(1), 16);
    for (let k = 0; k < 12; k++) {
      const f = k / 11, c = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f));
      g.fillStyle = `rgb(${c})`; g.fillRect(0, Math.floor((k * h) / 12), 1, Math.ceil(h / 12));
    }
  });
  built[i] = { T, track, K, mines, mp, minimap, sky, bg: backdrop(T), row: makeRow(T) };
  return built[i];
}

// Painéis que somem: lado que falta (-1 esquerdo, 1 direito, 0 nenhum) e lado que vai sumir
function fadeSide(seg) {
  if (!seg.fade) return { miss: 0, warn: 0 };
  // onda lenta ao longo da pista: o lado apagado dura um trecho e avisa piscando antes de trocar
  const ph = Math.sin(t / 140 + seg.i * 0.003);
  if (ph > 0.6) return { miss: -1, warn: 0 };
  if (ph < -0.6) return { miss: 1, warn: 0 };
  return { miss: 0, warn: ph > 0.12 ? -1 : ph < -0.12 ? 1 : 0 };
}

function makeRow(T) {
  const [r1, r2] = T.road;
  return (c, y, cx, w, seg) => {
    c.fillStyle = T.voidC; c.fillRect(0, y, W, 1);
    if ((seg.i & 7) === 0) { c.fillStyle = T.grid; c.fillRect(0, y, W, 1); }
    c.fillStyle = T.grid;
    for (let k = 1; k <= 7; k++) { const d = w * (1.6 + k * 1.3); c.fillRect(Math.round(cx - d), y, 1, 1); c.fillRect(Math.round(cx + d), y, 1, 1); }
    if (seg.gap) return;
    const band = ((seg.i / 4) | 0) & 1;
    const { miss, warn } = fadeSide(seg);
    const blink = (t >> 2) & 1;
    let a = cx - w, b = cx + w;
    if (miss === -1 || (warn === -1 && blink)) a = cx;
    if (miss === 1 || (warn === 1 && blink)) b = cx;
    if (seg.fade) { // painéis: mais claros, e o lado que vai sumir pisca na cor de alerta
      const p1 = shade(T.line, -0.55), p2 = shade(T.line, -0.65);
      span(c, a, b, y, band ? p1 : p2);
      if (warn && !blink) span(c, warn < 0 ? cx - w : cx, warn < 0 ? cx : cx + w, y, band ? '#7a1e2a' : '#5a1620');
      span(c, cx - 1, cx + 1, y, '#ffffff');
    } else span(c, a, b, y, band ? r1 : r2);
    // bordas neon (tracejadas onde não há muro)
    const ew = w * 0.05 + 1;
    if (!seg.open || band) {
      if (a === cx - w) span(c, a, a + ew, y, seg.open ? shade(T.edge, -0.4) : T.edge);
      if (b === cx + w) span(c, b - ew, b, y, seg.open ? shade(T.edge, -0.4) : T.edge);
    }
    if (!seg.fade && band) span(c, cx - w * 0.01 - 0.5, cx + w * 0.01 + 0.5, y, T.line);
    if (seg.pad !== undefined) { // setas de turbo
      const px = cx + seg.pad * w, pw = w * 0.26, on = ((y + (t >> 1)) >> 2) & 1;
      span(c, px - pw, px + pw, y, on ? '#ffd23f' : '#ff9f1c');
    }
    if (seg.charge) span(c, cx + w * 0.55, cx + w * 0.98, y, ((y + t) >> 2) & 1 ? '#ff3ea5' : '#7a1e5a');
    if (seg.launch || (seg.ramp && band)) span(c, cx - w, cx + w, y, shade(T.edge, -0.2));
    if (seg.i === 0) { const n = 12, sw = (w * 2) / n, par = (y >> 1) & 1; for (let k = 0; k < n; k++) span(c, cx - w + k * sw, cx - w + (k + 1) * sw, y, (k + par) & 1 ? '#ffffff' : '#111111'); }
  };
}

// ---------- Naves ----------
function makeShip(base) {
  return { z: 0, dist: 0, x: 0, vx: 0, speed: 0, h: 0, vy: 0, energy: 100, boostT: 0, fallT: 0, inv: 0, lean: 0, fire: false,
    lapStart: 0, best: null, last: null, finishT: null, hitT: 0, dropT: 200, ...base };
}

function startRace(i) {
  const B = getTrack(i);
  for (const m of B.mines) m.hidden = false;
  let rivals = RIVALS.map((r) => makeShip({ ...r, ai: true, lane: R(-0.3, 0.3), imgs: shipImages(r.color) }));
  if (B.T.boss) rivals[rivals.length - 1] = makeShip({ ...BOSS, ai: true, lane: 0, imgs: shipImages(BOSS.color, true) });
  rivals = rivals.sort(() => Math.random() - 0.5);
  const player = makeShip({ name: session.profile.name, code: 'VOCÊ', color: session.profile.color, player: true, imgs: shipImages(session.profile.color) });
  const order = [...rivals, player]; // o jogador larga em último
  order.forEach((c, k) => { c.dist = -(k * SHIP_LEN * 1.4 + 300); c.z = mod(c.dist, B.track.length); c.x = k % 2 ? 0.4 : -0.4; });
  race = { idx: i, B, cars: order, player, phase: 'count', count: 200, clock: 0, bgX: 0, bank: 0, drops: [], autopilot: false, doneT: 0, bestLap: null };
  particles = [];
  stopMusic();
  setMode('ready');
}

function positions() {
  return [...race.cars].sort((a, b) => {
    if (a.finishT != null && b.finishT != null) return a.finishT - b.finishT;
    if (a.finishT != null) return -1;
    if (b.finishT != null) return 1;
    return b.dist - a.dist;
  });
}

const limitAt = (s) => cornerLimit(s.dth, GRIP) / (s.bank ? BANK : 1);

function aiTarget(c, topF, cornerF) {
  const { track } = race.B;
  const i0 = Math.floor(mod(c.z, track.length) / SEG);
  let target = topF;
  for (let k = 0; k < 140; k += 2) {
    const s = track.segments[(i0 + k) % track.N];
    const lim = limitAt(s) * cornerF;
    if (lim >= target) continue;
    const allowed = Math.sqrt(lim * lim + 2 * 0.9 * ((k * SEG) / MAXV));
    if (allowed < target) target = allowed;
  }
  return target;
}

// Linha: dentro da curva, lado aceso dos painéis e longe das minas
function racingLine(c) {
  const { track, mines } = race.B;
  const i0 = Math.floor(mod(c.z, track.length) / SEG);
  let sum = 0;
  for (let k = 5; k < 45; k += 3) sum += track.segments[(i0 + k) % track.N].dth;
  let x = clamp(-Math.sign(sum) * Math.min(0.5, Math.abs(sum) * 0.04) + (c.lane || 0), -0.75, 0.75);
  for (let k = 0; k < 30; k++) {
    const s = track.segments[(i0 + k) % track.N];
    if (s.fade) { const f = fadeSide(s); const m = f.miss || f.warn; if (m) { x = -m * 0.55; break; } }
  }
  for (const m of mines) {
    if (m.hidden) continue;
    const d = mod(m.seg - i0, track.N);
    if (d > 2 && d < 30 && Math.abs(m.x - x) < 0.3) x = m.x + (m.x > 0 ? -0.45 : 0.45);
  }
  return clamp(x, -0.85, 0.85);
}

// Rampa de salto logo à frente (para avisar e para o piloto automático)
function rampAhead(c) {
  const { track } = race.B;
  const i0 = Math.floor(mod(c.z, track.length) / SEG);
  for (let k = 0; k < 70; k++) if (track.segments[(i0 + k) % track.N].launch) return true;
  return false;
}

function fall(s, why) {
  if (s.fallT > 0) return;
  s.fallT = 70; s.vy = 0;
  if (s.player) { sfx('die'); flash(why, '#ff4d6d', 80); shake = 10; }
}

function respawn(s) {
  const { track } = race.B;
  let k = Math.floor(s.z / SEG);
  while (track.segments[k % track.N].gap || track.segments[k % track.N].fade || track.segments[k % track.N].ramp) k++;
  s.dist += (k * SEG - s.z); s.z = mod(s.dist, track.length);
  s.x = 0; s.vx = 0; s.h = 0; s.vy = 0; s.speed = 0.35;
  s.energy = Math.max(30, s.energy - 15);
  s.inv = 100;
}

function hit(s, amount, col) {
  if (s.inv > 0) return;
  s.energy -= amount;
  if (s.player) {
    shake = Math.max(shake, 6);
    for (let k = 0; k < 14; k++) particles.push({ x: W / 2 + R(-70, 70), y: GROUND - 30 + R(-10, 10), vx: R(-3, 3), vy: R(-3, 1), life: 24, col: col || '#ffffff' });
  }
  if (s.energy <= 0) { s.energy = 0; fall(s, 'nave destruída!'); s.energy = 50; }
}

function updatePlayer(p) {
  const { track, mines } = race.B;
  if (p.inv > 0) p.inv--;
  if (p.hitT > 0) p.hitT--;
  if (p.fallT > 0) { if (--p.fallT === 0) respawn(p); return; }
  const seg = segAt(track, p.z);
  let thr = input.held('up'), brk = input.held('down'), nitro = input.held('a') || input.held('c'), air = input.held('b');
  let steer = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
  if (race.autopilot || race.phase === 'done') {
    let target = aiTarget(p, race.phase === 'done' ? 0.6 : 1, 0.97);
    let line = racingLine(p);
    if (p.energy < 70 && segAt(track, p.z + SEG * 20).charge) line = 0.8; // passa na faixa de recarga
    const auth = STEER * GRIP * Math.max(p.speed, 0.15);
    steer = clamp(centrifugal(seg.dth, p.speed) * (seg.bank ? BANK : 1) / auth + (line - p.x) * 3, -1, 1);
    thr = p.speed < target; brk = p.speed > target + 0.05; air = false;
    nitro = race.phase !== 'done' && p.energy > 75 && Math.abs(seg.dth) < 0.3;
    if (rampAhead(p)) { thr = true; brk = false; }
  }
  if (race.phase === 'count') return;

  nitro = nitro && p.energy > 1;
  p.fire = nitro || p.boostT > 0;
  const max = 1 + (nitro ? 0.22 : 0) + (p.boostT > 0 ? 0.3 : 0);
  if (p.boostT > 0) p.boostT--;
  if (thr && p.speed < max) p.speed += (0.45 * (max + 0.05 - p.speed) + 0.04) * (nitro ? 1.6 : 1) * DT;
  else if (!thr) p.speed -= 0.12 * DT;
  if (p.speed > max) p.speed -= 0.35 * DT;
  if (brk) p.speed -= 0.9 * DT;
  if (nitro) { p.energy -= 0.35; if (t % 6 === 0) sfx('shift'); }
  if (seg.charge && p.x > 0.5) { p.energy = Math.min(100, p.energy + 0.7); if (t % 10 === 0) sfx('pit'); }
  if (seg.pad !== undefined && Math.abs(p.x - seg.pad) < 0.3 && p.h === 0) { if (p.boostT < 40) sfx('boost'); p.boostT = 55; }

  // curva (as inclinadas seguram mais) e freio aerodinâmico
  const airborne = p.h > 0;
  let auth = STEER * GRIP * Math.max(p.speed, 0.15) * (air && steer ? 1.5 : 1) * (airborne ? 0.4 : 1);
  if (air && steer) p.speed -= 0.25 * DT;
  const cent = centrifugal(seg.dth, Math.min(p.speed, 1.2)) * (seg.bank ? BANK : 1) * (airborne ? 0.3 : 1);
  p.vx += (steer * auth - cent - p.vx) * 0.35;
  p.x += p.vx;
  p.lean = steer > 0.3 ? 1 : steer < -0.3 ? -1 : 0;
  p.speed = Math.max(0, p.speed);

  // salto
  if (airborne || p.vy > 0) {
    p.vy -= GRAV; p.h += p.vy;
    if (p.h <= 0) { p.h = 0; p.vy = 0; shake = 3; sfx('thud'); }
  } else if (seg.ramp && p.speed > 0.15 && segAt(track, p.z + SEG * 3).gap) { // fim da rampa (olha à frente: a nave pula segmentos)
    p.vy = 34 * p.speed; p.h = 0.01; sfx('jump');
  }

  // chão: vão, painel apagado, beira sem muro e muro
  if (p.h === 0) {
    const f = fadeSide(seg);
    if (seg.gap) return fall(p, 'caiu no vão!');
    if ((f.miss === -1 && p.x < -0.08) || (f.miss === 1 && p.x > 0.08)) return fall(p, 'o painel sumiu!');
    if (seg.open && Math.abs(p.x) > 1.2) return fall(p, 'caiu da pista!');
  }
  if (!seg.open && !seg.gap && Math.abs(p.x) > 1.1) {
    p.x = Math.sign(p.x) * 1.09; p.vx = -p.vx * 0.4; p.speed *= 0.93;
    if (p.hitT === 0) { hit(p, 4, race.B.T.edge); sfx('bump'); p.hitT = 15; }
  }
  // minas
  for (const m of mines) {
    if (m.hidden || p.h > 120) continue;
    const d = mod(m.seg - Math.floor(p.z / SEG), track.N);
    if (d <= 1 && Math.abs(m.x - p.x) < 0.17) { m.hidden = true; m.back = race.clock + 900; boom(p, 18); }
  }
  for (const d of race.drops) {
    const dz = mod(d.z - p.z + track.length / 2, track.length) - track.length / 2;
    if (Math.abs(dz) < 220 && Math.abs(d.x - p.x) < 0.17 && p.h < 120) { d.life = 0; boom(p, 18); }
  }
  advance(p);
}

function boom(p, dmg) {
  sfx('crash');
  p.speed *= 0.6;
  hit(p, dmg, '#ff4d6d');
  flash('mina!', '#ff4d6d', 50);
  for (let k = 0; k < 24; k++) particles.push({ x: W / 2 + R(-30, 30), y: GROUND - 40, vx: R(-5, 5), vy: R(-6, 1), life: 30, col: k % 2 ? '#ffd23f' : '#ff4d6d' });
}

function updateAI(c) {
  if (race.phase === 'count') return;
  const { track } = race.B;
  const p = race.player;
  const seg = segAt(track, c.z);
  const gap = (c.dist - p.dist) / track.length;
  const rubber = gap > 0.15 ? 0.95 : gap < -0.2 ? 1.04 : 1;
  let target = c.finishT != null ? 0.6 : aiTarget(c, c.top * rubber + (c.boostT > 0 ? 0.25 : 0), c.corner * AI_CORNER);
  let lineX = racingLine(c);
  for (const o of race.cars) {
    if (o === c || o.fallT > 0) continue;
    const dz = mod(o.z0 - c.z0 + track.length / 2, track.length) - track.length / 2;
    if (Math.abs(o.x - c.x) > HALF * 2.6) continue;
    if (Math.abs(dz) < SHIP_LEN * 0.7) { c.x += Math.sign(c.x - o.x || 1) * 0.006; continue; }
    if (dz <= 0 || dz > SHIP_LEN * 3.5) continue;
    if (o.speed < c.speed + 0.02) {
      let side = c.passSide || (o.x >= c.x ? -1 : 1);
      if (Math.abs(o.x + side * HALF * 3) > 0.85) side = -side;
      c.passSide = side;
      lineX = clamp(o.x + side * HALF * 3, -0.85, 0.85);
      if (dz < SHIP_LEN * 1.5) target = Math.min(target, o.speed * 0.99);
    }
  }
  if (!race.cars.some((o) => o !== c && Math.abs(mod(o.z - c.z + track.length / 2, track.length) - track.length / 2) < SHIP_LEN * 4)) c.passSide = 0;
  const behind = mod(c.z - p.z + track.length / 2, track.length) - track.length / 2;
  if (c.block && behind > 0 && behind < SHIP_LEN * 4 && Math.random() < c.block) lineX = clamp(p.x, -0.7, 0.7);
  // o chefe solta minas quando o jogador vem atrás
  if (c.boss && --c.dropT <= 0 && behind > 0 && behind < 9000) {
    race.drops.push({ z: c.z - 200, x: c.x, life: 900, kind: 'mine' });
    c.dropT = 240 + Math.random() * 120;
  }
  if (seg.ramp || seg.gap) target = Math.max(target, 0.85);
  if (c.boostT > 0) c.boostT--;
  if (seg.pad !== undefined && Math.abs(c.x - seg.pad) < 0.3) c.boostT = 55;
  c.fire = c.boostT > 0;
  if (c.speed < target) c.speed += (0.45 * (1.05 - Math.min(c.speed, 1)) + 0.04) * DT * (c.boostT > 0 ? 1.6 : 1);
  else c.speed = Math.max(target, c.speed - 0.9 * DT);
  const dx = clamp(lineX - c.x, -0.016, 0.016);
  c.x += dx;
  c.lean = Math.abs(dx) > 0.006 ? Math.sign(dx) : 0;
  c.h = seg.gap ? Math.sin(Math.PI * seg.gapFrac) * 300 : 0;
  advance(c);
}

function advance(c) {
  const { track } = race.B;
  const before = Math.floor(c.dist / track.length);
  c.dist += c.speed * MAXV * DT;
  c.z = mod(c.dist, track.length);
  const after = Math.floor(c.dist / track.length);
  if (after > before && before >= 0) {
    const lap = race.clock - c.lapStart;
    c.lapStart = race.clock; c.last = lap;
    const isBest = c.best == null || lap < c.best;
    if (isBest) c.best = lap;
    if (race.bestLap == null || lap < race.bestLap) race.bestLap = lap;
    if (c.finishT == null && after >= LAPS) c.finishT = race.clock;
    if (c.player) {
      if (c.finishT != null) finishRace();
      else { sfx('lap'); flash(after === LAPS - 1 ? 'última volta!' : `volta ${fmt(lap)}`, isBest ? '#ffd23f' : '#ffffff'); }
    }
  }
}

function collide() {
  const { track } = race.B;
  const p = race.player;
  if (p.fallT > 0 || p.h > 150) return;
  for (const c of race.cars) {
    if (c === p) continue;
    const dz = mod(c.z - p.z + track.length / 2, track.length) - track.length / 2;
    if (Math.abs(dz) > SHIP_LEN || Math.abs(c.x - p.x) > HALF * (c.boss ? 2.4 : 1.8)) continue;
    if (dz > 0) p.speed = Math.min(p.speed, c.speed * 0.95);
    else c.speed = Math.min(c.speed, p.speed * 0.95);
    const push = Math.sign(p.x - c.x || 1) * (c.boss ? 0.06 : 0.035);
    p.x += push; c.x -= push * 0.4;
    if (p.hitT === 0) { hit(p, c.boss ? 6 : 2, c.color); sfx('bump'); p.hitT = 20; }
  }
}

function finishRace() {
  race.phase = 'done';
  race.doneT = 0;
  const pos = positions().indexOf(race.player) + 1;
  sfx(pos <= 3 ? 'win' : 'over');
  flash(pos === 1 ? 'vitória!' : `chegada: ${ord(pos)} lugar`, pos <= 3 ? '#ffd23f' : '#ffffff', 999);
}

function endRace() {
  const { track } = race.B;
  results = positions().map((c) => {
    if (c.finishT == null) c.finishT = race.clock + (LAPS * track.length - c.dist) / Math.max(0.3, c.speed) / MAXV * 60;
    return c;
  }).sort((a, b) => a.finishT - b.finishT);
  const p = race.player, pos = results.indexOf(p) + 1, i = race.idx;
  const score = (7 - pos) * 150 + Math.round(p.energy);
  const boss = results.find((c) => c.boss);
  outcome = { pos, score, newBest: score > (prog.best[i] || 0), unlocked: false, newLap: false, beatBoss: boss ? results.indexOf(p) < results.indexOf(boss) : null };
  if (outcome.newBest) prog.best[i] = score;
  prog.lap = { ...prog.lap };
  if (p.best != null && (prog.lap[i] == null || p.best < prog.lap[i])) { prog.lap[i] = p.best; outcome.newLap = true; }
  if (pos <= 3) {
    if (i + 2 > prog.unlocked && i + 1 < TRACKS.length) outcome.unlocked = true;
    prog.unlocked = Math.max(prog.unlocked, Math.min(TRACKS.length, i + 2));
    if (i === TRACKS.length - 1) prog.done = true;
  }
  session.set(prog);
  stopMusic(); engine.silence();
  msgT = 0;
  if (pos > 3) setMode('over');
  else { setMode(i === TRACKS.length - 1 ? 'victory' : 'win'); playMusic(SONGS.win); }
}

function updateRace() {
  const p = race.player;
  if (input.pressed('back')) { pauseSel = 0; sfx('pause'); stopMusic(); engine.silence(); setMode('pause'); return; }
  if (input.pressed('start') && location.search.includes('debug')) race.autopilot = !race.autopilot;
  if (race.phase === 'count') {
    race.count--;
    if (race.count % 50 === 0 && race.count > 0 && race.count <= 150) sfx('light');
    if (race.count <= 0) { race.phase = 'go'; sfx('lightGo'); flash('já!', '#4ade80', 50); playMusic(SONGS[race.B.T.song]); }
  } else race.clock++;
  if (race.phase === 'done' && ++race.doneT > 150) return endRace();

  for (const c of race.cars) c.z0 = c.z;
  updatePlayer(p);
  for (const c of race.cars) if (c.ai) updateAI(c);
  if (race.phase !== 'count') collide();
  race.drops = race.drops.filter((d) => --d.life > 0);
  for (const m of race.B.mines) if (m.hidden && race.clock > m.back) m.hidden = false;
  for (const m of race.B.mines) m.img = race.B.K.mine[(t >> 4) & 1];

  const seg = segAt(race.B.track, p.z);
  race.bgX = mod(race.bgX - seg.curve * p.speed * 2, 1280);
  const bankTo = seg.bank ? clamp(-seg.curve * 0.035, -0.18, 0.18) : 0;
  race.bank += (bankTo - race.bank) * 0.06;
  const vol = p.fallT > 0 ? 0 : 0.045 + (p.fire ? 0.025 : 0);
  engine.set(90 + Math.min(p.speed, 1.3) * 260 + (p.fire ? 60 : 0), vol);
}

// ---------- Fluxo ----------
const flow = createProfileFlow({
  gameId: ID, slots: 3, levels: TRACKS.length, title: 'NEON RUSH', colors: COLORS,
  onDone(s) { session = s; prog = s.get(); sel = Math.min(prog.unlocked, TRACKS.length) - 1; setMode('select'); playMusic(SONGS.menu); },
  onExit() { stopMusic(); location.href = '../../portal/index.html'; },
});

function toSelect() {
  stopMusic(); engine.silence(); msgT = 0;
  if (race) sel = clamp(race.idx + (mode === 'win' ? 1 : 0), 0, prog.unlocked - 1);
  race = null;
  setMode('select');
  playMusic(SONGS.menu);
}

function updatePause() {
  pauseSel = navigate(pauseSel, PAUSE_ITEMS.length);
  const resume = () => { sfx('confirm'); setMode('race'); if (race.phase !== 'count') playMusic(SONGS[race.B.T.song]); };
  if (input.pressed('back')) return resume();
  if (!input.confirm()) return;
  if (pauseSel === 0) resume();
  else if (pauseSel === 1) { sfx('confirm'); startRace(race.idx); }
  else if (pauseSel === 2) { sfx('back'); toSelect(); }
  else { stopMusic(); engine.silence(); location.href = '../../portal/index.html'; }
}

function update() {
  t++; modeT++;
  if (shake > 0) shake--;
  if (msgT > 0) msgT--;
  particles = particles.filter((q) => { q.x += q.vx; q.y += q.vy; q.vy += 0.15; return --q.life > 0; });
  switch (mode) {
    case 'profile': flow.update(); break;
    case 'select':
      sel = navigate(sel, TRACKS.length);
      if (input.confirm()) { if (sel < prog.unlocked) { sfx('confirm'); startRace(sel); } else sfx('locked'); }
      else if (input.pressed('back')) { sfx('back'); stopMusic(); flow.reset(); setMode('profile'); }
      break;
    case 'ready':
      if (modeT > 20 && input.confirm()) { sfx('confirm'); setMode('race'); }
      else if (modeT > 10 && input.pressed('back')) { sfx('back'); toSelect(); }
      break;
    case 'race': updateRace(); break;
    case 'pause': updatePause(); break;
    case 'over':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); startRace(race.idx); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'win':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); startRace(race.idx + 1); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'victory':
      if (modeT > 60 && (input.confirm() || input.pressed('back'))) toSelect();
      break;
  }
}

// ---------- Desenho ----------
function drawShipAt(c, car, x, y, ppu, clip) {
  if (car.kind === 'mine') {
    const w = 300 * ppu;
    blit(c, race.B.K.mine[(t >> 4) & 1], x - w / 2, y - 40 * ppu, w, w, clip);
    return;
  }
  if (car.fallT > 0) return;
  const w = SHIP_WORLD * (car.boss ? 1.35 : 1) * ppu;
  if (w < 2) return;
  const bob = Math.sin((t + car.code.length * 20) / 9) * 12;
  blit(c, car.imgs[car.lean + 1][car.fire ? 1 : ((t >> 2) & 1) * 0], x - w / 2, y - (HOVER + bob + car.h) * ppu, w, (w * 28) / 80, clip);
}

function drawWorld() {
  const { B } = race, p = race.player;
  const g = sctx;
  g.drawImage(B.sky, 0, 0, W, HORIZON + 30);
  const fx = Math.round(race.bgX * 0.4), nx = Math.round(race.bgX);
  for (const [img, ox, base] of [[B.bg.far, fx, HORIZON + 2], [B.bg.near, nx, HORIZON + 4]]) {
    const x = -mod(ox, img.width);
    g.drawImage(img, x, base - img.height); g.drawImage(img, x + img.width, base - img.height);
  }
  g.fillStyle = B.T.voidC; g.fillRect(0, HORIZON + 4, W, H);
  road.render(B.track, {
    z: p.z, x: p.x, row: B.row, lift: p.h * 0.55,
    cars: [...race.cars.filter((c) => !c.player), ...race.drops], drawCar: drawShipAt,
  });
  // cena girada nas curvas inclinadas
  ctx.save();
  if (shake) ctx.translate(Math.round(R(-2, 2)), Math.round(R(-2, 2)));
  if (Math.abs(race.bank) > 0.003) {
    ctx.translate(W / 2, GROUND - 40);
    ctx.rotate(race.bank);
    const k = 1 + Math.abs(race.bank) * 0.9;
    ctx.scale(k, k);
    ctx.drawImage(scene, -W / 2, -(GROUND - 40));
  } else ctx.drawImage(scene, 0, 0);
  ctx.restore();
  // nave do jogador
  if (p.fallT > 0) {
    const f = 1 - p.fallT / 70;
    ctx.globalAlpha = 1 - f;
    ctx.drawImage(p.imgs[1][0], W / 2 - (SHIP_PX * (1 - f * 0.6)) / 2, GROUND - 56 + f * 90, SHIP_PX * (1 - f * 0.6), 56 * (1 - f * 0.6));
    ctx.globalAlpha = 1;
  } else if (!(p.inv > 0 && (t >> 2) & 1)) {
    const bob = Math.round(Math.sin(t / 9) * 2);
    ctx.drawImage(p.imgs[clamp(p.lean, -1, 1) + 1][p.fire || (t >> 2) & 1 ? 1 : 0], W / 2 - SHIP_PX / 2, GROUND - 56 - bob - p.h * 0.12, SHIP_PX, 56);
  }
  for (const q of particles) { ctx.globalAlpha = Math.min(1, q.life / 20); rect(ctx, q.x - 2, q.y - 2, 4, 4, q.col); }
  ctx.globalAlpha = 1;
}

function drawHud() {
  const p = race.player, { T, track, mp } = race.B;
  const pos = positions().indexOf(p) + 1;
  const lap = clamp(Math.floor(p.dist / track.length) + 1, 1, LAPS);
  const panel = (x, y, w, h) => { ctx.globalAlpha = 0.55; rect(ctx, x, y, w, h, '#000000'); ctx.globalAlpha = 1; box(ctx, x, y, w, h, null, shade(T.accent, -0.3)); };
  panel(6, 6, 148, 44);
  text(ctx, 'volta', 14, 12, '#9ca3af'); stext(ctx, `${lap}/${LAPS}`, 14, 24, '#ffffff', 2);
  text(ctx, 'posição', 84, 12, '#9ca3af'); stext(ctx, `${pos}/${race.cars.length}`, 84, 24, pos <= 3 ? '#ffd23f' : '#ffffff', 2);
  panel(W - 160, 6, 154, 44);
  text(ctx, 'tempo', W - 152, 12, '#9ca3af'); text(ctx, fmt(race.phase === 'count' ? 0 : race.clock - p.lapStart), W - 14, 12, '#ffffff', 1, 'right');
  text(ctx, 'última', W - 152, 24, '#9ca3af'); text(ctx, fmt(p.last), W - 14, 24, '#ffffff', 1, 'right');
  text(ctx, 'melhor', W - 152, 36, '#9ca3af'); text(ctx, fmt(p.best), W - 14, 36, '#ffd23f', 1, 'right');
  // minimapa
  const mx = 8, my = H - 92;
  ctx.globalAlpha = 0.55; rect(ctx, mx - 2, my - 2, 114, 86, '#000000'); ctx.globalAlpha = 1;
  ctx.drawImage(race.B.minimap, mx, my);
  for (const c of race.cars) {
    const q = mp[Math.floor(c.z / SEG) % track.N];
    if (c.player && (t >> 3) & 1) rect(ctx, mx + q.x - 2, my + q.y - 2, 5, 5, '#ffffff');
    rect(ctx, mx + q.x - 1, my + q.y - 1, 3, 3, c.color);
  }
  // velocidade e energia
  const sx = W - 140, sy = H - 70;
  panel(sx, sy, 132, 64);
  stext(ctx, String(Math.round(p.speed * KMH)), sx + 86, sy + 8, p.fire ? '#ffd23f' : '#ffffff', 2, 'right');
  text(ctx, 'km/h', sx + 92, sy + 15, '#9ca3af');
  text(ctx, 'energia', sx + 8, sy + 32, '#9ca3af');
  const e = p.energy / 100, ec = e > 0.5 ? '#33d6ff' : e > 0.25 ? '#ffd23f' : (t >> 3) & 1 ? '#ff4d6d' : '#7a1e2a';
  rect(ctx, sx + 8, sy + 44, 116, 10, '#15151f');
  rect(ctx, sx + 8, sy + 44, Math.round(116 * e), 10, ec);
  rect(ctx, sx + 8, sy + 44, Math.round(116 * e), 2, '#ffffff66');
  if (e < 0.3 && (t >> 4) & 1) text(ctx, 'recarga na reta', sx + 66, sy + 32, '#ff3ea5', 1, 'left');
  if (p.boostT > 0) stext(ctx, 'turbo!', W / 2, 60, '#ffd23f', 2, 'center');
  else if (race.phase === 'go' && rampAhead(p) && p.speed < 0.72 && (t >> 3) & 1) stext(ctx, 'salto: acelere!', W / 2, 60, '#ff4d6d', 2, 'center');
  if (race.phase === 'count') {
    const n = Math.ceil(race.count / 50);
    if (n <= 3) stext(ctx, String(n), W / 2, 90, T.accent, 6, 'center');
  }
  if (msgT > 0 && msg) stext(ctx, msg, W / 2, 104, msgCol, 2, 'center');
  if (race.autopilot) text(ctx, 'piloto automático', W / 2, 92, '#33d6ff', 1, 'center');
}

function drawReady() {
  const { T } = race.B;
  ctx.globalAlpha = 0.85; rect(ctx, 0, 60, W, 180, '#000000'); ctx.globalAlpha = 1;
  stext(ctx, `pista ${race.idx + 1}`, W / 2, 72, T.accent, 2, 'center');
  stext(ctx, T.name, W / 2, 94, '#ffffff', 4, 'center');
  text(ctx, `novidade: ${T.novelty}`, W / 2, 136, T.accent, 1, 'center');
  text(ctx, `${LAPS} voltas - termine entre os 3 primeiros para liberar a próxima`, W / 2, 152, '#9ca3af', 1, 'center');
  text(ctx, 'cima acelera   baixo freia   esq/dir vira   z/espaço nitro   x freio de ar', W / 2, 176, '#ffffff', 1, 'center');
  text(ctx, 'a energia é escudo e nitro. recarregue na faixa rosa da reta.', W / 2, 190, '#9ca3af', 1, 'center');
  if ((t >> 4) & 1) text(ctx, 'enter para largar', W / 2, 214, T.accent, 1, 'center');
}

function drawResults() {
  const { T } = race.B;
  const head = mode === 'over' ? ['fora do pódio', '#ff4d6d'] : mode === 'victory' ? ['campeão do neon!', '#ffd23f'] : ['pódio!', '#ffd23f'];
  L.box(ctx, 70, 22, 180, 140, '#05050ce8', T.accent);
  L.stext(ctx, head[0], 160, 28, head[1], 2, 'center');
  results.forEach((c, k) => {
    const y = 44 + k * 11, me = c.player;
    L.text(ctx, ord(k + 1), 80, y, k < 3 ? '#ffd23f' : '#9ca3af');
    L.rect(ctx, 92, y, 5, 5, c.color);
    L.text(ctx, me ? session.profile.name : c.name, 101, y, me ? '#ffd23f' : '#ffffff');
    L.text(ctx, fmt(c.finishT), 240, y, '#9ca3af', 1, 'right');
  });
  const extra = [
    outcome.newBest ? `novo recorde: ${outcome.score} pontos` : `pontos ${outcome.score}`,
    outcome.newLap ? 'melhor volta da pista!' : '',
    outcome.unlocked ? 'nova pista liberada!' : '',
    outcome.beatBoss === true ? 'você venceu o vórtex!' : outcome.beatBoss === false ? 'o vórtex chegou na frente' : '',
  ].filter(Boolean);
  extra.forEach((s, k) => L.text(ctx, s, 160, 114 + k * 9, k ? '#ffd23f' : '#ffffff', 1, 'center'));
  const hint = mode === 'over' ? 'enter de novo   esc pistas' : mode === 'win' ? 'enter próxima pista   esc pistas' : 'enter voltar';
  L.text(ctx, hint, 160, 152, '#6b7280', 1, 'center');
}

function draw() {
  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'NEON RUSH', colors: COLORS,
      levels: TRACKS.map((tr) => ({ name: tr.name, desc: tr.desc, accent: tr.accent, swatch: tr.swatch })),
      sel, progress: prog, t, player: session.label,
    });
    const lap = prog.lap?.[sel];
    if (lap != null && sel < prog.unlocked) L.text(ctx, `melhor volta ${fmt(lap)}`, 160, 160, '#9ca3af', 1, 'center');
  } else {
    drawWorld();
    drawHud();
    if (mode === 'ready') drawReady();
    else if (mode === 'pause') pauseDialog(ctx, pauseSel, race.B.T.accent);
    else if (['over', 'win', 'victory'].includes(mode)) drawResults();
  }
  if (isMuted()) L.text(ctx, 'mudo', 160, ['race', 'pause', 'ready'].includes(mode) ? 168 : 4, '#ff4d6d', 1, 'center');
}

// Depuração: abra com ?debug (Enter na corrida liga o piloto automático)
if (location.search.includes('debug')) {
  window.nr = {
    get state() { return { mode, race, prog, results, outcome }; },
    get track() { return race?.B.track; },
    start(i = 0) { startRace(i); setMode('race'); },
    skipCount() { race.count = 1; },
    autopilot(on = true) { race.autopilot = on; },
    teleport(seg, x = 0) { const p = race.player, L0 = race.B.track.length; p.dist = Math.floor(p.dist / L0) * L0 + seg * SEG; p.z = mod(p.dist, L0); p.x = x; },
    unlock() { prog.unlocked = TRACKS.length; },
    sim(n) { for (let k = 0; k < n; k++) { input.update(); update(); } return mode; },
  };
}

run(update, draw);
