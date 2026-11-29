import { createScreen, rect, box, block, text, stext, shade } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { save } from '../../engine/save.js';
import { LEVELS, GARBAGE, SONG } from './levels.js';

const ID = 'block-drop';
const { ctx, w: W, h: H } = createScreen();

const COLS = 10, ROWS = 20, CELL = 8;
const BX = 120, BY = 10; // canto do tabuleiro
const LOCK_DELAY = 30, MAX_LOCK_RESETS = 15;

const SHAPES = {
  I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
  S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
  Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
  J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
  L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
};
const TYPES = 'IOTSZJL';
const PAUSE_ITEMS = ['Continuar', 'Reiniciar fase', 'Escolher fase', 'Sair para o portal'];

// ---------- Estado ----------
let progress = save.game(ID);
let mode = 'select'; // select | ready | play | pause | over | win | victory
let sel = Math.min(progress.unlocked, LEVELS.length) - 1;
let lvl = 0, L = LEVELS[0];
let board, piece, queue, bag, lines, score, grav, lockT, lockN, clearing, clearT, riseT;
let t = 0, modeT = 0, shake = 0, pauseSel = 0, newBest = false;
let particles = [];

function setMode(m) { mode = m; modeT = 0; }
function colorOf(v) { return v === 8 ? GARBAGE : L.colors[v - 1]; }
function speed() { return Math.max(4, L.speed - Math.floor(lines / 3) * L.speedStep); }

// ---------- Tabuleiro e peças ----------
const emptyRow = () => Array(COLS).fill(0);

function garbageRow() {
  const r = Array(COLS).fill(8);
  const hole = (Math.random() * COLS) | 0;
  r[hole] = 0;
  if (Math.random() < 0.3) r[(hole + 1 + ((Math.random() * (COLS - 1)) | 0)) % COLS] = 0;
  return r;
}

function nextType() {
  if (!bag.length) {
    bag = [...TYPES];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  return bag.pop();
}

function makePiece(type) {
  const m = SHAPES[type].map((r) => r.slice());
  return { type, m, c: TYPES.indexOf(type) + 1, x: Math.floor((COLS - m.length) / 2), y: type === 'I' ? -1 : 0 };
}

function fits(m, x, y) {
  for (let r = 0; r < m.length; r++)
    for (let c = 0; c < m.length; c++) {
      if (!m[r][c]) continue;
      const bx = x + c, by = y + r;
      if (bx < 0 || bx >= COLS || by >= ROWS) return false;
      if (by >= 0 && board[by][bx]) return false;
    }
  return true;
}

function rotate(m, dir) {
  const n = m.length;
  return m.map((row, r) => row.map((_, c) => (dir > 0 ? m[n - 1 - c][r] : m[c][n - 1 - r])));
}

function grounded() { return !fits(piece.m, piece.x, piece.y + 1); }

function afterMove() {
  if (grounded() && lockN < MAX_LOCK_RESETS) { lockT = 0; lockN++; }
}

function tryMove(dx) {
  if (fits(piece.m, piece.x + dx, piece.y)) { piece.x += dx; sfx('move'); afterMove(); }
}

function tryRotate(dir) {
  const m = rotate(piece.m, dir);
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1]]) {
    if (fits(m, piece.x + dx, piece.y + dy)) {
      piece.m = m; piece.x += dx; piece.y += dy;
      sfx('rotate'); afterMove();
      return;
    }
  }
}

function ghostY() {
  let y = piece.y;
  while (fits(piece.m, piece.x, y + 1)) y++;
  return y;
}

function spawn() {
  piece = makePiece(queue.shift());
  queue.push(nextType());
  grav = 0; lockT = 0; lockN = 0;
  if (!fits(piece.m, piece.x, piece.y)) gameOver();
}

function lock() {
  let overflow = false;
  piece.m.forEach((row, r) => row.forEach((v, c) => {
    if (!v) return;
    const by = piece.y + r;
    if (by < 0) overflow = true;
    else board[by][piece.x + c] = piece.c;
  }));
  piece = null;
  if (overflow) return gameOver();

  const full = [];
  for (let r = 0; r < ROWS; r++) if (board[r].every((v) => v)) full.push(r);
  if (full.length) {
    clearing = full;
    clearT = 20;
    lines += full.length;
    score += [0, 100, 300, 500, 800][full.length] * (lvl + 1);
    sfx(full.length === 4 ? 'quad' : 'line');
    for (const r of full)
      for (let c = 0; c < COLS; c++)
        for (let k = 0; k < 2; k++)
          particles.push({
            x: BX + c * CELL + 4, y: BY + r * CELL + 4,
            vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2.5,
            life: 30 + Math.random() * 20, col: colorOf(board[r][c]),
          });
  } else {
    sfx('land');
    spawn();
  }
}

