// Snake Quest: cobrinha em labirintos, um diferente por fase. Roda em 640x360; a lógica
// (grade, CELL e OY de levels.js, partículas e window.sq) continua em coordenadas de 320x180.
import { createScreen, rect, box, text, shade, sprite, lo } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { LEVELS, SONG, COLS, ROWS, CELL, OY } from './levels.js';

const ID = 'snake-quest';
const { ctx } = createScreen(640, 360);
const W = 320, H = 180; // tela lógica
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

// ---------- Desenho (640x360: casas de 16 pixels, o dobro da lógica) ----------
const CS = CELL * 2, VOY = OY * 2, VW = 640, VH = 360;
const X = (v) => Math.round(v * 2);
const cx0 = (x) => x * CS, cy0 = (y) => VOY + y * CS;

const pad = (rows) => rows.map((r) => r.padEnd(16, '.'));
const APPLE = pad([
  '........b',
  '.......b.gg',
  '......b.gGgg',
  '...rrrrbrrrr',
  '..rRRrrrrrrrr',
  '.rRWRrrrrrrrrr',
  '.rRRrrrrrrrrrr',
  '.rRrrrrrrrrrrd',
  '.rrrrrrrrrrrrd',
  '.rrrrrrrrrrrdd',
  '..rrrrrrrrrrdd',
  '..rrrrrrrrrdd',
  '...rrrrrrrdd',
  '....rrr.rdd',
]);
const APPLE_PAL = { r: '#ff4d6d', R: '#ff9fb0', W: '#ffffff', d: '#be123c', b: '#7c4a1e', g: '#4ade80', G: '#bbf7d0' };
const STAR = pad([
  '.......y',
  '.......y',
  '......yYy',
  '......yYy',
  'yyyyyyYWYyyyyyy',
  '.yyYYYYWYYYYyy',
  '..yyYYYYYYYyy',
  '...yyYYYYYyy',
  '....yYYYYYy',
  '...yYYyyyYYy',
  '...yYy...yYy',
  '..yYy.....yYy',
  '..yy.......yy',
]);

function drawWall(px, py, col) {
  const hi = shade(col, 0.35), sh = shade(col, -0.35), mortar = shade(col, -0.6);
  rect(ctx, px, py, CS, CS, col);
  rect(ctx, px, py, CS, 1, hi);
  rect(ctx, px, py + 8, CS, 1, hi);
  rect(ctx, px, py + 7, CS, 1, mortar);
  rect(ctx, px, py + 15, CS, 1, mortar);
  rect(ctx, px + 10, py, 1, 7, mortar);
  rect(ctx, px + 3, py + 8, 1, 7, mortar);
  rect(ctx, px + 11, py + 1, 1, 6, sh);
  rect(ctx, px + 4, py + 9, 1, 6, sh);
}

