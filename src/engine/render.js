// Tela pixelada com escala inteira + fonte bitmap 3x5 embutida (sem arquivos externos).
import { isCapturingText } from './input.js';

export const W = 320;
export const H = 180;

export function createScreen(w = W, h = H) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  function fit() {
    const raw = Math.min(innerWidth / w, innerHeight / h);
    const s = raw >= 1 ? Math.floor(raw) : raw;
    canvas.style.width = `${w * s}px`;
    canvas.style.height = `${h * s}px`;
    document.documentElement.style.setProperty('--px', `${Math.max(2, Math.round(s))}px`);
  }
  addEventListener('resize', fit);
  fit();

  // F = alterna tela cheia (funciona no navegador e no app Electron)
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat || isCapturingText()) return;
    // No app, a janela inteira entra em tela cheia e continua assim ao abrir um jogo
    if (window.vintage?.toggleFullscreen) window.vintage.toggleFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });

  // Converte posição do mouse para coordenadas lógicas da tela
  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * w, y: ((e.clientY - r.top) / r.height) * h };
  }

  return { canvas, ctx, w, h, toLogical };
}

export function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

// Caixa com borda de 1px
export function box(ctx, x, y, w, h, fill, border) {
  if (fill) rect(ctx, x, y, w, h, fill);
  if (border) {
    rect(ctx, x, y, w, 1, border);
    rect(ctx, x, y + h - 1, w, 1, border);
    rect(ctx, x, y, 1, h, border);
    rect(ctx, x + w - 1, y, 1, h, border);
  }
}

// Clareia (amt > 0) ou escurece (amt < 0) uma cor hex
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amt > 0 ? 255 : 0;
  const p = Math.abs(amt);
  r = Math.round(r + (t - r) * p);
  g = Math.round(g + (t - g) * p);
  b = Math.round(b + (t - b) * p);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// Bloco com chanfro (luz em cima/esquerda, sombra embaixo/direita)
export function block(ctx, x, y, s, color) {
  rect(ctx, x, y, s, s, color);
  const hi = shade(color, 0.45), lo = shade(color, -0.4);
  rect(ctx, x, y, s, 1, hi);
  rect(ctx, x, y, 1, s, hi);
  rect(ctx, x, y + s - 1, s, 1, lo);
  rect(ctx, x + s - 1, y + 1, 1, s - 1, lo);
}

// Sprite em texto: cada caractere é um pixel, '.' é transparente, pal mapeia caractere -> cor.
export function sprite(ctx, rows, pal, x, y, flip = false) {
  x = Math.round(x);
  y = Math.round(y);
  const w = rows[0].length;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < w; c++) {
      const col = pal[row[c]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x + (flip ? w - 1 - c : c), y + r, 1, 1);
    }
  }
}

// ---------- Fonte 3x5 ----------
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111101101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010',
  8: '111101111101111', 9: '111101111001110',
  ' ': '000000000000000', '.': '000000000000010', ',': '000000000010100', ':': '000010000010000',
  '!': '010010010000010', '?': '110001010000010', '-': '000000111000000', '/': '001001010100100',
  '<': '001010100010001', '>': '100010001010100', '^': '010101000000000', '+': '000010111010000',
  "'": '010010000000000', '(': '010100100100010', ')': '010001001001010', '=': '000111000111000',
  '*': '000101010101000', '#': '101111101111101', '_': '000000000000111',
};

function normalize(str) {
  return String(str).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
}

export function textWidth(str, scale = 1) {
  const s = normalize(str);
  return s.length ? s.length * 4 * scale - scale : 0;
}

export function text(ctx, str, x, y, color = '#fff', scale = 1, align = 'left') {
  const s = normalize(str);
  const width = textWidth(s, scale);
  if (align === 'center') x = Math.round(x - width / 2);
  else if (align === 'right') x = Math.round(x - width);
  ctx.fillStyle = color;
  for (let i = 0; i < s.length; i++) {
    const g = FONT[s[i]];
    if (!g) continue;
    const ox = x + i * 4 * scale;
    for (let p = 0; p < 15; p++) {
      if (g.charCodeAt(p) === 49) ctx.fillRect(ox + (p % 3) * scale, y + ((p / 3) | 0) * scale, scale, scale);
    }
  }
}

// Texto com sombra de 1px
export function stext(ctx, str, x, y, color = '#fff', scale = 1, align = 'left', shadow = '#000') {
  text(ctx, str, x + scale, y + scale, shadow, scale, align);
  text(ctx, str, x, y, color, scale, align);
}
