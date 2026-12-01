// Gráficos do Formula Pixel, todos desenhados em código: carros (traseira e frente), cenário da
// beira da pista e paisagens ao fundo. Os sprites são pequenos e o motor os escala sem suavizar.
import { makeCanvas } from '../../engine/road.js';
import { shade, text } from '../../engine/render.js';

// Pinturas: só cores, sem nomes, números de equipe ou logos.
// pattern: split (cor + branco), solid (uma cor), multi (blocos coloridos)
export const LIVERIES = [
  { id: 'rb', name: 'vermelho e branco', main: '#e8202a', second: '#f4f4f4', helmet: '#ffd23f', pattern: 'split' },
  { id: 'rr', name: 'todo vermelho', main: '#d0141c', second: '#9e0d13', helmet: '#e8202a', pattern: 'solid' },
  { id: 'mc', name: 'multicolorido', main: '#1f9d55', second: '#2463c9', third: '#f5c518', fourth: '#e8202a', helmet: '#f4f4f4', pattern: 'multi' },
  { id: 'ab', name: 'azul e branco', main: '#1d4fb8', second: '#f4f4f4', helmet: '#f4f4f4', pattern: 'split' },
];
export const RIVAL_LIVERIES = [
  { id: 'am', main: '#f5c518', second: '#1c2b5a', helmet: '#f4f4f4', pattern: 'split' },
  { id: 'la', main: '#ff7a1a', second: '#f4f4f4', helmet: '#1c2b5a', pattern: 'split' },
  { id: 'vd', main: '#1b7a43', second: '#e8e8e8', helmet: '#f5c518', pattern: 'split' },
  { id: 'pr', main: '#b9c0c9', second: '#22262d', helmet: '#33d6ff', pattern: 'split' },
];

const CAR_W = 100, CAR_H = 40;

// Traseira do carro de fórmula do fim dos anos 80, 100x40. steer: -1, 0, 1; brake: luz acesa
function drawCarRear(g, L, steer, brake) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const bx = steer * 2, wx = steer * 4;
  const main = L.main, sec = L.second, dark = shade(main, -0.35), light = shade(main, 0.3);
  r(6, 36, 88, 4, 'rgba(0,0,0,0.4)'); // sombra
  // suspensão
  r(22, 23, 12, 2, '#2a2a30'); r(66, 23, 12, 2, '#2a2a30');
  r(22, 29, 12, 1, '#2a2a30'); r(66, 29, 12, 1, '#2a2a30');
  // laterais (sidepods)
  r(27 + bx, 19, 46, 13, main);
  r(27 + bx, 19, 46, 1, light);
  if (L.pattern === 'split') r(27 + bx, 26, 46, 6, sec);
  if (L.pattern === 'multi') { r(27 + bx, 19, 15, 13, L.main); r(42 + bx, 19, 16, 13, L.second); r(58 + bx, 19, 15, 13, L.third); r(27 + bx, 29, 46, 3, L.fourth); }
  if (L.pattern === 'solid') r(27 + bx, 29, 46, 3, sec);
  // tampa do motor (trapézio)
  for (let y = 9; y < 31; y++) {
    const w = 12 + (y - 9) * 0.9, x0 = 50 - w / 2 + bx;
    r(Math.round(x0), y, Math.round(w), 1, main);
    r(Math.round(x0), y, Math.round(w / 2), 1, light);
    if (L.pattern === 'split' || L.pattern === 'solid') r(Math.round(50 - 3 + bx), y, 6, 1, sec);
    if (L.pattern === 'multi') r(Math.round(50 - 3 + bx), y, 6, 1, L.third);
  }
  // capacete e entrada de ar
  r(44 + bx, 5, 12, 7, L.helmet); r(45 + bx, 4, 10, 1, L.helmet);
  r(44 + bx, 5, 3, 7, shade(L.helmet, 0.35));
  r(43 + bx, 10, 14, 4, dark);
  // escapes, câmbio e difusor
  r(34 + bx, 28, 4, 2, '#9aa0a8'); r(62 + bx, 28, 4, 2, '#9aa0a8');
  r(38 + bx, 30, 24, 7, '#26262c');
  for (let k = 0; k < 5; k++) r(40 + bx + k * 5, 33, 1, 4, '#3a3a42');
  r(47 + bx, 30, 6, 3, brake ? '#ff3b3b' : '#7a1010');
  if (brake) r(46 + bx, 29, 8, 1, '#ff9a9a');
  // pneus traseiros (largos)
  for (const x of [3, 77]) {
    r(x, 15, 20, 22, '#1a1a1e');
    r(x, 15, 20, 2, '#3a3a40');
    r(x + 2, 17, 2, 19, '#2a2a30'); r(x + 16, 17, 2, 19, '#2a2a30');
    for (let y = 20; y < 36; y += 4) r(x + 4, y, 12, 1, '#111114');
  }
  // asa traseira
  r(48 + wx, 9, 4, 6, '#2a2a30');
  r(17 + wx, 0, 4, 15, sec);
  r(79 + wx, 0, 4, 15, sec);
  r(21 + wx, 3, 58, 5, main);
  r(21 + wx, 1, 58, 2, L.pattern === 'multi' ? L.fourth : sec);
  r(21 + wx, 8, 58, 1, dark);
  if (L.pattern === 'multi') { r(21 + wx, 3, 19, 5, L.second); r(60 + wx, 3, 19, 5, L.third); }
}

