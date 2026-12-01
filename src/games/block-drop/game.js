// Block Drop: blocos que caem. Roda em 640x360; a lógica (tabuleiro, BX/BY, partículas)
// continua em coordenadas de 320x180 e o desenho dobra tudo com X(), com blocos de 16 pixels.
import { createScreen, rect, box, text, stext, shade, lo } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { LEVELS, GARBAGE, SONG } from './levels.js';

const ID = 'block-drop';
const { ctx } = createScreen(640, 360);
const W = 320, H = 180; // tela lógica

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

// ---------- Estado ----------
let session = null; // jogador + save escolhidos
let progress = { unlocked: 1, best: {}, done: false };
let mode = 'profile'; // profile | select | ready | play | pause | over | win | victory
let sel = 0;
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
  session.set(progress);
  setMode(lvl === LEVELS.length - 1 ? 'victory' : 'win');
}

function gameOver() {
  stopMusic();
  sfx('over');
  recordScore();
  session.set(progress);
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
  sel = navigate(sel, LEVELS.length);
  if (input.confirm()) {
    if (sel < progress.unlocked) { sfx('confirm'); startLevel(sel); }
    else sfx('locked');
  }
  if (input.pressed('back')) { sfx('back'); flow.reset(); setMode('profile'); }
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
  pauseSel = navigate(pauseSel, PAUSE_ITEMS.length);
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
    case 'profile': flow.update(); break;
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

// ---------- Desenho (640x360: o dobro das coordenadas da lógica) ----------
const X = (v) => Math.round(v * 2);
const VW = 640, VH = 360, CS = CELL * 2; // célula de 16 pixels na tela

// Bloco com chanfro de 2px, contorno escuro e brilho no canto (s = lado em pixels da tela)
function cell(x, y, s, col) {
  const b = s >= 14 ? 2 : 1;
  const hi = shade(col, 0.45), sh = shade(col, -0.4), ol = shade(col, -0.65);
  rect(ctx, x, y, s, s, ol);
  rect(ctx, x + 1, y + 1, s - 2, s - 2, col);
  rect(ctx, x + 1, y + 1, s - 2, b, hi);
  rect(ctx, x + 1, y + 1, b, s - 2, hi);
  rect(ctx, x + 1, y + s - 1 - b, s - 2, b, sh);
  rect(ctx, x + s - 1 - b, y + 1 + b, b, s - 2 - b, sh);
  if (s >= 14) {
    rect(ctx, x + 4, y + 4, s - 8, s - 8, shade(col, 0.08)); // face interna
    rect(ctx, x + 4, y + 4, 2, 2, '#ffffff');
    rect(ctx, x + 6, y + 4, 1, 1, hi);
  }
}

// Entulho: bloco cinza com rachaduras
function rubble(x, y, s, col, seed) {
  cell(x, y, s, col);
  const dk = shade(col, -0.45);
  if (seed % 3 === 0) { rect(ctx, x + 5, y + 6, 3, 1, dk); rect(ctx, x + 8, y + 7, 1, 3, dk); }
  else if (seed % 3 === 1) { rect(ctx, x + 9, y + 4, 1, 3, dk); rect(ctx, x + 6, y + 9, 4, 1, dk); }
  else rect(ctx, x + 5, y + 10, 2, 2, dk);
}

function drawBackground(bg, accent) {
  rect(ctx, 0, 0, VW, VH, bg);
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 30; i++) {
    const x = ((i * 41) % W) * 2;
    const y = Math.round((((t * 0.15 * (1 + (i % 3)) + i * 53) % (H + 16)) - 16) * 2);
    rect(ctx, x, y, 12, 12, accent);
    rect(ctx, x + 2, y + 2, 8, 8, bg);
    rect(ctx, x + 4, y + 4, 4, 4, accent);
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
    if (v) cell(Math.round(cx - w / 2) + (c - minC) * s, Math.round(cy - h / 2) + (r - minR) * s, s, col);
  }));
}

