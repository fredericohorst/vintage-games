// Brick Breaker: raquete, bolinha e paredes de tijolos, com power-ups. Roda em 640x360; a lógica
// (tijolos, raquete, bola e window.bb) continua em coordenadas de 320x180 e o desenho dobra tudo com X().
import { createScreen, rect, box, text, textWidth, shade, lo } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { LEVELS, SONG } from './levels.js';

const ID = 'brick-breaker';
const { ctx } = createScreen(640, 360);
const W = 320, H = 180; // tela lógica
const TOP = 11, WALL = 6; // HUD e espessura das paredes
const LEFT = WALL, RIGHT = W - WALL, CEIL = TOP + WALL;
const BW = 16, BH = 7, BX = 16, BY = 24;
const PY = 166, PH = 4, PW = 32, PW_BIG = 48, PSPEED = 3.4;
const MAX_BALLS = 6;
const COLORS = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80', '#33d6ff', '#b05cff'];
const POWERS = {
  L: { name: 'larga', col: '#33d6ff', time: 900 },
  M: { name: 'multibola', col: '#4ade80' },
  F: { name: 'fogo', col: '#ff4d6d', time: 480 },
  S: { name: 'lenta', col: '#ffd23f', time: 600 },
  V: { name: 'vida', col: '#ff3ea5' },
};

// ---------- Estado ----------
let session = null;
let progress = { unlocked: 1, best: {}, done: false };
let mode = 'profile'; // profile | select | ready | play | pause | dead | over | win | victory
let sel = 0, lvl = 0, L = LEVELS[0];
let bricks, balls, paddle, caps, bombs, core, timers, lives, score, bonus, newBest, hits, stun;
let t = 0, modeT = 0, shake = 0, pauseSel = 0, particles = [];

const setMode = (m) => { mode = m; modeT = 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------- Fase ----------
function rowOffset(r) {
  const m = L.move?.[r];
  return m ? Math.round(Math.sin(t * m[0]) * m[1]) : 0;
}
function brickRect(b) { return { x: BX + b.c * BW + rowOffset(b.r), y: BY + b.r * BH, w: BW - 1, h: BH - 1 }; }

function startLevel(i) {
  lvl = i; L = LEVELS[i];
  bricks = [];
  L.rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    const steel = ch === 'X', hp = steel ? Infinity : Number(ch);
    bricks.push({ r, c, steel, hp, max: hp, col: L.colors[r % L.colors.length] });
  }));
  core = L.core ? { x: W / 2 - 14, y: L.core.y, w: 28, h: 12, hp: L.core.hp, max: L.core.hp, dir: 1, flash: 0, t: 0 } : null;
  lives = 3; score = 0; bonus = 0; newBest = false; particles = [];
  resetBall();
  stopMusic();
  setMode('ready');
}

function resetBall() {
  paddle = { x: W / 2, w: PW };
  balls = [{ x: W / 2, y: PY - 3, vx: 0, vy: 0, stuck: true }];
  caps = []; bombs = []; timers = { L: 0, F: 0, S: 0 }; hits = 0; stun = 0;
}

const baseSpeed = () => Math.min(L.ball + 1, L.ball + hits * 0.02) * (timers.S > 0 ? 0.7 : 1);

function launch(b, ang = (Math.random() - 0.5) * 0.6) {
  const s = baseSpeed();
  b.vx = Math.sin(ang) * s; b.vy = -Math.cos(ang) * s; b.stuck = false;
}

// Mantem a velocidade certa e evita bola quase na horizontal
function normalize(b) {
  const s = baseSpeed(), m = Math.hypot(b.vx, b.vy) || 1;
  b.vx = (b.vx / m) * s; b.vy = (b.vy / m) * s;
  if (Math.abs(b.vy) < s * 0.35) {
    b.vy = Math.sign(b.vy || -1) * s * 0.35;
    b.vx = Math.sign(b.vx || 1) * Math.sqrt(s * s - b.vy * b.vy);
  }
}

function burst(x, y, col, n = 8, speed = 1.6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 14 + Math.random() * 18, col });
  }
}

