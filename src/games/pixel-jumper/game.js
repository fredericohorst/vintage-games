import { createScreen, rect, box, text, stext, shade, sprite } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { createTileMap, moveBody } from '../../engine/tiles.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { LEVELS, THEMES, SONGS } from './levels.js';
import * as S from './sprites.js';

const ID = 'pixel-jumper';
const { ctx, w: W, h: H } = createScreen();

const T = 12;
const GRAVITY = 0.35, MAX_FALL = 7;
const SOLID = new Set('#=cS|');
const RULES = { solid: (c) => SOLID.has(c), oneWay: (c) => c === '-' };
const RAINBOW = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80', '#33d6ff', '#b05cff'];

// ---------- Estado ----------
let session = null; // jogador + save escolhidos
let progress = { unlocked: 1, best: {}, done: false };
let mode = 'profile'; // profile | select | ready | play | dead | pause | over | win | victory
let sel = 0;
let lvl = 0, L = LEVELS[0], th = THEMES[L.theme];
let map, player, checkpoint, spawns, enemies, items, platforms, exit, boss, rocks;
let particles = [];
const crumbles = new Map(); // "x,y" -> { t, gone }
const springs = new Map(); // "x,y" -> frames comprimida
let camX = 0, lives = 3, gems = 0, gemsTotal = 0, kills = 0, frames = 0, score = 0, bonus = 0, newBest = false;
let t = 0, modeT = 0, shake = 0, pauseSel = 0;

const setMode = (m) => { mode = m; modeT = 0; };
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const secs = () => Math.floor(frames / 60);
const jumpHeld = () => input.held('a') || input.held('c') || input.held('up');
const onScreen = (x, margin = 24) => x > camX - margin && x < camX + W + margin;

function burst(x, y, col, n = 8, speed = 2) {
  for (let i = 0; i < n; i++) {
    particles.push({ x, y, vx: (Math.random() - 0.5) * speed * 2, vy: -Math.random() * speed * 1.5, life: 20 + Math.random() * 20, col });
  }
}

// ---------- Montagem da fase ----------
function startLevel(i) {
  lvl = i; L = LEVELS[i]; th = THEMES[L.theme];
  map = createTileMap(L.rows, T);
  items = []; spawns = []; platforms = []; exit = null;
  let start = null;
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const c = map.get(x, y), px = x * T, py = y * T;
      if (c === 'P') start = { x: px + 2, y: py + T - 11 };
      else if (c === 'g') items.push({ type: 'gem', x: px + 2, y: py + 2, w: 7, h: 7 });
      else if (c === 'h') items.push({ type: 'heart', x: px + 2, y: py + 3, w: 7, h: 6 });
      // a lanterna ativa ao passar em qualquer altura acima dela (top = onde é desenhada)
      else if (c === 'F') items.push({ type: 'flag', x: px + 2, y: py - 120, w: 8, h: 132, top: py - 12 });
      else if (c === 'E') exit = { x: px - 4, y: py - 12, w: 20, h: 24 };
      else if ('skbB'.includes(c)) spawns.push({ c, x, y });
      else if (c === 'm' || c === 'M') platforms.push({ vert: c === 'M', x0: px, y0: py, x: px, y: py, w: 36, h: 4, dx: 0, dy: 0, t: 0 });
      else continue;
      map.set(x, y, '.');
    }
  }
  gemsTotal = items.filter((it) => it.type === 'gem').length;
  gems = 0; kills = 0; frames = 0; lives = 3; score = 0; bonus = 0; newBest = false;
  checkpoint = start;
  crumbles.clear(); springs.clear(); particles = [];
  resetWorld();
  camX = targetCam();
  stopMusic();
  setMode('ready');
}

// Recoloca inimigos, plataformas e o jogador no último checkpoint (gemas pegas continuam pegas)
function resetWorld() {
  for (const key of crumbles.keys()) {
    const [x, y] = key.split(',').map(Number);
    map.set(x, y, 'c');
  }
  crumbles.clear();
  enemies = spawns.filter((s) => s.c !== 'B').map(makeEnemy);
  const b = spawns.find((s) => s.c === 'B');
  boss = b ? makeBoss(b) : null;
  if (boss) exit = null;
  rocks = [];
  for (const p of platforms) { p.x = p.x0; p.y = p.y0; p.t = 0; p.dx = 0; p.dy = 0; }
  player = {
    x: checkpoint.x, y: checkpoint.y, w: 8, h: 11, vx: 0, vy: 0, face: 1,
    onGround: false, coyote: 0, jumpBuf: 0, hp: 3, inv: 60, ride: null, noCut: false, walk: 0,
  };
}

