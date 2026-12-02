// Tela pixelada com escala inteira + fontes bitmap embutidas (sem arquivos externos).
// Duas resoluções lógicas: 320x180 (fonte 3x5, jogos antigos) e 640x360 (fonte 5x7 com acentos).
// W, H e HI são atualizados por createScreen(); quem importa sempre vê o valor atual.
import { isCapturingText } from './input.js';
import { save } from './save.js';

export let W = 320;
export let H = 180;
export let HI = false; // true em 640x360

export function createScreen(w = 320, h = 180) {
  W = w;
  H = h;
  HI = w >= 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // Escala em pixels reais da tela (Retina = 2 por ponto). Inteira quando ocupa quase toda a
  // tela (pixels todos iguais); senão estica até preencher, para não sobrar faixa preta.
  function fit() {
    const dpr = devicePixelRatio || 1;
    const raw = Math.min((innerWidth * dpr) / w, (innerHeight * dpr) / h);
    const s = raw >= 1 && Math.floor(raw) / raw >= 0.9 ? Math.floor(raw) : raw;
    canvas.style.width = `${(w * s) / dpr}px`;
    canvas.style.height = `${(h * s) / dpr}px`;
    document.documentElement.style.setProperty('--px', `${Math.max(2, Math.round(s / dpr))}px`);
  }
  addEventListener('resize', fit);
  matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`).addEventListener?.('change', fit);
  fit();

  // F = alterna tela cheia (funciona no navegador e no app Electron)
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyF' || e.repeat || isCapturingText()) return;
    // No app, a janela inteira entra em tela cheia e continua assim ao abrir um jogo
    if (window.vintage?.toggleFullscreen) window.vintage.toggleFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });

  // V = liga/desliga as linhas de varredura (a escolha fica salva)
  const scan = (on) => document.body.classList.toggle('no-scanlines', !on);
  scan(save.settings().scanlines !== false);
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyV' || e.repeat || isCapturingText()) return;
    const on = save.settings().scanlines === false;
    save.setSettings({ scanlines: on });
    scan(on);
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
  'º': '111101111000111',
};

// ---------- Fonte 5x7 (640x360), com acentos ----------
// Para um caractere novo, adicione as 7 linhas de 5 pixels aqui.
const FONT7 = {
  A: '01110100011000111111100011000110001',  B: '11110100011000111110100011000111110',
  C: '01110100011000010000100001000101110',  D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111',  F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111',  H: '10001100011000111111100011000110001',
  I: '01110001000010000100001000010001110',  J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001',  L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001',  N: '10001100011100110101100111000110001',
  O: '01110100011000110001100011000101110',  P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101',  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',  T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110',  V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010',  X: '10001100010101000100010101000110001',
  Y: '10001100011000101010001000010000100',  Z: '11111000010001000100010001000011111',
  0: '01110100011001110101110011000101110',  1: '00100011000010000100001000010001110',
  2: '01110100010000100010001000100011111',  3: '11111000100010000010000011000101110',
  4: '00010001100101010010111110001000010',  5: '11111100001111000001000011000101110',
  6: '00110010001000011110100011000101110',  7: '11111000010001000100010000100001000',
  8: '01110100011000101110100011000101110',  9: '01110100011000101111000010001001100',
  ' ': '00000000000000000000000000000000000',  '.': '00000000000000000000000000110001100',
  ',': '00000000000000000000011000010001000',  ':': '00000011000110000000011000110000000',
  '!': '00100001000010000100001000000000100',  '?': '01110100010000100010001000000000100',
  '-': '00000000000000001110000000000000000',  '/': '00001000010001000100010001000010000',
  '<': '00010001000100010000010000010000010',  '>': '01000001000001000001000100010001000',
  '^': '00100010101000100000000000000000000',  '+': '00000001000010011111001000010000000',
  "'": '00100001000100000000000000000000000',  '(': '00010001000100001000010000010000010',
  ')': '01000001000001000010000100010001000',  '=': '00000000001111100000111110000000000',
  '*': '00000001001010101110101010010000000',  '#': '01010010101111101010111110101001010',
  '_': '00000000000000000000000000000011111',  '%': '11000110010001000100010001001100011',
  'º': '01110010100111000000011100000000000',
};
// Acentos (2 linhas de 5 pixels): em cima da letra, e a cedilha embaixo
const MARKS = {
  '\u0301': '0001000100', '\u0300': '0100000100', '\u0302': '0010001010',
  '\u0303': '0110110110', '\u0308': '0101000000', '\u0327': '0010001100',
};

// Lista de [caractere, acento] em maiúsculas; a fonte 3x5 descarta os acentos
function glyphs(str) {
  const out = [];
  for (const ch of String(str).normalize('NFD').toUpperCase()) {
    if (/[\u0300-\u036f]/.test(ch)) { if (HI && out.length) out[out.length - 1][1] = ch; }
    else out.push([ch, null]);
  }
  return out;
}

// Medidas da fonte atual: largura do passo e altura da letra (sem escala)
export const fontW = () => (HI ? 6 : 4);
export const fontH = () => (HI ? 7 : 5);

export function textWidth(str, scale = 1) {
  const n = glyphs(str).length;
  return n ? n * fontW() * scale - scale : 0;
}

export function text(ctx, str, x, y, color = '#fff', scale = 1, align = 'left') {
  const gs = glyphs(str);
  const width = gs.length ? gs.length * fontW() * scale - scale : 0;
  if (align === 'center') x = Math.round(x - width / 2);
  else if (align === 'right') x = Math.round(x - width);
  ctx.fillStyle = color;
  const [font, cols, rows] = HI ? [FONT7, 5, 7] : [FONT, 3, 5];
  const px = (bits, ox, oy, n) => {
    for (let p = 0; p < n; p++) {
      if (bits.charCodeAt(p) === 49) ctx.fillRect(ox + (p % cols) * scale, oy + ((p / cols) | 0) * scale, scale, scale);
    }
  };
  gs.forEach(([ch, mark], i) => {
    const g = font[ch];
    if (!g) return;
    const ox = x + i * fontW() * scale;
    px(g, ox, y, cols * rows);
    if (mark && MARKS[mark]) px(MARKS[mark], ox, mark === '\u0327' ? y + 7 * scale : y - 3 * scale, 10);
  });
}

// Desenho em coordenadas de 320x180 em qualquer resolução: posições multiplicadas por k,
// bordas finas de 1px e a fonte da resolução atual centrada no espaço da fonte 3x5.
// Usado por ui.js e profiles.js para que as mesmas telas sirvam às duas resoluções.
const LO_SCALE = [0, 1, 3, 4, 6, 7];
export const lo = {
  get k() { return W / 320; },
  get w() { return 320; },
  get h() { return 180; },
  scale: (s) => (HI ? LO_SCALE[s] ?? Math.round((s * 10) / 7) : s),
  rect(ctx, x, y, w, h, c) { const k = W / 320; rect(ctx, x * k, y * k, w * k, h * k, c); },
  box(ctx, x, y, w, h, fill, border) { const k = W / 320; box(ctx, x * k, y * k, w * k, h * k, fill, border); },
  block(ctx, x, y, s, c) { const k = W / 320; block(ctx, x * k, y * k, s * k, c); },
  // Converte (x, y, escala) da tela antiga para a atual
  pos(x, y, scale = 1) {
    const k = W / 320, s = lo.scale(scale);
    return [x * k, Math.round(y * k + (5 * scale * k - fontH() * s) / 2), s];
  },
  textWidth: (str, scale = 1) => textWidth(str, lo.scale(scale)) / (W / 320),
  text(ctx, str, x, y, color, scale = 1, align) { const [a, b, s] = lo.pos(x, y, scale); text(ctx, str, a, b, color, s, align); },
  stext(ctx, str, x, y, color, scale = 1, align, shadow) { const [a, b, s] = lo.pos(x, y, scale); stext(ctx, str, a, b, color, s, align, shadow); },
};

// Texto com sombra de 1px
export function stext(ctx, str, x, y, color = '#fff', scale = 1, align = 'left', shadow = '#000') {
  text(ctx, str, x + scale, y + scale, shadow, scale, align);
  text(ctx, str, x, y, color, scale, align);
}