function drawBoard() {
  const f = L.frame, bx = X(BX), by = X(BY), bw = COLS * CS, bh = ROWS * CS;
  rect(ctx, bx - 6, by - 6, bw + 12, bh + 12, shade(f, -0.2));
  rect(ctx, bx - 6, by - 6, bw + 12, 2, shade(f, 0.2));
  rect(ctx, bx - 6, by + bh + 4, bw + 12, 2, shade(f, -0.5));
  rect(ctx, bx - 4, by - 4, bw + 8, bh + 8, shade(f, -0.6));
  rect(ctx, bx - 2, by - 2, bw + 4, bh + 4, '#05050c');
  for (const [cx, cy] of [[bx - 5, by - 5], [bx + bw + 3, by - 5], [bx - 5, by + bh + 3], [bx + bw + 3, by + bh + 3]]) rect(ctx, cx, cy, 2, 2, shade(f, 0.5));
  for (let c = 1; c < COLS; c++) rect(ctx, bx + c * CS, by, 1, bh, '#10101c');
  for (let r = 1; r < ROWS; r++) rect(ctx, bx, by + r * CS, bw, 1, '#10101c');

  const grayFrom = mode === 'over' ? ROWS - Math.floor(modeT / 1.5) : ROWS;
  for (let r = 0; r < ROWS; r++) {
    const flashing = clearing?.includes(r);
    for (let c = 0; c < COLS; c++) {
      const v = board[r][c];
      if (!v) continue;
      let col = colorOf(v);
      if (flashing) col = (clearT >> 1) % 2 ? '#ffffff' : col;
      else if (r >= grayFrom) col = '#3a3a48';
      if (v === 8 && !flashing) rubble(bx + c * CS, by + r * CS, CS, col, r * 7 + c * 3);
      else cell(bx + c * CS, by + r * CS, CS, col);
    }
  }

  if (piece && (mode === 'play' || mode === 'pause')) {
    const col = colorOf(piece.c);
    const gy = ghostY();
    piece.m.forEach((row, r) => row.forEach((v, c) => {
      if (!v || gy + r < 0) return;
      const x = bx + (piece.x + c) * CS, y = by + (gy + r) * CS;
      ctx.globalAlpha = 0.18; rect(ctx, x, y, CS, CS, col); ctx.globalAlpha = 1;
      box(ctx, x, y, CS, CS, null, shade(col, -0.2));
      box(ctx, x + 2, y + 2, CS - 4, CS - 4, null, shade(col, -0.55));
    }));
    piece.m.forEach((row, r) => row.forEach((v, c) => {
      if (!v || piece.y + r < 0) return;
      cell(bx + (piece.x + c) * CS, by + (piece.y + r) * CS, CS, col);
    }));
  }

  if (L.rise && mode === 'play' && L.rise - riseT < 180 && (t >> 3) % 2) {
    rect(ctx, bx - 6, by + bh + 2, bw + 12, 4, '#ff2d2d');
    rect(ctx, bx - 6, by + bh + 2, bw + 12, 1, '#ff9f9f');
  }
}

function panel(x, y, w, h, f) {
  rect(ctx, x, y, w, h, '#00000088');
  box(ctx, x, y, w, h, null, shade(f, -0.5));
  box(ctx, x + 2, y + 2, w - 4, h - 4, null, shade(f, -0.75));
}

function drawHud() {
  const f = L.frame;
  // Painel esquerdo
  panel(28, 20, 196, 320, f);
  const cx = 126, lx = 44;
  stext(ctx, `Fase ${lvl + 1}`, cx, 32, f, 2, 'center');
  text(ctx, L.name, cx, 56, '#ffffff', 1, 'center');
  rect(ctx, lx, 74, 164, 1, shade(f, -0.6));
  text(ctx, 'linhas', lx, 86, '#9ca3af');
  stext(ctx, `${Math.min(lines, L.goal)}/${L.goal}`, lx, 98, '#ffffff', 2);
  box(ctx, lx, 122, 164, 10, '#000', shade(f, -0.4));
  const pw = Math.round(160 * Math.min(1, lines / L.goal));
  rect(ctx, lx + 2, 124, pw, 6, f);
  rect(ctx, lx + 2, 124, pw, 2, shade(f, 0.45));
  text(ctx, 'pontos', lx, 146, '#9ca3af');
  stext(ctx, String(score), lx, 158, '#ffffff', 2);
  text(ctx, 'recorde', lx, 186, '#9ca3af');
  text(ctx, String(progress.best[lvl] || 0), lx, 198, '#ffd23f');
  text(ctx, 'velocidade', lx, 220, '#9ca3af');
  text(ctx, String(Math.round(60 / speed() * 10) / 10) + ' /s', lx, 232, '#ffffff');
  if (L.rise) {
    const secs = Math.ceil((L.rise - riseT) / 60);
    rect(ctx, lx, 268, 164, 1, shade(f, -0.6));
    text(ctx, 'o chão sobe em', lx, 282, '#ff8a8a');
    stext(ctx, `${secs}s`, lx, 296, secs <= 3 ? '#ff2d2d' : '#ffffff', 2);
    for (let i = 0; i < 10; i++) rect(ctx, lx + i * 16, 320, 14, 6, i < Math.ceil(((L.rise - riseT) / L.rise) * 10) ? '#ff8a8a' : '#3a1a1a');
  }

  // Painel direito
  panel(416, 20, 196, 320, f);
  const rx = 514;
  text(ctx, 'próximas', rx, 32, '#9ca3af', 1, 'center');
  box(ctx, rx - 44, 46, 88, 52, '#0008', shade(f, -0.6));
  queue.forEach((type, i) => drawPieceMini(type, rx, i === 0 ? 72 : 102 + i * 36, i === 0 ? 14 : 10));
  rect(ctx, 432, 222, 164, 1, shade(f, -0.6));
  const help = [['< >', 'mover'], ['^ z', 'girar'], ['x', 'girar ao contrário'], ['v', 'descer'], ['espaço', 'cair'], ['esc', 'pausa']];
  help.forEach(([k, d], i) => {
    text(ctx, k, 432, 234 + i * 16, f);
    text(ctx, d, 480, 234 + i * 16, '#9ca3af');
  });
}