function makeEnemy({ c, x, y }) {
  const px = x * T, py = y * T;
  if (c === 'b') return { kind: 'bat', x: px, y: py, x0: px, y0: py, w: 10, h: 6, vx: 0, t: x * 13, alive: true, dead: 0, stomp: true };
  const slime = c === 's';
  return { kind: slime ? 'slime' : 'spiky', x: px + 1, y: py + T - 8, w: 10, h: 8, vx: slime ? -0.45 : -0.6, vy: 0, alive: true, dead: 0, stomp: slime };
}

function makeBoss({ x, y }) {
  return { x: x * T, y: (y + 1) * T - 22, w: 24, h: 22, vx: 0, vy: 0, hp: 3, state: 'walk', st: 0, inv: 0, face: -1, dead: 0, onGround: false };
}

function targetCam() {
  const max = Math.max(0, map.w * T - W);
  return Math.max(0, Math.min(max, player.x + player.w / 2 - W / 2 + player.face * 24));
}

// ---------- Jogador ----------
function updatePlayer() {
  const p = player;
  const max = input.held('b') ? 2.6 : 1.7;
  const left = input.held('left'), right = input.held('right');
  if (left !== right) {
    const dir = left ? -1 : 1;
    p.face = dir;
    let acc = p.onGround ? 0.22 : 0.16;
    if (p.vx * dir < 0) acc *= 2; // virar rápido
    if (p.vx * dir < max) p.vx = Math.min(max, p.vx * dir + acc) * dir;
    else if (p.onGround) p.vx = (p.vx * dir - 0.1) * dir;
  } else {
    const f = p.onGround ? 0.2 : 0.05;
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
  }

  const jumpP = input.pressed('a') || input.pressed('c') || input.pressed('up');
  const jumpH = jumpHeld();
  p.jumpBuf = jumpP ? 7 : Math.max(0, p.jumpBuf - 1);
  p.coyote = p.onGround ? 6 : Math.max(0, p.coyote - 1);
  if (p.jumpBuf && p.coyote) {
    p.vy = Math.abs(p.vx) > 2 ? -6 : -5.6;
    p.jumpBuf = 0; p.coyote = 0; p.onGround = false; p.ride = null; p.noCut = false;
    sfx('jump');
  }
  if (p.vy >= 0) p.noCut = false;
  if (!jumpH && !p.noCut && p.vy < -2) p.vy = -2; // soltar o botão corta o pulo
  p.vy = Math.min(p.vy + GRAVITY, MAX_FALL);

  if (p.ride) { // carregado pela plataforma
    const { vx, vy } = p;
    p.vx = p.ride.dx; p.vy = 0;
    moveBody(map, p, RULES);
    p.y += p.ride.dy;
    p.vx = vx; p.vy = vy;
  }

  const prevBottom = p.y + p.h;
  const res = moveBody(map, p, RULES);
  p.onGround = res.ground;
  p.ride = null;
  if (!p.onGround && p.vy >= 0) {
    for (const pl of platforms) {
      if (p.x + p.w > pl.x && p.x < pl.x + pl.w && prevBottom <= pl.y + Math.max(0, pl.dy) + 1 && p.y + p.h >= pl.y) {
        p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.ride = pl;
        break;
      }
    }
  }

  for (const g of res.grounds) {
    const key = `${g.tx},${g.ty}`;
    if (g.c === 'S') {
      p.vy = jumpH ? -10 : -8.5; p.noCut = true; p.onGround = false;
      springs.set(key, 10); sfx('spring');
      break;
    }
    if (g.c === 'c' && !crumbles.has(key)) crumbles.set(key, { t: 0, gone: false });
  }

  // Perigos: lava mata, espinhos machucam, cair do mapa mata
  const x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + p.w - 1) / T);
  const y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + p.h - 1) / T);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const c = map.get(tx, ty);
      if (c === 'L' && p.y + p.h > ty * T + 4) return die();
      if (c === '^' && p.y + p.h > ty * T + 6) hurt(tx * T + T / 2 + (p.vx >= 0 ? 4 : -4));
    }
  }
  if (p.y > H + 16) return die();
  if (p.inv > 0) p.inv--;
  p.walk = p.onGround && Math.abs(p.vx) > 0.2 ? p.walk + Math.abs(p.vx) : 0;

  for (const it of items) {
    if (it.taken || !overlap(p, it)) continue;
    if (it.type === 'gem') {
      it.taken = true; gems++; sfx('gem');
      burst(it.x + 3, it.y + 3, '#7cfff0', 6, 1.5);
    } else if (it.type === 'heart' && p.hp < 3) {
      it.taken = true; p.hp++; sfx('heart');
      burst(it.x + 3, it.y + 3, '#ff4d6d', 8, 1.5);
    } else if (it.type === 'flag' && !it.on) {
      it.on = true; checkpoint = { x: it.x, y: it.y + it.h - p.h };
      sfx('checkpoint'); burst(it.x + 4, it.top + 3, '#ffd23f', 10, 1.5);
    }
  }
  if (exit && overlap(p, exit)) levelComplete();
}

