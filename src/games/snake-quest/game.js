// Snake Quest: cobrinha em labirintos, um diferente por fase.
import { createScreen, rect, box, block, text, stext, shade } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { LEVELS, SONG, COLS, ROWS, CELL, OY } from './levels.js';

const ID = 'snake-quest';
const { ctx, w: W, h: H } = createScreen();
const COLORS = ['#4ade80', '#bbf7d0', '#ffd23f', '#ff4d6d', '#33d6ff', '#b05cff'];
const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const GATE_TIME = 300, GATE_WARN = 70, GOLD_LIFE = 420, LIGHT = 5;

// ---------- Estado ----------
let session = null;
let progress = { unlocked: 1, best: {}, done: false };
let mode = 'profile'; // profile | select | ready | play | pause | dead | over | win | victory
let sel = 0, lvl = 0, L = LEVELS[0];
let grid, snake, dir, queue, grow, stepT, fruit, gold, eaten, lives, score, bonus, newBest;
let gateT = 0, gatePhase = 0, portals = {};
let t = 0, modeT = 0, shake = 0, pauseSel = 0, particles = [];

const setMode = (m) => { mode = m; modeT = 0; };
const speed = () => Math.max(3, L.speed - Math.floor(eaten / 4));
const cell = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? '#' : grid[y][x]);
const gateOpen = (ch) => (ch === '1' ? gatePhase === 0 : gatePhase === 1);
const blocked = (x, y) => {
  const c = cell(x, y);
  return c === '#' || ((c === '1' || c === '2') && !gateOpen(c));
};
const onSnake = (x, y) => snake.some((s) => s.x === x && s.y === y);

// ---------- Fase ----------
function startLevel(i) {
  lvl = i; L = LEVELS[i];
  grid = L.build();
  portals = {};
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const c = grid[y][x];
    if (c === 'a' || c === 'b') (portals[c] ??= []).push({ x, y });
  }
  eaten = 0; lives = 3; score = 0; bonus = 0; newBest = false;
  gateT = 0; gatePhase = 0; gold = null; particles = [];
  resetSnake();
  placeFruit();
  stopMusic();
  setMode('ready');
}

function resetSnake() {
  const s = L.start, d = DIRS[s.dir];
  snake = [0, 1, 2, 3].map((k) => ({ x: s.x - d.x * k, y: s.y - d.y * k }));
  dir = s.dir; queue = []; grow = 0; stepT = 0;
}

function freeCell(minDist = 4) {
  for (let tries = 0; tries < 500; tries++) {
    const x = 1 + Math.floor(Math.random() * (COLS - 2)), y = 1 + Math.floor(Math.random() * (ROWS - 2));
    if (cell(x, y) !== '.' || onSnake(x, y)) continue;
    if (fruit && fruit.x === x && fruit.y === y) continue;
    if (Math.abs(x - snake[0].x) + Math.abs(y - snake[0].y) < minDist) continue;
    return { x, y };
  }
  return null;
}
function placeFruit() { fruit = null; fruit = freeCell(); }

function burst(cx, cy, col, n = 10) {
  const x = cx * CELL + 4, y = OY + cy * CELL + 4;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * 1.8;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 14 + Math.random() * 16, col });
  }
}

// ---------- Movimento ----------
function step() {
  if (queue.length) {
    const nd = queue.shift();
    if (nd !== OPP[dir]) dir = nd;
  }
  const d = DIRS[dir];
  let nx = snake[0].x + d.x, ny = snake[0].y + d.y;
  const c = cell(nx, ny);
  if (portals[c]) { // sai pelo outro portal do par
    const other = portals[c].find((p) => p.x !== nx || p.y !== ny);
    nx = other.x; ny = other.y;
    sfx('rotate');
  }
  const body = grow > 0 ? snake : snake.slice(0, -1);
  if (blocked(nx, ny) || body.some((s) => s.x === nx && s.y === ny)) return die();
  snake.unshift({ x: nx, y: ny });
  if (grow > 0) grow--; else snake.pop();

  if (fruit && nx === fruit.x && ny === fruit.y) {
    eaten++; grow += 2; score += 100 + lvl * 25;
    burst(nx, ny, '#ff4d6d');
    sfx('gem');
    if (eaten >= L.goal) return levelClear();
    placeFruit();
    if (!gold && Math.random() < 0.25) { const g = freeCell(6); if (g) gold = { ...g, life: GOLD_LIFE }; }
  } else if (gold && nx === gold.x && ny === gold.y) {
    score += 500; grow += 1;
    burst(nx, ny, '#ffd23f', 16);
    sfx('heart');
    gold = null;
  }
}

function die() {
  lives--; shake = 10;
  for (const s of snake) burst(s.x, s.y, '#4ade80', 3);
  sfx(lives > 0 ? 'hurt' : 'die');
  if (lives <= 0) stopMusic();
  setMode('dead');
}

