// Terreno destrutivel pixel a pixel (mascara + imagem) e os cenarios do Penguin Duel.
import { W, H, rect } from '../../engine/render.js';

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
const spots = () => [RI(24, 50), RI(W - 50, W - 24)];
// Deixa um platô reto onde cada pinguim fica
const flat = (h, s, half = 7) => (x) => {
  for (const sx of s) if (Math.abs(x - sx) <= half) return h(sx);
  return h(x);
};
function disk(T, cx, cy, r, color) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) T.paint(x, y, color(x, y));
}
const ice = (x, y, d, deep = true) =>
  d < 2 ? '#ffffff' : d < 4 ? '#e3f2fd' : deep && d > 40 ? '#5b9bd5' : ((x * 3 + y * 5) >> 3) % 7 === 0 ? '#8ec5ee' : '#b8def7';

const GEN = {
  antartica(T) {
    const s = spots(), p1 = R(0, 6), p2 = R(0, 6), hill = R(28, 44), hx = R(130, 190);
    const h = (x) => 124 + 12 * Math.sin(x / 37 + p1) + 5 * Math.sin(x / 13 + p2) - hill * Math.exp(-(((x - hx) / 40) ** 2));
    fillHeight(T, flat(h, s), ice);
    return { spots: s };
  },

  icebergs(T) {
    const s = spots(), WL = 150;
    const bergs = [
      { cx: s[0], hw: R(32, 42), top: R(100, 114) },
      { cx: s[1], hw: R(32, 42), top: R(100, 114) },
      { cx: R(140, 180), hw: R(14, 22), top: R(58, 82), spire: true },
    ];
    for (const b of bergs) {
      const p = R(0, 6);
      for (let x = Math.floor(b.cx - b.hw); x <= b.cx + b.hw; x++) {
        const e = Math.abs(x - b.cx) / b.hw;
        let top = b.spire
          ? b.top + e * e * (WL - b.top - 2) + Math.sin(x / 3 + p)
          : b.top + (e > 0.7 ? ((e - 0.7) / 0.3) ** 1.5 * (WL - b.top - 4) : 0) + 2 * Math.sin(x / 5 + p);
        if (!b.spire && Math.abs(x - b.cx) <= 7) top = b.top;
        top = Math.round(top);
        for (let y = top; y < H; y++) T.paint(x, y, y >= WL + 2 ? '#2a6aa3' : ice(x, y, y - top, false));
      }
    }
    return { spots: s, water: WL };
  },

  amazonia(T) {
    const s = spots(), p1 = R(0, 6), p2 = R(0, 6);
    const g = flat((x) => 144 + 6 * Math.sin(x / 29 + p1) + 3 * Math.sin(x / 11 + p2), s);
    fillHeight(T, g, (x, y, d) => (d < 2 ? '#4caf50' : d < 4 ? '#2e7d32' : (x * 7 + y * 3) % 11 === 0 ? '#7a5230' : '#5d3a1f'));
    const n = RI(3, 4);
    for (let i = 0; i < n; i++) {
      const tx = Math.round(104 + (i + 0.5) * (112 / n) + R(-6, 6)), top = RI(40, 78), gy = Math.round(g(tx));
      for (let y = top; y < gy; y++)
        for (let k = -2; k <= 2; k++) T.paint(tx + k, y, k === -2 || (k === 1 && (y >> 2) % 3 === 0) ? '#4e311a' : '#6b4423');
      const leaf = (x, y) => { const v = (x * 13 + y * 7) % 9; return v === 0 ? '#1b5e20' : v < 3 ? '#2e7d32' : '#388e3c'; };
      disk(T, tx, top, R(9, 12), leaf);
      for (let b = RI(3, 5); b > 0; b--) disk(T, tx + R(-13, 13), top + R(-5, 9), R(7, 12), leaf);
    }
    return { spots: s };
  },

  praia(T) {
    const s = spots(), p = R(0, 6);
    const sand = (x) => 160 + 2 * Math.sin(x / 23 + p);
    // calcadao de ondas preto e branco por cima da areia
    fillHeight(T, sand, (x, y, d) =>
      d < 5 ? (Math.sin(x / 2.6 + Math.sin(d * 0.9) * 2) > 0 ? '#f5f5f5' : '#262626') : (x * 5 + y * 3) % 13 === 0 ? '#d9b45a' : '#f0cf7a');
    // predios da orla onde ficam os pinguins
    const pal = ['#f3e3c3', '#e9c46a', '#f4a3a3', '#cde7e3'];
    for (const sx of s) {
      const w = RI(30, 38), top = RI(86, 108), x0 = sx - (w >> 1), col = pal[RI(0, pal.length - 1)];
      for (let y = top; y < H; y++) {
        for (let x = x0; x < x0 + w; x++) {
          const wx = (x - x0 - 3) % 6, wy = (y - top - 5) % 7;
          let c = col;
          if (y === top) c = '#ffffff';
          else if (y > top + 3 && x > x0 + 1 && x < x0 + w - 2 && wx >= 0 && wx < 3 && wy >= 0 && wy < 3) c = '#264653';
          else if (y > top + 3 && wy === 4) c = '#ffffff';
          T.paint(x, y, c);
        }
      }
    }
    // coqueiros no meio
    for (let i = 0; i < 2; i++) {
      const bx = RI(115 + i * 50, 150 + i * 50), gy = Math.round(sand(bx)), top = gy - RI(58, 82), lean = R(-1, 1) * 9;
      let tx = bx;
      for (let y = gy; y >= top; y--) {
        tx = bx + lean * ((gy - y) / (gy - top)) ** 2;
        for (let k = -1; k <= 1; k++) T.paint(tx + k, y, (y >> 2) % 3 === 0 ? '#6d5236' : '#8d6e4a');
      }
      for (let f = 0; f < 7; f++) {
        const a = Math.PI + (f / 6) * Math.PI + R(-0.15, 0.15), len = R(13, 19);
        for (let k = 0; k < len; k++) {
          const fx = tx + Math.cos(a) * k, fy = top + Math.sin(a) * k * 0.5 + k * k * 0.035;
          T.paint(fx, fy, f % 2 ? '#2e8b3e' : '#3fae4a');
          T.paint(fx, fy + 1, '#1f6f2c');
        }
      }
      disk(T, tx, top + 2, 2.2, () => '#5b3a1f');
    }
    return { spots: s };
  },

  paulista(T) {
    const street = 170;
    for (let y = street; y < H; y++)
      for (let x = 0; x < W; x++) T.paint(x, y, y === street ? '#6b7280' : y === 175 && (x >> 3) % 2 ? '#e5e5e5' : '#2b2b30');
    const bs = [];
    for (let x = 0; x < W;) {
      const w = Math.min(RI(22, 38), W - x);
      bs.push({ x, w, top: RI(62, 128) });
      x += w + RI(1, 3);
    }
    const a = bs[1], b = bs[bs.length - 2];
    a.top = RI(96, 122); b.top = RI(96, 122);
    a.w = Math.max(a.w, 18); b.w = Math.max(b.w, 18);
    const pal = ['#3b4252', '#4c566a', '#2e3440', '#5e6b80', '#43506a'];
    let tallest = bs[2];
    for (const bd of bs) {
      if (bd !== a && bd !== b && bd.top < tallest.top) tallest = bd;
      const col = pal[RI(0, pal.length - 1)];
      for (let y = bd.top; y < street; y++) for (let x = bd.x; x < bd.x + bd.w; x++) T.paint(x, y, y === bd.top ? '#8892a6' : col);
      for (let wy = bd.top + 4; wy < street - 4; wy += 6)
        for (let wx = bd.x + 3; wx + 2 < bd.x + bd.w - 2; wx += 5) {
          const lit = Math.random() < 0.42;
          for (let k = 0; k < 6; k++) T.paint(wx + (k % 2), wy + (k >> 1), lit ? '#ffd36b' : '#1b2230');
        }
    }
    const ax = tallest.x + (tallest.w >> 1);
    for (let y = tallest.top - 14; y < tallest.top; y++) T.paint(ax, y, '#9ca3af');
    return { spots: [a.x + (a.w >> 1), b.x + (b.w >> 1)], antenna: { x: ax, y: tallest.top - 15 } };
  },

  lua(T) {
    const s = spots(), p1 = R(0, 6), p2 = R(0, 6), hx = R(130, 190);
    const craters = [0, 1, 2].map(() => ({ cx: R(70, 250), r: R(12, 24), d: R(5, 10) }));
    const h = (x) => {
      let v = 132 + 8 * Math.sin(x / 31 + p1) + 4 * Math.sin(x / 9 + p2) - 30 * Math.exp(-(((x - hx) / 34) ** 2));
      for (const c of craters) {
        const e = Math.abs(x - c.cx) / c.r;
        if (e < 1) v += c.d * Math.sqrt(1 - e * e);
        else if (e < 1.3) v -= 2.5 * (1.3 - e) / 0.3;
      }
      return v;
    };
    fillHeight(T, flat(h, s), (x, y, d) => (d < 2 ? '#d9d9d9' : (x * 7 + y * 11) % 17 === 0 ? '#7d7d7d' : d > 30 ? '#8f8f8f' : '#b3b3b3'));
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
  cols.forEach((c, i) => rect(ctx, 0, y0 + i * hgt, W, hgt, c));
}
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 73 + 11) % W, y: (i * 37 + 5) % 130, b: i % 4 === 0 }));