function hurt(fromX) {
  const p = player;
  if (p.inv > 0 || mode !== 'play') return;
  p.hp--; p.inv = 90; p.vy = -3.5; p.noCut = true; p.ride = null;
  p.vx = p.x + p.w / 2 < fromX ? -2 : 2;
  shake = 6; sfx('hurt');
  if (p.hp <= 0) die();
}

function die() {
  if (mode !== 'play') return;
  stopMusic(); sfx('die');
  player.hp = 0; player.vy = -5; shake = 8;
  setMode('dead');
}

// ---------- Mundo ----------
function updatePlatforms() {
  for (const p of platforms) {
    p.t++;
    const off = Math.sin(p.t / 70) * 36;
    const nx = p.vert ? p.x0 : p.x0 + off, ny = p.vert ? p.y0 + off : p.y0;
    p.dx = nx - p.x; p.dy = ny - p.y; p.x = nx; p.y = ny;
  }
}

function updateCrumbles() {
  for (const [key, c] of crumbles) {
    const [x, y] = key.split(',').map(Number);
    c.t++;
    if (!c.gone && c.t >= 30) {
      c.gone = true; c.t = 0; map.set(x, y, '.');
      burst(x * T + 6, y * T + 6, th.brick, 8, 1.2); sfx('crumble');
    } else if (c.gone && c.t >= 240 && !overlap(player, { x: x * T, y: y * T, w: T, h: T })) {
      map.set(x, y, 'c'); crumbles.delete(key);
    }
  }
  for (const [key, n] of springs) {
    if (n > 1) springs.set(key, n - 1);
    else springs.delete(key);
  }
}

function updateEnemies() {
  const p = player;
  for (const e of enemies) {
    if (!e.alive) { e.dead--; continue; }
    if (!onScreen(e.x, 40)) continue; // só acorda perto da câmera
    if (e.kind === 'bat') {
      e.t++;
      const nx = e.x0 + Math.sin(e.t / 50) * 30;
      e.vx = nx - e.x; e.x = nx;
      e.y = e.y0 + Math.sin(e.t / 12) * 5;
    } else {
      e.vy = Math.min(e.vy + GRAVITY, MAX_FALL);
      const res = moveBody(map, e, RULES);
      if (res.hitX) e.vx = -e.vx;
      else if (res.ground) { // vira na beirada e antes de espinhos/lava
        const fx = Math.floor((e.vx > 0 ? e.x + e.w + 1 : e.x - 1) / T);
        const below = map.get(fx, Math.floor((e.y + e.h + 2) / T));
        const ahead = map.get(fx, Math.floor((e.y + e.h - 1) / T));
        if (!(SOLID.has(below) || below === '-') || ahead === '^' || ahead === 'L') e.vx = -e.vx;
      }
      if (e.y > H + 20) { e.alive = false; continue; }
    }
    if (!overlap(p, e) || mode !== 'play') continue;
    if (e.stomp && p.vy > 0 && p.y + p.h - p.vy <= e.y + 4) {
      e.alive = false; e.dead = 24; kills++;
      p.vy = jumpHeld() ? -6.5 : -4.5; p.noCut = true;
      sfx('stomp');
      burst(e.x + e.w / 2, e.y + e.h / 2, e.kind === 'bat' ? '#a855f7' : '#4ade80', 8, 1.8);
    } else {
      hurt(e.x + e.w / 2);
    }
  }
  enemies = enemies.filter((e) => e.alive || e.dead > 0);
}