// Imagens prontas de cada pintura: [steer + 1][brake]
export function carImages(L) {
  return [-1, 0, 1].map((s) => [0, 1].map((b) => makeCanvas(CAR_W, CAR_H, (g) => drawCarRear(g, L, s, b))));
}

// Frente do carro (para o retrovisor), 30x12
export function carFront(L) {
  return makeCanvas(30, 12, (g) => {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r(0, 4, 6, 8, '#1a1a1e'); r(24, 4, 6, 8, '#1a1a1e');
    r(9, 2, 12, 7, L.main); r(12, 0, 6, 3, L.helmet);
    r(13, 8, 4, 2, L.main);
    r(4, 9, 22, 2, L.pattern === 'split' ? L.second : L.main);
    r(3, 7, 2, 4, L.second); r(25, 7, 2, 4, L.second);
  });
}

// ---------- Cenário ----------
const pal = (rows, colors) => makeCanvas(rows[0].length, rows.length, (g) => {
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (colors[ch]) { g.fillStyle = colors[ch]; g.fillRect(x, y, 1, 1); }
  }));
});

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function tree(seed, leaf = '#2f8a3a') {
  const rnd = seeded(seed);
  return makeCanvas(24, 34, (g) => {
    g.fillStyle = '#6b4423'; g.fillRect(10, 22, 4, 12);
    const blobs = [[12, 12, 10], [7, 15, 6], [17, 15, 6], [12, 6, 6]];
    for (const [cx, cy, rr] of blobs) {
      for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
        if (x * x + y * y > rr * rr) continue;
        const lit = x + y < -rr * 0.3;
        g.fillStyle = rnd() < 0.12 ? shade(leaf, -0.3) : lit ? shade(leaf, 0.25) : leaf;
        g.fillRect(cx + x, cy + y, 1, 1);
      }
    }
  });
}

function pine(seed, leaf = '#1f6b34') {
  return makeCanvas(18, 40, (g) => {
    g.fillStyle = '#5a3a1e'; g.fillRect(8, 32, 3, 8);
    for (let y = 0; y < 34; y++) {
      const w = Math.round(2 + (y % 10) * 0.6 + y * 0.22);
      g.fillStyle = y % 10 < 2 ? shade(leaf, 0.2) : leaf;
      g.fillRect(9 - w / 2, y, w, 1);
      g.fillStyle = shade(leaf, -0.25);
      g.fillRect(9, y, Math.ceil(w / 2), 1);
    }
  });
}

function palm() {
  return makeCanvas(26, 44, (g) => {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    for (let y = 10; y < 44; y++) r(12 + Math.round(Math.sin(y / 9) * 2), y, 3, 1, y % 4 ? '#8a6a3e' : '#6e5230');
    const leaf = '#2e9e4a';
    for (const [dx, dy] of [[-1, 0.5], [1, 0.5], [-1, -0.3], [1, -0.3], [0.3, -1]]) {
      for (let k = 0; k < 11; k++) r(13 + Math.round(dx * k), 9 + Math.round(dy * k + (k * k) / 18), 2, 2, k % 3 ? leaf : '#257a3a');
    }
  });
}

const bush = () => pal([
  '....gggg....',
  '..gGGggggg..',
  '.gGGgggggdg.',
  'gGgggggdgggd',
  'ggggggdggddd',
  '.dddddddddd.',
], { g: '#3a9a46', G: '#5cbf63', d: '#2b7a35' });