// ---------- Tijolos e power-ups ----------
function hitBrick(b, fire) {
  if (b.steel) { sfx('hit'); return; }
  b.hp -= fire ? b.hp : 1;
  const r = brickRect(b);
  if (b.hp > 0) { sfx('thud'); burst(r.x + 8, r.y + 3, '#ffffff', 3, 1); return; }
  b.dead = true;
  score += 50 * b.max;
  burst(r.x + 8, r.y + 3, b.col, 10);
  sfx('rotate');
  if (Math.random() < 0.13) {
    const pool = 'LLMMFFSSV';
    caps.push({ kind: pool[Math.floor(Math.random() * pool.length)], x: r.x + 3, y: r.y, w: 10, h: 5 });
  }
}

function hitCore() {
  core.hp--; core.flash = 6; shake = 4;
  score += 100;
  sfx('bossHit');
  burst(core.x + 14, core.y + 6, '#ffd23f', 6);
  if (core.hp <= 0) {
    core.dead = true; shake = 20;
    burst(core.x + 14, core.y + 6, '#ff4d6d', 40, 3);
    burst(core.x + 14, core.y + 6, '#ffd23f', 30, 2.5);
    score += 1500;
    for (const b of bricks) if (!b.steel && !b.dead) { b.dead = true; score += 50; const r = brickRect(b); burst(r.x + 8, r.y + 3, b.col, 4); }
    sfx('bossDie');
  }
}

function power(kind) {
  sfx('power');
  score += 100;
  if (kind === 'L') timers.L = POWERS.L.time;
  else if (kind === 'F') timers.F = POWERS.F.time;
  else if (kind === 'S') { timers.S = POWERS.S.time; balls.forEach(normalize); }
  else if (kind === 'V') lives = Math.min(5, lives + 1);
  else if (kind === 'M') {
    const extra = [];
    for (const b of balls) {
      if (b.stuck) continue;
      for (const da of [-0.45, 0.45]) {
        if (balls.length + extra.length >= MAX_BALLS) break;
        const a = Math.atan2(b.vx, -b.vy) + da;
        const nb = { x: b.x, y: b.y, stuck: false };
        launch(nb, a);
        extra.push(nb);
      }
    }
    balls.push(...extra);
  }
}

// ---------- Bola ----------
function moveBall(b) {
  const n = Math.ceil(Math.max(Math.abs(b.vx), Math.abs(b.vy)));
  const fire = timers.F > 0;
  for (let k = 0; k < n; k++) {
    // eixo x
    b.x += b.vx / n;
    if (b.x < LEFT + 1) { b.x = LEFT + 1; b.vx = Math.abs(b.vx); sfx('move'); }
    if (b.x > RIGHT - 2) { b.x = RIGHT - 2; b.vx = -Math.abs(b.vx); sfx('move'); }
    let box3 = { x: b.x - 1, y: b.y - 1, w: 3, h: 3 };
    for (const br of bricks) {
      if (br.dead || !overlap(box3, brickRect(br))) continue;
      hitBrick(br, fire);
      if (!fire || br.steel) { b.x -= b.vx / n; b.vx = -b.vx; }
      break;
    }
    if (core && !core.dead && overlap({ x: b.x - 1, y: b.y - 1, w: 3, h: 3 }, core)) { b.x -= b.vx / n; b.vx = -b.vx; hitCore(); }
    // eixo y
    b.y += b.vy / n;
    if (b.y < CEIL + 1) { b.y = CEIL + 1; b.vy = Math.abs(b.vy); sfx('move'); }
    box3 = { x: b.x - 1, y: b.y - 1, w: 3, h: 3 };
    for (const br of bricks) {
      if (br.dead || !overlap(box3, brickRect(br))) continue;
      hitBrick(br, fire);
      if (!fire || br.steel) { b.y -= b.vy / n; b.vy = -b.vy; }
      break;
    }
    if (core && !core.dead && overlap({ x: b.x - 1, y: b.y - 1, w: 3, h: 3 }, core)) { b.y -= b.vy / n; b.vy = -b.vy; hitCore(); }
    // raquete
    const pw = paddle.w;
    if (b.vy > 0 && b.y + 1 >= PY && b.y - 1 <= PY + PH && b.x + 1 >= paddle.x - pw / 2 && b.x - 1 <= paddle.x + pw / 2) {
      const rel = clamp((b.x - paddle.x) / (pw / 2), -1, 1);
      hits++;
      launch(b, rel * 1.05);
      b.y = PY - 2;
      sfx('paddle');
    }
  }
  normalize(b);
}