function updateBoss() {
  const b = boss, p = player;
  if (b.hp <= 0) {
    b.dead++;
    if (b.dead % 6 === 0) burst(b.x + Math.random() * b.w, b.y + Math.random() * b.h, ['#ff4d6d', '#ffd23f', '#a8a29e'][b.dead % 3], 6, 2);
    if (b.dead === 90) {
      exit = { x: Math.round((map.w * T) / 2) - 10, y: 11 * T - 12, w: 20, h: 24 };
      burst(exit.x + 10, exit.y + 12, '#b05cff', 20, 2.5);
      sfx('checkpoint');
    }
    return;
  }
  b.st++;
  if (b.inv > 0) b.inv--;
  const rage = 3 - b.hp; // fica mais rápido a cada golpe
  if (b.state === 'walk') {
    b.face = p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1;
    b.vx = b.face * (0.6 + rage * 0.35);
    if (b.st > 100 - rage * 20) { b.state = 'windup'; b.st = 0; b.vx = 0; }
  } else if (b.state === 'windup') {
    b.vx = 0;
    if (b.st > 30) {
      b.state = 'jump'; b.st = 0; b.vy = -7; b.onGround = false;
      b.vx = Math.max(-2.5, Math.min(2.5, (p.x - b.x) / 40));
    }
  } else if (b.state === 'jump' && b.onGround && b.st > 5) {
    b.state = 'walk'; b.st = 0; b.vx = 0; shake = 12; sfx('slam');
    for (let i = 0; i < 2 + rage; i++) {
      rocks.push({ x: (2 + Math.floor(Math.random() * (map.w - 4))) * T + 2, y: T + 2, w: 8, h: 8, vy: 0, wait: 40 + i * 12 });
    }
  }
  b.vy = Math.min(b.vy + GRAVITY, MAX_FALL);
  b.onGround = moveBody(map, b, RULES).ground;

  if (!overlap(p, b) || mode !== 'play') return;
  if (p.vy > 0 && p.y + p.h - p.vy <= b.y + 5) {
    p.vy = -6.5; p.noCut = true;
    if (b.inv === 0) {
      b.hp--; b.inv = 60; shake = 10;
      sfx('bossHit'); burst(b.x + b.w / 2, b.y, '#ffd23f', 12, 2);
      if (b.hp <= 0) { sfx('bossDie'); stopMusic(); kills++; } else { b.state = 'walk'; b.st = 0; }
    }
  } else {
    hurt(b.x + b.w / 2);
  }
}

function updateRocks() {
  for (const r of rocks) {
    if (r.wait > 0) { r.wait--; continue; }
    r.vy = Math.min(r.vy + 0.25, 6);
    r.y += r.vy;
    const c = map.get(Math.floor((r.x + 4) / T), Math.floor((r.y + r.h) / T));
    if (SOLID.has(c) || c === '-') { r.done = true; burst(r.x + 4, r.y + 6, '#a8a29e', 6, 1.5); }
    else if (overlap(player, r)) { r.done = true; hurt(r.x + 4); }
  }
  rocks = rocks.filter((r) => !r.done);
}

// ---------- Fluxo ----------
function levelComplete() {
  if (mode !== 'play') return;
  stopMusic(); sfx('win');
  bonus = Math.max(0, L.par - secs()) * 5;
  score = gems * 10 + kills * 50 + bonus;
  newBest = score > (progress.best[lvl] || 0);
  if (newBest) progress.best[lvl] = score;
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, lvl + 2));
  if (lvl === LEVELS.length - 1) progress.done = true;
  session.set(progress);
  setMode(lvl === LEVELS.length - 1 ? 'victory' : 'win');
}

function toSelect() {
  stopMusic();
  sel = Math.min(lvl + (mode === 'win' ? 1 : 0), progress.unlocked - 1);
  setMode('select');
}

function toPortal() {
  stopMusic();
  location.href = '../../portal/index.html';
}

function updatePlay() {
  if (input.pressed('back') || input.pressed('start')) {
    pauseSel = 0; sfx('pause'); stopMusic(); setMode('pause');
    return;
  }
  frames++;
  updatePlatforms();
  updateCrumbles();
  updatePlayer();
  if (mode !== 'play') return;
  updateEnemies();
  if (boss) updateBoss();
  updateRocks();
  camX += (targetCam() - camX) * 0.12;
}

function updateDead() {
  player.vy = Math.min(player.vy + GRAVITY * 0.8, MAX_FALL);
  player.y += player.vy;
  if (modeT < 100) return;
  lives--;
  if (lives <= 0) { sfx('over'); setMode('over'); return; }
  resetWorld();
  camX = targetCam();
  setMode('play');
  playMusic(SONGS[L.song]);
}

function updatePause() {
  pauseSel = navigate(pauseSel, PAUSE_ITEMS.length);
  const resume = () => { sfx('confirm'); setMode('play'); playMusic(SONGS[L.song]); };
  if (input.pressed('back')) return resume();
  if (!input.confirm()) return;
  if (pauseSel === 0) resume();
  else if (pauseSel === 1) { sfx('confirm'); startLevel(lvl); }
  else if (pauseSel === 2) { sfx('back'); toSelect(); }
  else toPortal();
}

function update() {
  t++; modeT++;
  if (shake > 0) shake--;
  particles = particles.filter((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.15;
    return --p.life > 0;
  });
  switch (mode) {
    case 'profile': flow.update(); break;
    case 'select':
      sel = navigate(sel, LEVELS.length);
      if (input.confirm()) {
        if (sel < progress.unlocked) { sfx('confirm'); startLevel(sel); } else sfx('locked');
      }
      if (input.pressed('back')) { sfx('back'); flow.reset(); setMode('profile'); }
      break;
    case 'ready':
      if (modeT >= 120 || (modeT > 20 && input.confirm())) { setMode('play'); playMusic(SONGS[L.song]); }
      break;
    case 'play': updatePlay(); break;
    case 'dead': updateDead(); break;
    case 'pause': updatePause(); break;
    case 'over':
      if (modeT > 40 && input.confirm()) startLevel(lvl);
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'win':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); startLevel(lvl + 1); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'victory':
      if (modeT > 60 && (input.confirm() || input.pressed('back'))) toSelect();
      break;
  }
}