function updateGates() {
  if (!['1', '2'].some((g) => grid.some((row) => row.includes(g)))) return;
  if (++gateT < GATE_TIME) return;
  // so fecha quando nao tem cobra em cima da comporta que vai fechar
  const closing = gatePhase === 0 ? '1' : '2';
  if (snake.some((s) => cell(s.x, s.y) === closing)) return;
  gateT = 0; gatePhase = 1 - gatePhase;
  sfx('land');
}

function levelClear() {
  bonus = lives * 300;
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

function readTurns() {
  for (const d of ['up', 'down', 'left', 'right']) {
    if (!input.pressed(d)) continue;
    const last = queue.length ? queue[queue.length - 1] : dir;
    if (d !== last && d !== OPP[last] && queue.length < 2) queue.push(d);
  }
}

function updatePlay() {
  if (input.pressed('back') || input.pressed('start')) {
    pauseSel = 0; sfx('pause'); stopMusic(); setMode('pause');
    return;
  }
  readTurns();
  updateGates();
  if (gold && --gold.life <= 0) gold = null;
  if (++stepT >= speed()) { stepT = 0; step(); }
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
  particles = particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.94; return --p.life > 0; });

  switch (mode) {
    case 'profile': flow.update(); break;
    case 'select':
      sel = navigate(sel, LEVELS.length);
      if (input.confirm()) {
        if (sel < progress.unlocked) { sfx('confirm'); startLevel(sel); } else sfx('locked');
      }
      if (input.pressed('back')) { sfx('back'); flow.reset(); setMode('profile'); }
      break;
    case 'ready': {
      const any = ['up', 'down', 'left', 'right'].find((d) => input.pressed(d) && d !== OPP[dir]);
      if (modeT > 20 && (input.confirm() || any)) {
        if (any) dir = any;
        setMode('play'); playMusic(SONG, 1 + lvl * 0.04);
      } else if (modeT > 20 && input.pressed('back')) { sfx('back'); toSelect(); }
      break;
    }
    case 'play': updatePlay(); break;
    case 'pause': updatePause(); break;
    case 'dead':
      if (modeT === 50) {
        if (lives <= 0) { sfx('over'); setMode('over'); }
        else { resetSnake(); if (fruit && onSnake(fruit.x, fruit.y)) placeFruit(); stopMusic(); setMode('ready'); }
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

// ---------- Desenho ----------
function drawBoard() {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = x * CELL, py = OY + y * CELL, c = grid[y][x];
      rect(ctx, px, py, CELL, CELL, (x + y) % 2 ? L.bg : L.bg2);
      if (c === '#') block(ctx, px, py, CELL, L.wall);
      else if (c === '1' || c === '2') {
        const open = gateOpen(c);
        const warn = gateT > GATE_TIME - GATE_WARN && open && (t >> 3) % 2;
        if (!open) {
          block(ctx, px, py, CELL, '#ff9f1c');
          rect(ctx, px + 1, py + 3, 6, 2, '#7c2d12');
        } else {
          box(ctx, px + 1, py + 1, 6, 6, null, warn ? '#ff4d6d' : shade('#ff9f1c', -0.4));
        }
      } else if (portals[c]) {
        const col = c === 'a' ? '#33d6ff' : '#ff3ea5', k = (t >> 2) % 4;
        box(ctx, px, py, 8, 8, null, col);
        box(ctx, px + 2, py + 2, 4, 4, null, k < 2 ? '#ffffff' : col);
        if (k === 0) rect(ctx, px + 3, py + 3, 2, 2, '#ffffff');
      }
    }
  }
}

function drawFruit(f, gold) {
  const px = f.x * CELL, py = OY + f.y * CELL, bobY = Math.round(Math.sin(t / 8));
  if (gold) {
    if (f.life < 120 && (t >> 2) % 2) return;
    const c = (t >> 3) % 2 ? '#ffd23f' : '#fff3b0';
    rect(ctx, px + 1, py + 3 + bobY, 6, 2, c); rect(ctx, px + 3, py + 1 + bobY, 2, 6, c); rect(ctx, px + 2, py + 2 + bobY, 4, 4, c);
    return;
  }
  rect(ctx, px + 1, py + 2 + bobY, 6, 5, '#ff4d6d');
  rect(ctx, px + 2, py + 1 + bobY, 4, 7, '#ff4d6d');
  rect(ctx, px + 2, py + 3 + bobY, 1, 2, '#ffb3c1');
  rect(ctx, px + 4, py + bobY, 1, 2, '#7c4a1e');
  rect(ctx, px + 5, py + bobY, 2, 1, '#4ade80');
}

