// Motor de estrada pseudo-3D, no estilo das corridas de fliperama do fim dos anos 80.
// A pista é uma lista de segmentos de comprimento SEG, cada um com curva, giro real e altura.
// A câmera fica atrás do veículo. O chão é desenhado por linhas de varredura com retângulos
// (bordas nítidas em pixel) e os sprites são escalados com vizinho mais próximo, recortados
// atrás das lombadas.
//
// Uso:
//   const track = buildTrack(trechos);              // trechos em metros (veja abaixo)
//   const road = createRoad(ctx, { W, H, horizon, groundY, camH, road });
//   road.render(track, { z, x, row, sprite, cars, drawCar });
//   lateral(...) devolve o empurrão da curva para a física de arcade.

export const SEG = 200; // comprimento de um segmento (unidades do mundo)

export const mod = (v, n) => ((v % n) + n) % n;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- Pista ----------
// Trechos: { s: metros } é uma reta; { t: graus, r: raio } é uma curva (+ direita, - esquerda).
// Opcional em qualquer trecho: h (altura em metros no fim do trecho), name (nome mostrado ao
// chegar), e qualquer outra marca (tunnel, under...) que vai para os segmentos do trecho.
export function buildTrack(ops, { perMeter = 0.5, hScale = 250, visual = 0.9, maxCurve = 8, blur = 4, close = true } = {}) {
  if (close) ops = closeLoop(ops);
  const raw = [], owner = [], keys = [];
  ops.forEach((op, k) => {
    const len = op.t ? (Math.abs(op.t) * Math.PI * op.r) / 180 : op.s;
    const n = Math.max(1, Math.round(len * perMeter));
    for (let j = 0; j < n; j++) { raw.push(op.t ? op.t / n : 0); owner.push(k); }
    if (op.h !== undefined) keys.push({ i: raw.length, h: op.h });
  });
  const N = raw.length;

  // giro suavizado (entrada e saída das curvas)
  const dth = raw.map((_, i) => {
    let s = 0;
    for (let k = -blur; k <= blur; k++) s += raw[mod(i + k, N)];
    return s / (blur * 2 + 1);
  });

  // altura: interpolação suave entre as marcas, em volta
  const height = new Array(N).fill(0);
  if (keys.length) {
    const ks = keys.map((k) => ({ i: k.i % N, h: k.h })).sort((a, b) => a.i - b.i);
    for (let i = 0; i < N; i++) {
      let a = ks[ks.length - 1], b = ks[0];
      for (let k = 0; k < ks.length; k++) {
        if (ks[k].i > i) { b = ks[k]; a = ks[k - 1] || ks[ks.length - 1]; break; }
        if (k === ks.length - 1) { a = ks[k]; b = ks[0]; }
      }
      const span = mod(b.i - a.i, N) || N;
      height[i] = lerp(a.h, b.h, ease(mod(i - a.i, N) / span));
    }
  }

  // mapa visto de cima (metros), com o pequeno erro de fechamento distribuído
  const map = [];
  let hx = 0, hy = 0, ang = -Math.PI / 2;
  const step = 1 / perMeter;
  for (let i = 0; i < N; i++) {
    map.push({ x: hx, y: hy });
    ang += (raw[i] * Math.PI) / 180;
    hx += Math.cos(ang) * step;
    hy += Math.sin(ang) * step;
  }
  for (let i = 0; i < N; i++) { map[i].x -= (hx * i) / N; map[i].y -= (hy * i) / N; }

  const segments = [];
  for (let i = 0; i < N; i++) {
    const op = ops[owner[i]];
    const seg = { ...op, i, op: owner[i], dth: dth[i], curve: clamp(dth[i] * visual, -maxCurve, maxCurve), y: height[i] * hScale, sprites: [] };
    delete seg.s; delete seg.t; delete seg.r; delete seg.h;
    segments.push(seg);
  }
  const track = { segments, N, length: N * SEG, map, ops, perMeter };
  track.crossings = crossings(track);
  return track;
}