// ---------- Desenho: cenário ----------
const wrap = (v, m) => ((v % m) + m) % m;

function ridge(par, base, amp, freq, color, seed = 0) {
  const off = camX * par;
  for (let x = 0; x < W; x += 2) {
    const wx = x + off;
    const h = base + Math.sin(wx / freq + seed) * amp + Math.sin(wx / (freq * 0.37) + seed * 2) * amp * 0.35;
    rect(ctx, x, H - h, 2, h, color);
  }
}

const BACKDROPS = {
  hills() {
    for (let i = 0; i < 7; i++) {
      const cx = wrap(i * 97 - camX * 0.1, W + 80) - 40, cy = 12 + ((i * 23) % 40);
      rect(ctx, cx, cy + 3, 28, 6, '#ffffff');
      rect(ctx, cx + 5, cy, 14, 4, '#ffffff');
      rect(ctx, cx + 2, cy + 8, 24, 2, '#dbeafe');
    }
    ridge(0.2, 78, 12, 46, '#86c9a5', 1);
    ridge(0.45, 52, 10, 30, '#4f9d6b', 3);
  },
  trees() {
    ridge(0.15, 100, 10, 60, '#174232', 2);
    for (let i = 0; i < 9; i++) {
      const x = wrap(i * 53 - camX * 0.35, W + 60) - 30;
      rect(ctx, x, 70, 6, H - 70, '#143628');
      rect(ctx, x - 12, 44 + ((i * 17) % 20), 30, 30, '#1f5f4a');
      rect(ctx, x - 8, 38 + ((i * 17) % 20), 22, 8, '#2a7158');
    }
    for (let i = 0; i < 6; i++) {
      const x = wrap(i * 89 - camX * 0.6, W + 80) - 40;
      rect(ctx, x, 90, 8, H - 90, '#0e2a20');
      rect(ctx, x - 14, 70 + ((i * 29) % 16), 36, 26, '#173f30');
    }
  },
  cave() {
    for (let i = 0; i < 16; i++) {
      const x = wrap(i * 41 - camX * 0.4, W + 40) - 20, len = 10 + ((i * 29) % 30);
      for (let k = 0; k < len; k += 2) {
        const w = Math.max(1, Math.round(8 - (k * 8) / len));
        rect(ctx, x - w / 2, 22 + k, w, 2, '#231c38');
      }
    }
    ridge(0.3, 46, 8, 30, '#171127', 4);
    for (let i = 0; i < 12; i++) {
      const x = wrap(i * 61 - camX * 0.3, W + 40) - 20;
      ctx.globalAlpha = 0.5 + Math.sin(t / 20 + i) * 0.3;
      rect(ctx, x, H - 30 - ((i * 13) % 20), 2, 4, i % 2 ? '#a78bfa' : '#33d6ff');
      ctx.globalAlpha = 1;
    }
  },
  castle() {
    rect(ctx, 0, 0, W, H, th.mortar);
    const off = camX * 0.5;
    for (let y = 0; y < H; y += 8) {
      const shift = (y / 8) % 2 ? 8 : 0;
      for (let x = -wrap(off, 16) - 16 + shift; x < W; x += 16) rect(ctx, x, y, 15, 7, th.wall);
    }
    for (let i = 0; i < 5; i++) {
      const wx = wrap(i * 120 - off, W + 120) - 60;
      rect(ctx, wx, 40, 16, 32, '#0a0610');
      rect(ctx, wx + 2, 36, 12, 4, '#0a0610');
      rect(ctx, wx + 3, 44, 10, 24, th.window);
      const tx = wx + 60, flick = (t >> 2) % 3;
      rect(ctx, tx, 60, 2, 10, '#57534e');
      rect(ctx, tx - 1, 55 - flick, 4, 5 + flick, '#ff8c42');
      rect(ctx, tx, 56 - flick, 2, 3, '#ffd23f');
    }
  },
};

function drawBackground() {
  const [a, b, c] = th.sky;
  rect(ctx, 0, 0, W, 60, a);
  rect(ctx, 0, 60, W, 60, b);
  rect(ctx, 0, 120, W, 60, c);
  for (let x = 0; x < W; x += 2) {
    rect(ctx, x, 59, 1, 1, b); rect(ctx, x + 1, 60, 1, 1, a);
    rect(ctx, x, 119, 1, 1, c); rect(ctx, x + 1, 120, 1, 1, b);
  }
  BACKDROPS[th.bg]();
}

