// Formula Pixel: fórmula 1 retrô, pseudo-3D com câmera baixa e retrovisor.
// 5 circuitos com o traçado de pistas reais, todos liberados. Corrida única ou campeonato.
// Em 640x360; menus usam `lo` (coordenadas de 320x180), como ui.js e profiles.js.
import { createScreen, rect, box, text, stext, shade, textWidth, lo as L } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted, createEngine } from '../../engine/audio.js';
import { dialog, navigate, wavyTitle } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { SEG, mod, buildTrack, createRoad, segAt, centrifugal, cornerLimit, STEER, blit, span, makeCanvas } from '../../engine/road.js';
import { TRACKS, SONGS, RIVALS, POINTS } from './tracks.js';
import { LIVERIES, RIVAL_LIVERIES, carImages, carFront, sceneryKit, backdrop } from './art.js';

const ID = 'formula-pixel';
const { ctx, w: W, h: H } = createScreen(640, 360);
const HORIZON = 150, GROUND = 352, ROADW = 2200;
const road = createRoad(ctx, { W, H, horizon: HORIZON, groundY: GROUND, camH: 640, road: ROADW, draw: 230, fov: 100 });
const COLORS = ['#e8202a', '#f4f4f4', '#ffd23f', '#1f9d55', '#2463c9', '#ff7a1a'];
const MAXV = SEG * 60; // velocidade máxima: um segmento por quadro
const KMH = 330;
const DT = 1 / 60;
const PLAYER_PX = 200; // largura do carro do jogador na tela (arte 100x40 em 2x)
const CAR_WORLD = PLAYER_PX / ((road.depth / road.playerZ) * road.F);
const HALF = CAR_WORLD / ROADW / 2; // meia largura do carro, em meias pistas
const CAR_LEN = 760;
const GEARS = [0.26, 0.42, 0.57, 0.71, 0.85, 1.0]; // velocidade máxima de cada marcha
const GEAR_ACC = [0.34, 0.25, 0.19, 0.15, 0.12, 0.09]; // aceleração (fração por segundo)
const BRAKE = 0.95, COAST = 0.1, WEAR = 0.0032;
const PIT_LIMIT = 0.24, PIT_STOP = 150;
const LAP_OPTIONS = [3, 5];
const AI_CORNER = 0.93; // dificuldade: quanto os rivais arriscam nas curvas
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (a, b) => a + Math.random() * (b - a);
const ord = (n) => `${n}º`;
const fmt = (f) => {
  if (f == null) return '-:--.--';
  const s = f / 60, m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(2)}`;
};

// ---------- Estado ----------
let mode = 'profile'; // profile | menu | intro | race | pause | results | standings | final
let session = null, prog = null;
let t = 0, modeT = 0, shake = 0;
let menuSel = 5, opt = { champ: 0, track: 0, livery: 0, manual: 0, laps: 0 };
let cup = null; // campeonato em andamento: { race, points: {code: n}, laps, manual, livery }
let pauseSel = 0;
let race = null; // corrida atual
let results = [], standings = [], newRecords = [];
let msg = '', msgT = 0, msgCol = '#ffffff';
let particles = [];
const engine = createEngine();
const kit = sceneryKit();
const playerImgs = LIVERIES.map(carImages);
const rivalPool = [...LIVERIES, ...RIVAL_LIVERIES];
const imgCache = new Map();
const imgsFor = (l) => { if (!imgCache.has(l.id)) imgCache.set(l.id, { rear: carImages(l), front: carFront(l) }); return imgCache.get(l.id); };

const setMode = (m) => { mode = m; modeT = 0; };
const flash = (s, col = '#ffffff', time = 120) => { msg = s; msgCol = col; msgT = time; };

// ---------- Pistas (montadas uma vez, com cenário) ----------
const built = [];
function getTrack(i) {
  if (built[i]) return built[i];
  const T = TRACKS[i];
  const track = buildTrack(T.ops);
  const { segments, N } = track;
  let seed = i * 7919 + 13;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const add = (k, sp) => segments[mod(k, N)].sprites.push(sp);

  // marcas da reta dos boxes
  for (const s of segments) {
    s.pit = s.i >= N - 100 || s.i < 50;
    s.box = s.i >= N - 16 && s.i < N - 3;
  }
  // início de cada trecho e o nome da próxima curva
  const opStart = [];
  segments.forEach((s) => { if (opStart[s.op] === undefined) opStart[s.op] = s.i; });
  let next = null;
  for (let k = 2 * N - 1; k >= 0; k--) {
    const s = segments[k % N];
    if (opStart[s.op] === s.i && s.name) next = { name: s.name, at: k };
    if (k < N) s.ahead = next && next.at - k < 90 ? { name: next.name, d: next.at - k } : null;
  }

  // pórtico da largada e arquibancadas / boxes na reta
  add(0, { img: kit.gantry, x: 0, w: ROADW * 2.5, align: -0.5 });
  for (let k = -100; k < 50; k += 9) {
    add(k, { img: pick(kit.stand), x: -(T.wall + 0.25), w: 4800 });
    if (k > -95 && k < 45) add(k + 4, { img: kit.building[(k + 200) % 8], x: 1.95, w: 3000 });
  }

  // túnel: boca, lâmpadas e saída
  const tunnel = segments.filter((s) => s.tunnel);
  if (tunnel.length) {
    const a = tunnel[0].i, b = tunnel[tunnel.length - 1].i + 1;
    add(a, { img: kit.portal, x: 0, w: (ROADW * 2.25) / 0.58, align: -0.5 });
    for (let k = a + 2; k < b; k += 4) {
      add(k, { img: kit.tunnelLamp, x: -0.5, y: 1950, w: 520, align: -0.5 });
      add(k, { img: kit.tunnelLamp, x: 0.5, y: 1950, w: 520, align: -0.5 });
    }
    for (let k = a + 1; k < b; k += 2) {
      add(k, { img: kit.tunnelWall, x: -1.14, w: 700 });
      add(k, { img: kit.tunnelWall, x: 1.14, w: 700 });
    }
    add(b, { img: kit.exit, x: 0, w: (ROADW * 2.25 * 400) / 116, align: -0.5 });
  }
  // ponte nos cruzamentos (fora do túnel)
  for (const [low] of track.crossings) if (!segments[low].tunnel) add(low, { img: kit.bridge, x: 0, w: ROADW * 3.2, align: -0.5 });

  // curvas fortes: placas de distância, propaganda e pneus no lado de fora
  T.ops.forEach((op, k) => {
    if (!op.t || Math.abs(op.t) < 55 || op.r > 70) return;
    const s0 = opStart[k], out = op.t > 0 ? -1 : 1, x = out * (T.wall + 0.12);
    if (!T.street) [[15, 0], [30, 1], [45, 2]].forEach(([d, n]) => add(s0 - d, { img: kit.marker[n], x: out * 1.3, w: 420 }));
    add(s0 - 62, { img: pick(kit.board), x: out * (T.wall + 0.2), w: 2600 });
    if (!T.street) for (let d = 0; d < 24; d += 3) add(s0 + d, { img: kit.tyres, x, w: 760 });
  });

  // beira da pista
  const harbour = T.id === 'monaco' ? [opStart[20], opStart[29] ?? N] : null;
  for (let k = 50; k < N - 100; k++) {
    const s = segments[k];
    if (s.tunnel) continue;
    if (T.street) {
      if (k % 2 === 0) { add(k, { img: kit.armco, x: -T.wall, w: 650 }); add(k, { img: kit.armco, x: T.wall, w: 650 }); }
      const inHarbour = harbour && k >= harbour[0] && k < harbour[1];
      if (k % 7 === 0) add(k, { img: pick(kit.building), x: T.wall + 0.2, w: 3200 });
      if (k % 7 === 3) {
        if (inHarbour) add(k, { img: pick(kit.yacht), x: -(T.wall + 0.6 + rnd()), w: 3200 });
        else add(k, { img: pick(kit.building), x: -(T.wall + 0.2), w: 3200 });
      }
      if (k % 11 === 5) add(k, { img: kit.palm[0], x: (rnd() < 0.5 ? -1 : 1) * (T.wall + 0.15), w: 1000 });
    } else if (k % 6 === 0 || rnd() < 0.08) {
      const kind = pick(T.scenery), side = rnd() < 0.5 ? -1 : 1;
      const w = { tree: 1400, pine: 1000, palm: 1100, bush: 800, lamp: 480 }[kind];
      add(k, { img: pick(kit[kind]), x: side * (T.wall + 0.3 + rnd() * 2.2), w });
    }
    if (!T.street && k % 140 === 70) add(k, { img: pick(kit.board), x: (rnd() < 0.5 ? -1 : 1) * (T.wall + 0.25), w: 2600 });
  }
  if (T.id === 'suzuka') add(Math.round(N * 0.06), { img: kit.ferris, x: -7, w: 9000 });

  // minimapa
  const xs = track.map.map((p) => p.x), ys = track.map.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), sc = Math.min(104 / (Math.max(...xs) - x0), 76 / (Math.max(...ys) - y0));
  const mw = (Math.max(...xs) - x0) * sc, mh = (Math.max(...ys) - y0) * sc;
  const mp = track.map.map((p) => ({ x: Math.round(3 + (p.x - x0) * sc + (104 - mw) / 2), y: Math.round(3 + (p.y - y0) * sc + (76 - mh) / 2) }));
  const minimap = makeCanvas(110, 82, (g) => {
    g.fillStyle = '#000000'; mp.forEach((p) => g.fillRect(p.x - 1, p.y - 1, 3, 3));
    g.fillStyle = '#e9ecef'; mp.forEach((p) => g.fillRect(p.x, p.y, 1, 1));
    g.fillStyle = '#ffd23f'; g.fillRect(mp[0].x - 1, mp[0].y - 1, 3, 3);
  });

  built[i] = { T, track, row: makeRow(T), bg: backdrop(T.bg), minimap, mp, sky: skyBands(T.sky) };
  return built[i];
}

function skyBands([top, bottom]) {
  return makeCanvas(1, HORIZON + 40, (g, w, h) => {
    const n = 10;
    for (let k = 0; k < n; k++) {
      const a = parseInt(top.slice(1), 16), b = parseInt(bottom.slice(1), 16), f = k / (n - 1);
      const c = [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - f) + ((b >> s) & 255) * f));
      g.fillStyle = `rgb(${c})`;
      g.fillRect(0, Math.floor((k * h) / n), 1, Math.ceil(h / n));
    }
  });
}

// Desenho de uma linha do chão
function makeRow(T) {
  const [g1, g2] = T.grass, [r1, r2] = T.road, [k1, k2] = T.rumble;
  return (c, y, cx, w, seg) => {
    const band = ((seg.i / 3) | 0) & 1;
    if (seg.tunnel) {
      c.fillStyle = band ? '#3b3530' : '#35302b'; c.fillRect(0, y, W, 1);
      span(c, cx - w * 1.12, cx + w * 1.12, y, '#1f1f22');
      span(c, cx - w, cx + w, y, band ? '#2e3036' : '#2a2c31');
      span(c, cx - w * 0.5, cx - w * 0.5 + w * 0.02 + 1, y, band ? '#6b6b40' : '#2a2c31');
      return;
    }
    c.fillStyle = band ? g1 : g2; c.fillRect(0, y, W, 1);
    if (Math.abs(seg.dth) > 1.4) { // área de escape no lado de fora da curva
      if (seg.dth > 0) span(c, cx - w * 1.95, cx - w, y, T.runoff);
      else span(c, cx + w, cx + w * 1.95, y, T.runoff);
    }
    if (seg.pit) {
      span(c, cx + w * 1.12, cx + w * 1.85, y, r2);
      span(c, cx + w * 1.1, cx + w * 1.12 + 1, y, '#f8f9fa');
      if (seg.box) span(c, cx + w * 1.5, cx + w * 1.52 + 1, y, '#ffd23f');
    }
    const rw = w * 0.1;
    span(c, cx - w - rw, cx - w, y, band ? k1 : k2);
    span(c, cx + w, cx + w + rw, y, band ? k1 : k2);
    span(c, cx - w, cx + w, y, band ? r1 : r2);
    const lw = w * 0.018 + 0.6;
    span(c, cx - w * 0.96, cx - w * 0.96 + lw, y, '#e9ecef');
    span(c, cx + w * 0.96 - lw, cx + w * 0.96, y, '#e9ecef');
    if (seg.i === 0) { // linha de chegada quadriculada
      const n = 16, sw = (w * 2) / n, par = (y >> 1) & 1;
      for (let k = 0; k < n; k++) if ((k + par) & 1) span(c, cx - w + k * sw, cx - w + (k + 1) * sw, y, '#f8f9fa');
      else span(c, cx - w + k * sw, cx - w + (k + 1) * sw, y, '#212529');
    }
  };
}

// ---------- Corrida ----------
function makeCar(base) {
  return { z: 0, dist: 0, x: 0, vx: 0, speed: 0, gear: 0, shiftT: 0, tyre: 1, lean: 0, brake: false,
    lapStart: 0, best: null, last: null, laps: 0, finishT: null, pitT: 0, pitted: false, bumpT: 0, slide: 0, ...base };
}

function startRace(trackIdx) {
  const B = getTrack(trackIdx);
  const lv = LIVERIES[opt.livery];
  const others = rivalPool.filter((l) => l.id !== lv.id);
  const cars = RIVALS.map((r, k) => makeCar({ ...r, brakeF: r.brake, brake: false, livery: others[k % others.length], ai: true, lane: R(-0.25, 0.25), skill: 1 }));
  const player = makeCar({ name: session.profile.name, code: 'VOCÊ', livery: lv, player: true, style: '' });
  // grid: jogador larga em 5º; rivais embaralhados
  const order = cars.sort(() => Math.random() - 0.5);
  order.splice(4, 0, player);
  order.forEach((c, k) => {
    c.dist = -(k * CAR_LEN * 1.5 + 400);
    c.z = mod(c.dist, B.track.length);
    c.x = k % 2 ? 0.42 : -0.42;
    c.grid = k + 1;
  });
  race = {
    idx: trackIdx, B, cars: order, player, laps: cup ? cup.laps : LAP_OPTIONS[opt.laps], manual: cup ? cup.manual : !!opt.manual,
    phase: 'lights', lightT: 0, lights: 0, goAt: 5 * 48 + Math.round(R(30, 90)), clock: 0,
    bgX: 0, bestLap: null, autopilot: false, doneT: 0,
  };
  particles = [];
  stopMusic();
  setMode('intro');
}

function positions() {
  return [...race.cars].sort((a, b) => {
    if (a.finishT != null && b.finishT != null) return a.finishT - b.finishT;
    if (a.finishT != null) return -1;
    if (b.finishT != null) return 1;
    return b.dist - a.dist;
  });
}

// Velocidade e marcha (o jogador); devolve a rotação de 0 a 1
function drivetrain(p, throttle, brake) {
  const top = GEARS[p.gear], rpm = p.speed / top;
  if (p.shiftT > 0) p.shiftT--;
  if (throttle && p.shiftT === 0 && p.pitT === 0) {
    const torque = rpm < 0.55 ? 0.5 + rpm * 0.9 : rpm < 1 ? 1 : 0;
    p.speed += GEAR_ACC[p.gear] * torque * (1 - p.speed * p.speed * 0.25) * DT;
  } else if (!brake) p.speed -= (COAST + p.speed * 0.06) * DT;
  if (brake) p.speed -= BRAKE * DT;
  if (p.speed > top) p.speed = Math.max(top, p.speed - (rpm > 1.04 ? 0.6 : 0.2) * DT); // limitador / freio-motor
  p.speed = Math.max(0, p.speed);
  if (!race.manual || p.ai || race.autopilot) {
    if (rpm > 0.97 && throttle && p.gear < 5) { p.gear++; p.shiftT = 8; if (p.player) sfx('shift'); }
    else if (p.gear > 0 && p.speed < GEARS[p.gear - 1] * 0.82) p.gear--;
  } else {
    if (input.pressed('a') && p.gear < 5) { p.gear++; p.shiftT = 3; sfx('shift'); }
    if (input.pressed('b') && p.gear > 0) { p.gear--; sfx('shift'); }
  }
  return clamp(p.speed / GEARS[p.gear], 0, 1.05);
}

function updatePlayer(p) {
  const { track, T } = race.B;
  const seg = segAt(track, p.z);
  const going = race.phase !== 'lights';
  let throttle = input.held('up') || input.held('c'), brake = input.held('down');
  let steer = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
  if (race.autopilot || race.phase === 'done') {
    const ctl = aiControl(p, race.phase === 'done' ? 0.55 : 0.97);
    throttle = ctl.throttle; brake = ctl.brake; steer = ctl.steer;
  }
  if (!going) { p.rpm = throttle ? Math.min(1, (p.rpm || 0) + 0.05) : Math.max(0, (p.rpm || 0) - 0.03); return; }

  // boxes: limite de velocidade e troca de pneus
  const inPit = seg.pit && p.x > 1.08;
  if (p.pitT > 0) {
    p.speed = 0;
    if (--p.pitT === 0) { p.tyre = 1; p.pitted = true; flash('pneus novos!', '#4ade80'); sfx('confirm'); }
    else if (p.pitT % 12 === 0) sfx('pit');
  } else if (inPit && seg.box && !p.pitted && p.tyre < 0.97) {
    p.pitT = PIT_STOP; p.speed = 0; flash('box: trocando pneus', '#ffd23f', PIT_STOP);
  }
  if (!seg.pit) p.pitted = false;
  if (inPit && p.speed > PIT_LIMIT) { brake = true; p.speed = Math.max(PIT_LIMIT, p.speed - 1.2 * DT); }

  p.rpm = drivetrain(p, throttle, brake);
  p.brake = brake;

  // curva, volante e derrapagem
  const pct = p.speed;
  const grip = (0.62 + 0.38 * p.tyre) * (Math.abs(p.x) > 1 && !inPit ? 0.75 : 1);
  const auth = STEER * grip * Math.max(pct, 0.12);
  const cent = centrifugal(seg.dth, pct);
  p.vx += (steer * auth - cent - p.vx) * 0.3;
  p.x += p.vx;
  p.slide = Math.max(0, Math.abs(cent) - auth * 0.92) / STEER;
  if (p.slide > 0.02 && pct > 0.3) {
    p.speed -= p.slide * 0.35 * DT;
    if (t % 5 === 0) sfx('screech');
    if (t % 2 === 0) smoke(p, '#d8dce0');
  }
  p.tyre = Math.max(0, p.tyre - (pct * WEAR + p.slide * 0.012) * DT);
  p.lean = steer > 0.3 ? 1 : steer < -0.3 ? -1 : 0;

  // fora da pista e muro
  const wall = seg.tunnel ? 1.1 : inPit || (seg.pit && p.x > 0) ? 1.85 : T.wall;
  if (Math.abs(p.x) > 1 + HALF * 0.4 && !inPit) {
    if (p.speed > 0.32) p.speed -= 0.75 * DT;
    if (t % 3 === 0) smoke(p, T.street ? '#adb5bd' : '#8a6a3e');
    shake = Math.max(shake, 2);
  }
  if (Math.abs(p.x) > wall) {
    p.x = Math.sign(p.x) * (wall - 0.02);
    p.vx = -p.vx * 0.3;
    if (p.speed > 0.1) { sfx('crash'); shake = 12; flash('batida!', '#ff4d6d', 50); }
    p.speed *= 0.5;
  }
  advance(p);
}

// Controle do computador (e do piloto automático): mira a velocidade-limite das curvas à frente
function aiControl(c, topF) {
  const { track } = race.B;
  const target = aiTarget(c, topF);
  const seg = segAt(track, c.z);
  let lineX = racingLine(c);
  const auth = STEER * (0.62 + 0.38 * c.tyre) * Math.max(c.speed, 0.12);
  const steer = centrifugal(seg.dth, c.speed) / auth + (lineX - c.x) * 3;
  return { throttle: c.speed < target - 0.005, brake: c.speed > target + 0.03, steer: clamp(steer, -1, 1) };
}

function aiTarget(c, topF) {
  const { track } = race.B;
  const i0 = Math.floor(mod(c.z, track.length) / SEG);
  const tyreF = 0.9 + 0.1 * c.tyre;
  let target = topF;
  for (let k = 0; k < 110; k += 2) {
    const s = track.segments[(i0 + k) % track.N];
    const lim = cornerLimit(s.dth) * (c.ai ? c.corner * AI_CORNER : 0.97) * tyreF;
    if (lim >= target) continue;
    const d = (k * SEG) / MAXV; // em "velocidades máximas x segundo"
    const allowed = Math.sqrt(lim * lim + 2 * BRAKE * 0.8 * (c.brakeF ?? 1) * d);
    if (allowed < target) target = allowed;
  }
  return target;
}

function racingLine(c) {
  const { track } = race.B;
  const i0 = Math.floor(mod(c.z, track.length) / SEG);
  let sum = 0;
  for (let k = 5; k < 45; k += 3) sum += track.segments[(i0 + k) % track.N].dth;
  return clamp(-Math.sign(sum) * Math.min(0.55, Math.abs(sum) * 0.04) + (c.lane || 0), -0.75, 0.75);
}

function updateAI(c) {
  if (race.phase === 'lights') return;
  const { track } = race.B;
  const p = race.player;
  // pega ou alivia um pouco conforme a distância para o jogador (corrida sempre disputada)
  const gap = (c.dist - p.dist) / track.length;
  const rubber = gap > 0.25 ? 0.97 : gap < -0.25 ? 1.03 : 1;
  const topF = c.finishT != null ? 0.6 : c.top * rubber * (0.96 + 0.04 * c.tyre);
  let target = aiTarget(c, topF);
  if (c.wobbleT > 0) { c.wobbleT--; target *= 0.85; }
  else if (Math.random() < c.wobble) { c.wobbleT = 40; c.lane = R(-0.5, 0.5); }

  // carro à frente: ultrapassa pelo lado livre ou espera
  let lineX = racingLine(c);
  // (usa as posições do começo do quadro: sem isso dois carros colados se seguram para sempre)
  for (const o of race.cars) {
    if (o === c) continue;
    const dz = mod(o.z0 - c.z0 + track.length / 2, track.length) - track.length / 2;
    if (Math.abs(o.x - c.x) > HALF * 2.6) continue;
    if (Math.abs(dz) < CAR_LEN * 0.8) { c.x += Math.sign(c.x - o.x || 1) * 0.006; continue; } // lado a lado
    if (dz <= 0 || dz > CAR_LEN * 3.5) continue;
    if (o.speed < c.speed + 0.02) {
      let side = c.passSide || (o.x >= c.x ? -1 : 1);
      if (Math.abs(o.x + side * HALF * 3) > 0.85) side = -side;
      c.passSide = side;
      lineX = clamp(o.x + side * HALF * 3, -0.85, 0.85);
      if (dz < CAR_LEN * 1.5) target = Math.min(target, o.speed * 0.99);
    }
  }
  if (!race.cars.some((o) => o !== c && Math.abs(mod(o.z - c.z + track.length / 2, track.length) - track.length / 2) < CAR_LEN * 4)) c.passSide = 0;
  // fecha a porta quando o jogador vem logo atrás
  const behind = mod(c.z - p.z + track.length / 2, track.length) - track.length / 2;
  if (c.block && behind > 0 && behind < CAR_LEN * 4 && Math.random() < c.block) lineX = clamp(p.x, -0.7, 0.7);

  // mesmo câmbio e motor do jogador (troca automática)
  c.brake = c.speed > target + 0.01;
  if (c.speed < target) drivetrain(c, true, false);
  else c.speed = Math.max(target, c.speed - BRAKE * DT);
  const dx = clamp(lineX - c.x, -0.014, 0.014);
  c.x += dx;
  c.lean = Math.abs(dx) > 0.006 ? Math.sign(dx) : 0;
  c.tyre = Math.max(0, c.tyre - c.speed * WEAR * DT);
  advance(c);
}

// Avança na pista, conta voltas e chegada
function advance(c) {
  const { track } = race.B;
  const before = Math.floor(c.dist / track.length);
  c.dist += c.speed * MAXV * DT;
  c.z = mod(c.dist, track.length);
  const after = Math.floor(c.dist / track.length);
  if (after > before && before >= 0) {
    const lap = race.clock - c.lapStart;
    c.lapStart = race.clock;
    c.last = lap;
    const isBest = c.best == null || lap < c.best;
    if (isBest) c.best = lap;
    if (race.bestLap == null || lap < race.bestLap) race.bestLap = lap;
    c.laps = after;
    if (c.finishT == null && after >= race.laps) c.finishT = race.clock;
    if (c.player) {
      if (c.finishT != null) finishRace();
      else {
        sfx(isBest && after > 1 ? 'best' : 'lap');
        flash(after === race.laps - 1 ? 'última volta!' : `volta ${fmt(lap)}${isBest && after > 1 ? '  recorde da corrida!' : ''}`, isBest ? '#ffd23f' : '#ffffff');
      }
    }
  }
}

function collide() {
  const { track } = race.B;
  const p = race.player;
  if (p.bumpT > 0) p.bumpT--;
  for (const c of race.cars) {
    if (c === p) continue;
    const dz = mod(c.z - p.z + track.length / 2, track.length) - track.length / 2;
    if (Math.abs(dz) > CAR_LEN || Math.abs(c.x - p.x) > HALF * 1.8) continue;
    if (dz > 0) { // batida na traseira do rival
      p.speed = Math.min(p.speed, c.speed * 0.92);
      c.speed += 0.01;
    } else {
      c.speed = Math.min(c.speed, p.speed * 0.92);
    }
    const push = Math.sign(p.x - c.x || 1) * 0.03;
    p.x += push; c.x -= push * 0.5;
    if (p.bumpT === 0) { sfx('bump'); shake = 6; p.bumpT = 20; }
  }
}

function smoke(c, col) {
  for (const side of [-1, 1]) particles.push({ x: W / 2 + side * 78 + R(-6, 6), y: GROUND - 6, vx: side * R(0.2, 1.2), vy: R(-1.6, -0.4), life: 26, col });
}

function finishRace() {
  race.phase = 'done';
  race.doneT = 0;
  const pos = positions().indexOf(race.player) + 1;
  sfx(pos <= 3 ? 'win' : 'lap');
  flash(pos === 1 ? 'vitória!' : `bandeirada: ${ord(pos)} lugar`, pos <= 3 ? '#ffd23f' : '#ffffff', 999);
}

function computeResults() {
  const { track } = race.B;
  results = positions().map((c, k) => {
    let time = c.finishT;
    if (time == null) { // estima o tempo de quem ainda não cruzou a linha
      const remain = race.laps * track.length - c.dist;
      time = race.clock + remain / Math.max(0.3, c.speed) / MAXV * 60;
      c.finishT = time;
    }
    return { car: c, pos: k + 1, time, best: c.best };
  });
  results.sort((a, b) => a.time - b.time).forEach((r, k) => { r.pos = k + 1; r.gap = k ? r.time - results[0].time : null; });

  // recordes
  const i = race.idx, me = results.find((r) => r.car.player);
  newRecords = [];
  prog.lap = { ...prog.lap }; prog.pos = { ...prog.pos };
  if (race.player.best != null && (prog.lap[i] == null || race.player.best < prog.lap[i])) { prog.lap[i] = race.player.best; newRecords.push('melhor volta'); }
  if (prog.pos[i] == null || me.pos < prog.pos[i]) { prog.pos[i] = me.pos; newRecords.push('melhor posição'); }
  prog.best[i] = Math.max(prog.best[i] || 0, (9 - me.pos) * 100);
  prog.unlocked = TRACKS.length;
  if (cup) {
    results.forEach((r) => { const pts = POINTS[r.pos - 1] || 0; r.pts = pts; cup.points[r.car.code] = (cup.points[r.car.code] || 0) + pts; });
    cup.race++;
    standings = Object.entries(cup.points).map(([code, pts]) => ({ code, pts, ...nameOf(code) })).sort((a, b) => b.pts - a.pts);
    if (cup.race >= TRACKS.length) {
      const myPos = standings.findIndex((s) => s.code === 'VOCÊ') + 1;
      if (prog.champ == null || myPos < prog.champ) { prog.champ = myPos; }
      if (myPos === 1) prog.done = true;
      prog.cup = null;
    } else prog.cup = cup;
  }
  session.set(prog);
}

function nameOf(code) {
  if (code === 'VOCÊ') return { name: session.profile.name, color: session.profile.color };
  const r = RIVALS.find((x) => x.code === code);
  return { name: r.name, color: '#e9ecef' };
}

function updateRace() {
  const p = race.player;
  if (input.pressed('back')) { pauseSel = 0; sfx('pause'); stopMusic(); engine.silence(); setMode('pause'); return; }
  if (input.pressed('start') && location.search.includes('debug')) race.autopilot = !race.autopilot;
  if (race.phase === 'lights') {
    race.lightT++;
    const n = Math.min(5, Math.floor(race.lightT / 48));
    if (n > race.lights) { race.lights = n; sfx('light'); }
    if (race.lightT >= race.goAt) {
      race.phase = 'go'; race.lights = 0; sfx('lightGo'); flash('vai!', '#4ade80', 60);
      playMusic(SONGS[race.B.T.song]);
    }
  } else race.clock++;
  if (race.phase === 'done' && ++race.doneT > 200) { computeResults(); stopMusic(); engine.silence(); setMode('results'); playMusic(SONGS.podium); return; }

  for (const c of race.cars) c.z0 = c.z;
  updatePlayer(p);
  for (const c of race.cars) if (c.ai) updateAI(c);
  if (race.phase !== 'lights') collide();

  const seg = segAt(race.B.track, p.z);
  race.bgX = mod(race.bgX - seg.curve * p.speed * 1.6, 1280);
  engine.set(60 + (p.rpm || 0) * 240 + p.gear * 6, 0.05 + (input.held('up') ? 0.02 : 0));
}

// ---------- Menus ----------
const flow = createProfileFlow({
  gameId: ID, slots: 3, levels: TRACKS.length, title: 'FORMULA PIXEL', colors: COLORS,
  onDone(s) {
    session = s; prog = s.get();
    cup = prog.cup || null;
    if (cup) Object.assign(opt, { livery: cup.livery, manual: cup.manual ? 1 : 0, laps: LAP_OPTIONS.indexOf(cup.laps) });
    menuSel = MENU.length - 1;
    setMode('menu');
    playMusic(SONGS.menu);
  },
  onExit() { stopMusic(); location.href = '../../portal/index.html'; },
});

const MENU = ['modo', 'pista', 'carro', 'cambio', 'voltas', 'largar'];
function updateMenu() {
  menuSel = navigate(menuSel, MENU.length);
  const d = (input.repeat('right') ? 1 : 0) - (input.repeat('left') ? 1 : 0);
  const key = MENU[menuSel];
  if (d) {
    sfx('move');
    if (key === 'modo') opt.champ = 1 - opt.champ;
    else if (key === 'pista' && !opt.champ) opt.track = mod(opt.track + d, TRACKS.length);
    else if (key === 'carro' && !(opt.champ && cup)) opt.livery = mod(opt.livery + d, LIVERIES.length);
    else if (key === 'cambio' && !(opt.champ && cup)) opt.manual = 1 - opt.manual;
    else if (key === 'voltas' && !(opt.champ && cup)) opt.laps = mod(opt.laps + d, LAP_OPTIONS.length);
  }
  if (input.pressed('b') && opt.champ && cup) { cup = null; prog.cup = null; session.set(prog); sfx('back'); flash('campeonato zerado', '#ff4d6d', 90); }
  if (input.confirm()) {
    sfx('confirm');
    if (opt.champ) {
      if (!cup) cup = { race: 0, points: {}, laps: LAP_OPTIONS[opt.laps], manual: !!opt.manual, livery: opt.livery };
      opt.livery = cup.livery;
      startRace(cup.race);
    } else startRace(opt.track);
  } else if (input.pressed('back')) { sfx('back'); stopMusic(); flow.reset(); setMode('profile'); }
}

function toMenu() {
  stopMusic(); engine.silence();
  msgT = 0;
  race = null;
  setMode('menu');
  playMusic(SONGS.menu);
}

function updatePause() {
  const items = PAUSE;
  pauseSel = navigate(pauseSel, items.length);
  const resume = () => { sfx('confirm'); setMode('race'); if (race.phase !== 'lights') playMusic(SONGS[race.B.T.song]); };
  if (input.pressed('back')) return resume();
  if (!input.confirm()) return;
  if (pauseSel === 0) resume();
  else if (pauseSel === 1) { sfx('confirm'); startRace(race.idx); }
  else if (pauseSel === 2) { sfx('back'); toMenu(); }
  else { stopMusic(); engine.silence(); location.href = '../../portal/index.html'; }
}
const PAUSE = ['Continuar', 'Reiniciar corrida', 'Voltar ao menu', 'Sair para o portal'];

// ---------- Update ----------
function update() {
  t++; modeT++;
  if (shake > 0) shake--;
  if (msgT > 0) msgT--;
  particles = particles.filter((q) => { q.x += q.vx; q.y += q.vy; q.vy *= 0.96; return --q.life > 0; });
  switch (mode) {
    case 'profile': flow.update(); break;
    case 'menu': updateMenu(); break;
    case 'intro':
      if (modeT > 20 && input.confirm()) { sfx('confirm'); setMode('race'); }
      else if (modeT > 10 && input.pressed('back')) { sfx('back'); toMenu(); }
      break;
    case 'race': updateRace(); break;
    case 'pause': updatePause(); break;
    case 'results':
      if (modeT > 40 && input.confirm()) {
        sfx('confirm');
        if (cup && cup.race > 0) setMode(cup.race >= TRACKS.length ? 'final' : 'standings');
        else toMenu();
      } else if (modeT > 40 && input.pressed('back')) toMenu();
      break;
    case 'standings':
      if (modeT > 30 && input.confirm()) { sfx('confirm'); startRace(cup.race); }
      else if (modeT > 30 && input.pressed('back')) toMenu();
      break;
    case 'final':
      if (modeT > 60 && (input.confirm() || input.pressed('back'))) { cup = null; toMenu(); }
      break;
  }
}

// ---------- Desenho da corrida ----------
function drawBackground() {
  const { B } = race;
  const inTunnel = segAt(B.track, race.player.z).tunnel;
  if (inTunnel) { rect(ctx, 0, 0, W, H, '#100e0c'); return; }
  ctx.drawImage(B.sky, 0, 0, W, HORIZON + 40);
  const fx = Math.round(race.bgX * 0.5), nx = Math.round(race.bgX);
  for (const [img, ox, base] of [[B.bg.far, fx, HORIZON + 4], [B.bg.near, nx, HORIZON + 6]]) {
    const x = -mod(ox, img.width);
    ctx.drawImage(img, x, base - img.height);
    ctx.drawImage(img, x + img.width, base - img.height);
  }
  rect(ctx, 0, HORIZON + 6, W, H - HORIZON, B.T.grass[0]);
}

function drawRivalCar(c, car, x, y, ppu, clip) {
  const w = CAR_WORLD * ppu;
  if (w < 2) return;
  const imgs = imgsFor(car.livery).rear;
  blit(c, imgs[car.lean + 1][car.brake ? 1 : 0], x - w / 2, y, w, w * 0.4, clip);
}

function drawPlayerCar() {
  const p = race.player;
  const img = playerImgs[opt.livery][clamp(p.lean, -1, 1) + 1][p.brake ? 1 : 0];
  const bump = Math.abs(p.x) > 1 + HALF * 0.4 && p.speed > 0.05 ? (t >> 1) % 2 : 0;
  const vib = p.speed > 0.05 && (t >> 2) % 2 ? 1 : 0;
  ctx.drawImage(img, W / 2 - PLAYER_PX / 2, GROUND - 80 - bump - vib, PLAYER_PX, 80);
}

function drawMirror() {
  const { track } = race.B, p = race.player;
  const mx = W / 2 - 82, my = 6, mw = 164, mh = 38;
  box(ctx, mx - 3, my - 3, mw + 6, mh + 6, '#15161a', '#4a4d55');
  ctx.save();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  const T = race.B.T;
  rect(ctx, mx, my, mw, 14, segAt(track, p.z).tunnel ? '#100e0c' : T.sky[1]);
  rect(ctx, mx, my + 14, mw, mh - 14, segAt(track, p.z).tunnel ? '#35302b' : T.grass[0]);
  for (let y = 14; y < mh; y++) { const hw = 6 + (y - 14) * 3.4; rect(ctx, mx + mw / 2 - hw, my + y, hw * 2, 1, T.road[y & 1]); }
  const behind = race.cars
    .filter((c) => c !== p)
    .map((c) => ({ c, d: -(mod(c.z - p.z + track.length / 2, track.length) - track.length / 2) }))
    .filter((o) => o.d > CAR_LEN * 0.6 && o.d < CAR_LEN * 14)
    .sort((a, b) => b.d - a.d);
  for (const { c, d } of behind) {
    const s = 1 / (1 + (d - CAR_LEN * 0.6) / 1400);
    const k = 0.4 + s * 1.6, img = imgsFor(c.livery).front;
    const cx = mx + mw / 2 + (c.x - p.x) * 46 * s, cy = my + 15 + s * 20;
    ctx.drawImage(img, Math.round(cx - 15 * k), Math.round(cy - 6 * k), Math.round(30 * k), Math.round(12 * k));
  }
  ctx.restore();
  rect(ctx, mx, my, mw, 1, '#ffffff33');
}

function drawLights() {
  const n = race.phase === 'lights' ? race.lights : 0;
  if (race.phase !== 'lights' && msgT < 1) return;
  const x0 = W / 2 - 75, y0 = 58;
  box(ctx, x0, y0, 150, 34, '#111214', '#4a4d55');
  for (let k = 0; k < 5; k++) {
    const on = race.phase === 'lights' ? k < n : false;
    const go = race.phase !== 'lights' && race.clock < 60;
    const col = on ? '#ff2b2b' : go ? '#2bff6a' : '#3a1414';
    for (let r = 0; r < 2; r++) {
      const cx = x0 + 15 + k * 30, cy = y0 + 10 + r * 14;
      rect(ctx, cx - 5, cy - 4, 10, 8, '#050505');
      rect(ctx, cx - 4, cy - 3, 8, 6, r === 0 ? '#202024' : col);
      if (r === 1 && (on || go)) rect(ctx, cx - 3, cy - 2, 3, 2, '#ffffff99');
    }
  }
}

function drawHud() {
  const p = race.player, { T } = race.B;
  const pos = positions().indexOf(p) + 1;
  const lap = clamp(Math.floor(p.dist / race.B.track.length) + 1, 1, race.laps);
  // painel esquerdo: volta e posição
  const panel = (x, y, w, h) => { ctx.globalAlpha = 0.6; rect(ctx, x, y, w, h, '#000000'); ctx.globalAlpha = 1; box(ctx, x, y, w, h, null, '#ffffff30'); };
  panel(6, 6, 148, 44);
  text(ctx, 'volta', 14, 12, '#9ca3af');
  stext(ctx, `${lap}/${race.laps}`, 14, 24, '#ffffff', 2);
  text(ctx, 'posição', 84, 12, '#9ca3af');
  stext(ctx, `${pos}/${race.cars.length}`, 84, 24, pos <= 3 ? '#ffd23f' : '#ffffff', 2);
  // painel direito: tempos
  panel(W - 160, 6, 154, 44);
  const cur = race.phase === 'lights' ? 0 : race.clock - p.lapStart;
  text(ctx, 'tempo', W - 152, 12, '#9ca3af'); text(ctx, fmt(cur), W - 14, 12, '#ffffff', 1, 'right');
  text(ctx, 'última', W - 152, 24, '#9ca3af'); text(ctx, fmt(p.last), W - 14, 24, '#ffffff', 1, 'right');
  text(ctx, 'melhor', W - 152, 36, '#9ca3af'); text(ctx, fmt(p.best), W - 14, 36, p.best != null && p.best === race.bestLap ? '#b05cff' : '#ffd23f', 1, 'right');

  // minimapa
  const mx = 8, my = H - 92;
  ctx.globalAlpha = 0.55; rect(ctx, mx - 2, my - 2, 114, 86, '#000000'); ctx.globalAlpha = 1;
  ctx.drawImage(race.B.minimap, mx, my);
  const { mp, track } = race.B;
  for (const c of race.cars) {
    const q = mp[Math.floor(c.z / SEG) % track.N];
    if (c.player) { if ((t >> 3) % 2) rect(ctx, mx + q.x - 2, my + q.y - 2, 5, 5, '#ffffff'); rect(ctx, mx + q.x - 1, my + q.y - 1, 3, 3, c.livery.main); }
    else rect(ctx, mx + q.x - 1, my + q.y - 1, 3, 3, c.livery.main);
  }

  // velocímetro, marcha, giro e pneus
  const sx = W - 132, sy = H - 92;
  panel(sx, sy, 124, 86);
  stext(ctx, String(Math.round(p.speed * KMH)), sx + 82, sy + 8, '#ffffff', 2, 'right');
  text(ctx, 'km/h', sx + 88, sy + 15, '#9ca3af');
  box(ctx, sx + 8, sy + 6, 24, 22, '#000000', race.manual ? '#ffd23f' : '#4a4d55');
  stext(ctx, String(p.gear + 1), sx + 20, sy + 10, '#ffffff', 2, 'center');
  text(ctx, race.manual ? 'manual' : 'auto', sx + 8, sy + 32, race.manual ? '#ffd23f' : '#9ca3af');
  const rpm = clamp(p.rpm || 0, 0, 1);
  for (let k = 0; k < 16; k++) {
    const on = k < Math.round(rpm * 16);
    rect(ctx, sx + 8 + k * 7, sy + 44, 5, 8, on ? (k > 13 ? '#ff2b2b' : k > 10 ? '#ffd23f' : '#4ade80') : '#25262b');
  }
  const tyre = Math.round(p.tyre * 100), tc = tyre > 70 ? '#4ade80' : tyre > 45 ? '#ffd23f' : '#ff4d6d';
  text(ctx, 'pneus', sx + 8, sy + 60, '#9ca3af');
  rect(ctx, sx + 46, sy + 60, 70, 7, '#25262b'); rect(ctx, sx + 46, sy + 60, Math.round(70 * p.tyre), 7, tc);
  text(ctx, `${tyre}%`, sx + 116, sy + 72, tc, 1, 'right');
  if (p.tyre < 0.6 && (t >> 5) % 2) text(ctx, 'box!', sx + 8, sy + 72, '#ffd23f');

  // nome da próxima curva
  const ahead = segAt(track, p.z).ahead;
  if (ahead && race.phase !== 'lights') {
    const a = clamp((90 - ahead.d) / 20, 0, 1);
    ctx.globalAlpha = a;
    stext(ctx, ahead.name, W / 2, 50, T.accent, 1, 'center');
    ctx.globalAlpha = 1;
  }
  if (msgT > 0 && msg) stext(ctx, msg, W / 2, 104, msgCol, 2, 'center');
  if (race.autopilot) text(ctx, 'piloto automático', W / 2, 92, '#33d6ff', 1, 'center');
}

function drawRace() {
  ctx.save();
  if (shake) ctx.translate(Math.round(R(-2, 2)), Math.round(R(-2, 2)));
  drawBackground();
  const p = race.player;
  road.render(race.B.track, {
    z: p.z, x: p.x, row: race.B.row,
    cars: race.cars.filter((c) => !c.player), drawCar: drawRivalCar,
    lift: Math.abs(p.x) > 1 + HALF * 0.4 && p.speed > 0.05 ? ((t >> 1) % 2) * 8 : 0,
  });
  drawPlayerCar();
  for (const q of particles) { ctx.globalAlpha = q.life / 30; rect(ctx, q.x - 3, q.y - 3, 6, 6, q.col); }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawMirror();
  drawLights();
  drawHud();
}

// ---------- Telas ----------
function drawMenuBack() {
  L.rect(ctx, 0, 0, 320, 180, '#0a0a1f');
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 18; i++) { // faixas de pista passando
    const y = ((t * (1 + (i % 3)) * 0.8 + i * 47) % 400) - 20;
    rect(ctx, (i * 73) % W, y, 4, 30, COLORS[i % COLORS.length]);
  }
  ctx.globalAlpha = 1;
  wavyTitle(ctx, 'FORMULA PIXEL', 10, COLORS, t);
}

function drawMenu() {
  drawMenuBack();
  L.text(ctx, `${session.label}`, 160, 32, session.profile.color, 1, 'center');
  const locked = opt.champ && cup;
  const lv = LIVERIES[opt.livery], tr = TRACKS[opt.track];
  const vals = {
    modo: opt.champ ? 'campeonato' : 'corrida única',
    pista: opt.champ ? '5 pistas em sequência' : tr.name,
    carro: lv.name,
    cambio: opt.manual ? 'manual (z sobe, x desce)' : 'automático',
    voltas: `${LAP_OPTIONS[opt.laps]} voltas`,
    largar: opt.champ && cup ? `continuar: corrida ${cup.race + 1} de 5` : opt.champ ? 'começar campeonato' : 'largar!',
  };
  const labels = { modo: 'modo', pista: 'pista', carro: 'carro', cambio: 'câmbio', voltas: 'voltas', largar: '' };
  MENU.forEach((k, i) => {
    const y = 44 + i * 17, active = i === menuSel, go = k === 'largar';
    const dim = (locked && ['carro', 'cambio', 'voltas'].includes(k)) || (opt.champ && k === 'pista');
    L.box(ctx, 12, y, 166, 14, active ? '#1a1a3a' : '#10101f', active ? ((t >> 3) % 2 ? '#ffd23f' : shade('#ffd23f', 0.4)) : '#25254a');
    if (go) L.stext(ctx, vals[k], 95, y + 4, active ? '#ffd23f' : '#ffffff', 1, 'center');
    else {
      L.text(ctx, labels[k], 18, y + 4, '#9ca3af');
      L.text(ctx, (active && !dim ? '< ' : '') + vals[k] + (active && !dim ? ' >' : ''), 172, y + 4, dim ? '#6b7280' : '#ffffff', 1, 'right');
    }
  });

  // prévia do carro e da pista
  L.box(ctx, 186, 44, 124, 108, '#07071a', '#25254a');
  const img = playerImgs[opt.livery][((t >> 6) % 3)][0];
  ctx.drawImage(img, 372 + 124 - 100, 96, 200, 80);
  L.text(ctx, lv.name, 248, 92, lv.main === '#f4f4f4' ? '#ffffff' : shade(lv.main, 0.3), 1, 'center');
  const ti = opt.champ ? (cup ? cup.race : 0) % TRACKS.length : opt.track;
  const B = getTrack(ti);
  ctx.drawImage(B.minimap, 372 + 8, 200, 110, 82);
  const rec = prog.lap?.[ti], pos = prog.pos?.[ti];
  L.text(ctx, TRACKS[ti].name, 250, 102, TRACKS[ti].accent);
  L.text(ctx, TRACKS[ti].place, 250, 110, '#9ca3af');
  L.text(ctx, 'volta', 250, 122, '#6b7280'); L.text(ctx, fmt(rec), 306, 122, '#ffd23f', 1, 'right');
  L.text(ctx, 'posição', 250, 131, '#6b7280'); L.text(ctx, pos ? ord(pos) : '-', 306, 131, '#ffd23f', 1, 'right');
  if (opt.champ) L.text(ctx, `campeão: ${prog.champ ? ord(prog.champ) : '-'}`, 250, 142, '#9ca3af');
  if (msgT > 0) L.text(ctx, msg, 160, 156, msgCol, 1, 'center');
  const hint = opt.champ && cup ? 'enter correr   x zerar campeonato   esc jogador' : 'cima/baixo escolhe   esq/dir muda   enter correr   esc jogador';
  L.text(ctx, hint, 160, 172, '#6b7280', 1, 'center');
}

function drawIntro() {
  drawRace();
  const { T, track } = race.B;
  ctx.globalAlpha = 0.82; rect(ctx, 0, 56, W, 200, '#000000'); ctx.globalAlpha = 1;
  const head = cup ? `campeonato: corrida ${cup.race + 1} de 5` : 'corrida única';
  text(ctx, head, W / 2, 66, '#9ca3af', 1, 'center');
  stext(ctx, T.name, W / 2 - 60, 82, T.accent, 3, 'center');
  text(ctx, T.place, W / 2 - 60, 108, '#ffffff', 1, 'center');
  text(ctx, `${race.laps} voltas   ${(track.length / SEG / track.perMeter / 1000).toFixed(1)} km   ${T.desc}`, W / 2 - 60, 122, '#9ca3af', 1, 'center');
  ctx.drawImage(race.B.minimap, W / 2 + 140, 70, 110, 82);
  // grid
  race.cars.slice(0, 8).forEach((c, k) => {
    const x = W / 2 - 250 + (k % 2) * 250, y = 144 + (k >> 1) * 14;
    text(ctx, `${k + 1}`, x, y, '#6b7280');
    rect(ctx, x + 18, y, 10, 7, c.livery.main);
    text(ctx, c.player ? session.profile.name : c.name, x + 34, y, c.player ? '#ffd23f' : '#ffffff');
    if (!c.player) text(ctx, c.style, x + 130, y, '#6b7280');
  });
  const ctl = race.manual ? 'z sobe marcha  x desce' : 'câmbio automático';
  text(ctx, `cima acelera   baixo freia   esq/dir vira   ${ctl}`, W / 2, 206, '#9ca3af', 1, 'center');
  text(ctx, 'box: na reta dos boxes, entre pela direita (troca os pneus)', W / 2, 220, '#6b7280', 1, 'center');
  if ((t >> 4) % 2) text(ctx, 'enter para alinhar no grid', W / 2, 238, T.accent, 1, 'center');
}

function drawResults() {
  drawMenuBack();
  const { T } = race.B;
  L.text(ctx, `${T.name}: resultado`, 160, 32, T.accent, 1, 'center');
  results.forEach((r, k) => {
    const y = 44 + k * 13, me = r.car.player;
    L.box(ctx, 26, y, 268, 12, me ? '#1a1a3a' : '#10101f', me ? '#ffd23f' : '#25254a');
    L.text(ctx, ord(r.pos), 34, y + 4, r.pos <= 3 ? '#ffd23f' : '#9ca3af');
    L.rect(ctx, 50, y + 3, 6, 6, r.car.livery.main);
    L.text(ctx, me ? session.profile.name : r.car.name, 60, y + 4, me ? '#ffd23f' : '#ffffff');
    L.text(ctx, r.gap == null ? fmt(r.time) : `+${(r.gap / 60).toFixed(2)}`, 196, y + 4, '#ffffff', 1, 'right');
    L.text(ctx, fmt(r.best), 248, y + 4, r.best === race.bestLap ? '#b05cff' : '#9ca3af', 1, 'right');
    if (cup) L.text(ctx, r.pts ? `+${r.pts}` : '', 286, y + 4, '#4ade80', 1, 'right');
  });
  L.text(ctx, 'tempo            melhor volta', 248, 38, '#6b7280', 1, 'right');
  if (newRecords.length) L.text(ctx, `novo recorde: ${newRecords.join(' e ')}!`, 160, 152, '#ffd23f', 1, 'center');
  L.text(ctx, cup ? 'enter classificação   esc menu' : 'enter menu', 160, 172, '#6b7280', 1, 'center');
}

function drawStandings(final) {
  drawMenuBack();
  L.text(ctx, final ? 'campeonato: classificação final' : `campeonato: depois de ${cup.race} de 5 corridas`, 160, 32, '#ffd23f', 1, 'center');
  standings.forEach((s, k) => {
    const y = 44 + k * 13, me = s.code === 'VOCÊ';
    L.box(ctx, 50, y, 220, 12, me ? '#1a1a3a' : '#10101f', me ? '#ffd23f' : '#25254a');
    L.text(ctx, ord(k + 1), 58, y + 4, k < 3 ? '#ffd23f' : '#9ca3af');
    L.text(ctx, s.name, 80, y + 4, me ? '#ffd23f' : '#ffffff');
    L.text(ctx, `${s.pts} pts`, 262, y + 4, '#ffffff', 1, 'right');
  });
  if (final) {
    const myPos = standings.findIndex((s) => s.code === 'VOCÊ') + 1;
    L.stext(ctx, myPos === 1 ? 'campeão do mundo!' : `você terminou em ${ord(myPos)}`, 160, 152, myPos === 1 ? '#ffd23f' : '#ffffff', 2, 'center');
    L.text(ctx, 'enter voltar', 160, 172, '#6b7280', 1, 'center');
  } else {
    L.text(ctx, `próxima: ${TRACKS[cup.race].name}`, 160, 152, TRACKS[cup.race].accent, 1, 'center');
    L.text(ctx, 'enter próxima corrida   esc menu (o campeonato fica salvo)', 160, 172, '#6b7280', 1, 'center');
  }
}

function draw() {
  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'menu') drawMenu();
  else if (mode === 'intro') drawIntro();
  else if (mode === 'race') drawRace();
  else if (mode === 'pause') {
    drawRace();
    dialog(ctx, [['pausa', race.B.T.accent, 2], ...PAUSE.map((s, i) => [(i === pauseSel ? '> ' : '') + s, i === pauseSel ? '#ffffff' : '#6b7280'])], race.B.T.accent, 74);
  } else if (mode === 'results') drawResults();
  else if (mode === 'standings') drawStandings(false);
  else if (mode === 'final') drawStandings(true);
  if (isMuted()) L.text(ctx, 'mudo', 160, ['race', 'pause', 'intro'].includes(mode) ? 168 : 4, '#ff4d6d', 1, 'center');
}

// Depuração: abra com ?debug (Enter na corrida liga o piloto automático)
if (location.search.includes('debug')) {
  window.fp = {
    get state() { return { mode, race, opt, cup, prog, results }; },
    get track() { return race?.B.track; },
    start(i = 0, o = {}) { Object.assign(opt, o); startRace(i); setMode('race'); },
    autopilot(on = true) { race.autopilot = on; },
    skipLights() { race.lightT = race.goAt - 1; },
    teleport(seg, x = 0) { const p = race.player; const lap = Math.floor(p.dist / race.B.track.length); p.dist = lap * race.B.track.length + seg * SEG; p.z = mod(p.dist, race.B.track.length); p.x = x; },
    aiTarget: (c, f) => aiTarget(c, f),
    sim(n) { for (let k = 0; k < n; k++) { input.update(); update(); } return mode; },
    lap(n) { const p = race.player; p.dist = n * race.B.track.length - SEG * 3; p.z = mod(p.dist, race.B.track.length); },
  };
}

run(update, draw);