// ---------- Fluxo ----------
function levelDone() {
  return core ? core.dead : bricks.every((b) => b.dead || b.steel);
}

function levelClear() {
  bonus = lives * 500;
  score += bonus;
  newBest = score > (progress.best[lvl] || 0);
  if (newBest) progress.best[lvl] = score;
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, lvl + 2));
  if (lvl === LEVELS.length - 1) progress.done = true;
  session.set(progress);
  stopMusic();
  sfx('win');
  setMode(lvl === LEVELS.length - 1 ? 'victory' : 'win');
}

function loseBall() {
  lives--; shake = 8;
  sfx(lives > 0 ? 'hurt' : 'die');
  if (lives <= 0) stopMusic();
  setMode('dead');
}

function updatePlay() {
  if (input.pressed('back') || input.pressed('start')) {
    pauseSel = 0; sfx('pause'); stopMusic(); setMode('pause');
    return;
  }
  for (const k of Object.keys(timers)) if (timers[k] > 0 && --timers[k] === 0 && k === 'S') balls.forEach(normalize);
  if (stun > 0) stun--;

  // raquete
  const target = timers.L > 0 ? PW_BIG : PW;
  paddle.w += Math.sign(target - paddle.w);
  if (!stun) {
    const dx = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    paddle.x = clamp(paddle.x + dx * PSPEED, LEFT + paddle.w / 2, RIGHT - paddle.w / 2);
  }

  for (const b of balls) {
    if (b.stuck) {
      b.x = paddle.x; b.y = PY - 2;
      if (input.pressed('a') || input.pressed('c') || input.pressed('up')) { launch(b); sfx('paddle'); }
      continue;
    }
    moveBall(b);
  }
  balls = balls.filter((b) => b.y < H + 4);
  if (!balls.length) return loseBall();

  // nucleo do chefe
  if (core && !core.dead) {
    core.t++;
    if (core.flash) core.flash--;
    core.x += core.dir * L.core.speed * (core.hp < core.max / 2 ? 1.5 : 1);
    if (core.x < LEFT + 20 || core.x + core.w > RIGHT - 20) core.dir = -core.dir;
    if (core.t % L.core.bomb === 0) { bombs.push({ x: core.x + 13, y: core.y + core.h, w: 3, h: 4 }); sfx('shoot'); }
  }
  for (const bm of bombs) {
    bm.y += 1.3;
    if (!stun && bm.y + bm.h >= PY && bm.y <= PY + PH && Math.abs(bm.x + 1 - paddle.x) <= paddle.w / 2) {
      bm.hit = true; stun = 50; shake = 6;
      burst(bm.x, PY, '#ff4d6d', 12);
      sfx('hurt');
    }
  }
  bombs = bombs.filter((bm) => !bm.hit && bm.y < H);

  // capsulas
  for (const c of caps) {
    c.y += 0.9;
    if (c.y + c.h >= PY && c.y <= PY + PH && c.x + c.w >= paddle.x - paddle.w / 2 && c.x <= paddle.x + paddle.w / 2) {
      c.taken = true; power(c.kind);
    }
  }
  caps = caps.filter((c) => !c.taken && c.y < H);

  if (levelDone()) levelClear();
}

function toSelect() {
  stopMusic();
  sel = Math.min(lvl + (mode === 'win' ? 1 : 0), progress.unlocked - 1);
  setMode('select');
}

function toPortal() {
  stopMusic();
  location.href = '../../portal/index.html';
}

