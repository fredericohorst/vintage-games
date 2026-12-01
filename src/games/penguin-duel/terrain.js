// Terreno destrutivel pixel a pixel (mascara + imagem) e os cenarios do Penguin Duel, em 640x360.
import { rect, shade } from '../../engine/render.js';

const W = 640, H = 360;

const R = (a, b) => a + Math.random() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));
const hex = (c) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// ---------- Mascara ----------
function createMask() {
  const solid = new Uint8Array(W * H);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const tctx = canvas.getContext('2d');
  const img = tctx.createImageData(W, H);
  const px = img.data;
  const colors = new Map();
  let dirty = true;

  function paint(x, y, col) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    let c = colors.get(col);
    if (!c) { c = hex(col); colors.set(col, c); }
    const i = y * W + x;
    solid[i] = 1;
    px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255;
  }
  function clear(i) { solid[i] = 0; px[i * 4 + 3] = 0; }
  function at(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    return x >= 0 && x < W && y >= 0 && y < H && solid[y * W + x] === 1;
  }
  // Primeira linha solida da coluna (onde um pinguim fica em pe)
  function surface(x) {
    for (let y = 0; y < H; y++) if (solid[y * W + x]) return y;
    return H;
  }
  // Abre a cratera e queima a borda
  function carve(cx, cy, r) {
    const r2 = r * r, e2 = (r + 2) * (r + 2);
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
        if (x < 0 || x >= W) continue;
        const i = y * W + x;
        if (!solid[i]) continue;
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d <= r2) clear(i);
        else if (d <= e2) { px[i * 4] *= 0.72; px[i * 4 + 1] *= 0.72; px[i * 4 + 2] *= 0.72; }
      }
    }
    dirty = true;
  }
  // Tudo que nao esta preso ao chao (linha de baixo) se solta e cai.
  function dropLoose() {
    const seen = new Uint8Array(W * H), q = new Int32Array(W * H);
    let head = 0, tail = 0;
    const push = (i) => { if (solid[i] && !seen[i]) { seen[i] = 1; q[tail++] = i; } };
    for (let x = 0; x < W; x++) push((H - 1) * W + x);
    while (head < tail) {
      const i = q[head++], x = i % W;
      if (x > 0) push(i - 1);
      if (x < W - 1) push(i + 1);
      if (i >= W) push(i - W);
      if (i + W < W * H) push(i + W);
    }
    const out = [];
    for (let i = 0; i < W * H; i++) {
      if (!solid[i] || seen[i]) continue;
      out.push({ x: i % W, y: (i / W) | 0, c: `rgb(${px[i * 4]},${px[i * 4 + 1]},${px[i * 4 + 2]})` });
      clear(i);
    }
    if (out.length) dirty = true;
    return out;
  }
  function draw(ctx, oy = 0) {
    if (dirty) { tctx.putImageData(img, 0, 0); dirty = false; }
    ctx.drawImage(canvas, 0, oy);
  }
  return { paint, at, surface, carve, dropLoose, draw };
}

// ---------- Ajudantes de geracao ----------
function fillHeight(T, h, color) {
  for (let x = 0; x < W; x++) {
    const top = Math.round(h(x));
    for (let y = Math.max(0, top); y < H; y++) T.paint(x, y, color(x, y, y - top));
  }
}
// Perfil desenhado em 320x180 e amostrado em 640x360 (curvas suaves com o dobro de pontos)
const up = (h) => (x) => 2 * h(x / 2);
const spots = () => [RI(48, 100), RI(W - 100, W - 48)];
// Deixa um platô reto onde cada pinguim fica
const flat = (h, s, half = 14) => (x) => {
  for (const sx of s) if (Math.abs(x - sx) <= half) return h(sx);
  return h(x);
};
function disk(T, cx, cy, r, color) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) T.paint(x, y, color(x, y));
}
// Gelo: crosta de neve, faixa azulada, veios e brilhos
const ice = (x, y, d, deep = true) => {
  if (d < 3) return '#ffffff';
  if (d < 7) return (x * 7 + y) % 23 === 0 ? '#ffffff' : '#e3f2fd';
  if (deep && d > 80) return ((x + y * 2) >> 2) % 9 === 0 ? '#4a8bc8' : '#5b9bd5';
  const v = ((x * 3 + y * 5) >> 4) % 7;
  if (v === 0) return '#8ec5ee';
  if ((x * 13 + y * 7) % 61 === 0) return '#ffffff';
  return d > 40 && v === 3 ? '#a3d0f2' : '#b8def7';
};