function finishClear() {
  board = board.filter((_, r) => !clearing.includes(r));
  while (board.length < ROWS) board.unshift(emptyRow());
  clearing = null;
  if (lines >= L.goal) levelComplete();
  else spawn();
}

function riseGarbage() {
  if (board[0].some((v) => v)) return gameOver();
  board.shift();
  board.push(garbageRow());
  sfx('rise');
  shake = 8;
  if (piece && !fits(piece.m, piece.x, piece.y)) piece.y--;
  if (piece && !fits(piece.m, piece.x, piece.y)) gameOver();
}

// ---------- Fluxo de fases ----------
function startLevel(i) {
  lvl = i; L = LEVELS[i];
  board = Array.from({ length: ROWS }, emptyRow);
  for (let g = 0; g < L.garbage; g++) board[ROWS - 1 - g] = garbageRow();
  bag = [];
  queue = [nextType(), nextType(), nextType()];
  piece = null; clearing = null;
  lines = 0; score = 0; riseT = 0; particles = []; newBest = false;
  stopMusic();
  setMode('ready');
}

function recordScore() {
  const prev = progress.best[lvl] || 0;
  newBest = score > prev;
  if (newBest) progress.best[lvl] = score;
}

function levelComplete() {
  stopMusic();
  sfx('win');
  recordScore();
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, lvl + 2));
  if (lvl === LEVELS.length - 1) progress.done = true;
  save.setGame(ID, progress);
  setMode(lvl === LEVELS.length - 1 ? 'victory' : 'win');
}

