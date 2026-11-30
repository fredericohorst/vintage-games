import { createScreen, rect, box, text, stext, shade } from '../engine/render.js';
import { input } from '../engine/input.js';
import { run } from '../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../engine/audio.js';
import { save } from '../engine/save.js';
import { GAMES } from '../games/registry.js';
import { drawIcon } from './icons.js';

const { canvas, ctx, w: W, h: H, toLogical } = createScreen();

const COLS = 3, CW = 92, CH = 54, GX = 10, GY = 8;
const X0 = Math.round((W - (COLS * CW + (COLS - 1) * GX)) / 2);
const Y0 = 48;
const VISIBLE_ROWS = 2; // com mais jogos, a grade rola
const ROWS = Math.ceil(GAMES.length / COLS);
const RAINBOW = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80', '#33d6ff', '#b05cff'];

let sel = Math.min(save.settings().portalSel, GAMES.length - 1);
const rankings = GAMES.map((g) => save.ranking(g.id));
let t = 0;
let scroll = 0; // em pixels
let leaving = -1; // contador de fade ao abrir um jogo
let toast = '', toastT = 0;

const stars = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 53) % W, y: (i * 29) % H, z: 1 + (i % 3),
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
    if (p.y >= 40 && p.y < H - 11 && p.x >= c.x && p.x < c.x + CW && p.y >= c.y && p.y < c.y + CH) choose(i);
  });
});
canvas.addEventListener('click', (e) => {
  const p = toLogical(e);
  GAMES.forEach((_, i) => {
    const c = cardPos(i);
    if (p.y >= 40 && p.y < H - 11 && p.x >= c.x && p.x < c.x + CW && p.y >= c.y && p.y < c.y + CH) { sel = i; open(i); }
  });
});

function update() {
  t++;
  if (toastT > 0) toastT--;
  scroll += (targetScroll() - scroll) * 0.25;
  if (Math.abs(targetScroll() - scroll) < 0.5) scroll = targetScroll();
  for (const s of stars) {
    s.x -= s.z * 0.15;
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
  if (active) y -= 1;
  const border = active ? ((t >> 3) % 2 ? g.color : shade(g.color, 0.4)) : '#2a2a55';
  box(ctx, x, y, CW, CH, active ? '#1a1a3a' : '#12122a', border);
  if (active) box(ctx, x - 1, y - 1, CW + 2, CH + 2, null, shade(g.color, -0.5));

  box(ctx, x + 4, y + 4, CW - 8, 26, '#07071a', null);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 4, CW - 8, 26);
  ctx.clip();
  drawIcon(ctx, g.id, x + 4, y + 4, active ? t : 0);
  ctx.restore();

  if (!g.ready) {
    ctx.globalAlpha = 0.55;
    rect(ctx, x + 4, y + 4, CW - 8, 26, '#07071a');
    ctx.globalAlpha = 1;
  }

  text(ctx, g.title, x + CW / 2, y + 34, g.ready ? '#ffffff' : '#9ca3af', 1, 'center');
  if (g.ready) {
    const top = rankings[i][0]; // melhor recorde, com o nome de quem fez
    if (top) text(ctx, `rec ${top.name} ${top.score}`, x + CW / 2, y + 44, top.color, 1, 'center');
    else text(ctx, `${g.genre} - novo`, x + CW / 2, y + 44, g.color, 1, 'center');
  } else {
    text(ctx, `${g.genre} - em breve`, x + CW / 2, y + 44, '#6b7280', 1, 'center');
  }
}

function draw() {
  rect(ctx, 0, 0, W, H, '#0a0a1f');
  for (const s of stars) rect(ctx, s.x, s.y, 1, 1, s.z === 3 ? '#ffffff' : s.z === 2 ? '#8b8bb0' : '#44446a');

  // Título com letras coloridas ondulando
  const title = 'VINTAGE GAMES';
  const tw = title.length * 12 - 3;
  let tx = Math.round((W - tw) / 2);
  for (let i = 0; i < title.length; i++) {
    const oy = Math.round(Math.sin(t / 12 + i * 0.6) * 2);
    stext(ctx, title[i], tx + i * 12, 10 + oy, RAINBOW[(i + (t >> 4)) % RAINBOW.length], 3, 'left', '#000');
  }
  text(ctx, 'escolha seu jogo', W / 2, 32, '#9ca3af', 1, 'center');

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 40, W, H - 51);
  ctx.clip();
  GAMES.forEach((_, i) => drawCard(i));
  ctx.restore();
  if (ROWS > VISIBLE_ROWS) { // setinhas indicando que há mais jogos
    const blink = (t >> 4) % 2 ? '#9ca3af' : '#6b7280';
    if (scroll > 1) text(ctx, '^', W - 8, 42, blink);
    if (scroll < (ROWS - VISIBLE_ROWS) * (CH + GY) - 1) text(ctx, 'v', W - 8, H - 18, blink);
  }

  rect(ctx, 0, H - 11, W, 11, '#05050f');
  text(ctx, 'setas escolher  enter jogar  f tela cheia  m som  esc sair', W / 2, H - 8, '#6b7280', 1, 'center');
  if (input.gamepadConnected()) text(ctx, 'controle ok', W - 4, 3, '#4ade80', 1, 'right');
  if (isMuted()) text(ctx, 'mudo', 4, 3, '#ff4d6d');

  if (toastT > 0) {
    const tw2 = toast.length * 4 + 12;
    box(ctx, (W - tw2) / 2, 38, tw2, 11, '#000', '#ffd23f');
    text(ctx, toast, W / 2, 41, '#ffd23f', 1, 'center');
  }

  if (leaving >= 0) {
    ctx.globalAlpha = Math.min(1, leaving / 22);
    rect(ctx, 0, 0, W, H, '#000');
    ctx.globalAlpha = 1;
  }
}

run(update, draw);