function updatePause() {
  pauseSel = navigate(pauseSel, PAUSE_ITEMS.length);
  const resume = () => { sfx('confirm'); setMode('play'); playMusic(SONG, 1 + lvl * 0.04); };
  if (input.pressed('back')) return resume();
  if (!input.confirm()) return;
  if (pauseSel === 0) resume();
  else if (pauseSel === 1) { sfx('confirm'); startLevel(lvl); }
  else if (pauseSel === 2) { sfx('back'); toSelect(); }
  else toPortal();
}

function update() {
  t++; modeT++;
  if (shake > 0) shake--;
  particles = particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.05; return --p.life > 0; });

  switch (mode) {
    case 'profile': flow.update(); break;
    case 'select':
      sel = navigate(sel, LEVELS.length);
      if (input.confirm()) {
        if (sel < progress.unlocked) { sfx('confirm'); startLevel(sel); } else sfx('locked');
      }
      if (input.pressed('back')) { sfx('back'); flow.reset(); setMode('profile'); }
      break;
    case 'ready':
      if (modeT > 20 && input.confirm()) { setMode('play'); playMusic(SONG, 1 + lvl * 0.04); }
      else if (modeT > 20 && input.pressed('back')) { sfx('back'); toSelect(); }
      break;
    case 'play': updatePlay(); break;
    case 'pause': updatePause(); break;
    case 'dead':
      if (modeT === 50) {
        if (lives <= 0) { sfx('over'); setMode('over'); }
        else { resetBall(); setMode('play'); }
      }
      break;
    case 'over':
      if (modeT > 40 && input.confirm()) startLevel(lvl);
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'win':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); startLevel(lvl + 1); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'victory':
      if (modeT > 60 && (input.confirm() || input.pressed('back'))) toSelect();
      break;
  }
}

// ---------- Desenho (640x360: o dobro das coordenadas da lógica) ----------
const X = (v) => Math.round(v * 2);
const VW = 640, VH = 360;

function drawBrick(b) {
  const r = brickRect(b), x = X(r.x), y = X(r.y), w = r.w * 2, h = r.h * 2;
  if (b.steel) { // placa de aço rebitada
    rect(ctx, x, y, w, h, '#6b7280');
    rect(ctx, x, y + 6, w, 6, '#5b626e');
    rect(ctx, x, y, w, 2, '#d1d5db');
    rect(ctx, x, y + 2, 1, h - 2, '#9ca3af');
    rect(ctx, x, y + h - 2, w, 2, '#374151');
    rect(ctx, x + w - 1, y + 2, 1, h - 4, '#374151');
    const sh = (Math.floor(t / 3) + r.x) % 90; // brilho que passa de vez em quando
    if (sh < w) rect(ctx, x + sh, y + 2, 2, h - 4, '#e5e7eb');
    for (const [dx, dy] of [[3, 3], [w - 5, 3], [3, h - 5], [w - 5, h - 5]]) { rect(ctx, x + dx, y + dy, 2, 2, '#e5e7eb'); rect(ctx, x + dx + 1, y + dy + 1, 1, 1, '#374151'); }
    return;
  }
  const col = b.max > 1 ? shade(b.col, -0.15 * (b.max - 1)) : b.col;
  const hi = shade(col, 0.45), sh = shade(col, -0.4);
  rect(ctx, x, y, w, h, col);
  rect(ctx, x, y, w, 2, hi);
  rect(ctx, x, y + 2, 1, h - 4, hi);
  rect(ctx, x, y + h - 2, w, 2, sh);
  rect(ctx, x + w - 1, y + 2, 1, h - 4, sh);
  rect(ctx, x + 3, y + 3, 6, 1, shade(col, 0.7)); // reflexo
  if (b.max > 1) for (let k = 0; k < b.hp; k++) { rect(ctx, x + w - 8 - k * 6, y + 5, 4, 3, shade(col, -0.55)); rect(ctx, x + w - 7 - k * 6, y + 5, 2, 2, shade(col, 0.65)); }
  if (b.hp < b.max) { // rachaduras
    const dk = '#000000aa';
    for (const [dx, dy] of [[17, 2], [18, 3], [18, 4], [19, 5], [20, 6], [20, 7], [21, 8], [19, 8], [18, 9]]) rect(ctx, x + dx, y + dy, 1, 1, dk);
    if (b.max - b.hp > 1) for (const [dx, dy] of [[6, 6], [7, 6], [8, 7], [9, 7], [10, 8], [9, 9], [11, 8]]) rect(ctx, x + dx, y + dy, 1, 1, dk);
  }
}