function drawBoard() {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = cx0(x), py = cy0(y), c = grid[y][x];
      const bg = (x + y) % 2 ? L.bg : L.bg2;
      rect(ctx, px, py, CS, CS, bg);
      const h = (x * 7 + y * 13) % 5;
      if (h === 0) { rect(ctx, px + 3, py + 5, 1, 1, shade(bg, 0.18)); rect(ctx, px + 11, py + 10, 1, 1, shade(bg, 0.18)); }
      else if (h === 2) rect(ctx, px + 8, py + 3, 1, 2, shade(bg, 0.12));
      if (c === '#') drawWall(px, py, L.wall);
      else if (c === '1' || c === '2') {
        const open = gateOpen(c);
        const warn = gateT > GATE_TIME - GATE_WARN && open && (t >> 3) % 2;
        if (!open) {
          rect(ctx, px, py, CS, CS, '#7c2d12');
          rect(ctx, px + 1, py + 1, CS - 2, CS - 2, '#ff9f1c');
          rect(ctx, px + 1, py + 1, CS - 2, 1, '#ffd08a');
          for (let k = 0; k < 4; k++) rect(ctx, px + 1 + k * 4, py + 4, 2, 8, '#7c2d12'); // grade
          rect(ctx, px + 1, py + 13, CS - 2, 2, '#c2410c');
        } else {
          const col = warn ? '#ff4d6d' : shade('#ff9f1c', -0.45);
          for (let k = 0; k < 6; k++) { // contorno tracejado no chão
            rect(ctx, px + 2 + k * 2, py + 2, 1, 1, col); rect(ctx, px + 2 + k * 2, py + 13, 1, 1, col);
            rect(ctx, px + 2, py + 2 + k * 2, 1, 1, col); rect(ctx, px + 13, py + 2 + k * 2, 1, 1, col);
          }
        }
      } else if (portals[c]) {
        const col = c === 'a' ? '#33d6ff' : '#ff3ea5', k = (t >> 2) % 4;
        rect(ctx, px + 1, py + 1, 14, 14, shade(col, -0.75));
        box(ctx, px + 1, py + 1, 14, 14, null, col);
        box(ctx, px + 4, py + 4, 8, 8, null, k < 2 ? '#ffffff' : shade(col, 0.3));
        rect(ctx, px + 7, py + 7, 2, 2, k === 0 ? '#ffffff' : col);
        const a = t / 8;
        for (let j = 0; j < 4; j++) { // faíscas girando
          const aa = a + (j * Math.PI) / 2;
          rect(ctx, px + 7 + Math.round(Math.cos(aa) * 5), py + 7 + Math.round(Math.sin(aa) * 5), 2, 2, j % 2 ? '#ffffff' : col);
        }
      }
    }
  }
}

function drawFruit(f, isGold) {
  const px = cx0(f.x), py = cy0(f.y) + Math.round(Math.sin(t / 8) * 2);
  if (isGold) {
    if (f.life < 120 && (t >> 2) % 2) return;
    const c = (t >> 3) % 2;
    sprite(ctx, STAR, { y: c ? '#ffb703' : '#ffd23f', Y: c ? '#ffd23f' : '#fff3b0', W: '#ffffff' }, px, py + 1);
    if ((t >> 2) % 6 === 0) rect(ctx, px + 13, py, 2, 2, '#ffffff');
    return;
  }
  sprite(ctx, APPLE, APPLE_PAL, px, py + 1);
}

function drawSnake() {
  if (mode === 'dead' || mode === 'over') return;
  const n = snake.length;
  const pos = (s) => [cx0(s.x), cy0(s.y)];
  const joined = (a, b) => b && Math.abs(b.x - a.x) + Math.abs(b.y - a.y) === 1;
  // contorno escuro primeiro, depois o corpo por cima
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const s = snake[i], [px, py] = pos(s), prev = snake[i - 1];
      const col = pass === 0 ? '#14532d' : i === 0 ? '#bbf7d0' : i % 2 ? '#4ade80' : '#22c55e';
      const ins = (i === n - 1 ? 4 : 2) - (pass === 0 ? 1 : 0);
      rect(ctx, px + ins, py + ins, CS - ins * 2, CS - ins * 2, col);
      if (joined(s, prev)) {
        const b = 2 - (pass === 0 ? 1 : 0);
        rect(ctx, px + b + (prev.x - s.x) * 8, py + b + (prev.y - s.y) * 8, CS - b * 2, CS - b * 2, pass === 0 ? col : i - 1 === 0 ? '#bbf7d0' : col);
      }
      if (pass === 1 && i > 0) { // escamas
        rect(ctx, px + ins + 1, py + ins + 1, 4, 1, shade(col, 0.45));
        rect(ctx, px + 7, py + 7, 2, 2, shade(col, -0.3));
      }
    }
  }
  // cabeça: olhos virados para a frente e linguinha
  const h = snake[0], d = DIRS[dir], [px, py] = pos(h);
  const sx = -d.y, sy = d.x;
  for (const side of [-1, 1]) {
    const ex = px + 8 + d.x * 2 + sx * 4 * side, ey = py + 8 + d.y * 2 + sy * 4 * side;
    rect(ctx, ex - 2, ey - 2, 4, 4, '#ffffff');
    rect(ctx, ex - 1 + d.x, ey - 1 + d.y, 2, 2, '#0b1630');
  }
  if ((t >> 4) % 4 === 0) {
    const red = '#ff4d6d';
    if (d.x) {
      const x0 = d.x > 0 ? px + 16 : px - 4;
      rect(ctx, x0, py + 7, 4, 2, red);
      rect(ctx, d.x > 0 ? x0 + 3 : x0, py + 6, 1, 1, red); rect(ctx, d.x > 0 ? x0 + 3 : x0, py + 9, 1, 1, red);
    } else {
      const y0 = d.y > 0 ? py + 16 : py - 4;
      rect(ctx, px + 7, y0, 2, 4, red);
      rect(ctx, px + 6, d.y > 0 ? y0 + 3 : y0, 1, 1, red); rect(ctx, px + 9, d.y > 0 ? y0 + 3 : y0, 1, 1, red);
    }
  }
}