function building(seed, colors) {
  const rnd = seeded(seed);
  const w = 30 + Math.floor(rnd() * 14), h = 34 + Math.floor(rnd() * 26);
  const wall = colors[Math.floor(rnd() * colors.length)];
  return makeCanvas(w, h, (g) => {
    const r = (x, y, ww, hh, c) => { g.fillStyle = c; g.fillRect(x, y, ww, hh); };
    r(0, 2, w, h - 2, wall);
    r(0, 2, w, 2, shade(wall, -0.25));
    r(0, 0, w, 2, '#b5533a');
    for (let y = 7; y < h - 8; y += 7) for (let x = 3; x < w - 4; x += 6) {
      r(x, y, 3, 4, '#2f3a4a');
      r(x, y + 4, 3, 1, shade(wall, 0.3));
      if (rnd() < 0.35) r(x, y, 3, 1, '#6a8bb0');
    }
    r(Math.floor(w / 2) - 3, h - 8, 6, 8, '#3a2a20');
    r(0, h - 2, w, 2, shade(wall, -0.3));
  });
}

function stand(seed) {
  const rnd = seeded(seed);
  const crowd = ['#e03131', '#f8f9fa', '#ffd23f', '#1d4fb8', '#2f9e44', '#ff922b', '#212529'];
  return makeCanvas(64, 30, (g) => {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r(0, 0, 64, 3, '#d9dde2'); r(0, 3, 64, 1, '#868e96');
    r(2, 4, 2, 26, '#868e96'); r(60, 4, 2, 26, '#868e96');
    for (let y = 5; y < 26; y += 3) {
      r(4, y + 2, 56, 1, '#adb5bd');
      for (let x = 4; x < 60; x += 2) r(x, y, 1, 2, crowd[Math.floor(rnd() * crowd.length)]);
    }
    r(0, 26, 64, 4, '#495057');
  });
}

const WORDS = ['PIXEL', 'RETRO', 'TURBO', '8 BITS', 'VINTAGE', 'FLIPER', 'GRAND PRIX', 'BOX', 'CHIPS'];
function board(k) {
  const bgc = ['#f8f9fa', '#ffd23f', '#1d4fb8', '#e03131', '#2f9e44', '#212529'][k % 6];
  const fg = ['#e03131', '#212529', '#f8f9fa', '#f8f9fa', '#f8f9fa', '#ffd23f'][k % 6];
  const word = WORDS[k % WORDS.length];
  return makeCanvas(72, 26, (g) => {
    g.fillStyle = '#495057'; g.fillRect(8, 16, 3, 10); g.fillRect(61, 16, 3, 10);
    g.fillStyle = bgc; g.fillRect(0, 0, 72, 17);
    g.fillStyle = shade(bgc, -0.3); g.fillRect(0, 16, 72, 1);
    text(g, word, 36, 5, fg, 1, 'center');
  });
}

// Placas de distância antes das freadas (3, 2, 1 barras)
const marker = (n) => makeCanvas(10, 22, (g) => {
  g.fillStyle = '#495057'; g.fillRect(4, 14, 2, 8);
  g.fillStyle = '#f8f9fa'; g.fillRect(0, 0, 10, 15);
  g.fillStyle = '#212529';
  for (let k = 0; k < n; k++) g.fillRect(1, 2 + k * 4, 8, 2);
});

const armco = () => makeCanvas(16, 8, (g) => {
  g.fillStyle = '#5c6066'; g.fillRect(1, 2, 2, 6); g.fillRect(13, 2, 2, 6);
  g.fillStyle = '#c3c8ce'; g.fillRect(0, 1, 16, 3);
  g.fillStyle = '#8a9096'; g.fillRect(0, 3, 16, 1);
});

const tyres = () => makeCanvas(18, 10, (g) => {
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
    g.fillStyle = (x + y) % 2 ? '#e8e8e8' : '#e03131';
    g.fillRect(x * 6, 1 + y * 3, 6, 3);
    g.fillStyle = '#1a1a1e'; g.fillRect(x * 6 + 1, 1 + y * 3, 4, 2);
  }
});

const lamp = () => makeCanvas(10, 44, (g) => {
  g.fillStyle = '#6c737a'; g.fillRect(4, 4, 2, 40); g.fillRect(4, 2, 6, 2);
  g.fillStyle = '#fff3b0'; g.fillRect(7, 4, 3, 2);
});

