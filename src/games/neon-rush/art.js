// Gráficos do Neon Rush, desenhados em código: naves (traseira), cenário neon e paisagens.
import { makeCanvas } from '../../engine/road.js';
import { shade, text } from '../../engine/render.js';

const SW = 80, SH = 28;

// Nave vista de trás, 80x28. lean: -1, 0, 1; fire: chama grande (turbo/nitro)
function drawShip(g, col, lean, fire, boss) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const dark = shade(col, -0.55), light = shade(col, 0.35), body = boss ? '#1a1030' : '#262a3a';
  // brilho do flutuador
  g.globalAlpha = 0.45; r(12, 24, 56, 3, col); g.globalAlpha = 1;
  // motores laterais (inclinam com a curva)
  for (const [x, dy] of [[6, lean], [60, -lean]]) {
    r(x, 11 + dy, 14, 11, body);
    r(x, 11 + dy, 14, 2, light);
    r(x + 2, 13 + dy, 10, 7, '#0a0a12');
    r(x + 3, 14 + dy, 8, 5, fire ? '#ffffff' : col);
    r(x + 5, 15 + dy, 4, 3, fire ? col : '#ffffff');
  }
  // corpo em cunha
  for (let y = 6; y < 23; y++) {
    const w = 18 + (y - 6) * 2.4, x0 = 40 - w / 2 + lean * (22 - y) * 0.15;
    r(x0, y, w, 1, y < 9 ? light : y > 19 ? dark : body);
    r(x0, y, 2, 1, col); r(x0 + w - 2, y, 2, 1, col);
  }
  r(28 + lean, 19, 24, 2, col); // faixa neon
  // cabine
  r(34 + lean * 2, 6, 12, 6, '#7fe7ff'); r(35 + lean * 2, 6, 4, 2, '#ffffff');
  // aletas
  r(24 + lean * 2, 0, 3, 10, col); r(53 + lean * 2, 0, 3, 10, col);
  r(24 + lean * 2, 0, 3, 2, '#ffffff'); r(53 + lean * 2, 0, 3, 2, '#ffffff');
  if (boss) { r(30 + lean * 2, 2, 20, 3, col); r(38, 22, 4, 4, '#ffffff'); }
}

// [lean + 1][fire]
export function shipImages(col, boss = false) {
  return [-1, 0, 1].map((l) => [0, 1].map((f) => makeCanvas(SW, SH, (g) => drawShip(g, col, l, f, boss))));
}