// Caverna escura: só a luz em volta da cabeça, em blocos de 8 pixels (meia casa)
function drawDark() {
  const h = snake[0];
  for (let y = 0; y < ROWS * 2; y++) {
    for (let x = 0; x < COLS * 2; x++) {
      const d = Math.hypot((x - 0.5) / 2 - h.x, (y - 0.5) / 2 - h.y);
      if (d < LIGHT - 1.25) continue;
      ctx.globalAlpha = d < LIGHT - 0.5 ? 0.35 : d < LIGHT ? 0.6 : d < LIGHT + 0.75 ? 0.85 : 1;
      rect(ctx, x * 8, VOY + y * 8, 8, 8, '#000000');
    }
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  rect(ctx, 0, 0, VW, VOY, '#000000');
  rect(ctx, 0, VOY - 1, VW, 1, shade(L.accent, -0.6));
  const y = 9;
  text(ctx, `fase ${lvl + 1} - ${L.name}`, 8, y, L.accent);
  sprite(ctx, APPLE, APPLE_PAL, 262, y - 5);
  text(ctx, `${eaten}/${L.goal}`, 282, y, '#ff4d6d');
  for (let i = 0; i < Math.min(L.goal, 20); i++) rect(ctx, 322 + i * 5, y + 2, 4, 3, i < eaten ? '#ff4d6d' : '#331a22');
  text(ctx, 'vidas', 440, y, '#9ca3af');
  for (let i = 0; i < 3; i++) {
    const on = i < lives, x = 476 + i * 14;
    rect(ctx, x, y - 1, 10, 9, on ? '#14532d' : '#222230');
    rect(ctx, x + 1, y, 8, 7, on ? '#4ade80' : '#333344');
    if (on) { rect(ctx, x + 5, y + 2, 2, 2, '#ffffff'); rect(ctx, x + 6, y + 3, 1, 1, '#0b1630'); }
  }
  text(ctx, String(score), VW - 8, y, '#ffffff', 1, 'right');
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 4 - 2), Math.round(Math.random() * 4 - 2));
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
    for (const p of particles) {
      const s = p.life > 18 ? 3 : 2;
      rect(ctx, X(p.x), X(p.y), s, s, p.col);
    }
    drawHud();
    const a = L.accent;
    if (mode === 'ready') {
      ctx.globalAlpha = 0.7; lo.rect(ctx, 0, 50, W, 78, '#000000'); ctx.globalAlpha = 1;
      lo.stext(ctx, `fase ${lvl + 1}`, W / 2, 56, a, 2, 'center');
      lo.stext(ctx, L.name, W / 2, 74, '#ffffff', 3, 'center');
      lo.text(ctx, L.desc, W / 2, 97, '#9ca3af', 1, 'center');
      if ((t >> 4) % 2) lo.text(ctx, 'setas para começar', W / 2, 112, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`frutas ${eaten}/${L.goal}   pontos ${score}`, '#ffffff'], ['enter tentar de novo', '#9ca3af'], ['esc escolher fase', '#6b7280']], '#ff4d6d', 60);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        ['fase completa!', a, 2],
        [`bônus ${bonus}`, '#9ca3af'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        [`enter fase ${lvl + 2}   esc menu`, '#9ca3af'],
      ], a, 74);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['você saiu da caverna!', '#ffd23f', 2],
        ['todos os labirintos vencidos', '#ffffff'],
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