function drawCore() {
  if (!core || core.dead) return;
  const x = X(core.x), y = X(core.y), w = core.w * 2, h = core.h * 2, fl = core.flash > 0;
  const rage = core.hp < core.max / 2;
  const c = (col) => (fl ? '#ffffff' : col);
  rect(ctx, x + 4, y - 4, w - 8, 4, c('#6b7280'));
  rect(ctx, x + 4, y - 4, w - 8, 1, c('#9ca3af'));
  rect(ctx, x, y, w, h, c('#4b5563'));
  rect(ctx, x, y, w, 2, c('#9ca3af'));
  rect(ctx, x + w - 2, y + 2, 2, h - 2, c('#374151'));
  rect(ctx, x + 4, y + h, w - 8, 4, c('#374151'));
  for (let k = 0; k < 3; k++) { rect(ctx, x + 4, y + 6 + k * 5, 8, 2, c('#374151')); rect(ctx, x + w - 12, y + 6 + k * 5, 8, 2, c('#374151')); } // aberturas
  const glow = rage ? ((t >> 2) % 2 ? '#ff4d6d' : '#ffd23f') : (t >> 4) % 2 ? '#ff9f1c' : '#ffd23f';
  rect(ctx, x + 16, y + 3, 24, 18, '#111827');
  rect(ctx, x + 18, y + 4, 20, 16, '#1f2937');
  rect(ctx, x + 20, y + 6, 16, 12, glow);
  const ball = balls[0], look = ball ? Math.sign(Math.round(ball.x - (core.x + core.w / 2)) || 0) : 0;
  rect(ctx, x + 25 + look * 4, y + 9, 6, 6, '#3b0410');
  rect(ctx, x + 22, y + 7, 3, 2, '#ffffff');
  if (rage && (t >> 1) % 6 === 0) rect(ctx, x + 6 + ((t * 7) % (w - 12)), y - 6, 2, 2, '#ffd23f'); // faíscas
  // barra de vida
  box(ctx, VW / 2 - 80, X(TOP) + 4, 160, 8, '#000000', '#ff4d6d');
  const bw = Math.ceil((156 * core.hp) / core.max);
  rect(ctx, VW / 2 - 78, X(TOP) + 6, bw, 4, '#ff4d6d');
  rect(ctx, VW / 2 - 78, X(TOP) + 6, bw, 1, '#ff9fb0');
}

function drawPaddle() {
  const x = X(paddle.x - paddle.w / 2), y = X(PY), w = paddle.w * 2, h = PH * 2;
  const stunned = stun > 0 && (t >> 2) % 2;
  const body = stunned ? '#9ca3af' : '#e5e7eb', acc = stunned ? '#6b7280' : L.accent;
  rect(ctx, x + 3, y, w - 6, h, body);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, body);
  rect(ctx, x, y + 2, w, h - 4, body);
  rect(ctx, x + 6, y + 1, w - 12, 1, '#ffffff');
  rect(ctx, x + 3, y + h - 2, w - 6, 1, '#9ca3af');
  rect(ctx, x + 3, y + h - 1, w - 6, 1, '#6b7280');
  for (const ex of [x, x + w - 8]) { // pontas coloridas
    rect(ctx, ex + 1, y + 1, 7, h - 2, acc);
    rect(ctx, ex, y + 2, 8, h - 4, acc);
    rect(ctx, ex + 2, y + 2, 4, 1, shade(acc, 0.5));
  }
  rect(ctx, x + w / 2 - 4, y + 3, 8, 2, (t >> 4) % 2 ? acc : shade(acc, 0.4)); // luz central
  if (stun > 0 && (t >> 1) % 3 === 0) rect(ctx, x + ((t * 13) % w), y - 3, 2, 2, '#ffd23f');
}