function drawSelect() {
  drawLevelSelect(ctx, {
    title: 'BLOCK DROP',
    colors: LEVELS[0].colors,
    levels: LEVELS.map((l) => ({ name: l.name, desc: l.desc, accent: l.frame, swatch: l.colors })),
    sel, progress, t, player: session.label,
  });
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 4 - 2), Math.round(Math.random() * 4 - 2));

  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') drawSelect();
  else {
    drawBackground(L.bg, L.frame);
    drawBoard();
    drawHud();
    for (const p of particles) {
      const s = p.life > 25 ? 4 : p.life > 10 ? 3 : 2;
      rect(ctx, X(p.x), X(p.y), s, s, p.col);
      if (s === 4) rect(ctx, X(p.x), X(p.y), 2, 2, shade(p.col, 0.5));
    }

    const cx = BX + (COLS * CELL) / 2;
    if (mode === 'ready') {
      if (modeT < 60) lo.stext(ctx, 'pronto?', cx, 80, '#ffffff', 2, 'center');
      else lo.stext(ctx, 'já!', cx, 76, L.frame, 3, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, L.frame);
    } else if (mode === 'over' && modeT > 30) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`pontos ${score}`, '#ffffff'], [newBest ? 'novo recorde!' : '', '#ffd23f'], ['enter tentar de novo', '#9ca3af'], ['esc escolher fase', '#6b7280']], '#ff4d6d', 70);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [['fase completa!', L.frame, 2], [`pontos ${score}`, '#ffffff'], [newBest ? 'novo recorde!' : '', '#ffd23f'], [`enter fase ${lvl + 2}`, '#9ca3af'], ['esc escolher fase', '#6b7280']], L.frame, 70);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [['você venceu!', '#ffd23f', 2], ['todas as 5 fases completas', '#ffffff'], [`pontos ${score}`, '#ffffff'], [newBest ? 'novo recorde!' : '', L.frame], ['enter voltar', '#9ca3af']], '#ffd23f', 70);
    }
  }
  if (isMuted()) lo.text(ctx, 'mudo', W - 4, 2, '#ff4d6d', 1, 'right');
  ctx.restore();
}

// Escolha de jogador/save antes da seleção de fase
const flow = createProfileFlow({
  gameId: ID, slots: 1, levels: LEVELS.length, title: 'BLOCK DROP', colors: LEVELS[0].colors,
  onDone(s) {
    session = s;
    progress = s.get();
    sel = Math.min(progress.unlocked, LEVELS.length) - 1;
    setMode('select');
  },
  onExit: () => toPortal(),
});

// Depuração: abra com ?debug
if (location.search.includes('debug')) {
  window.bd = {
    get state() { return { t, mode, lvl, lines, score, piece, queue, board, riseT }; },
    start: startLevel,
    // preenche as N linhas de baixo deixando a coluna `hole` vazia (para testar limpeza de linhas)
    fill(n = 4, hole = 0) { for (let r = ROWS - n; r < ROWS; r++) board[r] = board[r].map((_, c) => (c === hole ? 0 : 1 + (c % 7))); },
  };
}

run(update, draw);