// ---------- Cenário ----------
export function kit(T) {
  const pylon = makeCanvas(6, 26, (g) => {
    g.fillStyle = '#0a0a14'; g.fillRect(1, 0, 4, 26);
    g.fillStyle = T.edge; g.fillRect(2, 0, 2, 26);
    g.fillStyle = '#ffffff'; g.fillRect(2, 0, 2, 3);
  });
  const ring = makeCanvas(140, 80, (g) => {
    g.fillStyle = T.line; g.fillRect(0, 0, 140, 4); g.fillRect(0, 0, 4, 80); g.fillRect(136, 0, 4, 80);
    g.fillStyle = '#ffffff'; g.fillRect(4, 3, 132, 1);
    g.globalAlpha = 0.35; g.fillStyle = T.line; g.fillRect(4, 4, 132, 3); g.fillRect(4, 4, 3, 76); g.fillRect(133, 4, 3, 76);
  });
  const arch = makeCanvas(160, 60, (g) => {
    g.fillStyle = '#0a0a14'; g.fillRect(4, 0, 8, 60); g.fillRect(148, 0, 8, 60); g.fillRect(4, 0, 152, 16);
    g.fillStyle = T.edge; g.fillRect(4, 0, 152, 2); g.fillRect(4, 14, 152, 2); g.fillRect(6, 0, 2, 60); g.fillRect(152, 0, 2, 60);
    text(g, 'NEON RUSH', 80, 5, T.line, 1, 'center');
  });
  const mine = [0, 1].map((k) => makeCanvas(14, 14, (g) => {
    g.fillStyle = '#1a0a10';
    for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) if ((x - 6.5) ** 2 + (y - 6.5) ** 2 < 36) g.fillRect(x, y, 1, 1);
    g.fillStyle = k ? '#ff2b4a' : '#7a1020'; g.fillRect(4, 4, 6, 6);
    g.fillStyle = k ? '#ffffff' : '#ff4d6d'; g.fillRect(6, 6, 2, 2);
    g.fillStyle = '#5c6066'; for (const [x, y] of [[6, 0], [6, 12], [0, 6], [12, 6]]) g.fillRect(x, y, 2, 2);
  }));
  const words = ['NEON', 'TURBO', 'PULSO', 'HIPER', 'VOLT', 'ZERO G'];
  const holo = words.map((wd, k) => makeCanvas(60, 24, (g) => {
    const c = [T.line, T.edge, '#33d6ff'][k % 3];
    g.fillStyle = '#0a0a14'; g.fillRect(28, 14, 4, 10);
    g.globalAlpha = 0.25; g.fillStyle = c; g.fillRect(0, 0, 60, 15); g.globalAlpha = 1;
    g.fillStyle = c; g.fillRect(0, 0, 60, 1); g.fillRect(0, 14, 60, 1);
    text(g, wd, 30, 4, c, 1, 'center');
  }));
  // cristais flutuando no vazio
  const crystal = [0, 1, 2].map((k) => makeCanvas(14, 22, (g) => {
    const c = [T.edge, T.line, '#33d6ff'][k];
    for (let y = 0; y < 22; y++) {
      const w = Math.round(y < 8 ? y * 1.6 : (22 - y) * 0.9);
      g.fillStyle = y < 8 ? shade(c, 0.3) : c; g.fillRect(7 - w / 2, y, Math.max(1, w), 1);
    }
  }));
  return { pylon, ring, arch, mine, holo, crystal };
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Paisagem em duas camadas de 1280 de largura apoiadas no horizonte
export function backdrop(T) {
  const rnd = seeded(T.id.length * 131);
  const W = 1280;
  const far = makeCanvas(W, 130, (g, w, h) => {
    if (T.bg === 'sun') { // sol listrado
      for (const cx of [300, 940]) for (let y = 0; y < 90; y++) {
        const hw = Math.sqrt(Math.max(0, 45 * 45 - (y - 45) ** 2));
        if (y > 50 && (y >> 2) % 2) continue;
        g.fillStyle = y < 45 ? '#ffd23f' : '#ff6b3d'; g.fillRect(Math.round(cx - hw), h - 90 + y, Math.round(hw * 2), 1);
      }
    } else if (T.bg === 'planet') {
      for (let y = 0; y < 110; y++) for (let x = 0; x < 110; x++) {
        const d = (x - 55) ** 2 + (y - 55) ** 2;
        if (d < 55 * 55) { g.fillStyle = (x + y) / 2 > 60 ? '#3a1030' : (y >> 3) % 2 ? '#a83a5a' : '#c4566e'; g.fillRect(400 + x, y, 1, 1); }
      }
      g.fillStyle = '#ffd23f'; g.fillRect(360, 52, 190, 2);
    } else if (T.bg === 'peaks') {
      for (let x = 0; x < w; x++) {
        const a = (x / w) * Math.PI * 2;
        const y = Math.round(h - 40 - 50 * Math.abs(Math.sin(a * 5)) - 20 * Math.abs(Math.sin(a * 13)));
        g.fillStyle = '#0a2a22'; g.fillRect(x, y, 1, h - y);
        g.fillStyle = T.edge; g.fillRect(x, y, 1, 1);
      }
    }
    // estrelas
    for (let k = 0; k < 120; k++) { g.fillStyle = rnd() < 0.3 ? '#ffffff' : '#8b8bb0'; g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * (h - 60)), 1, 1); }
  });
  const near = makeCanvas(W, 70, (g, w, h) => {
    const n = T.bg === 'city' ? 120 : 60;
    for (let k = 0; k < n; k++) {
      const bw = 8 + Math.floor(rnd() * 22), x = Math.floor(rnd() * (w - bw)), th = 10 + Math.floor(rnd() * (T.bg === 'city' ? 60 : 30));
      g.fillStyle = '#07050f'; g.fillRect(x, h - th, bw, th);
      g.fillStyle = T.line; g.fillRect(x, h - th, bw, 1);
      for (let y = h - th + 3; y < h - 2; y += 4) for (let xx = x + 2; xx < x + bw - 2; xx += 3) if (rnd() < 0.3) { g.fillStyle = rnd() < 0.5 ? T.edge : T.line; g.fillRect(xx, y, 1, 1); }
    }
  });
  return { far, near };
}