function drawBalls() {
  const fire = timers.F > 0;
  for (const b of balls) {
    const c = fire ? ((t >> 1) % 2 ? '#ff4d6d' : '#ff9f1c') : '#ffffff';
    const x = X(b.x) - 2, y = X(b.y) - 2;
    rect(ctx, x + 1, y, 4, 6, c);
    rect(ctx, x, y + 1, 6, 4, c);
    rect(ctx, x + 1, y + 4, 4, 1, fire ? '#b91c1c' : '#9ca3af');
    rect(ctx, x + 1, y + 1, 2, 2, fire ? '#ffd23f' : '#ffffff');
    if (!fire) rect(ctx, x + 4, y + 3, 1, 1, '#c7cbd4');
    if (fire && !b.stuck) particles.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 6, col: '#ff9f1c' });
  }
}

function drawHud() {
  const top = X(TOP), y = 8;
  rect(ctx, 0, 0, VW, top, '#000000');
  text(ctx, `fase ${lvl + 1} - ${L.name}`, 8, y, L.accent);
  text(ctx, 'vidas', 220, y, '#9ca3af');
  for (let i = 0; i < lives; i++) { // raquetes em miniatura
    const x = 256 + i * 16;
    rect(ctx, x, y + 2, 12, 4, '#e5e7eb'); rect(ctx, x, y + 2, 3, 4, '#ff3ea5'); rect(ctx, x + 9, y + 2, 3, 4, '#ff3ea5');
  }
  let px = 352;
  for (const k of ['L', 'F', 'S']) {
    if (timers[k] <= 0 || (timers[k] < 90 && (t >> 2) % 2)) continue;
    const name = POWERS[k].name, col = POWERS[k].col;
    text(ctx, name, px, y, col);
    const bw = Math.ceil((textWidth(name) * timers[k]) / POWERS[k].time);
    rect(ctx, px, y + 9, bw, 1, col); // tempo restante
    px += textWidth(name) + 12;
  }
  text(ctx, String(score), VW - 8, y, '#ffffff', 1, 'right');
}