function drawSnake() {
  if (mode === 'dead' || mode === 'over') return;
  const n = snake.length;
  for (let i = n - 1; i >= 0; i--) {
    const s = snake[i], px = s.x * CELL, py = OY + s.y * CELL;
    const col = i === 0 ? '#bbf7d0' : i % 2 ? '#4ade80' : '#22c55e';
    const inset = i === n - 1 ? 2 : 1;
    rect(ctx, px + inset, py + inset, CELL - inset * 2, CELL - inset * 2, col);
    const prev = snake[i - 1]; // liga com o segmento da frente (se for vizinho)
    if (prev && Math.abs(prev.x - s.x) + Math.abs(prev.y - s.y) === 1) {
      rect(ctx, px + 1 + (prev.x - s.x) * 4, py + 1 + (prev.y - s.y) * 4, 6, 6, i - 1 === 0 ? '#bbf7d0' : col);
    }
  }
  // olhos
  const h = snake[0], d = DIRS[dir], px = h.x * CELL, py = OY + h.y * CELL;
  const ex = d.x ? [px + 4 + d.x, px + 4 + d.x] : [px + 2, px + 5];
  const ey = d.y ? [py + 4 + d.y, py + 4 + d.y] : [py + 2, py + 5];
  for (let k = 0; k < 2; k++) rect(ctx, ex[k] - (d.x > 0 ? 0 : d.x < 0 ? 1 : 0), ey[k] - (d.y < 0 ? 1 : 0), 1, 1, '#0b1630');
  if ((t >> 4) % 4 === 0) rect(ctx, px + 4 + d.x * 4, py + 4 + d.y * 4, 1, 1, '#ff4d6d'); // linguinha
}

function drawDark() {
  const h = snake[0];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.hypot(x - h.x, y - h.y);
      if (d < LIGHT - 1) continue;
      ctx.globalAlpha = d < LIGHT ? 0.55 : d < LIGHT + 1 ? 0.85 : 1;
      rect(ctx, x * CELL, OY + y * CELL, CELL, CELL, '#000000');
    }
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  rect(ctx, 0, 0, W, OY, '#000000');
  text(ctx, `fase ${lvl + 1} - ${L.name}`, 3, 3, L.accent);
  text(ctx, `frutas ${eaten}/${L.goal}`, 150, 3, '#ff4d6d', 1, 'center');
  text(ctx, 'vidas', 196, 3, '#9ca3af');
  for (let i = 0; i < 3; i++) rect(ctx, 218 + i * 6, 3, 5, 5, i < lives ? '#4ade80' : '#333344');
  text(ctx, String(score), W - 3, 3, '#ffffff', 1, 'right');
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1));
  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'SNAKE QUEST', colors: COLORS,
      levels: LEVELS.map((l) => ({ name: l.name, desc: l.desc, accent: l.accent, swatch: l.swatch })),
      sel, progress, t, player: session.label,
    });
  } else {
    drawBoard();
    if (L.dark) drawDark();
    drawSnake();
    if (fruit) drawFruit(fruit, false);
    if (gold) drawFruit(gold, true);
    for (const p of particles) rect(ctx, p.x, p.y, 2, 2, p.col);
    drawHud();
    const a = L.accent;
    if (mode === 'ready') {
      ctx.globalAlpha = 0.7; rect(ctx, 0, 50, W, 76, '#000000'); ctx.globalAlpha = 1;
      stext(ctx, `fase ${lvl + 1}`, W / 2, 56, a, 2, 'center');
      stext(ctx, L.name, W / 2, 72, '#ffffff', 3, 'center');
      text(ctx, L.desc, W / 2, 94, '#9ca3af', 1, 'center');
      if ((t >> 4) % 2) text(ctx, 'setas para comecar', W / 2, 110, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`frutas ${eaten}/${L.goal}   pontos ${score}`, '#ffffff'], ['enter tentar de novo', '#9ca3af'], ['esc escolher fase', '#6b7280']], '#ff4d6d', 60);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        ['fase completa!', a, 2],
        [`bonus ${bonus}`, '#9ca3af'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        [`enter fase ${lvl + 2}   esc menu`, '#9ca3af'],
      ], a, 74);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['voce saiu da caverna!', '#ffd23f', 2],
        ['todos os labirintos vencidos', '#ffffff'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', a],
        ['enter voltar', '#9ca3af'],
      ], '#ffd23f', 74, 220);
    }
  }
  if (isMuted()) text(ctx, 'mudo', W - 4, H - 8, '#ff4d6d', 1, 'right');
  ctx.restore();
}

const flow = createProfileFlow({
  gameId: ID, slots: 1, levels: LEVELS.length, title: 'SNAKE QUEST', colors: COLORS,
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
  window.sq = {
    get state() { return { mode, lvl, eaten, lives, score, dir, head: snake?.[0], len: snake?.length, fruit, gatePhase }; },
    start: startLevel,
    get snake() { return snake; }, get portals() { return portals; }, blocked, cell,
    turn(d) { queue = [d]; },
    eat() { if (fruit) { snake[0] = { ...fruit }; eaten++; if (eaten >= L.goal) levelClear(); else placeFruit(); } },
  };
}

run(update, draw);