function drawTile(c, x, y) {
  const px = x * T, py = y * T;
  if (c === '#') {
    rect(ctx, px, py, T, T, th.ground);
    if ((x * 7 + y * 13) % 5 === 0) rect(ctx, px + 3, py + 6, 2, 2, shade(th.ground, -0.25));
    if ((x * 11 + y * 3) % 7 === 0) rect(ctx, px + 8, py + 3, 1, 1, shade(th.ground, 0.25));
    if (map.get(x, y - 1) !== '#') {
      rect(ctx, px, py, T, 4, th.top);
      rect(ctx, px, py + 4, T, 1, th.topDark);
      if (x % 3 === 0) rect(ctx, px + 2, py - 1, 1, 1, th.top);
    }
  } else if (c === '=' || c === 'c') {
    let jx = 0;
    const cr = crumbles.get(`${x},${y}`);
    if (c === 'c' && cr && !cr.gone) jx = (t >> 1) % 2 ? 1 : -1;
    const col = c === 'c' ? shade(th.brick, 0.15) : th.brick;
    const dark = shade(col, -0.4);
    rect(ctx, px + jx, py, T, T, col);
    rect(ctx, px + jx, py, T, 1, shade(col, 0.3));
    rect(ctx, px + jx, py + 5, T, 1, dark);
    rect(ctx, px + jx + (y % 2 ? 6 : 0), py, 1, 5, dark);
    rect(ctx, px + jx + (y % 2 ? 0 : 6), py + 6, 1, 6, dark);
    if (c === 'c') { rect(ctx, px + jx + 3, py + 2, 1, 3, dark); rect(ctx, px + jx + 4, py + 4, 3, 1, dark); rect(ctx, px + jx + 8, py + 7, 1, 3, dark); }
  } else if (c === '-') {
    rect(ctx, px, py, T, 3, th.platform);
    rect(ctx, px, py + 3, T, 1, shade(th.platform, -0.45));
    rect(ctx, px + 5, py, 1, 3, shade(th.platform, -0.25));
  } else if (c === '^') {
    for (let i = 0; i < 3; i++) {
      rect(ctx, px + i * 4 + 1, py + 6, 2, 6, '#d1d5db');
      rect(ctx, px + i * 4, py + 9, 4, 3, '#9ca3af');
      rect(ctx, px + i * 4 + 1, py + 5, 2, 1, '#ffffff');
    }
  } else if (c === 'L') {
    rect(ctx, px, py, T, T, '#e8430c');
    if (map.get(x, y - 1) !== 'L') {
      const o = Math.round(Math.sin((px + t * 0.8) / 6) * 1.5);
      rect(ctx, px, py, T, 3 + o, '#ffd23f');
      if ((x * 5 + (t >> 4)) % 9 === 0) rect(ctx, px + 5, py - 3 - ((t >> 2) % 4), 2, 2, '#ff8c42');
    } else if ((x + y + (t >> 4)) % 4 === 0) rect(ctx, px + 4, py + 4, 3, 2, '#ff8c42');
  } else if (c === 'S') {
    const comp = springs.has(`${x},${y}`) ? 4 : 0;
    rect(ctx, px + 1, py + T - 3, T - 2, 3, '#6b7280');
    for (let k = 0; k < 3; k++) rect(ctx, px + (k % 2 ? 3 : 4), py + 4 + comp / 2 + k * (2 - comp / 4), 5, 1, '#d1d5db');
    rect(ctx, px, py + comp, T, 3, '#ff4d6d');
    rect(ctx, px, py + comp, T, 1, '#ff9fb0');
  }
}

function drawTiles() {
  const x0 = Math.max(0, Math.floor(camX / T)), x1 = Math.min(map.w - 1, x0 + Math.ceil(W / T) + 1);
  for (let y = 0; y < map.h; y++) {
    for (let x = x0; x <= x1; x++) {
      const c = map.get(x, y);
      if (c !== '.') drawTile(c, x, y);
    }
  }
}

// ---------- Desenho: personagens e objetos ----------
function drawItems() {
  for (const it of items) {
    if (it.taken || !onScreen(it.x)) continue;
    if (it.type === 'gem') sprite(ctx, S.GEM, S.GEM_PAL, it.x, it.y + Math.round(Math.sin(t / 10 + it.x) * 1.2));
    else if (it.type === 'heart') sprite(ctx, S.HEART, S.HEART_PAL, it.x, it.y + Math.round(Math.sin(t / 12 + it.x)));
    else if (it.type === 'flag') {
      const y = it.top;
      rect(ctx, it.x + 3, y + 6, 2, 18, '#6b7280');
      if (it.on) { ctx.globalAlpha = 0.18 + ((t >> 3) % 2) * 0.08; rect(ctx, it.x - 5, y - 5, 18, 17, '#ffd23f'); ctx.globalAlpha = 1; }
      box(ctx, it.x, y, 8, 7, it.on ? '#ffd23f' : '#374151', '#1f2937');
      rect(ctx, it.x + 2, y - 1, 4, 1, '#1f2937');
    }
  }
}

