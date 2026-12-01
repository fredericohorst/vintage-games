import { createScreen, rect, box, text, stext, shade, textWidth } from '../engine/render.js';
import { input } from '../engine/input.js';
import { run } from '../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../engine/audio.js';
import { save } from '../engine/save.js';
import { GAMES } from '../games/registry.js';
import { drawIcon } from './icons.js';

// Portal em 640x360: cards maiores, ícones em 2x e texto na fonte 5x7
const { canvas, ctx, w: W, h: H, toLogical } = createScreen(640, 360);

const COLS = 3, CW = 196, CH = 118, GX = 14, GY = 12;
const X0 = Math.round((W - (COLS * CW + (COLS - 1) * GX)) / 2);
const Y0 = 80;
const TOPCLIP = 72, FOOT = 22; // área rolável dos cards: de TOPCLIP até H - FOOT
const VISIBLE_ROWS = 2; // com mais jogos, a grade rola
const ROWS = Math.ceil(GAMES.length / COLS);
const RAINBOW = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80', '#33d6ff', '#b05cff'];

let sel = Math.min(save.settings().portalSel, GAMES.length - 1);
const rankings = GAMES.map((g) => save.ranking(g.id));
let t = 0;
let scroll = 0; // em pixels
let leaving = -1; // contador de fade ao abrir um jogo
let toast = '', toastT = 0;

const stars = Array.from({ length: 140 }, (_, i) => ({
  x: (i * 53) % W, y: (i * 29 + (i >> 4) * 7) % H, z: 1 + (i % 3),
}));

const MUSIC = {
  bpm: 96,
  tracks: [
    { wave: 'triangle', vol: 0.22, notes: 'C5 . E5 . G5 . E5 . A4 . C5 . E5 . C5 . F4 . A4 . C5 . A4 . G4 . B4 . D5 . B4 .' },
    { wave: 'square', vol: 0.05, notes: 'C3 - - - . . . . A2 - - - . . . . F2 - - - . . . . G2 - - - . . . .' },
  ],
};
playMusic(MUSIC);

function cardPos(i) {
  return { x: X0 + (i % COLS) * (CW + GX), y: Y0 + Math.floor(i / COLS) * (CH + GY) - Math.round(scroll) };
}

// Primeira linha visível, para que o jogo escolhido fique sempre na tela
function targetScroll() {
  const row = Math.floor(sel / COLS);
  const first = Math.max(0, Math.min(row - VISIBLE_ROWS + 1, ROWS - VISIBLE_ROWS));
  return first * (CH + GY);
}
scroll = targetScroll();

function choose(i) {
  if (i !== sel) { sel = i; sfx('select'); }
}

function open(i) {
  if (leaving >= 0) return;
  const g = GAMES[i];
  if (!g.ready) {
    sfx('locked');
    toast = `${g.title}: em breve!`;
    toastT = 120;
    return;
  }
  sfx('confirm');
  save.setSettings({ portalSel: i });
  leaving = 0;
}

canvas.addEventListener('mousemove', (e) => {
  const p = toLogical(e);
  GAMES.forEach((_, i) => {
    const c = cardPos(i);
    if (p.y >= TOPCLIP && p.y < H - FOOT && p.x >= c.x && p.x < c.x + CW && p.y >= c.y && p.y < c.y + CH) choose(i);
  });
});
canvas.addEventListener('click', (e) => {
  const p = toLogical(e);
  GAMES.forEach((_, i) => {
    const c = cardPos(i);
    if (p.y >= TOPCLIP && p.y < H - FOOT && p.x >= c.x && p.x < c.x + CW && p.y >= c.y && p.y < c.y + CH) { sel = i; open(i); }
  });
});

function update() {
  t++;
  if (toastT > 0) toastT--;
  scroll += (targetScroll() - scroll) * 0.25;
  if (Math.abs(targetScroll() - scroll) < 0.5) scroll = targetScroll();
  for (const s of stars) {
    s.x -= s.z * 0.3;
    if (s.x < 0) s.x += W;
  }
  if (leaving >= 0) {
    if (++leaving === 24) {
      stopMusic();
      location.href = `../games/${GAMES[sel].id}/index.html`;
    }
    return;
  }
  const rows = Math.ceil(GAMES.length / COLS);
  if (input.repeat('left')) choose((sel + GAMES.length - 1) % GAMES.length);
  if (input.repeat('right')) choose((sel + 1) % GAMES.length);
  if (input.repeat('up')) choose((sel - COLS + rows * COLS) % (rows * COLS) % GAMES.length);
  if (input.repeat('down')) choose((sel + COLS) % (rows * COLS) % GAMES.length);
  if (input.confirm()) open(sel);
  if (input.pressed('back')) {
    sfx('back');
    setTimeout(() => window.close(), 150); // fecha o app (no navegador não faz nada)
  }
}