// Pórtico da largada (atravessa a pista)
const gantry = () => makeCanvas(160, 56, (g) => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(4, 0, 6, 56, '#495057'); r(150, 0, 6, 56, '#495057');
  r(4, 0, 152, 14, '#212529');
  for (let x = 0; x < 38; x++) for (let y = 0; y < 3; y++) r(6 + x * 4, 2 + y * 4, 4, 4, (x + y) % 2 ? '#f8f9fa' : '#212529');
  r(4, 14, 152, 2, '#868e96');
});

// Ponte por cima da pista (cruzamento do oito)
const bridge = () => makeCanvas(180, 60, (g) => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(0, 0, 180, 4, '#adb5bd'); r(0, 4, 180, 12, '#868e96'); r(0, 16, 180, 3, '#5c6066');
  for (let x = 0; x < 180; x += 6) r(x, 0, 2, 4, '#5c6066');
  r(6, 19, 12, 41, '#7a8087'); r(162, 19, 12, 41, '#7a8087');
  r(6, 19, 3, 41, '#9aa0a6'); r(162, 19, 3, 41, '#9aa0a6');
});

// Boca do túnel (buraco escuro) e saída (luz forte)
const portal = () => makeCanvas(200, 70, (g) => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(0, 0, 200, 70, '#c9b79a');
  for (let y = 0; y < 70; y += 5) for (let x = (y / 5) % 2 ? 0 : 8; x < 200; x += 16) r(x, y, 15, 4, '#d8c8ab');
  r(0, 0, 200, 4, '#8f7d62');
  r(42, 16, 116, 54, '#07070a');
  r(42, 16, 116, 2, '#3a332a');
});
// Saída: moldura escura bem larga com a luz de fora no meio (buraco de 116x54 como na boca)
const exitGlow = () => makeCanvas(400, 120, (g) => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  r(0, 0, 400, 120, '#141210');
  r(142, 66, 116, 54, '#fff6d6');
  r(146, 70, 108, 50, '#ffffff');
});
const tunnelWall = () => makeCanvas(12, 40, (g) => {
  g.fillStyle = '#3b3631'; g.fillRect(0, 0, 12, 40);
  g.fillStyle = '#4a443d'; g.fillRect(0, 22, 12, 3);
  g.fillStyle = '#2c2824'; g.fillRect(0, 36, 12, 4);
});
const tunnelLamp = () => makeCanvas(12, 3, (g) => { g.fillStyle = '#ffe9a8'; g.fillRect(0, 0, 12, 3); g.fillStyle = '#fff'; g.fillRect(2, 1, 8, 1); });

const ferris = () => makeCanvas(64, 70, (g) => {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  for (let k = 0; k < 120; k++) {
    const a = (k / 120) * Math.PI * 2;
    r(32 + Math.round(Math.cos(a) * 28), 30 + Math.round(Math.sin(a) * 28), 1, 1, '#e8e8e8');
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (let d = 0; d < 28; d += 2) r(32 + Math.round(Math.cos(a) * d), 30 + Math.round(Math.sin(a) * d), 1, 1, '#b8bec6');
    r(31 + Math.round(Math.cos(a) * 28), 30 + Math.round(Math.sin(a) * 28), 3, 3, ['#e03131', '#ffd23f', '#1d4fb8', '#2f9e44'][k % 4]);
  }
  for (let y = 30; y < 70; y++) { r(32 - Math.round((y - 30) / 3), y, 1, 1, '#8a9096'); r(32 + Math.round((y - 30) / 3), y, 1, 1, '#8a9096'); }
});

const yacht = (seed) => {
  const rnd = seeded(seed);
  const hull = ['#f8f9fa', '#e9ecef', '#1d4fb8'][Math.floor(rnd() * 3)];
  return makeCanvas(44, 20, (g) => {
    const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    r(0, 14, 44, 6, '#1c6fb5');
    r(2, 10, 40, 5, hull); r(4, 15, 36, 1, shade(hull, -0.3));
    r(10, 6, 22, 4, '#f8f9fa'); r(12, 7, 18, 2, '#2f3a4a');
    r(16, 3, 10, 3, '#e9ecef');
    if (rnd() < 0.5) r(30, 0, 1, 10, '#adb5bd');
  });
};