const GEN = {
  antartica(T) {
    const s = spots(), p1 = R(0, 6), p2 = R(0, 6), hill = R(28, 44), hx = R(130, 190);
    const h = up((x) => 124 + 12 * Math.sin(x / 37 + p1) + 5 * Math.sin(x / 13 + p2) - hill * Math.exp(-(((x - hx) / 40) ** 2)));
    fillHeight(T, flat(h, s), ice);
    return { spots: s };
  },

  icebergs(T) {
    const s = spots(), WL = 300;
    const bergs = [
      { cx: s[0], hw: R(64, 84), top: R(200, 228) },
      { cx: s[1], hw: R(64, 84), top: R(200, 228) },
      { cx: R(280, 360), hw: R(28, 44), top: R(116, 164), spire: true },
    ];
    for (const b of bergs) {
      const p = R(0, 6);
      for (let x = Math.floor(b.cx - b.hw); x <= b.cx + b.hw; x++) {
        const e = Math.abs(x - b.cx) / b.hw;
        let top = b.spire
          ? b.top + e * e * (WL - b.top - 4) + 2 * Math.sin(x / 6 + p)
          : b.top + (e > 0.7 ? ((e - 0.7) / 0.3) ** 1.5 * (WL - b.top - 8) : 0) + 4 * Math.sin(x / 10 + p);
        if (!b.spire && Math.abs(x - b.cx) <= 14) top = b.top;
        top = Math.round(top);
        for (let y = top; y < H; y++) T.paint(x, y, y >= WL + 4 ? ((x + y) % 5 ? '#2a6aa3' : '#245d91') : ice(x, y, y - top, false));
      }
    }
    return { spots: s, water: WL };
  },

  amazonia(T) {
    const s = spots(), p1 = R(0, 6), p2 = R(0, 6);
    const g = flat(up((x) => 144 + 6 * Math.sin(x / 29 + p1) + 3 * Math.sin(x / 11 + p2)), s);
    fillHeight(T, g, (x, y, d) => {
      if (d < 3) return (x * 5) % 7 === 0 ? '#6fcf73' : '#4caf50';
      if (d < 7) return '#2e7d32';
      if ((x * 7 + y * 3) % 23 === 0) return '#7a5230';
      return ((x >> 2) + (y >> 3)) % 5 === 0 ? '#54331b' : '#5d3a1f';
    });
    const n = RI(3, 4);
    for (let i = 0; i < n; i++) {
      const tx = Math.round(208 + (i + 0.5) * (224 / n) + R(-12, 12)), top = RI(80, 156), gy = Math.round(g(tx));
      for (let y = top; y < gy; y++)
        for (let k = -4; k <= 4; k++)
          T.paint(tx + k, y, k <= -3 || (k === 2 && (y >> 3) % 3 === 0) ? '#4e311a' : k >= 3 ? '#5a3a1e' : '#6b4423');
      const leaf = (x, y) => { const v = (x * 13 + y * 7) % 17; return v === 0 ? '#1b5e20' : v < 5 ? '#2e7d32' : v === 9 ? '#4caf50' : '#388e3c'; };
      disk(T, tx, top, R(18, 24), leaf);
      for (let b = RI(3, 5); b > 0; b--) disk(T, tx + R(-26, 26), top + R(-10, 18), R(14, 24), leaf);
    }
    return { spots: s };
  },

  praia(T) {
    const s = spots(), p = R(0, 6);
    const sand = up((x) => 160 + 2 * Math.sin(x / 23 + p));
    // calcadao de ondas preto e branco por cima da areia
    fillHeight(T, sand, (x, y, d) =>
      d < 10 ? (Math.sin(x / 5.2 + Math.sin(d * 0.45) * 2) > 0 ? '#f5f5f5' : '#262626') : (x * 5 + y * 3) % 13 === 0 ? '#d9b45a' : '#f0cf7a');
    // predios da orla onde ficam os pinguins
    const pal = ['#f3e3c3', '#e9c46a', '#f4a3a3', '#cde7e3'];
    for (const sx of s) {
      const w = RI(60, 76), top = RI(172, 216), x0 = sx - (w >> 1), col = pal[RI(0, pal.length - 1)];
      for (let y = top; y < H; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const wx = (x - x0 - 6) % 12, wy = (y - top - 10) % 14;
          let c = col;
          if (y < top + 2) c = '#ffffff';
          else if (y === top + 2) c = shade(col, -0.2);
          else if (y > top + 6 && x > x0 + 3 && x < x0 + w - 4 && wx >= 0 && wx < 6 && wy >= 0 && wy < 6)
            c = wx + wy === 2 ? '#4f8796' : wy === 0 ? '#1b313b' : '#264653';
          else if (y > top + 6 && wy === 8) c = '#ffffff';
          else if (x === x0 || x === x0 + w - 1) c = shade(col, -0.12);
          T.paint(x, y, c);
        }
      }
    }
    // coqueiros no meio
    for (let i = 0; i < 2; i++) {
      const bx = RI(230 + i * 100, 300 + i * 100), gy = Math.round(sand(bx)), top = gy - RI(116, 164), lean = R(-1, 1) * 18;
      let tx = bx;
      for (let y = gy; y >= top; y--) {
        tx = bx + lean * ((gy - y) / (gy - top)) ** 2;
        for (let k = -2; k <= 2; k++) T.paint(tx + k, y, (y >> 3) % 3 === 0 ? '#6d5236' : k === 2 ? '#7a5c3d' : '#8d6e4a');
      }
      for (let f = 0; f < 9; f++) {
        const a = Math.PI + (f / 8) * Math.PI + R(-0.15, 0.15), len = R(26, 38);
        for (let k = 0; k < len; k++) {
          const fx = tx + Math.cos(a) * k, fy = top + Math.sin(a) * k * 0.5 + k * k * 0.0175;
          T.paint(fx, fy, f % 2 ? '#2e8b3e' : '#3fae4a');
          T.paint(fx, fy + 1, f % 2 ? '#2e8b3e' : '#3fae4a');
          T.paint(fx, fy + 2, '#1f6f2c');
          if (k % 4 === 0 && k > 4) T.paint(fx, fy + 3, '#1f6f2c'); // folhinhas
        }
      }
      disk(T, tx - 2, top + 5, 3, () => '#5b3a1f');
      disk(T, tx + 3, top + 4, 3, () => '#6b4423');
    }
    return { spots: s };
  },

  paulista(T) {
    const street = 340;
    for (let y = street; y < H; y++)
      for (let x = 0; x < W; x++)
        T.paint(x, y, y < street + 2 ? '#6b7280' : (y === 350 || y === 351) && (x >> 4) % 2 ? '#e5e5e5' : (x * 7 + y * 3) % 29 === 0 ? '#36363c' : '#2b2b30');
    const bs = [];
    for (let x = 0; x < W;) {
      const w = Math.min(RI(44, 76), W - x);
      bs.push({ x, w, top: RI(124, 256) });
      x += w + RI(2, 6);
    }
    const a = bs[1], b = bs[bs.length - 2];
    a.top = RI(192, 244); b.top = RI(192, 244);
    a.w = Math.max(a.w, 36); b.w = Math.max(b.w, 36);
    const pal = ['#3b4252', '#4c566a', '#2e3440', '#5e6b80', '#43506a'];
    let tallest = bs[2];
    for (const bd of bs) {
      if (bd !== a && bd !== b && bd.top < tallest.top) tallest = bd;
      const col = pal[RI(0, pal.length - 1)];
      for (let y = bd.top; y < street; y++)
        for (let x = bd.x; x < bd.x + bd.w; x++)
          T.paint(x, y, y < bd.top + 2 ? '#8892a6' : x === bd.x ? shade(col, 0.12) : x === bd.x + bd.w - 1 ? shade(col, -0.2) : col);
      for (let wy = bd.top + 8; wy < street - 8; wy += 12)
        for (let wx = bd.x + 6; wx + 4 < bd.x + bd.w - 4; wx += 10) {
          const lit = Math.random() < 0.42;
          for (let k = 0; k < 24; k++) {
            const cx = k % 4, cy = k >> 2;
            T.paint(wx + cx, wy + cy, lit ? (cy < 2 ? '#ffe39b' : '#ffd36b') : cx === 0 ? '#151b27' : '#1b2230');
          }
        }
    }
    const ax = tallest.x + (tallest.w >> 1);
    for (let y = tallest.top - 28; y < tallest.top; y++) T.paint(ax, y, '#9ca3af');
    for (let y = tallest.top - 12; y < tallest.top; y++) T.paint(ax - 3 + ((y - tallest.top) & 1) * 6, y, '#6b7280');
    return { spots: [a.x + (a.w >> 1), b.x + (b.w >> 1)], antenna: { x: ax, y: tallest.top - 30 } };
  },

  lua(T) {
    const s = spots(), p1 = R(0, 6), p2 = R(0, 6), hx = R(130, 190);
    const craters = [0, 1, 2].map(() => ({ cx: R(70, 250), r: R(12, 24), d: R(5, 10) }));
    const h = up((x) => {
      let v = 132 + 8 * Math.sin(x / 31 + p1) + 4 * Math.sin(x / 9 + p2) - 30 * Math.exp(-(((x - hx) / 34) ** 2));
      for (const c of craters) {
        const e = Math.abs(x - c.cx) / c.r;
        if (e < 1) v += c.d * Math.sqrt(1 - e * e);
        else if (e < 1.3) v -= 2.5 * (1.3 - e) / 0.3;
      }
      return v;
    });
    fillHeight(T, flat(h, s), (x, y, d) => {
      if (d < 3) return '#d9d9d9';
      if ((x * 7 + y * 11) % 31 === 0) return '#7d7d7d';
      if ((x * 3 + y * 17) % 47 === 0) return '#c8c8c8';
      return d > 60 ? '#8f8f8f' : d > 30 ? '#a1a1a1' : '#b3b3b3';
    });
    return { spots: s };
  },
};