function drawExit() {
  if (!exit) return;
  const cx = exit.x + exit.w / 2, cy = exit.y + exit.h / 2;
  rect(ctx, cx - 6, cy - 10, 12, 20, '#1a0b2e');
  rect(ctx, cx - 8, cy - 6, 16, 12, '#1a0b2e');
  for (let i = 0; i < 16; i++) {
    const a = t / 15 + (i * Math.PI) / 8;
    rect(ctx, cx + Math.cos(a) * 8 - 1, cy + Math.sin(a) * 11 - 1, 2, 2, RAINBOW[i % RAINBOW.length]);
  }
  rect(ctx, cx - 1 + Math.sin(t / 7) * 3, cy - 1 + Math.cos(t / 9) * 5, 2, 2, '#ffffff');
}

function drawPlatforms() {
  for (const p of platforms) {
    if (!onScreen(p.x, 40)) continue;
    rect(ctx, p.x, p.y, p.w, p.h, th.platform);
    rect(ctx, p.x, p.y, p.w, 1, shade(th.platform, 0.35));
    rect(ctx, p.x, p.y + p.h, p.w, 1, shade(th.platform, -0.5));
    for (let k = 3; k < p.w; k += 10) rect(ctx, p.x + k, p.y + 1, 1, 1, shade(th.platform, -0.4));
  }
}

function drawEnemies() {
  for (const e of enemies) {
    if (!onScreen(e.x)) continue;
    if (!e.alive) {
      if (e.kind === 'slime') rect(ctx, e.x, e.y + e.h - 3, e.w, 3, '#15803d');
      else if (e.kind === 'bat') { ctx.globalAlpha = e.dead / 24; sprite(ctx, S.BAT_B, S.BAT_PAL, e.x, e.y + (24 - e.dead)); ctx.globalAlpha = 1; }
      continue;
    }
    const fr = (t >> 3) % 2;
    if (e.kind === 'slime') sprite(ctx, fr ? S.SLIME_A : S.SLIME_B, S.SLIME_PAL, e.x, e.y);
    else if (e.kind === 'spiky') sprite(ctx, fr ? S.SPIKY_A : S.SPIKY_B, S.SPIKY_PAL, e.x, e.y, e.vx < 0);
    else sprite(ctx, (t >> 2) % 2 ? S.BAT_A : S.BAT_B, S.BAT_PAL, e.x, e.y);
  }
}

function drawBoss() {
  const b = boss;
  if (!b || (b.hp <= 0 && b.dead > 90)) return;
  if (b.inv > 0 && (b.inv >> 2) % 2) return;
  let x = Math.round(b.x);
  const y = Math.round(b.y);
  if (b.state === 'windup' || b.hp <= 0) x += t % 4 < 2 ? 1 : -1;
  const stone = '#78716c', dark = '#57534e';
  rect(ctx, x + 2, y + 2, 20, 18, stone);
  rect(ctx, x, y + 6, 24, 10, stone);
  rect(ctx, x + 2, y, 20, 3, '#4d7c0f');
  rect(ctx, x + 4, y + 1, 4, 2, '#65a30d');
  rect(ctx, x + 6, y + 12, 1, 5, dark);
  rect(ctx, x + 16, y + 9, 1, 4, dark);
  rect(ctx, x + 3, y + 17, 18, 2, dark);
  const ec = b.inv ? '#ffffff' : '#ff4d6d', ex = b.face > 0 ? 3 : 0;
  rect(ctx, x + 5 + ex, y + 7, 3, 3, ec);
  rect(ctx, x + 13 + ex, y + 7, 3, 3, ec);
  rect(ctx, x + 3, y + 20, 6, 2, dark);
  rect(ctx, x + 15, y + 20, 6, 2, dark);
  rect(ctx, x - 2, y + 10, 3, 7, stone);
  rect(ctx, x + 23, y + 10, 3, 7, stone);
}

function drawRocks() {
  for (const r of rocks) {
    if (r.wait > 20) { if ((r.wait >> 2) % 2) rect(ctx, r.x + 2, r.y, 4, 2, '#ff4d6d'); continue; }
    rect(ctx, r.x, r.y, 8, 8, '#a8a29e');
    rect(ctx, r.x + 1, r.y + 5, 3, 2, '#78716c');
    rect(ctx, r.x + 5, r.y + 2, 2, 2, '#78716c');
  }
}