export function sceneryKit() {
  return {
    tree: [tree(1), tree(2, '#3a9a46'), tree(3, '#2b7a35')],
    pine: [pine(1), pine(2, '#246b3a')],
    palm: [palm()],
    bush: [bush()],
    building: Array.from({ length: 8 }, (_, k) => building(k + 11, ['#f2d0a4', '#e8b89a', '#f5e6c8', '#d9a07a', '#f0c9b5', '#e6d3a3'])),
    stand: [stand(1), stand(2)],
    board: WORDS.map((_, k) => board(k)),
    marker: [marker(1), marker(2), marker(3)],
    armco: armco(), tyres: tyres(), lamp: [lamp()], gantry: gantry(), bridge: bridge(),
    portal: portal(), exit: exitGlow(), tunnelLamp: tunnelLamp(), tunnelWall: tunnelWall(), ferris: ferris(),
    yacht: [yacht(1), yacht(2), yacht(3)],
  };
}

// ---------- Paisagem ao fundo (duas camadas que se repetem) ----------
// Cada camada tem 1280 de largura e se apoia na linha do horizonte (base da imagem).
export function backdrop(kind) {
  const rnd = seeded(kind.length * 977);
  const W = 1280;
  // serra que se repete sem emenda (frequências inteiras); cap = cor do pico (neve)
  const ridge = (g, h, base, amp, col, freq, seed, cap) => {
    for (let x = 0; x < W; x++) {
      const a = (x / W) * Math.PI * 2 * freq;
      const y = Math.round(base - amp * (0.5 + 0.3 * Math.sin(a + seed) + 0.2 * Math.sin(a * 3 + seed * 2)));
      g.fillStyle = col; g.fillRect(x, y, 1, h - y);
      if (cap && y < base - amp * 0.55) { g.fillStyle = cap; g.fillRect(x, y, 1, Math.round((base - amp * 0.55 - y) * 0.8) + 1); }
    }
  };
  const towers = (g, h, n, minH, maxH, col, win, wide = 20) => {
    for (let k = 0; k < n; k++) {
      const w = 8 + Math.floor(rnd() * wide), x = Math.floor(rnd() * (W - w)), th = minH + Math.floor(rnd() * (maxH - minH));
      g.fillStyle = col; g.fillRect(x, h - th, w, th);
      if (win) for (let y = h - th + 3; y < h - 2; y += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3) if (rnd() < 0.45) { g.fillStyle = win; g.fillRect(xx, y, 1, 2); }
    }
  };
  const far = makeCanvas(W, 110, (g, w, h) => {
    if (kind === 'saopaulo') towers(g, h, 90, 14, 60, '#7d93b0', '#a9bcd4', 18);
    else if (kind === 'riviera') { ridge(g, h, 30, 50, '#8a8f78', 3, 1); ridge(g, h, 70, 30, '#6f7a5e', 5, 2, null); towers(g, h, 60, 6, 22, '#efe2c8', '#b5533a', 10); }
    else if (kind === 'park') ridge(g, h, 60, 70, '#b7c4d6', 4, 0.5, '#f1f4f8');
    else if (kind === 'hills') { ridge(g, h, 40, 60, '#6f8fa8', 3, 2); ridge(g, h, 75, 30, '#5b7a6a', 6, 3); }
    else if (kind === 'skyline') { towers(g, h, 70, 30, 100, '#4a3a6e', '#ffd27a', 16); g.fillStyle = '#4a3a6e'; g.fillRect(600, 6, 4, 104); g.fillRect(590, 40, 24, 8); g.fillRect(596, 24, 12, 6); }
  });
  const near = makeCanvas(W, 60, (g, w, h) => {
    if (kind === 'saopaulo') ridge(g, h, 30, 30, '#4f8f4a', 7, 1);
    else if (kind === 'riviera') towers(g, h, 50, 8, 30, '#f4e4c6', '#5a6a7a', 14);
    else if (kind === 'park') { for (let x = 0; x < w; x += 3) { const th = 22 + Math.floor(rnd() * 18); g.fillStyle = rnd() < 0.5 ? '#2c6b33' : '#245c2b'; g.fillRect(x, h - th, 4, th); } }
    else if (kind === 'hills') { ridge(g, h, 25, 30, '#4f8a3a', 5, 4); for (let k = 0; k < 120; k++) { g.fillStyle = '#3d7a2e'; g.fillRect(Math.floor(rnd() * w), 18 + Math.floor(rnd() * 30), 3, 3); } }
    else if (kind === 'skyline') towers(g, h, 90, 8, 40, '#2a2148', '#ffb86b', 18);
  });
  return { far, near };
}