export function createTerrain(id) {
  const T = createMask();
  const info = GEN[id](T);
  T.dropLoose(); // nada fica flutuando desde o inicio
  return { ...T, ...info };
}

// ---------- Fundo (decoracao, nao colide) ----------
function circle(ctx, cx, cy, r, col) {
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy));
    rect(ctx, cx - w, cy + dy, w * 2, 1, col);
  }
}
function bands(ctx, cols, y0 = 0, y1 = H) {
  const hgt = Math.ceil((y1 - y0) / cols.length);
  cols.forEach((c, i) => {
    rect(ctx, 0, y0 + i * hgt, W, hgt, c);
    // borda pontilhada entre as faixas (dithering)
    if (i) for (let x = (i & 1) * 2; x < W; x += 4) rect(ctx, x, y0 + i * hgt - 1, 2, 1, cols[i]);
  });
}
const STARS = Array.from({ length: 140 }, (_, i) => ({ x: (i * 73 + 11) % W, y: (i * 37 + 5) % 260, b: i % 4 === 0 }));

export function drawSky(ctx, id, t) {
  if (id === 'antartica' || id === 'icebergs') {
    bands(ctx, ['#7fb8e0', '#93c6e8', '#a8d4ef', '#bfe0f5', '#d6ecfa', '#e8f5fd']);
    if (id === 'icebergs') rect(ctx, 0, 300, W, H - 300, '#123f6b'); // mar fundo
    for (let i = 0; i < 5; i++) { // montanhas ao longe
      const cx = (i * 166 + 60) % (W + 80) - 40, hgt = 52 + (i * 34) % 44;
      for (let k = 0; k < hgt; k++) {
        rect(ctx, cx - k, 224 - hgt + k, k * 2 + 1, 1, k < 12 ? '#ffffff' : '#cfe3f2');
        rect(ctx, cx, 224 - hgt + k, k + 1, 1, k < 12 ? '#eef6fb' : '#bcd6ea'); // lado na sombra
      }
    }
    for (let i = 0; i < 4; i++) { // nuvens
      const x = ((i * 194 + t * 0.16) % (W + 120)) - 80, y = 44 + i * 26;
      rect(ctx, x, y, 68, 10, '#ffffffcc'); rect(ctx, x + 16, y - 6, 36, 8, '#ffffffcc'); rect(ctx, x + 6, y + 10, 56, 2, '#e3f0fa99');
    }
  } else if (id === 'amazonia') {
    bands(ctx, ['#9fd3bf', '#b2dcc9', '#c4e5d3', '#d5ecdd']);
    for (let x = 0; x < W; x += 2) {
      const h1 = 184 + Math.sin(x / 26) * 12 + Math.sin(x / 10) * 6;
      const h2 = 216 + Math.sin(x / 34 + 2) * 14 + Math.sin(x / 8) * 4;
      rect(ctx, x, h1, 2, H - h1, '#74c69d');
      rect(ctx, x, h2, 2, H - h2, '#52b788');
    }
    for (let i = 0; i < 3; i++) { // passaros
      const x = ((i * 240 + t * 0.8) % (W + 40)) - 20, y = 68 + i * 18 + Math.sin(t / 10 + i) * 4, f = (t >> 3) % 2;
      rect(ctx, x, y + f, 4, 1, '#1b4332'); rect(ctx, x + 6, y + f, 4, 1, '#1b4332'); rect(ctx, x + 4, y + 1, 2, 2, '#1b4332');
    }
  } else if (id === 'praia') {
    bands(ctx, ['#6cbde9', '#7ec8f0', '#92d2f3', '#a8dcf6', '#bfe6fb'], 0, 236);
    circle(ctx, 524, 68, 20, '#fff3b0');
    circle(ctx, 524, 68, 16, '#fff8cc');
    for (let x = 0; x < W; x++) { // morros ao fundo
      const m1 = 236 - 104 * Math.exp(-(((x - 120) / 60) ** 2)) - 60 * Math.exp(-(((x - 224) / 44) ** 2));
      const m2 = 236 - 76 * Math.exp(-(((x - 472) / 52) ** 2));
      const m = Math.min(m1, m2);
      rect(ctx, x, m, 1, 236 - m, (x * 7 + Math.round(m)) % 11 === 0 ? '#337039' : '#3a7d44');
      if (m < 232) rect(ctx, x, m, 1, 3, '#4f9a5a');
    }
    rect(ctx, 0, 236, W, H - 236, '#1f8fd1');
    rect(ctx, 0, 264, W, H - 264, '#1a7fbd');
    for (let i = 0; i < 24; i++) { // espuma
      const x = ((i * 106 + t * 0.6 * (1 + (i % 2))) % (W + 40)) - 20;
      rect(ctx, x, 242 + (i % 7) * 10, 20, 1, '#d8f0ff');
      rect(ctx, x + 4, 243 + (i % 7) * 10, 10, 1, '#b5e0fa');
    }
  } else if (id === 'paulista') {
    bands(ctx, ['#070b1d', '#0b1026', '#10173a', '#16204a']);
    for (const s of STARS) rect(ctx, s.x, s.y, 1, 1, s.b && (t >> 5) % 3 ? '#ffffff' : '#5b6a99');
    circle(ctx, 80, 60, 14, '#f1f1d8');
    circle(ctx, 86, 56, 12, '#070b1d');
    for (let i = 0; i < 26; i++) { // silhueta da cidade
      const x = i * 26 - 8, top = 184 + ((i * 58) % 74);
      rect(ctx, x, top, 24, H - top, '#151c38');
      if (i % 3 === 0) { rect(ctx, x + 8, top + 12, 2, 2, '#ffd36b88'); rect(ctx, x + 14, top + 24, 2, 2, '#ffd36b55'); }
    }
  } else if (id === 'lua') {
    rect(ctx, 0, 0, W, H, '#020208');
    for (const s of STARS) rect(ctx, s.x, s.y, 1, 1, s.b ? '#ffffff' : '#6b6b80');
    circle(ctx, 504, 80, 28, '#2b6cb0');
    rect(ctx, 488, 64, 14, 10, '#3f9d3a'); rect(ctx, 510, 84, 12, 14, '#3f9d3a'); rect(ctx, 480, 88, 8, 6, '#3f9d3a');
    rect(ctx, 492, 58, 20, 2, '#ffffff'); rect(ctx, 504, 100, 16, 2, '#ffffff');
    for (let dy = -28; dy <= 28; dy++) { // sombra do lado da noite
      const w = Math.round(Math.sqrt(28 * 28 - dy * dy));
      ctx.globalAlpha = 0.35; rect(ctx, 504 + Math.round(w * 0.3), 80 + dy, w - Math.round(w * 0.3), 1, '#020208'); ctx.globalAlpha = 1;
    }
  }
}

// Agua por cima do terreno (icebergs)
export function drawFront(ctx, terrain, t) {
  if (!terrain.water) return;
  const wl = terrain.water;
  ctx.globalAlpha = 0.72;
  rect(ctx, 0, wl, W, H - wl, '#1c5d99');
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i++) {
    const x = ((i * 82 + t * 0.5) % (W + 40)) - 20;
    rect(ctx, x, wl + Math.round(Math.sin(t / 20 + i) * 2), 16, 1, '#9fd0f2');
  }
}