function drawPlayer() {
  const p = player;
  if (mode === 'play' && p.inv > 0 && (p.inv >> 2) % 2) return;
  let legs = S.LEGS.idle;
  if (mode === 'dead' || !p.onGround) legs = S.LEGS.jump;
  else if (p.walk > 0) legs = Math.floor(p.walk / 6) % 2 ? S.LEGS.walkA : S.LEGS.walkB;
  sprite(ctx, [...S.HERO_TOP, ...legs], mode === 'dead' ? S.HERO_DEAD_PAL : S.HERO_PAL, p.x - 1, p.y - 1, p.face < 0);
}

function drawHud() {
  rect(ctx, 0, 0, W, 11, '#000000aa');
  for (let i = 0; i < 3; i++) sprite(ctx, S.HEART, i < player.hp ? S.HEART_PAL : S.HEART_EMPTY, 3 + i * 9, 2);
  sprite(ctx, S.GEM, S.GEM_PAL, 34, 2);
  text(ctx, `${gems}/${gemsTotal}`, 44, 3, '#ffffff');
  text(ctx, `vidas ${lives}`, 76, 3, '#ffffff');
  text(ctx, `fase ${lvl + 1} - ${L.name}`, 200, 3, th.accent, 1, 'center');
  text(ctx, `${secs()}s`, W - 4, 3, '#9ca3af', 1, 'right');
  if (boss && boss.hp > 0) {
    text(ctx, 'golem', W / 2, 15, '#ff4d6d', 1, 'center');
    box(ctx, W / 2 - 40, 22, 80, 5, '#000000', '#ff4d6d');
    rect(ctx, W / 2 - 39, 23, 26 * boss.hp, 3, '#ff4d6d');
  }
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1));

  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'PIXEL JUMPER',
      colors: RAINBOW,
      levels: LEVELS.map((l) => {
        const tm = THEMES[l.theme];
        return { name: l.name, desc: l.desc, accent: tm.accent, swatch: [tm.top, tm.brick, tm.sky[1]] };
      }),
      sel, progress, t, player: session.label,
    });
  } else {
    drawBackground();
    ctx.save();
    ctx.translate(-Math.round(camX), 0);
    drawTiles();
    drawPlatforms();
    drawItems();
    drawExit();
    drawEnemies();
    drawBoss();
    drawRocks();
    drawPlayer();
    for (const p of particles) rect(ctx, p.x, p.y, 2, 2, p.col);
    ctx.restore();
    drawHud();

    const a = th.accent;
    if (mode === 'ready') {
      ctx.globalAlpha = 0.7; rect(ctx, 0, 40, W, 90, '#000000'); ctx.globalAlpha = 1;
      stext(ctx, `fase ${lvl + 1}`, W / 2, 52, a, 2, 'center');
      stext(ctx, L.name, W / 2, 68, '#ffffff', 3, 'center');
      text(ctx, L.desc, W / 2, 92, '#9ca3af', 1, 'center');
      if ((t >> 4) % 2) text(ctx, 'enter comecar', W / 2, 112, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`gemas ${gems}/${gemsTotal}`, '#ffffff'], ['enter tentar de novo', '#9ca3af'], ['esc escolher fase', '#6b7280']], '#ff4d6d', 60);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        ['fase completa!', a, 2],
        [`gemas ${gems}/${gemsTotal}   inimigos ${kills}`, '#ffffff'],
        [`tempo ${secs()}s   bonus ${bonus}`, '#9ca3af'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        [`enter fase ${lvl + 2}   esc menu`, '#9ca3af'],
      ], a, 84);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['voce venceu!', '#ffd23f', 2],
        ['o golem foi derrotado!', '#ffffff'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', a],
        ['enter voltar', '#9ca3af'],
      ], '#ffd23f', 74);
    }
  }
  if (isMuted()) text(ctx, 'mudo', W - 4, H - 8, '#ff4d6d', 1, 'right');
  ctx.restore();
}

// Escolha de jogador/save antes da seleção de fase
const flow = createProfileFlow({
  gameId: ID, slots: 3, levels: LEVELS.length, title: 'PIXEL JUMPER', colors: RAINBOW,
  onDone(s) {
    session = s;
    progress = s.get();
    sel = Math.min(progress.unlocked, LEVELS.length) - 1;
    setMode('select');
  },
  onExit: () => toPortal(),
});

// Depuração: abra com ?debug para inspecionar/alterar o estado pelo console
if (location.search.includes('debug')) {
  window.pj = {
    get state() { return { t, modeT, mode, lvl, lives, gems, gemsTotal, kills, score, camX, player, boss, enemies: enemies?.length }; },
    start: startLevel,
    teleport(tx, ty) { player.x = tx * T + 2; player.y = (ty + 1) * T - player.h; player.vx = player.vy = 0; camX = targetCam(); },
    unlockAll() { progress.unlocked = LEVELS.length; },
  };
}

run(update, draw);