// Ajusta o comprimento das retas para o traçado fechar (volta ao ponto de partida), mudando
// cada reta o mínimo possível (mínimos quadrados, proporcional ao comprimento).
function closeLoop(ops) {
  ops = ops.map((o) => ({ ...o }));
  for (let pass = 0; pass < 6; pass++) {
    let x = 0, y = 0, a = 0, Mxx = 0, Mxy = 0, Myy = 0;
    const dirs = [];
    for (const o of ops) {
      if (o.t) {
        const n = 24, step = (Math.abs(o.t) * Math.PI * o.r) / 180 / n;
        for (let k = 0; k < n; k++) { a += (o.t / n) * (Math.PI / 180); x += Math.cos(a) * step; y += Math.sin(a) * step; }
        dirs.push(null);
      } else if (o.fixed || o.gap) { // trecho com comprimento fixo (vão de salto)
        x += Math.cos(a) * o.s; y += Math.sin(a) * o.s;
        dirs.push(null);
      } else {
        const dx = Math.cos(a), dy = Math.sin(a), w = o.s * o.s;
        x += dx * o.s; y += dy * o.s;
        Mxx += w * dx * dx; Mxy += w * dx * dy; Myy += w * dy * dy;
        dirs.push([dx, dy]);
      }
    }
    if (Math.hypot(x, y) < 1) break;
    const det = Mxx * Myy - Mxy * Mxy;
    if (Math.abs(det) < 1e-6) break;
    const lx = (-x * Myy + y * Mxy) / det, ly = (-y * Mxx + x * Mxy) / det;
    ops.forEach((o, k) => {
      if (!dirs[k]) return;
      const orig = o.s0 ?? o.s;
      o.s0 = orig;
      o.s = Math.max(orig * 0.35, o.s + o.s * o.s * (dirs[k][0] * lx + dirs[k][1] * ly));
    });
  }
  return ops.map(({ s0, ...o }) => o);
}

// Pares de segmentos que se cruzam no mapa (ponte): [i, j], com i o de baixo
function crossings(track) {
  const { map, segments, N } = track, out = [];
  for (let i = 0; i < N; i += 2) {
    for (let j = i + 60; j < N - 30; j += 2) {
      if (Math.hypot(map[i].x - map[j].x, map[i].y - map[j].y) < 3) {
        const low = segments[i].y <= segments[j].y ? i : j;
        if (!out.some(([a]) => Math.abs(a - low) < 40)) out.push([low, low === i ? j : i]);
      }
    }
  }
  return out;
}

// Altura do chão (mundo) na posição z
export function heightAt(track, z) {
  const zz = mod(z, track.length), i = Math.floor(zz / SEG);
  const a = track.segments[i], b = track.segments[(i + 1) % track.N];
  return lerp(a.y, b.y, (zz % SEG) / SEG);
}
export const segAt = (track, z) => track.segments[Math.floor(mod(z, track.length) / SEG) % track.N];

// ---------- Física de arcade ----------
// Quanto a curva empurra o carro para fora por quadro (em larguras de meia pista).
// Cresce com o quadrado da velocidade e com a raiz do giro: a velocidade-limite de uma curva
// fica proporcional à raiz do raio, como num carro de verdade.
export const STEER = 2.2 / 60; // giro máximo do volante por quadro, em velocidade máxima
export const CENTRIFUGAL = 0.0476;
export function centrifugal(dth, pct) {
  return Math.sign(dth) * Math.sqrt(Math.abs(dth)) * pct * pct * CENTRIFUGAL;
}
// Velocidade (0..1) acima da qual o carro escorrega numa curva com esse giro e essa aderência
export function cornerLimit(dth, grip = 1) {
  const a = Math.sqrt(Math.abs(dth));
  return a < 1e-3 ? 9 : (STEER * grip) / (CENTRIFUGAL * a);
}

// ---------- Utilidades de imagem ----------
export function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  draw(g, w, h);
  return c;
}

// Desenha a imagem com a base em (x, y) e corta o que fica abaixo de clipY (atrás da lombada)
export function blit(ctx, img, x, y, w, h, clipY = Infinity) {
  if (w < 1 || h < 1) return;
  const top = y - h;
  if (top >= clipY) return;
  const visible = Math.min(h, clipY - top);
  const sh = (img.height * visible) / h;
  if (sh < 0.5) return;
  ctx.drawImage(img, 0, 0, img.width, sh, Math.round(x), Math.round(top), Math.round(w), Math.round(visible));
}

