// Miniaturas animadas de cada jogo, desenhadas em código (área de 84x26).
import { rect, block } from '../engine/render.js';

const ICONS = {
  'block-drop'(ctx, x, y, t) {
    const cols = ['#33d6ff', '#ffd23f', '#b05cff', '#4ade80', '#ff4d6d', '#3b82f6', '#ff9f1c'];
    const pile = [
      [0, 3, 1], [1, 3, 1], [2, 3, 4], [3, 3, 4], [5, 3, 0], [6, 3, 0], [7, 3, 0], [8, 3, 0],
      [0, 2, 1], [1, 2, 3], [5, 2, 6], [6, 2, 6], [7, 2, 2], [8, 2, 5],
      [0, 1, 3], [8, 1, 5],
    ];
    const ox = x + 15;
    for (const [c, r, k] of pile) block(ctx, ox + c * 6, y + 2 + r * 6, 6, cols[k]);
    const fy = ((t >> 2) % 22) - 6; // T caindo no buraco
    for (const [c, r] of [[2, 0], [3, 0], [4, 0], [3, 1]]) {
      const yy = y + 2 + Math.min(fy, 8) + r * 6;
      if (yy >= y) block(ctx, ox + c * 6, yy, 6, cols[2]);
    }
  },

  'pixel-jumper'(ctx, x, y, t) {
    rect(ctx, x, y + 22, 84, 4, '#4ade80');
    rect(ctx, x, y + 23, 84, 3, '#7c4a1e');
    rect(ctx, x + 50, y + 12, 22, 3, '#c2410c');
    const jump = Math.abs(Math.sin(t / 14)) * 10;
    const px = x + 20, py = y + 13 - jump;
    rect(ctx, px + 3, py - 2, 1, 2, '#ffd23f'); // antena
    rect(ctx, px, py, 8, 5, '#33d6ff'); // cabeça
    rect(ctx, px + 1, py + 1, 6, 3, '#0b1630'); // visor
    rect(ctx, px + 4, py + 2, 1, 1, '#7cfff0');
    rect(ctx, px + 6, py + 2, 1, 1, '#7cfff0');
    rect(ctx, px + 1, py + 5, 6, 3, '#33d6ff'); // corpo
    rect(ctx, px + 1, py + 8, 2, 1, '#ff4d6d');
    rect(ctx, px + 5, py + 8, 2, 1, '#ff4d6d');
    const gy = y + 6 + Math.round(Math.sin(t / 10));
    rect(ctx, x + 61, gy, 3, 4, '#33d6ff');
    rect(ctx, x + 61, gy, 1, 1, '#ffffff');
  },

  'neon-rush'(ctx, x, y, t) {
    rect(ctx, x + 34, y + 2, 16, 8, '#ff9f1c');
    rect(ctx, x + 34, y + 6, 16, 1, '#1a0b2e');
    rect(ctx, x, y + 10, 84, 1, '#ff3ea5');
    for (let r = 0; r < 15; r++) {
      const half = 4 + r * 2.4;
      const cx = x + 42;
      rect(ctx, cx - half, y + 11 + r, half * 2, 1, r % 2 ? '#2a1450' : '#24103f');
      rect(ctx, cx - half - 1, y + 11 + r, 1, 1, '#33d6ff');
      rect(ctx, cx + half, y + 11 + r, 1, 1, '#33d6ff');
      if (((r + (t >> 2)) % 4) < 2) rect(ctx, cx, y + 11 + r, 1, 1, '#ffffff');
    }
    rect(ctx, x + 38, y + 20, 8, 4, '#ff4d6d');
    rect(ctx, x + 39, y + 19, 6, 1, '#ffd23f');
  },

  'formula-pixel'(ctx, x, y, t) {
    rect(ctx, x, y, 84, 11, '#7fb6ea');
    rect(ctx, x, y + 8, 84, 3, '#5b8a4a');
    rect(ctx, x, y + 11, 84, 15, '#2f9e44');
    for (let r = 0; r < 15; r++) { // pista em perspectiva, com zebra
      const half = 3 + r * 2.6, cx = x + 42 + Math.round(Math.sin(t / 40) * (14 - r));
      const band = ((r + (t >> 1)) >> 1) % 2;
      rect(ctx, cx - half - 2, y + 11 + r, 2, 1, band ? '#e03131' : '#f8f9fa');
      rect(ctx, cx + half, y + 11 + r, 2, 1, band ? '#e03131' : '#f8f9fa');
      rect(ctx, cx - half, y + 11 + r, half * 2, 1, band ? '#5c5f66' : '#575a61');
    }
    const rx = x + 50 + Math.round(Math.sin(t / 23) * 6); // rival ao longe
    rect(ctx, rx, y + 13, 6, 2, '#f5c518'); rect(ctx, rx - 1, y + 14, 1, 2, '#111'); rect(ctx, rx + 6, y + 14, 1, 2, '#111');
    const px = x + 33; // carro do jogador (traseira)
    rect(ctx, px + 2, y + 17, 14, 2, '#e8202a'); // asa
    rect(ctx, px + 1, y + 16, 2, 4, '#f4f4f4'); rect(ctx, px + 15, y + 16, 2, 4, '#f4f4f4');
    rect(ctx, px + 6, y + 19, 6, 5, '#e8202a'); rect(ctx, px + 8, y + 18, 2, 2, '#ffd23f');
    rect(ctx, px, y + 20, 4, 5, '#1a1a1e'); rect(ctx, px + 14, y + 20, 4, 5, '#1a1a1e');
    if ((t >> 3) % 2) rect(ctx, px + 8, y + 23, 2, 1, '#ff3b3b');
  },

  'snake-quest'(ctx, x, y, t) {
    rect(ctx, x + 2, y + 1, 80, 1, '#2f6b3f');
    rect(ctx, x + 2, y + 24, 80, 1, '#2f6b3f');
    const len = 9;
    const head = (t >> 3) % 40;
    for (let i = 0; i < len; i++) {
      const p = head - i;
      const sx = x + 10 + ((p + 40) % 40) * 1.6;
      const sy = y + 12 + Math.round(Math.sin((p + 40) / 3) * 4);
      rect(ctx, Math.floor(sx / 4) * 4, Math.floor(sy / 4) * 4, 4, 4, i ? '#4ade80' : '#bbf7d0');
    }
    rect(ctx, x + 70, y + 8, 4, 4, '#ff4d6d');
  },

  'brick-breaker'(ctx, x, y, t) {
    const cols = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80'];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 8; c++) if ((r * 3 + c) % 5) rect(ctx, x + 3 + c * 10, y + 1 + r * 4, 9, 3, cols[r]);
    const bx = x + 42 + Math.sin(t / 20) * 30;
    const by = y + 18 + Math.cos(t / 9) * 2;
    rect(ctx, bx, by, 2, 2, '#ffffff');
    rect(ctx, x + 32 + Math.sin(t / 20) * 26, y + 23, 18, 2, '#33d6ff');
  },

  'star-defender'(ctx, x, y, t) {
    for (let i = 0; i < 14; i++) {
      const sx = x + ((i * 37 - t * (1 + (i % 3))) % 84 + 84) % 84;
      rect(ctx, sx, y + ((i * 11) % 24) + 1, 1, 1, i % 3 ? '#6b7280' : '#ffffff');
    }
    const sy = y + 11 + Math.round(Math.sin(t / 16) * 4);
    rect(ctx, x + 10, sy, 10, 4, '#b05cff');
    rect(ctx, x + 20, sy + 1, 4, 2, '#e9d5ff');
    rect(ctx, x + 8, sy - 2, 4, 8, '#7c3aed');
    if ((t >> 3) % 2) rect(ctx, x + 28 + ((t * 2) % 30), sy + 1, 4, 1, '#ffd23f');
    rect(ctx, x + 66, y + 9, 8, 6, '#4ade80');
    rect(ctx, x + 64, y + 11, 2, 2, '#4ade80');
    rect(ctx, x + 68, y + 11, 2, 2, '#000');
  },

  'penguin-duel'(ctx, x, y, t) {
    rect(ctx, x, y, 84, 26, '#bfe0f5');
    rect(ctx, x, y + 20, 22, 6, '#ffffff'); rect(ctx, x + 62, y + 20, 22, 6, '#ffffff');
    rect(ctx, x + 36, y + 14, 12, 12, '#e3f2fd');
    const peng = (px, flip) => {
      rect(ctx, px + 1, y + 10, 5, 10, '#1a1d2e'); // costas
      rect(ctx, px + 2, y + 13, 3, 7, '#f5f5f0'); // barriga
      rect(ctx, px + 2, y + 8, 3, 3, '#1a1d2e'); // cabeca
      rect(ctx, flip ? px + 1 : px + 5, y + 10, 2, 1, '#ff8c1a'); // bico
      rect(ctx, px + 2, y + 11, 1, 1, '#ffc531');
    };
    peng(x + 8, false);
    peng(x + 70, true);
    const k = (t % 70) / 70, fx = x + 15 + k * 54, fy = y + 9 - Math.sin(k * Math.PI) * 9;
    rect(ctx, fx, fy, 4, 2, '#c0c8d0');
    rect(ctx, fx - 1, fy, 1, 2, '#8a96a3');
  },
};

export function drawIcon(ctx, id, x, y, t) {
  ICONS[id]?.(ctx, x, y, t);
}
