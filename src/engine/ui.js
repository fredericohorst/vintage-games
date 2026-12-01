// Peças de interface comuns a todos os jogos: seleção de fase, diálogos e menu de pausa.
// Desenhadas em coordenadas de 320x180 com `lo`, servem às duas resoluções (320x180 e 640x360).
import { lo, shade } from './render.js';
import { input } from './input.js';
import { sfx } from './audio.js';

const { rect, box, block, text, stext } = lo;
const W = 320, H = 180;

export const PAUSE_ITEMS = ['Continuar', 'Reiniciar fase', 'Escolher fase', 'Sair para o portal'];

// Navegação vertical com auto-repetição e som
export function navigate(sel, n) {
  if (input.repeat('up')) { sfx('select'); return (sel + n - 1) % n; }
  if (input.repeat('down')) { sfx('select'); return (sel + 1) % n; }
  return sel;
}

// Caixa centralizada com linhas [texto, cor, escala?]
export function dialog(ctx, lines, accent, hgt = 62, bw = 176) {
  const bx = (W - bw) / 2, by = Math.round((H - hgt) / 2);
  box(ctx, bx, by, bw, hgt, '#05050ce8', accent);
  box(ctx, bx + 2, by + 2, bw - 4, hgt - 4, null, shade(accent, -0.5));
  let y = by + 8;
  for (const [str, col, scale = 1] of lines) {
    if (str) stext(ctx, str, W / 2, y, col, scale, 'center');
    y += scale * 5 + 5;
  }
}

export function pauseDialog(ctx, sel, accent) {
  dialog(ctx, [
    ['pausa', accent, 2],
    ...PAUSE_ITEMS.map((s, i) => [(i === sel ? '> ' : '') + s, i === sel ? '#ffffff' : '#6b7280']),
  ], accent, 74);
}

export function wavyTitle(ctx, str, y, colors, t, scale = 3) {
  const step = 4 * scale;
  const x0 = Math.round(W / 2 - (str.length * step - scale) / 2);
  [...str].forEach((ch, i) => {
    stext(ctx, ch, x0 + i * step, y + Math.round(Math.sin(t / 12 + i * 0.6) * 2), colors[i % colors.length], scale);
  });
}

// levels: [{ name, desc, accent, swatch: [cor, cor, cor] }]; player: nome (e save) de quem joga
export function drawLevelSelect(ctx, { title, colors, levels, sel, progress, t, player }) {
  const accent = levels[sel].accent;
  rect(ctx, 0, 0, W, H, '#0a0a1f');
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 24; i++) {
    const x = (i * 41) % W;
    const y = ((t * 0.15 * (1 + (i % 3)) + i * 53) % (H + 16)) - 16;
    rect(ctx, x, y, 6, 6, accent);
  }
  ctx.globalAlpha = 1;

  wavyTitle(ctx, title, 10, colors, t);
  const sub = progress.done ? 'todas as fases completas!' : 'escolha a fase';
  text(ctx, player ? `${player}  -  ${sub}` : sub, W / 2, 32, progress.done ? '#ffd23f' : '#9ca3af', 1, 'center');

  const step = levels.length > 5 ? 20 : 23, bh = levels.length > 5 ? 18 : 20; // 6 fases cabem mais justas
  levels.forEach((lv, i) => {
    const y = 44 + i * step, x = 50, bw = 220;
    const locked = i >= progress.unlocked;
    const active = i === sel;
    const border = active ? ((t >> 3) % 2 ? lv.accent : shade(lv.accent, 0.4)) : '#25254a';
    box(ctx, x, y, bw, bh, active ? '#1a1a3a' : '#10101f', border);
    if (active) text(ctx, '>', x - 8, y + bh / 2 - 2, lv.accent);
    for (let k = 0; k < 3; k++) block(ctx, x + 5 + k * 5, y + bh / 2 - 3, 5, locked ? '#3a3a48' : lv.swatch[k]);
    text(ctx, `fase ${i + 1} - ${lv.name}`, x + 26, y + 4, locked ? '#6b7280' : '#ffffff');
    text(ctx, locked ? 'bloqueada' : lv.desc, x + 26, y + bh - 8, locked ? '#4b5563' : '#9ca3af');
    if (!locked) text(ctx, `rec ${progress.best[i] || 0}`, x + bw - 6, y + 4, '#ffd23f', 1, 'right');
  });
  text(ctx, 'enter jogar   esc trocar jogador   m som   f tela cheia   v linhas', W / 2, H - 8, '#6b7280', 1, 'center');
}