function drawCard(i) {
  const g = GAMES[i];
  const { x } = cardPos(i);
  let { y } = cardPos(i);
  const active = i === sel;
  if (active) y -= 2;
  const border = active ? ((t >> 3) % 2 ? g.color : shade(g.color, 0.4)) : '#2a2a55';
  box(ctx, x, y, CW, CH, active ? '#1a1a3a' : '#12122a', border);
  if (active) {
    box(ctx, x - 1, y - 1, CW + 2, CH + 2, null, shade(g.color, -0.3));
    box(ctx, x - 2, y - 2, CW + 4, CH + 4, null, shade(g.color, -0.6));
  }

  // Ícone: a miniatura de 84x26 desenhada em 2x
  const ix = x + 6, iy = y + 6, iw = CW - 12, ih = 56;
  box(ctx, ix, iy, iw, ih, '#07071a', '#1c1c3c');
  ctx.save();
  ctx.beginPath();
  ctx.rect(ix + 1, iy + 1, iw - 2, ih - 2);
  ctx.clip();
  ctx.translate(ix + (iw - 168) / 2, iy + 2);
  ctx.scale(2, 2);
  drawIcon(ctx, g.id, 0, 0, active ? t : 0);
  ctx.restore();

  if (!g.ready) {
    ctx.globalAlpha = 0.55;
    rect(ctx, ix, iy, iw, ih, '#07071a');
    ctx.globalAlpha = 1;
  }

  stext(ctx, g.title, x + CW / 2, y + 70, g.ready ? '#ffffff' : '#9ca3af', 2, 'center');
  if (g.ready) {
    text(ctx, `${g.genre} - ${g.levels} ${g.unit || 'fases'}`, x + CW / 2, y + 90, g.color, 1, 'center');
    const top = rankings[i][0]; // melhor recorde, com o nome de quem fez
    if (top) text(ctx, `recorde ${top.name} ${top.score}`, x + CW / 2, y + 103, top.color, 1, 'center');
    else text(ctx, 'novo', x + CW / 2, y + 103, '#6b7280', 1, 'center');
  } else {
    text(ctx, `${g.genre} - em breve`, x + CW / 2, y + 96, '#6b7280', 1, 'center');
  }
}

function draw() {
  rect(ctx, 0, 0, W, H, '#0a0a1f');
  for (const s of stars) rect(ctx, s.x, s.y, 1, 1, s.z === 3 ? '#ffffff' : s.z === 2 ? '#8b8bb0' : '#44446a');

  // Título com letras coloridas ondulando
  const title = 'VINTAGE GAMES';
  const step = 24;
  const tx = Math.round((W - (title.length * step - 4)) / 2);
  for (let i = 0; i < title.length; i++) {
    const oy = Math.round(Math.sin(t / 12 + i * 0.6) * 3);
    stext(ctx, title[i], tx + i * step, 16 + oy, RAINBOW[(i + (t >> 4)) % RAINBOW.length], 4, 'left', '#000');
  }
  text(ctx, 'escolha seu jogo', W / 2, 56, '#9ca3af', 1, 'center');

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOPCLIP, W, H - FOOT - TOPCLIP);
  ctx.clip();
  GAMES.forEach((_, i) => drawCard(i));
  ctx.restore();
  if (ROWS > VISIBLE_ROWS) { // setinhas indicando que há mais jogos
    const blink = (t >> 4) % 2 ? '#9ca3af' : '#6b7280';
    if (scroll > 1) text(ctx, '^', W - 8, TOPCLIP + 2, blink, 1, 'center');
    if (scroll < (ROWS - VISIBLE_ROWS) * (CH + GY) - 1) text(ctx, 'v', W - 8, H - FOOT - 10, blink, 1, 'center');
  }

  rect(ctx, 0, H - FOOT, W, FOOT, '#05050f');
  rect(ctx, 0, H - FOOT, W, 1, '#1c1c3c');
  text(ctx, 'setas escolher   enter jogar   f tela cheia   m som   v linhas   esc sair', W / 2, H - 14, '#6b7280', 1, 'center');
  if (input.gamepadConnected()) text(ctx, 'controle ok', W - 6, 6, '#4ade80', 1, 'right');
  if (isMuted()) text(ctx, 'mudo', 6, 6, '#ff4d6d');

  if (toastT > 0) {
    const tw2 = textWidth(toast) + 20;
    box(ctx, (W - tw2) / 2, 68, tw2, 17, '#000', '#ffd23f');
    text(ctx, toast, W / 2, 73, '#ffd23f', 1, 'center');
  }

  if (leaving >= 0) {
    ctx.globalAlpha = Math.min(1, leaving / 22);
    rect(ctx, 0, 0, W, H, '#000');
    ctx.globalAlpha = 1;
  }
}

run(update, draw);