export function drawSky(ctx, id, t) {
  if (id === 'antartica' || id === 'icebergs') {
    bands(ctx, ['#7fb8e0', '#93c6e8', '#a8d4ef', '#bfe0f5', '#d6ecfa', '#e8f5fd']);
    if (id === 'icebergs') rect(ctx, 0, 150, W, H - 150, '#123f6b'); // mar fundo
    for (let i = 0; i < 5; i++) { // montanhas ao longe
      const cx = (i * 83 + 30) % (W + 40) - 20, hgt = 26 + (i * 17) % 22;
      for (let k = 0; k < hgt; k++) rect(ctx, cx - k, 112 - hgt + k, k * 2 + 1, 1, k < 6 ? '#ffffff' : '#cfe3f2');
    }
    for (let i = 0; i < 4; i++) { // nuvens
      const x = ((i * 97 + t * 0.08) % (W + 60)) - 40, y = 22 + i * 13;
      rect(ctx, x, y, 34, 5, '#ffffffcc'); rect(ctx, x + 8, y - 3, 18, 4, '#ffffffcc');
    }
  } else if (id === 'amazonia') {
    bands(ctx, ['#9fd3bf', '#b2dcc9', '#c4e5d3', '#d5ecdd']);
    for (let x = 0; x < W; x += 2) {
      const h1 = 92 + Math.sin(x / 13) * 6 + Math.sin(x / 5) * 3;
      const h2 = 108 + Math.sin(x / 17 + 2) * 7 + Math.sin(x / 4) * 2;
      rect(ctx, x, h1, 2, H - h1, '#74c69d');
      rect(ctx, x, h2, 2, H - h2, '#52b788');
    }
    for (let i = 0; i < 3; i++) { // passaros
      const x = ((i * 120 + t * 0.4) % (W + 20)) - 10, y = 34 + i * 9 + Math.sin(t / 10 + i) * 2;
      rect(ctx, x, y, 2, 1, '#1b4332'); rect(ctx, x + 3, y, 2, 1, '#1b4332'); rect(ctx, x + 2, y + 1, 1, 1, '#1b4332');
    }
  } else if (id === 'praia') {
    bands(ctx, ['#6cbde9', '#7ec8f0', '#92d2f3', '#a8dcf6', '#bfe6fb'], 0, 118);
    circle(ctx, 262, 34, 10, '#fff3b0');
    for (let x = 0; x < W; x++) { // morros ao fundo
      const m1 = 118 - 52 * Math.exp(-(((x - 60) / 30) ** 2)) - 30 * Math.exp(-(((x - 112) / 22) ** 2));
      const m2 = 118 - 38 * Math.exp(-(((x - 236) / 26) ** 2));
      const m = Math.min(m1, m2);
      rect(ctx, x, m, 1, 118 - m, '#3a7d44');
      if (m < 116) rect(ctx, x, m, 1, 2, '#4f9a5a');
    }
    rect(ctx, 0, 118, W, H - 118, '#1f8fd1');
    rect(ctx, 0, 132, W, H - 132, '#1a7fbd');
    for (let i = 0; i < 14; i++) { // espuma
      const x = ((i * 53 + t * 0.3 * (1 + (i % 2))) % (W + 20)) - 10;
      rect(ctx, x, 121 + (i % 5) * 7, 10, 1, '#d8f0ff');
    }
  } else if (id === 'paulista') {
    bands(ctx, ['#070b1d', '#0b1026', '#10173a', '#16204a']);
    for (const s of STARS) rect(ctx, s.x, s.y, 1, 1, s.b && (t >> 5) % 3 ? '#ffffff' : '#5b6a99');
    circle(ctx, 40, 30, 7, '#f1f1d8');
    circle(ctx, 43, 28, 6, '#070b1d');
    for (let i = 0; i < 26; i++) { // silhueta da cidade
      const x = i * 13 - 4, top = 92 + ((i * 29) % 37);
      rect(ctx, x, top, 12, H - top, '#151c38');
      if (i % 3 === 0) rect(ctx, x + 4, top + 6, 1, 1, '#ffd36b88');
    }
  } else if (id === 'lua') {
    rect(ctx, 0, 0, W, H, '#020208');
    for (const s of STARS) rect(ctx, s.x, s.y, 1, 1, s.b ? '#ffffff' : '#6b6b80');
    circle(ctx, 252, 40, 14, '#2b6cb0');
    rect(ctx, 244, 32, 7, 5, '#3f9d3a'); rect(ctx, 255, 42, 6, 7, '#3f9d3a'); rect(ctx, 240, 44, 4, 3, '#3f9d3a');
    rect(ctx, 246, 29, 10, 1, '#ffffff'); rect(ctx, 252, 50, 8, 1, '#ffffff');
  }
}

// Agua por cima do terreno (icebergs)
export function drawFront(ctx, terrain, t) {
  if (!terrain.water) return;
  const wl = terrain.water;
  ctx.globalAlpha = 0.72;
  rect(ctx, 0, wl, W, H - wl, '#1c5d99');
  ctx.globalAlpha = 1;
  for (let i = 0; i < 20; i++) {
    const x = ((i * 41 + t * 0.25) % (W + 20)) - 10;
    rect(ctx, x, wl + Math.round(Math.sin(t / 20 + i)), 8, 1, '#9fd0f2');
  }
}