function gameOver() {
  stopMusic();
  sfx('over');
  recordScore();
  save.setGame(ID, progress);
  setMode('over');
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

// ---------- Update ----------
function updateSelect() {
  if (input.repeat('up')) { sel = (sel + LEVELS.length - 1) % LEVELS.length; sfx('select'); }
  if (input.repeat('down')) { sel = (sel + 1) % LEVELS.length; sfx('select'); }
  if (input.confirm()) {
    if (sel < progress.unlocked) { sfx('confirm'); startLevel(sel); }
    else sfx('locked');
  }
  if (input.pressed('back')) { sfx('back'); toPortal(); }
}

function updatePlay() {
  if (input.pressed('back') || input.pressed('start')) {
    pauseSel = 0; sfx('pause'); stopMusic(); setMode('pause');
    return;
  }
  if (clearing) {
    if (--clearT <= 0) finishClear();
    return;
  }
  if (L.rise && ++riseT >= L.rise) {
    riseT = 0;
    riseGarbage();
    if (mode !== 'play') return;
  }
  if (!piece) return;

  if (input.repeat('left', 10, 3)) tryMove(-1);
  if (input.repeat('right', 10, 3)) tryMove(1);
  if (input.pressed('up') || input.pressed('a')) tryRotate(1);
  if (input.pressed('b')) tryRotate(-1);
  if (input.pressed('c')) {
    const gy = ghostY();
    score += 2 * (gy - piece.y);
    piece.y = gy;
    shake = 5;
    sfx('hard');
    lock();
    return;
  }

  const soft = input.held('down');
  if (++grav >= (soft ? 2 : speed())) {
    grav = 0;
    if (!grounded()) { piece.y++; if (soft) score += 1; }
  }
  if (grounded()) {
    if (++lockT >= (soft ? 8 : LOCK_DELAY)) lock();
  } else lockT = 0;
}

function updatePause() {
  if (input.repeat('up')) { pauseSel = (pauseSel + PAUSE_ITEMS.length - 1) % PAUSE_ITEMS.length; sfx('select'); }
  if (input.repeat('down')) { pauseSel = (pauseSel + 1) % PAUSE_ITEMS.length; sfx('select'); }
  const resume = () => { sfx('confirm'); setMode('play'); playMusic(SONG, L.tempo); };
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
  particles = particles.filter((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.12;
    return --p.life > 0;
  });

  switch (mode) {
    case 'select': updateSelect(); break;
    case 'ready':
      if (modeT === 1 || modeT === 30) sfx('tick');
      if (modeT === 60) sfx('go');
      if (modeT === 80) { setMode('play'); spawn(); playMusic(SONG, L.tempo); }
      break;
    case 'play': updatePlay(); break;
    case 'pause': updatePause(); break;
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
function drawBackground(bg, accent) {
  rect(ctx, 0, 0, W, H, bg);
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 24; i++) {
    const x = (i * 41) % W;
    const y = ((t * 0.15 * (1 + (i % 3)) + i * 53) % (H + 16)) - 16;
    rect(ctx, x, y, 6, 6, accent);
  }
  ctx.globalAlpha = 1;
}

function drawPieceMini(type, cx, cy, s) {
  const m = SHAPES[type];
  let minR = 9, maxR = -1, minC = 9, maxC = -1;
  m.forEach((row, r) => row.forEach((v, c) => {
    if (v) { minR = Math.min(minR, r); maxR = Math.max(maxR, r); minC = Math.min(minC, c); maxC = Math.max(maxC, c); }
  }));
  const w = (maxC - minC + 1) * s, h = (maxR - minR + 1) * s;
  const col = L.colors[TYPES.indexOf(type)];
  m.forEach((row, r) => row.forEach((v, c) => {
    if (v) block(ctx, Math.round(cx - w / 2) + (c - minC) * s, Math.round(cy - h / 2) + (r - minR) * s, s, col);
  }));
}

function drawBoard() {
  const f = L.frame;
  box(ctx, BX - 2, BY - 2, COLS * CELL + 4, ROWS * CELL + 4, '#05050c', shade(f, -0.2));
  box(ctx, BX - 1, BY - 1, COLS * CELL + 2, ROWS * CELL + 2, null, shade(f, -0.6));
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) rect(ctx, BX + c * CELL + 3, BY + r * CELL + 3, 1, 1, '#1c1c2e');

  const grayFrom = mode === 'over' ? ROWS - Math.floor(modeT / 1.5) : ROWS;
  for (let r = 0; r < ROWS; r++) {
    const flashing = clearing?.includes(r);
    for (let c = 0; c < COLS; c++) {
      const v = board[r][c];
      if (!v) continue;
      let col = colorOf(v);
      if (flashing) col = (clearT >> 1) % 2 ? '#ffffff' : col;
      else if (r >= grayFrom) col = '#3a3a48';
      block(ctx, BX + c * CELL, BY + r * CELL, CELL, col);
    }
  }

  if (piece && (mode === 'play' || mode === 'pause')) {
    const col = colorOf(piece.c);
    const gy = ghostY();
    piece.m.forEach((row, r) => row.forEach((v, c) => {
      if (!v || gy + r < 0) return;
      box(ctx, BX + (piece.x + c) * CELL, BY + (gy + r) * CELL, CELL, CELL, null, shade(col, -0.35));
    }));
    piece.m.forEach((row, r) => row.forEach((v, c) => {
      if (!v || piece.y + r < 0) return;
      block(ctx, BX + (piece.x + c) * CELL, BY + (piece.y + r) * CELL, CELL, col);
    }));
  }

  if (L.rise && mode === 'play' && L.rise - riseT < 180 && (t >> 3) % 2) {
    rect(ctx, BX - 2, BY + ROWS * CELL + 1, COLS * CELL + 4, 2, '#ff2d2d');
  }
}

function drawHud() {
  const f = L.frame;
  // Painel esquerdo
  box(ctx, 14, 10, 98, 160, '#0008', shade(f, -0.5));
  stext(ctx, `Fase ${lvl + 1}`, 63, 16, f, 2, 'center');
  text(ctx, L.name, 63, 30, '#ffffff', 1, 'center');
  text(ctx, 'linhas', 22, 46, '#9ca3af');
  stext(ctx, `${Math.min(lines, L.goal)}/${L.goal}`, 22, 54, '#ffffff', 2);
  box(ctx, 22, 68, 82, 5, '#000', shade(f, -0.4));
  rect(ctx, 23, 69, Math.round(80 * Math.min(1, lines / L.goal)), 3, f);
  text(ctx, 'pontos', 22, 82, '#9ca3af');
  stext(ctx, String(score), 22, 90, '#ffffff', 2);
  text(ctx, 'recorde', 22, 108, '#9ca3af');
  text(ctx, String(progress.best[lvl] || 0), 22, 116, '#ffd23f');
  text(ctx, 'velocidade', 22, 130, '#9ca3af');
  text(ctx, String(Math.round(60 / speed() * 10) / 10) + ' /s', 22, 138, '#ffffff');
  if (L.rise) {
    const secs = Math.ceil((L.rise - riseT) / 60);
    text(ctx, 'chao sobe em', 22, 152, '#ff8a8a');
    text(ctx, `${secs}s`, 22, 160, secs <= 3 ? '#ff2d2d' : '#ffffff');
  }

  // Painel direito
  box(ctx, 208, 10, 98, 160, '#0008', shade(f, -0.5));
  text(ctx, 'proximas', 257, 16, '#9ca3af', 1, 'center');
  queue.forEach((type, i) => drawPieceMini(type, 257, 36 + i * 26, i === 0 ? 7 : 5));
  const help = [['<>', 'mover'], ['^ z', 'girar'], ['x', 'girar inv.'], ['v', 'descer'], ['espaco', 'cair'], ['esc', 'pausa']];
  help.forEach(([k, d], i) => {
    text(ctx, k, 216, 116 + i * 8, f);
    text(ctx, d, 246, 116 + i * 8, '#9ca3af');
  });
}

function dialog(lines2, accent, hgt = 62) {
  const bw = 176, bx = (W - bw) / 2, by = (H - hgt) / 2;
  box(ctx, bx, by, bw, hgt, '#05050ce8', accent);
  box(ctx, bx + 2, by + 2, bw - 4, hgt - 4, null, shade(accent, -0.5));
  let y = by + 8;
  for (const [str, col, scale = 1] of lines2) {
    if (str) stext(ctx, str, W / 2, y, col, scale, 'center');
    y += scale * 5 + 5;
  }
}

function drawSelect() {
  const accent = LEVELS[sel].frame;
  drawBackground('#0a0a1f', accent);
  const title = 'BLOCK DROP';
  title.split('').forEach((ch, i) => {
    const x = W / 2 - (title.length * 12 - 3) / 2 + i * 12;
    stext(ctx, ch, x, 10 + Math.round(Math.sin(t / 12 + i * 0.6) * 2), LEVELS[0].colors[i % 7], 3);
  });
  text(ctx, progress.done ? 'todas as fases completas!' : 'escolha a fase', W / 2, 32, progress.done ? '#ffd23f' : '#9ca3af', 1, 'center');

  LEVELS.forEach((lv, i) => {
    const y = 44 + i * 23, x = 50, bw = 220;
    const locked = i >= progress.unlocked;
    const active = i === sel;
    box(ctx, x, y, bw, 20, active ? '#1a1a3a' : '#10101f', active ? ((t >> 3) % 2 ? lv.frame : shade(lv.frame, 0.4)) : '#25254a');
    if (active) text(ctx, '>', x - 8, y + 8, lv.frame);
    for (let k = 0; k < 3; k++) block(ctx, x + 5 + k * 5, y + 7, 5, locked ? '#3a3a48' : lv.colors[k]);
    text(ctx, `fase ${i + 1} - ${lv.name}`, x + 26, y + 4, locked ? '#6b7280' : '#ffffff');
    text(ctx, locked ? 'bloqueada' : lv.desc, x + 26, y + 12, locked ? '#4b5563' : '#9ca3af');
    if (!locked) text(ctx, `rec ${progress.best[i] || 0}`, x + bw - 6, y + 4, '#ffd23f', 1, 'right');
  });
  text(ctx, 'enter jogar   esc portal   m som   f tela cheia', W / 2, H - 8, '#6b7280', 1, 'center');
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1));

  if (mode === 'select') drawSelect();
  else {
    drawBackground(L.bg, L.frame);
    drawBoard();
    drawHud();
    for (const p of particles) rect(ctx, p.x, p.y, 2, 2, p.col);

    const cx = BX + (COLS * CELL) / 2;
    if (mode === 'ready') {
      if (modeT < 60) stext(ctx, 'pronto?', cx, 80, '#ffffff', 2, 'center');
      else stext(ctx, 'ja!', cx, 76, L.frame, 3, 'center');
    } else if (mode === 'pause') {
      dialog([['pausa', L.frame, 2], ...PAUSE_ITEMS.map((s, i) => [(i === pauseSel ? '> ' : '') + s, i === pauseSel ? '#ffffff' : '#6b7280'])], L.frame, 74);
    } else if (mode === 'over' && modeT > 30) {
      dialog([['fim de jogo', '#ff4d6d', 2], [`pontos ${score}`, '#ffffff'], [newBest ? 'novo recorde!' : '', '#ffd23f'], ['enter tentar de novo', '#9ca3af'], ['esc escolher fase', '#6b7280']], '#ff4d6d', 70);
    } else if (mode === 'win' && modeT > 20) {
      dialog([['fase completa!', L.frame, 2], [`pontos ${score}`, '#ffffff'], [newBest ? 'novo recorde!' : '', '#ffd23f'], [`enter fase ${lvl + 2}`, '#9ca3af'], ['esc escolher fase', '#6b7280']], L.frame, 70);
    } else if (mode === 'victory' && modeT > 20) {
      dialog([['voce venceu!', '#ffd23f', 2], ['todas as 5 fases completas', '#ffffff'], [`pontos ${score}`, '#ffffff'], [newBest ? 'novo recorde!' : '', L.frame], ['enter voltar', '#9ca3af']], '#ffd23f', 70);
    }
  }
  if (isMuted()) text(ctx, 'mudo', W - 4, 2, '#ff4d6d', 1, 'right');
  ctx.restore();
}

run(update, draw);