// Faixa horizontal de 1 linha com bordas arredondadas para o pixel
export function span(ctx, x0, x1, y, color) {
  const a = Math.round(x0), b = Math.round(x1);
  if (b <= a) return;
  ctx.fillStyle = color;
  ctx.fillRect(a, y, b - a, 1);
}

// ---------- Desenho ----------
// horizon: linha do horizonte em pista plana; groundY: linha da tela onde o carro do jogador
// toca o chão; camH: altura da câmera; road: meia largura da pista (mundo).
export function createRoad(ctx, { W, H, horizon = H / 2, groundY = H - 8, camH = 700, fov = 100, draw = 200, road = 2000 }) {
  const depth = 1 / Math.tan(((fov / 2) * Math.PI) / 180);
  const F = W / 2; // mesma escala nos dois eixos: pixels quadrados
  const playerZ = (depth * camH * F) / (groundY - horizon);
  const vis = []; // segmentos visíveis nesta imagem, do mais perto para o mais longe

  function render(track, view) {
    const { segments, N, length } = track;
    const camZ = mod(view.z - playerZ, length);
    const base = Math.floor(camZ / SEG);
    const basePct = (camZ % SEG) / SEG;
    const camY = heightAt(track, view.z) + camH + (view.lift || 0);
    const camX = view.x * road;
    let x = 0, dx = -segments[base].curve * basePct, maxy = H;
    vis.length = 0;

    for (let n = 0; n < draw; n++) {
      const seg = segments[(base + n) % N], next = segments[(base + n + 1) % N];
      const loop = base + n >= N ? length : 0;
      const z1 = seg.i * SEG + loop - camZ, z2 = z1 + SEG;
      const s1 = depth / Math.max(z1, 1), s2 = depth / z2;
      const p = {
        seg, n,
        s1, X1: F + s1 * (x - camX) * F, Y1: horizon - s1 * (seg.y - camY) * F, W1: s1 * road * F,
        s2, X2: F + s2 * (x + dx - camX) * F, Y2: horizon - s2 * (next.y - camY) * F, W2: s2 * road * F,
        clip: maxy,
      };
      x += dx; dx += seg.curve;
      vis.push(p);
      if (z1 <= depth || p.Y2 >= p.Y1 || p.Y2 >= maxy) continue;
      const top = Math.max(0, Math.round(p.Y2)), bot = Math.min(H, Math.round(p.Y1), maxy);
      for (let r = top; r < bot; r++) {
        const f = (r + 0.5 - p.Y2) / (p.Y1 - p.Y2);
        view.row(ctx, r, p.X2 + (p.X1 - p.X2) * f, p.W2 + (p.W1 - p.W2) * f, seg, W);
      }
      if (top < maxy) maxy = top;
    }

    // carros agrupados por segmento
    const bySeg = new Map();
    for (const car of view.cars || []) {
      const i = Math.floor(mod(car.z, length) / SEG) % N;
      if (!bySeg.has(i)) bySeg.set(i, []);
      bySeg.get(i).push(car);
    }

    // sprites e carros, do fundo para a frente
    for (let n = vis.length - 1; n >= 0; n--) {
      const p = vis[n];
      if (p.n === 0 && p.s1 > depth) continue;
      for (const sp of p.seg.sprites) {
        if (sp.hidden) continue;
        const w = sp.w * p.s1 * F, h = (w * sp.img.height) / sp.img.width;
        const align = sp.align ?? (sp.x < 0 ? -1 : sp.x > 0 ? 0 : -0.5);
        const sx = p.X1 + p.s1 * sp.x * road * F + w * align;
        const sy = p.Y1 - p.s1 * (sp.y || 0) * F;
        if (sx > W || sx + w < 0) continue;
        blit(ctx, sp.img, sx, sy, w, h, p.clip);
      }
      const list = bySeg.get(p.seg.i);
      if (!list) continue;
      list.sort((a, b) => mod(b.z - camZ, length) - mod(a.z - camZ, length));
      for (const car of list) {
        const t = (mod(car.z, length) % SEG) / SEG;
        const s = lerp(p.s1, p.s2, t);
        view.drawCar(ctx, car, lerp(p.X1, p.X2, t) + s * car.x * road * F, lerp(p.Y1, p.Y2, t), s * F, p.clip);
      }
    }
    return { camY };
  }

  return { render, playerZ, depth, F, road, camH, horizon, groundY };
}