function drawField() {
  const top = X(TOP), wall = X(WALL), ceil = X(CEIL), left = X(LEFT), right = X(RIGHT);
  rect(ctx, 0, top, VW, VH - top, L.bg);
  ctx.globalAlpha = 0.06;
  for (let y = ceil; y < VH; y += 24) for (let x = left + ((((y - ceil) / 24) % 2) * 24); x < right; x += 48) {
    rect(ctx, x, y, 24, 24, '#ffffff');
  }
  ctx.globalAlpha = 1;
  // paredes de metal com painéis e rebites
  const metal = '#374151', edge = '#6b7280', dark = '#1f2937';
  rect(ctx, 0, top, wall, VH - top, metal); rect(ctx, right, top, wall, VH - top, metal);
  rect(ctx, 0, top, VW, wall, metal);
  for (let y = ceil + 10; y < VH; y += 40) {
    for (const x of [0, right]) { rect(ctx, x, y, wall, 1, dark); rect(ctx, x, y + 1, wall, 1, '#4b5563'); rect(ctx, x + 5, y + 18, 2, 2, edge); }
  }
  for (let x = 40; x < VW; x += 60) { rect(ctx, x, top, 1, wall, dark); rect(ctx, x + 1, top, 1, wall, '#4b5563'); rect(ctx, x + 28, top + 5, 2, 2, edge); }
  rect(ctx, 0, top, VW, 1, '#4b5563');
  rect(ctx, wall - 2, ceil, 2, VH - ceil, edge); rect(ctx, right, ceil, 2, VH - ceil, edge);
  rect(ctx, wall - 2, ceil - 2, VW - wall * 2 + 4, 2, edge);
  rect(ctx, wall - 2, ceil - 2, 1, VH - ceil + 2, '#9ca3af'); rect(ctx, right + 1, ceil - 2, 1, VH - ceil + 2, '#9ca3af');
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 4 - 2), Math.round(Math.random() * 4 - 2));
  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'BRICK BREAKER', colors: COLORS,
      levels: LEVELS.map((l) => ({ name: l.name, desc: l.desc, accent: l.accent, swatch: l.swatch })),
      sel, progress, t, player: session.label,
    });
  } else {
    drawField();
    for (const b of bricks) if (!b.dead) drawBrick(b);
    drawCore();
    for (const bm of bombs) {
      const x = X(bm.x), y = X(bm.y);
      rect(ctx, x + 1, y, 4, 8, '#ff4d6d'); rect(ctx, x, y + 1, 6, 6, '#ff4d6d');
      rect(ctx, x + 1, y + 1, 2, 2, '#ff9fb0'); rect(ctx, x + 1, y + 6, 4, 1, '#9f1239');
      rect(ctx, x + 2, y - 2, 1, 2, '#9ca3af');
      rect(ctx, x + 2, y - 4, 2, 2, (t >> 2) % 2 ? '#ffd23f' : '#ffffff');
    }
    for (const c of caps) {
      const col = POWERS[c.kind].col, x = X(c.x), y = X(c.y), w = c.w * 2, h = c.h * 2;
      rect(ctx, x + 2, y, w - 4, h, col); rect(ctx, x, y + 2, w, h - 4, col);
      rect(ctx, x + 3, y + 1, w - 6, 1, shade(col, 0.6));
      rect(ctx, x + 2, y + h - 2, w - 4, 1, shade(col, -0.35));
      text(ctx, c.kind, x + w / 2, y + 2, '#000000', 1, 'center');
    }
    if (mode !== 'dead') { drawPaddle(); drawBalls(); }
    for (const p of particles) {
      const s = p.life > 20 ? 3 : 2;
      rect(ctx, X(p.x), X(p.y), s, s, p.col);
    }
    drawHud();
    const a = L.accent;
    if (mode === 'play' && balls.some((b) => b.stuck) && (t >> 4) % 2) lo.text(ctx, 'z ou espaço lança', W / 2, 150, '#9ca3af', 1, 'center');
    if (mode === 'ready') {
      ctx.globalAlpha = 0.7; lo.rect(ctx, 0, 92, W, 64, '#000000'); ctx.globalAlpha = 1;
      lo.stext(ctx, `fase ${lvl + 1}`, W / 2, 96, a, 2, 'center');
      lo.stext(ctx, L.name, W / 2, 111, '#ffffff', 2, 'center');
      lo.text(ctx, L.desc, W / 2, 127, '#9ca3af', 1, 'center');
      if ((t >> 4) % 2) lo.text(ctx, 'enter para começar   setas movem', W / 2, 141, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`pontos ${score}`, '#ffffff'], ['enter tentar de novo', '#9ca3af'], ['esc escolher fase', '#6b7280']], '#ff4d6d', 60);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        ['parede no chão!', a, 2],
        [`bônus de vidas ${bonus}`, '#9ca3af'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        [`enter fase ${lvl + 2}   esc menu`, '#9ca3af'],
      ], a, 74);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['fortaleza destruída!', '#ffd23f', 2],
        ['o núcleo virou poeira', '#ffffff'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', a],
        ['enter voltar', '#9ca3af'],
      ], '#ffd23f', 74, 220);
    }
  }
  if (isMuted()) lo.text(ctx, 'mudo', W - 4, H - 8, '#ff4d6d', 1, 'right');
  ctx.restore();
}

const flow = createProfileFlow({
  gameId: ID, slots: 1, levels: LEVELS.length, title: 'BRICK BREAKER', colors: COLORS,
  onDone(s) {
    session = s;
    progress = s.get();
    sel = Math.min(progress.unlocked, LEVELS.length) - 1;
    setMode('select');
  },
  onExit: () => toPortal(),
});

// Depuracao: abra com ?debug
if (location.search.includes('debug')) {
  window.bb = {
    get state() { return { mode, lvl, lives, score, balls, paddle, left: bricks?.filter((b) => !b.dead && !b.steel).length, core, timers }; },
    start: startLevel,
    clear() { for (const b of bricks) if (!b.steel) b.dead = true; if (core) core.hp = 1; },
    power,
  };
}

run(update, draw);
