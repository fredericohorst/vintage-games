// Star Defender: nave com rolagem lateral. Roda em 640x360, mas a lógica (posições, tamanhos,
// velocidades, ondas de levels.js e window.sd) continua em coordenadas de 320x180: o desenho
// converte com X() e usa sprites e efeitos com o dobro de detalhe.
import { createScreen, rect, box, text, shade, sprite, lo } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { SECTORS, SONGS } from './levels.js';
import * as S from './sprites.js';

const ID = 'star-defender';
const { ctx } = createScreen(640, 360);
const W = 320, H = 180; // tela lógica
const TOP = 11; // altura da HUD
const MAX_BULLETS = 260;
const RAINBOW = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80', '#33d6ff', '#b05cff'];

// ---------- Estado ----------
let session = null;
let progress = { unlocked: 1, best: {}, done: false };
let mode = 'profile'; // profile | select | ready | play | pause | dead | over | win | victory
let sel = 0, lvl = 0, L = SECTORS[0];
let player, shots, enemies, bullets, items, particles = [], boss, waveIdx, wt, bossWarn;
let lives = 3, score = 0, kills = 0, bonus = 0, newBest = false;
let t = 0, modeT = 0, shake = 0, flash = 0, pauseSel = 0;

const setMode = (m) => { mode = m; modeT = 0; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const core = () => ({ x: player.x + 4, y: player.y + 2, w: 6, h: 3 }); // hitbox pequena e justa

// Estrelas em 3 camadas (paralaxe)
const stars = Array.from({ length: 150 }, (_, i) => ({ x: (i * 73) % W, y: TOP + ((i * 37) % (H - TOP)), z: 1 + (i % 3) }));

function burst(x, y, col, n = 10, speed = 2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 15 + Math.random() * 20, col });
  }
}

// ---------- Tiros inimigos ----------
function shoot(x, y, vx, vy) {
  if (bullets.length < MAX_BULLETS) bullets.push({ x: x - 1, y: y - 1, w: 3, h: 3, vx, vy });
}
function aimed(x, y, speed, n = 1, step = 0.2) {
  const p = core();
  const base = Math.atan2(p.y + 1 - y, p.x + 3 - x);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * step;
    shoot(x, y, Math.cos(a) * speed, Math.sin(a) * speed);
  }
}
function ring(x, y, n, speed, off = 0) {
  for (let i = 0; i < n; i++) {
    const a = off + (i / n) * Math.PI * 2;
    shoot(x, y, Math.cos(a) * speed, Math.sin(a) * speed);
  }
}

// ---------- Setor ----------
function startSector(i) {
  lvl = i; L = SECTORS[i];
  player = { x: 30, y: H / 2, w: 14, h: 7, hp: 3, power: 1, bombs: 2, cool: 0, inv: 90, respawn: 0, tilt: 0 };
  shots = []; enemies = []; bullets = []; items = []; particles = [];
  boss = null; bossWarn = 0; waveIdx = 0; wt = 0;
  lives = 3; score = 0; kills = 0; bonus = 0; newBest = false;
  stopMusic();
  setMode('ready');
}

function makeEnemy(type, x, y) {
  const b = { type, x, y, t: 0, flash: 0, fire: 40 + Math.random() * 60, seed: Math.random() * 6 };
  switch (type) {
    case 'drone': return { ...b, w: 10, h: 5, hp: 1, score: 50, vx: -1.3, y0: y };
    case 'shooter': return { ...b, w: 11, h: 7, hp: 2, score: 80, vx: -1 };
    case 'zig': return { ...b, w: 9, h: 7, hp: 2, score: 80, vx: -1.5, vy: 1.2 };
    case 'kami': return { ...b, w: 7, h: 5, hp: 1, score: 60, vx: -1.2, vy: 0, aim: false };
    case 'turret': return { ...b, w: 14, h: 12, hp: 6, score: 150, vx: -1, stopX: W - 60 - Math.random() * 50, stay: 320 };
    case 'mine': return { ...b, w: 8, h: 8, hp: 3, score: 100, vx: -0.5, armed: 0 };
    case 'rock': return { ...b, w: 14, h: 12, hp: 4, score: 30, vx: -0.7 - Math.random() * 0.5, vy: (Math.random() - 0.5) * 0.4 };
    default: return { ...b, type: 'pebble', w: 7, h: 6, hp: 1, score: 20, vx: -1.2, vy: (Math.random() - 0.5) * 1.4 };
  }
}

function spawnWave(w) {
  const n = w.n ?? 1;
  for (let i = 0; i < n; i++) {
    const y = w.y === 'r' ? TOP + 10 + Math.random() * (H - TOP - 28) : (w.y ?? 90) + i * (w.dy ?? 0);
    const e = makeEnemy(w.e, W + 8 + i * (w.gap ?? 22), clamp(y, TOP + 4, H - 16));
    if (w.drop && i === n - 1) e.drop = w.drop;
    enemies.push(e);
  }
}

function dropItem(e) {
  let kind = e.drop;
  if (!kind && Math.random() < 0.06) kind = Math.random() < 0.5 ? 'P' : Math.random() < 0.6 ? 'S' : 'B';
  if (kind) items.push({ kind, x: e.x, y: e.y, w: 9, h: 7, t: 0 });
}

function killEnemy(e) {
  e.dead = true; kills++; score += e.score;
  burst(e.x + e.w / 2, e.y + e.h / 2, e.type === 'zig' ? '#4ade80' : '#ff9f1c', e.type === 'rock' ? 14 : 10);
  sfx('boom');
  if (e.type === 'rock') for (let k = 0; k < 2; k++) enemies.push(makeEnemy('pebble', e.x + 3, e.y + k * 6));
  if (e.type === 'mine') ring(e.x + 4, e.y + 4, 8, 1.4, t / 10);
  dropItem(e);
}

function damage(e, d) {
  if (e.dead) return;
  e.hp -= d; e.flash = 4;
  if (e.hp <= 0) killEnemy(e);
  else sfx('hit');
}

// ---------- Jogador ----------
function fire() {
  const p = player, x = p.x + 12, y = p.y + 3;
  if (p.power === 1) shots.push({ x, y, w: 5, h: 2, vx: 5, vy: 0 });
  else {
    shots.push({ x, y: y - 2, w: 5, h: 2, vx: 5, vy: 0 });
    shots.push({ x, y: y + 2, w: 5, h: 2, vx: 5, vy: 0 });
  }
  if (p.power >= 3) {
    shots.push({ x: x - 4, y, w: 3, h: 2, vx: 4.6, vy: -1.3 });
    shots.push({ x: x - 4, y, w: 3, h: 2, vx: 4.6, vy: 1.3 });
  }
  sfx('shoot');
}

function bomb() {
  player.bombs--; flash = 20; shake = 14;
  sfx('bomb');
  for (const b of bullets) burst(b.x, b.y, '#ffd23f', 1, 1);
  bullets = [];
  for (const e of enemies) if (e.x < W) damage(e, 8);
  if (boss && !boss.entering) hitBoss(12);
}

function hurt() {
  const p = player;
  if (p.inv > 0 || p.respawn > 0 || mode !== 'play') return;
  p.hp--; p.power = Math.max(1, p.power - 1); p.inv = 90; shake = 8;
  sfx('hurt');
  if (p.hp > 0) return;
  // perdeu a nave
  lives--;
  burst(p.x + 7, p.y + 3, '#b05cff', 30, 3);
  burst(p.x + 7, p.y + 3, '#ffd23f', 20, 2);
  sfx('die');
  bullets = [];
  if (lives <= 0) { stopMusic(); setMode('dead'); return; }
  Object.assign(p, { x: -20, y: H / 2, hp: 3, power: 1, inv: 150, respawn: 50, bombs: Math.max(p.bombs, 1) });
}

function updatePlayer() {
  const p = player;
  if (p.inv > 0) p.inv--;
  if (p.respawn > 0) { p.respawn--; p.x += (30 - p.x) * 0.1; return; }
  let dx = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
  let dy = (input.held('down') ? 1 : 0) - (input.held('up') ? 1 : 0);
  if (dx && dy) { dx *= 0.707; dy *= 0.707; }
  p.x = clamp(p.x + dx * 1.9, 2, W - 16);
  p.y = clamp(p.y + dy * 1.9, TOP + 2, H - 9);
  p.tilt = dy;
  if (p.cool > 0) p.cool--;
  if ((input.held('a') || input.held('c')) && p.cool === 0) { fire(); p.cool = 8; }
  if (input.pressed('b') && p.bombs > 0) bomb();
}

// ---------- Inimigos ----------
function updateEnemy(e) {
  e.t++;
  if (e.flash) e.flash--;
  const onScreen = e.x < W - 6;
  switch (e.type) {
    case 'drone':
      e.x += e.vx; e.y = e.y0 + Math.sin(e.t / 14) * 10;
      break;
    case 'shooter':
      e.x += e.vx;
      if (--e.fire <= 0 && onScreen) { e.fire = 90; shoot(e.x, e.y + 3, -2.2, 0); }
      break;
    case 'zig':
      e.x += e.vx; e.y += e.vy;
      if (e.y < TOP + 4 || e.y > H - 12) e.vy = -e.vy;
      break;
    case 'kami':
      if (!e.aim && e.x < W - 40) {
        const p = core(), a = Math.atan2(p.y - e.y, p.x - e.x);
        e.vx = Math.cos(a) * 2.6; e.vy = Math.sin(a) * 2.6; e.aim = true;
      }
      e.x += e.vx; e.y += e.vy;
      break;
    case 'turret':
      if (e.x > e.stopX && e.stay > 0) e.x += e.vx;
      else if (--e.stay <= 0) e.x -= 0.9;
      if (--e.fire <= 0 && onScreen) { e.fire = 75; aimed(e.x + 2, e.y + 6, 2, 3, 0.25); }
      break;
    case 'mine': {
      e.x += e.vx; e.y += Math.sin(e.t / 30) * 0.3;
      const p = core();
      if (!e.armed && Math.hypot(p.x - e.x, p.y - e.y) < 34) e.armed = 45;
      if (e.armed && --e.armed === 0) { e.score = 0; killEnemy(e); kills--; }
      break;
    }
    default: // rock, pebble
      e.x += e.vx; e.y += e.vy;
      if (e.y < TOP + 2 || e.y > H - e.h - 2) e.vy = -e.vy;
  }
  if (e.x < -40 || e.y < -30 || e.y > H + 30) e.gone = true;
}

// ---------- Chefes ----------
const BOSSES = {
  miner: { w: 46, h: 34, hp: 70, name: 'mineradora' },
  medusa: { w: 40, h: 40, hp: 90, name: 'medusa' },
  fortress: { w: 44, h: 46, hp: 110, name: 'fortaleza' },
  mother: { w: 58, h: 44, hp: 150, name: 'nave-mãe' },
};

function makeBoss(kind) {
  const d = BOSSES[kind];
  return { kind, ...d, max: d.hp, x: W + 6, y: (H + TOP) / 2 - d.h / 2, t: 0, flash: 0, entering: true, dead: 0 };
}

function hitBoss(d) {
  const b = boss;
  if (!b || b.hp <= 0) return;
  b.hp -= d; b.flash = 3;
  if (b.hp > 0) { if (t % 4 === 0) sfx('hit'); return; }
  b.hp = 0; b.dead = 1; bullets = []; score += 1000 + lvl * 500; kills++;
  stopMusic(); sfx('bigboom'); shake = 30;
}

function updateBoss() {
  const b = boss;
  if (b.flash) b.flash--;
  if (b.dead) {
    b.dead++;
    if (b.dead % 5 === 0) {
      burst(b.x + Math.random() * b.w, b.y + Math.random() * b.h, RAINBOW[b.dead % 6], 10, 2.5);
      if (b.dead % 15 === 0) sfx('boom');
    }
    if (b.dead === 120) sectorClear();
    return;
  }
  b.t++;
  if (b.entering) {
    b.x -= 0.8;
    if (b.x <= W - b.w - 14) b.entering = false;
    return;
  }
  const midY = (H + TOP) / 2 - b.h / 2, range = (H - TOP) / 2 - b.h / 2 - 6;
  b.y = midY + Math.sin(b.t / 70) * range;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, T = b.t;
  if (b.kind === 'miner') {
    if (T % 55 === 0) aimed(b.x + 2, cy, 2.2, 3, 0.22);
    if (T % 240 === 120) for (let k = 0; k < 3; k++) enemies.push(makeEnemy('drone', b.x, b.y + 4 + k * 12));
    if (T % 160 === 80) ring(cx, cy, 10, 1.3, T / 20);
  } else if (b.kind === 'medusa') {
    if (T % 300 < 170 && T % 5 === 0) {
      const a = T * 0.17;
      shoot(cx, cy, Math.cos(a) * 1.7, Math.sin(a) * 1.7);
    }
    if (T % 300 === 220) ring(cx, cy, 16, 1.5);
    if (T % 300 === 250) aimed(cx, cy, 2.4, 5, 0.15);
  } else if (b.kind === 'fortress') {
    if (T % 100 === 0) { // parede de tiros com uma brecha
      const gap = TOP + 14 + Math.floor(Math.random() * (H - TOP - 50));
      for (let y = TOP + 4; y < H - 2; y += 9) if (y < gap || y > gap + 30) shoot(b.x, y, -1.5, 0);
    }
    if (T % 45 === 20) aimed(b.x + 4, b.y + 6, 2.4);
    if (T % 45 === 40) aimed(b.x + 4, b.y + b.h - 6, 2.4);
  } else if (b.kind === 'mother') {
    const rage = b.hp < b.max / 2;
    if (!rage) {
      if (T % 50 === 0) aimed(b.x + 4, cy, 2.3, 5, 0.18);
      if (T % 180 === 90) { enemies.push(makeEnemy('kami', b.x, b.y)); enemies.push(makeEnemy('kami', b.x, b.y + b.h)); }
    } else {
      if (T % 4 === 0) {
        const a = T * 0.11;
        shoot(cx, cy, Math.cos(a) * 1.9, Math.sin(a) * 1.9);
        shoot(cx, cy, Math.cos(a + Math.PI) * 1.9, Math.sin(a + Math.PI) * 1.9);
      }
      if (T % 150 === 0) ring(cx, cy, 20, 1.4);
    }
  }
}

// ---------- Fluxo ----------
function sectorClear() {
  bonus = lives * 300 + player.bombs * 200;
  score += bonus;
  newBest = score > (progress.best[lvl] || 0);
  if (newBest) progress.best[lvl] = score;
  progress.unlocked = Math.max(progress.unlocked, Math.min(SECTORS.length, lvl + 2));
  if (lvl === SECTORS.length - 1) progress.done = true;
  session.set(progress);
  sfx('win');
  setMode(lvl === SECTORS.length - 1 ? 'victory' : 'win');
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
  wt++;
  while (waveIdx < L.waves.length && L.waves[waveIdx].at <= wt) spawnWave(L.waves[waveIdx++]);
  if (waveIdx >= L.waves.length && !boss && !bossWarn && enemies.length === 0) {
    bossWarn = 150; stopMusic(); sfx('alarm');
  }
  if (bossWarn && --bossWarn === 0) { boss = makeBoss(L.boss); playMusic(SONGS.chefe); }

  updatePlayer();
  for (const s of shots) { s.x += s.vx; s.y += s.vy; }
  for (const e of enemies) updateEnemy(e);
  if (boss) updateBoss();
  for (const b of bullets) { b.x += b.vx; b.y += b.vy; }
  for (const it of items) { it.t++; it.x -= 0.6; it.y += Math.sin(it.t / 15) * 0.4; }

  // tiros do jogador acertam
  for (const s of shots) {
    for (const e of enemies) {
      if (!e.dead && !s.hit && overlap(s, e)) { s.hit = true; damage(e, 1); }
    }
    if (boss && !boss.dead && !s.hit && overlap(s, boss) && boss.x < W - 10) {
      s.hit = true; hitBoss(1);
      particles.push({ x: s.x + 4, y: s.y, vx: -1, vy: 0, life: 6, col: '#ffffff' });
    }
  }
  // jogador é atingido
  if (mode === 'play') {
    const c = core();
    for (const b of bullets) if (overlap(c, b)) { b.hit = true; hurt(); }
    for (const e of enemies) {
      if (!e.dead && overlap(c, e)) { hurt(); damage(e, 3); }
    }
    if (boss && !boss.dead && overlap(c, boss)) hurt();
    for (const it of items) {
      if (it.taken || !overlap(player, it)) continue;
      it.taken = true; sfx('power');
      if (it.kind === 'P') player.power = Math.min(3, player.power + 1);
      if (it.kind === 'S') player.hp = Math.min(3, player.hp + 1);
      if (it.kind === 'B') player.bombs = Math.min(3, player.bombs + 1);
      score += 100;
    }
  }

  shots = shots.filter((s) => !s.hit && s.x < W + 8 && s.y > TOP - 4 && s.y < H + 4);
  enemies = enemies.filter((e) => !e.dead && !e.gone);
  bullets = bullets.filter((b) => !b.hit && b.x > -6 && b.x < W + 6 && b.y > TOP - 6 && b.y < H + 6);
  items = items.filter((it) => !it.taken && it.x > -12);
}

function updatePause() {
  pauseSel = navigate(pauseSel, PAUSE_ITEMS.length);
  const resume = () => { sfx('confirm'); setMode('play'); playMusic(boss ? SONGS.chefe : SONGS[L.song]); };
  if (input.pressed('back')) return resume();
  if (!input.confirm()) return;
  if (pauseSel === 0) resume();
  else if (pauseSel === 1) { sfx('confirm'); startSector(lvl); }
  else if (pauseSel === 2) { sfx('back'); toSelect(); }
  else toPortal();
}

function update() {
  t++; modeT++;
  if (shake > 0) shake--;
  if (flash > 0) flash--;
  for (const s of stars) {
    s.x -= s.z * (mode === 'play' || mode === 'ready' ? 0.5 : 0.2);
    if (s.x < 0) { s.x += W; s.y = TOP + Math.random() * (H - TOP); }
  }
  particles = particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy *= 0.96; return --p.life > 0; });

  switch (mode) {
    case 'profile': flow.update(); break;
    case 'select':
      sel = navigate(sel, SECTORS.length);
      if (input.confirm()) {
        if (sel < progress.unlocked) { sfx('confirm'); startSector(sel); } else sfx('locked');
      }
      if (input.pressed('back')) { sfx('back'); flow.reset(); setMode('profile'); }
      break;
    case 'ready':
      player.x = Math.min(30, -20 + modeT);
      if (modeT >= 120 || (modeT > 20 && input.confirm())) { player.x = 30; setMode('play'); playMusic(SONGS[L.song]); }
      break;
    case 'play': updatePlay(); break;
    case 'pause': updatePause(); break;
    case 'dead':
      if (modeT === 60) { sfx('over'); setMode('over'); }
      break;
    case 'over':
      if (modeT > 40 && input.confirm()) startSector(lvl);
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'win':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); startSector(lvl + 1); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'victory':
      if (modeT > 60 && (input.confirm() || input.pressed('back'))) toSelect();
      break;
  }
}

// ---------- Desenho (640x360: o dobro das coordenadas da lógica) ----------
const X = (v) => Math.round(v * 2);
const VW = 640, VH = 360, VTOP = TOP * 2;
const wrap = (v, m) => ((v % m) + m) % m;

// Elipse cheia, linha a linha (cx, cy, raios em pixels da tela)
function oval(cx, cy, rx, ry, col) {
  for (let dy = -ry; dy < ry; dy++) {
    const d = (dy + 0.5) / ry, w = Math.round(rx * Math.sqrt(1 - d * d));
    if (w > 0) rect(ctx, cx - w, cy + dy, w * 2, 1, col);
  }
}

function drawBackground() {
  const bgs = { belt: '#05060f', nebula: '#0b0418', station: '#04080f', core: '#120408' };
  rect(ctx, 0, 0, VW, VH, bgs[L.bg]);
  if (L.bg === 'belt') {
    // planeta distante, com faixas, borda iluminada à esquerda e sombra à direita
    const cx = Math.round(600 - ((t * 0.04) % 80)), cy = 316, r = 128;
    const bands = ['#241e14', '#2b2416', '#1c1810', '#30281a', '#221c12'];
    for (let dy = -r; dy < r; dy++) {
      const w = Math.round(Math.sqrt(r * r - (dy + 0.5) ** 2));
      const band = bands[((dy + r + Math.round(Math.sin(dy / 9) * 3)) >> 4) % bands.length];
      rect(ctx, cx - w, cy + dy, w * 2, 1, band);
      rect(ctx, cx + Math.round(w * 0.35), cy + dy, Math.round(w * 0.65), 1, '#120f0a');
      rect(ctx, cx - w, cy + dy, 3, 1, '#4a3c26');
      rect(ctx, cx - w + 3, cy + dy, 2, 1, '#3a3020');
    }
    for (let i = 0; i < 16; i++) { // pedrinhas ao fundo
      const x = wrap(i * 47 * 2 - t * 0.5, VW + 60) - 30, y = VTOP + ((i * 83) % (VH - VTOP - 20));
      const s = 4 + (i % 3) * 3;
      rect(ctx, x + 1, y, s, s - 1, '#2a2622');
      rect(ctx, x, y + 1, s + 2, s - 3, '#2a2622');
      rect(ctx, x + 1, y, 2, 1, '#3d3832');
      rect(ctx, x + s - 1, y + s - 2, 2, 1, '#1a1714');
    }
  } else if (L.bg === 'nebula') {
    const cols = [['#2a0f4a', '#3d1a66'], ['#3b0f3a', '#55164f'], ['#0f2a4a', '#173d66']];
    for (let i = 0; i < 7; i++) {
      const x = wrap(i * 180 - t * 0.3, VW + 260) - 130, y = VTOP + 30 + ((i * 106) % (VH - 110));
      const [c1, c2] = cols[i % 3];
      ctx.globalAlpha = 0.45;
      oval(x, y, 76, 26, c1); oval(x - 30, y - 10, 40, 22, c1); oval(x + 34, y + 8, 44, 20, c1);
      ctx.globalAlpha = 0.35;
      oval(x - 6, y - 2, 40, 12, c2); oval(x + 26, y + 6, 20, 8, c2);
      ctx.globalAlpha = 1;
    }
  } else if (L.bg === 'station') {
    for (let i = 0; i < 18; i++) { // vigas ao fundo, mais lentas
      const x = wrap(i * 60 - t * 0.4, VW + 60) - 30;
      rect(ctx, x, VTOP + 16, 3, VH - VTOP - 32, '#0b121c');
      if (i % 2) for (let y = VTOP + 30; y < VH - 30; y += 24) rect(ctx, x - 6, y, 15, 2, '#0b121c');
    }
    for (let i = 0; i < 12; i++) { // casco em cima e embaixo
      const x = Math.round(wrap(i * 80 - t * 1.2, VW + 80) - 40);
      for (const [y, flip] of [[VTOP, false], [VH - 16, true]]) {
        rect(ctx, x, y, 78, 16, '#1a2433');
        rect(ctx, x, flip ? y : y + 15, 78, 1, '#0d141e');
        rect(ctx, x, flip ? y + 1 : y, 78, 1, '#2c3a4f');
        rect(ctx, x + 77, y, 2, 16, '#0d141e');
        rect(ctx, x + 4, y + 6, 2, 2, '#2c3a4f'); rect(ctx, x + 70, y + 6, 2, 2, '#2c3a4f');
        if (flip) for (let k = 0; k < 5; k++) rect(ctx, x + 18 + k * 9, y + 6, 5, 4, k % 2 ? '#3a2a10' : '#2c3a4f');
      }
      const on = (t >> 4) % 2 && i % 3 === 0;
      rect(ctx, x + 10, VTOP + 4, 8, 4, on ? '#ff9f1c' : '#2c3a4f');
      if (on) rect(ctx, x + 12, VTOP + 5, 3, 1, '#ffe2b0');
      rect(ctx, x + 30, VTOP + 4, 34, 2, '#24324a');
    }
  } else {
    const pulse = 0.25 + Math.sin(t / 25) * 0.1;
    ctx.globalAlpha = pulse * 0.3; // brilho do núcleo: faixas finas sobrepostas, mais forte à direita
    for (let w = 24; w <= 240; w += 24) rect(ctx, VW - w, VTOP, w, VH - VTOP, w < 100 ? '#dc2626' : '#7f1d1d');
    ctx.globalAlpha = 1;
    for (let i = 0; i < 16; i++) { // correntes de energia
      const y = VTOP + 12 + i * 21, sp = 2 + (i % 3) * 1.5, x = wrap(-t * sp + i * 122, VW + 120) - 60;
      rect(ctx, x, y, 48, 1, '#3f0d14');
      rect(ctx, x + 36, y, 12, 1, i % 4 === 0 ? '#ff4d6d' : '#7f1d1d');
    }
  }
  stars.forEach((s, i) => {
    const x = X(s.x), y = X(s.y);
    if (s.z === 3) { rect(ctx, x, y, 2, 1, '#ffffff'); rect(ctx, x + 2, y, 2, 1, '#5a5a80'); }
    else if (s.z === 2) rect(ctx, x, y, 1, 1, (t + i * 13) % 90 < 6 ? '#ffffff' : '#8b8bb0');
    else rect(ctx, x, y, 1, 1, '#3a3a5a');
  });
}

// Rocha irregular (x, y, w, h em pixels da tela), com luz à esquerda e crateras
function drawRock(x, y, w, h, col, seed) {
  const hi = shade(col, 0.3), sh = shade(col, -0.35), dk = shade(col, -0.6);
  const cy = h / 2;
  for (let r = 0; r < h; r++) {
    const d = (r + 0.5 - cy) / cy;
    const hw = Math.max(1, Math.round((w / 2) * Math.sqrt(1 - d * d) * (0.86 + 0.14 * Math.sin(r * 0.9 + seed))));
    const cx = x + w / 2 + Math.round(Math.sin(r * 0.5 + seed * 2));
    const lit = Math.max(1, Math.round(hw * 0.4));
    rect(ctx, cx - hw, y + r, hw * 2, 1, col);
    if (r < cy + 2) rect(ctx, cx - hw + 1, y + r, lit, 1, hi);
    rect(ctx, cx + hw - lit, y + r, lit, 1, sh);
    rect(ctx, cx - hw - 1, y + r, 1, 1, dk);
    rect(ctx, cx + hw, y + r, 1, 1, dk);
  }
  if (w > 16) {
    const ox = Math.round(x + w * 0.3 + (seed % 2) * 2), oy = Math.round(y + h * 0.35);
    rect(ctx, ox, oy, 5, 3, sh); rect(ctx, ox + 1, oy + 3, 4, 1, hi);
    rect(ctx, ox + 9, oy + 7, 3, 2, sh); rect(ctx, ox + 9, oy + 9, 3, 1, hi);
  } else rect(ctx, x + w / 2 - 1, y + h / 2, 2, 2, sh);
}

function drawEnemy(e) {
  const fl = e.flash > 0, x = X(e.x), y = X(e.y);
  const spr = (rows, pal, flip = false) => sprite(ctx, rows, fl ? S.white(pal) : pal, x, y, flip);
  switch (e.type) {
    case 'drone': spr(S.DRONE, S.DRONE_PAL); break;
    case 'shooter':
      spr(S.SHOOTER, S.SHOOTER_PAL);
      if (e.fire < 18 && e.x < W - 6 && (t >> 1) % 2) { rect(ctx, x - 3, y + 6, 3, 2, '#ffd23f'); rect(ctx, x - 5, y + 6, 2, 2, '#ffffff'); }
      break;
    case 'zig': spr(S.ZIG, S.ZIG_PAL); break;
    case 'kami':
      spr(S.KAMI, S.KAMI_PAL, e.vx > 0);
      if (e.aim && (t >> 1) % 2) { // rastro do motor, atrás da direção do voo
        const tx = e.vx > 0 ? x - 4 : x + 14;
        rect(ctx, tx, y + 4, 4, 2, '#ffd23f');
      }
      break;
    case 'turret': {
      const c = fl ? '#ffffff' : '#9ca3af', c2 = fl ? '#ffffff' : '#6b7280';
      rect(ctx, x + 4, y, 20, 24, c);
      rect(ctx, x + 4, y, 20, 2, shade(c, 0.4));
      rect(ctx, x + 4, y + 22, 20, 2, shade(c, -0.4));
      rect(ctx, x, y + 6, 28, 12, c2);
      rect(ctx, x, y + 6, 28, 1, shade(c2, 0.4));
      rect(ctx, x, y + 17, 28, 1, shade(c2, -0.4));
      for (let k = 0; k < 3; k++) { rect(ctx, x + 1, y + 9 + k * 3, 3, 1, '#374151'); rect(ctx, x + 24, y + 9 + k * 3, 3, 1, '#374151'); }
      oval(x + 14, y + 12, 7, 7, '#1f2937');
      oval(x + 14, y + 12, 4, 4, '#ff4d6d');
      rect(ctx, x + 12, y + 10, 2, 2, '#ffd0d8');
      const p = core(), a = Math.atan2(p.y - (e.y + 6), p.x - (e.x + 7));
      for (let k = 7; k < 21; k++) rect(ctx, x + 13 + Math.cos(a) * k, y + 11 + Math.sin(a) * k, 3, 3, '#4b5563');
      for (let k = 7; k < 21; k++) rect(ctx, x + 14 + Math.cos(a) * k, y + 12 + Math.sin(a) * k, 1, 1, '#e5e7eb');
      if (e.fire < 6) rect(ctx, x + 12 + Math.cos(a) * 22, y + 10 + Math.sin(a) * 22, 4, 4, '#ffd23f');
      break;
    }
    case 'mine': {
      const c = fl ? '#ffffff' : '#6b7280', cx = x + 8, cy = y + 8;
      if (e.armed) { // anel de aviso que fecha até explodir
        const rr = 6 + Math.round(e.armed / 3);
        if ((t >> 1) % 2) for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          rect(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1, 1, '#ff4d6d');
        }
      }
      rect(ctx, cx - 1, y - 2, 2, 20, shade(c, -0.2)); rect(ctx, x - 2, cy - 1, 20, 2, shade(c, -0.2));
      for (const [dx, dy] of [[-6, -6], [4, -6], [-6, 4], [4, 4]]) rect(ctx, cx + dx, cy + dy, 2, 2, shade(c, -0.2));
      oval(cx, cy, 6, 6, c);
      oval(cx - 2, cy - 2, 2, 2, shade(c, 0.4));
      rect(ctx, cx + 2, cy + 4, 2, 1, shade(c, -0.4));
      const blink = e.armed ? (t >> 1) % 2 : (t >> 4) % 2;
      oval(cx, cy, 2, 2, blink ? '#ff4d6d' : '#7f1d1d');
      break;
    }
    default: drawRock(x, y, e.w * 2, e.h * 2, fl ? '#ffffff' : e.type === 'rock' ? '#78716c' : '#a8a29e', e.seed || 0);
  }
}

function drawBoss() {
  const b = boss;
  if (!b || b.dead > 100) return;
  let x = X(b.x);
  const y = X(b.y);
  if (b.dead) x += (t % 4 < 2 ? 2 : -2);
  const fl = b.flash > 0;
  const c = (col) => (fl ? '#ffffff' : col);
  const r = (dx, dy, w, h, col) => rect(ctx, x + dx, y + dy, w, h, col);
  const T = b.t;
  if (b.kind === 'miner') { // 92x68
    r(24, 8, 68, 52, c('#a16207'));
    r(32, 0, 52, 68, c('#ca8a04'));
    r(32, 0, 52, 2, c('#facc15')); r(24, 8, 8, 2, c('#facc15'));
    r(32, 66, 52, 2, c('#713f12')); r(24, 58, 8, 2, c('#713f12'));
    for (let k = 0; k < 6; k++) r(36 + k * 8, 40, 4, 8, c(k % 2 ? '#1f1a10' : '#facc15')); // faixa de perigo
    for (const [dx, dy] of [[36, 4], [78, 4], [36, 60], [78, 60], [28, 12], [28, 54]]) r(dx, dy, 2, 2, c('#713f12'));
    for (let k = 0; k < 12; k++) { // broca girando
      const shadeK = ['#e5e7eb', '#9ca3af', '#6b7280'][(k + (T >> 2)) % 3];
      r(22 - k * 2, 18 + k, 2, 32 - k * 2, c(shadeK));
    }
    r(48, 18, 22, 14, c('#3b2a0a'));
    r(50, 20, 18, 10, c('#0b1630'));
    r(53, 23, 6, 4, '#7cfff0'); r(54, 23, 2, 1, '#ffffff');
    const fire = (T >> 1) % 2 ? '#ffd23f' : '#ff9f1c';
    r(84, 12, 8, 12, c('#ff9f1c')); r(86, 15, 6, 6, fire);
    r(84, 44, 8, 12, c('#ff9f1c')); r(86, 47, 6, 6, fire);
    r(36, 52, 40, 4, c('#713f12'));
  } else if (b.kind === 'medusa') { // 80x80
    for (let k = 0; k < 5; k++) { // tentáculos
      for (let s = 0; s < 16; s++) {
        const hh = s > 11 ? 2 : 4;
        r(56 + s * 3, 12 + k * 14 + Math.round(Math.sin(T / 10 + k + s * 0.3) * 6), 3, hh, c(s > 12 ? '#c084fc' : '#7e22ce'));
      }
    }
    const ox = x + 38, oy = y + 40;
    oval(ox, oy, 36, 32, c('#7e22ce'));
    oval(ox - 1, oy - 1, 34, 30, c('#a855f7'));
    oval(ox - 12, oy - 16, 10, 7, c('#c084fc'));
    r(18, 14, 6, 4, c('#e9d5ff'));
    for (const [dx, dy] of [[14, 50], [56, 20], [60, 54], [26, 62]]) r(dx, dy, 4, 3, c('#9333ea'));
    const p = core(), ea = Math.atan2(p.y - (b.y + 20), p.x - (b.x + 20));
    const blink = T % 160 < 6;
    oval(ox - 2, oy, 14, blink ? 2 : 12, '#f5f3ff');
    if (!blink) {
      const ex = Math.round(ox - 2 + Math.cos(ea) * 6), ey = Math.round(oy + Math.sin(ea) * 6);
      oval(ex, ey, 5, 5, '#ff4d6d');
      oval(ex, ey, 2, 2, '#3b0410');
      rect(ctx, ex - 3, ey - 3, 2, 2, '#ffffff');
    }
  } else if (b.kind === 'fortress') { // 88x92
    r(0, 0, 88, 92, c('#4b5563'));
    r(0, 0, 88, 2, c('#6b7280')); r(84, 0, 4, 92, c('#374151')); r(0, 90, 88, 2, c('#1f2937'));
    r(4, 4, 80, 4, c('#9ca3af'));
    for (let k = 0; k < 4; k++) {
      r(8, 13 + k * 20, 72, 2, c('#374151'));
      r(8, 15 + k * 20, 72, 1, c('#5b6472'));
      for (const dx of [10, 76]) r(dx, 18 + k * 20, 2, 2, c('#9ca3af'));
    }
    for (const dy of [8, 72]) { // canhões
      r(-8, dy, 16, 12, c('#9ca3af'));
      r(-8, dy, 16, 2, c('#d1d5db'));
      r(-8, dy + 3, 4, 6, '#1f2937');
    }
    r(40, -6, 2, 6, c('#9ca3af')); r(39, -8, 4, 2, (T >> 4) % 2 ? '#ff4d6d' : '#7f1d1d');
    const pulse = (T >> 3) % 2;
    r(26, 28, 36, 36, c('#374151'));
    r(28, 30, 32, 32, '#1f2937');
    r(34, 36, 20, 20, pulse ? '#ff4d6d' : '#b91c1c');
    r(38, 40, 12, 12, pulse ? '#ff9fb0' : '#dc2626');
    r(37, 38, 4, 2, '#ffffff');
    for (let k = 0; k < 4; k++) r(28, 32 + k * 8, 32, 1, '#1f293766');
  } else { // nave-mãe, 116x88
    const rage = b.hp < b.max / 2;
    r(20, 12, 96, 64, c('#334155'));
    r(0, 28, 116, 32, c('#475569'));
    r(40, 0, 60, 88, c('#334155'));
    r(40, 0, 60, 2, c('#64748b')); r(20, 12, 20, 2, c('#64748b')); r(0, 28, 20, 2, c('#64748b'));
    r(40, 86, 60, 2, c('#1e293b')); r(0, 58, 20, 2, c('#1e293b'));
    for (let k = 0; k < 6; k++) r(24 + k * 14, 66, 10, 2, c('#1e293b')); // janelas de baixo
    for (let k = 0; k < 6; k++) r(24 + k * 14, 18, 10, 2, (T >> 4) % 6 === k ? '#7cfff0' : '#1e293b');
    for (let k = 0; k < 5; k++) r(48 + k * 10, 6, 4, 4, (T >> 3) % 5 === k ? '#ffd23f' : '#1e293b');
    r(4, 36, 12, 16, c('#94a3b8')); r(4, 36, 12, 2, c('#cbd5e1')); r(0, 41, 4, 6, '#0f172a');
    const glow = rage ? ((T >> 2) % 2 ? '#ff4d6d' : '#ffd23f') : '#7cfff0';
    r(54, 30, 32, 28, c('#1e293b'));
    r(56, 32, 28, 24, '#0f172a');
    r(62, 38, 16, 12, glow);
    r(66, 41, 8, 6, '#ffffff');
    const fire = (T >> 1) % 2 ? '#ffd23f' : '#ff9f1c';
    r(108, 20, 8, 12, c('#ff9f1c')); r(112, 23, 4, 6, fire);
    r(108, 56, 8, 12, c('#ff9f1c')); r(112, 59, 4, 6, fire);
    if (rage) for (let k = 0; k < 3; k++) { // rachaduras e faíscas
      r(30 + k * 26, 40 + (k % 2) * 8, 6, 1, '#0f172a'); r(34 + k * 26, 41 + (k % 2) * 8, 1, 4, '#0f172a');
      if ((T + k * 7) % 20 < 3) r(33 + k * 26, 39 + (k % 2) * 8, 2, 2, '#ffd23f');
    }
  }
}

function drawPlayer() {
  const p = player;
  if (mode === 'dead' || mode === 'over') return;
  if (p.inv > 0 && (p.inv >> 2) % 2 && mode === 'play') return;
  const flame = ['#ff9f1c', '#ffd23f', '#ff4d6d'][(t >> 1) % 3];
  const x = X(p.x), y = X(p.y);
  sprite(ctx, S.SHIP, { ...S.SHIP_PAL, o: flame }, x, y);
  const len = 3 + ((t >> 1) % 3) * 2;
  rect(ctx, x - len, y + 6, len, 2, flame);
  rect(ctx, x - len - 3, y + 6, 2, 2, '#ff4d6d');
  if (p.tilt) rect(ctx, x + 8, y + (p.tilt < 0 ? 12 : 1), 6, 1, '#3b1773'); // asa inclinada
}

const ITEM_COL = { P: '#ff9f1c', S: '#4ade80', B: '#ff4d6d' };

function drawItem(it) {
  const x = X(it.x), y = X(it.y), col = ITEM_COL[it.kind];
  rect(ctx, x + 1, y, 16, 14, col);
  rect(ctx, x, y + 1, 18, 12, col);
  rect(ctx, x + 2, y + 1, 14, 2, shade(col, 0.5));
  rect(ctx, x + 2, y + 11, 14, 2, shade(col, -0.35));
  if ((it.t >> 3) % 2) { rect(ctx, x + 1, y - 1, 16, 1, '#ffffff'); rect(ctx, x + 1, y + 14, 16, 1, '#ffffff'); }
  text(ctx, it.kind, x + 7, y + 4, '#000000');
}

function drawHud() {
  rect(ctx, 0, 0, VW, VTOP, '#000000cc');
  rect(ctx, 0, VTOP - 1, VW, 1, shade(L.accent, -0.55));
  const y = 8;
  text(ctx, 'escudo', 6, y, '#9ca3af');
  for (let i = 0; i < 3; i++) {
    const on = i < player.hp;
    rect(ctx, 48 + i * 12, y - 1, 10, 9, on ? '#4ade80' : '#333344');
    if (on) rect(ctx, 49 + i * 12, y, 8, 2, '#bbf7d0');
  }
  text(ctx, 'naves', 96, y, '#9ca3af');
  for (let i = 0; i < Math.min(lives, 5); i++) { // naves restantes em miniatura
    const nx = 132 + i * 12;
    rect(ctx, nx, y + 2, 8, 3, '#b05cff'); rect(ctx, nx + 1, y, 3, 7, '#6d28d9'); rect(ctx, nx + 3, y + 3, 2, 1, '#7cfff0');
  }
  text(ctx, 'bomba', 200, y, '#9ca3af');
  for (let i = 0; i < player.bombs; i++) { oval(240 + i * 12, y + 4, 4, 4, '#ff4d6d'); rect(ctx, 238 + i * 12, y + 1, 2, 2, '#ffd0d8'); }
  text(ctx, 'arma', 286, y, '#9ca3af');
  for (let i = 0; i < 3; i++) rect(ctx, 314 + i * 8, y + 5 - i * 3, 6, 3 + i * 3, i < player.power ? '#ff9f1c' : '#333344');
  text(ctx, `setor ${lvl + 1} - ${L.name}`, 446, y, L.accent, 1, 'center');
  text(ctx, String(score), VW - 6, y, '#ffffff', 1, 'right');
  if (boss && !boss.dead && !boss.entering) {
    text(ctx, boss.name, VW / 2, VTOP + 6, '#ff4d6d', 1, 'center');
    box(ctx, VW / 2 - 100, VTOP + 16, 200, 8, '#000000', '#ff4d6d');
    const w = Math.ceil((196 * boss.hp) / boss.max);
    rect(ctx, VW / 2 - 98, VTOP + 18, w, 4, '#ff4d6d');
    rect(ctx, VW / 2 - 98, VTOP + 18, w, 1, '#ff9fb0');
  }
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 4 - 2), Math.round(Math.random() * 4 - 2));

  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'STAR DEFENDER', colors: RAINBOW,
      levels: SECTORS.map((s) => ({ name: s.name, desc: s.desc, accent: s.accent, swatch: s.swatch })),
      sel, progress, t, player: session.label,
    });
  } else {
    drawBackground();
    for (const it of items) drawItem(it);
    for (const e of enemies) drawEnemy(e);
    drawBoss();
    for (const s of shots) {
      const x = X(s.x), y = X(s.y), w = s.w * 2;
      rect(ctx, x, y, w, 4, '#33d6ff');
      rect(ctx, x + 2, y + 1, w - 2, 2, '#e0fffb');
      rect(ctx, x - 3, y + 1, 3, 2, '#1a6f8a');
    }
    drawPlayer();
    for (const b of bullets) {
      const x = X(b.x), y = X(b.y), alt = (t >> 2) % 2;
      rect(ctx, x + 1, y, 4, 6, alt ? '#ff4d6d' : '#ff2d55');
      rect(ctx, x, y + 1, 6, 4, alt ? '#ff4d6d' : '#ff2d55');
      rect(ctx, x + 1, y + 1, 4, 4, '#ff9fb0');
      rect(ctx, x + 2, y + 2, 2, 2, '#ffffff');
    }
    for (const p of particles) {
      const s = p.life > 22 ? 3 : p.life > 8 ? 2 : 1;
      rect(ctx, X(p.x), X(p.y), s, s, p.col);
    }
    if (flash) { ctx.globalAlpha = flash / 25; rect(ctx, 0, 0, VW, VH, '#ffffff'); ctx.globalAlpha = 1; }
    drawHud();

    const a = L.accent;
    if (bossWarn && (bossWarn >> 4) % 2) {
      lo.rect(ctx, 0, 70, W, 30, '#7f1d1dcc');
      lo.rect(ctx, 0, 70, W, 1, '#ff4d6d'); lo.rect(ctx, 0, 99, W, 1, '#ff4d6d');
      lo.stext(ctx, 'alerta!', W / 2, 74, '#ffffff', 2, 'center');
      lo.text(ctx, `${BOSSES[L.boss].name} se aproximando`, W / 2, 90, '#ffd23f', 1, 'center');
    }
    if (mode === 'ready') {
      ctx.globalAlpha = 0.7; lo.rect(ctx, 0, 45, W, 82, '#000000'); ctx.globalAlpha = 1;
      lo.stext(ctx, `setor ${lvl + 1}`, W / 2, 55, a, 2, 'center');
      lo.stext(ctx, L.name, W / 2, 74, '#ffffff', 3, 'center');
      lo.text(ctx, L.desc, W / 2, 97, '#9ca3af', 1, 'center');
      if ((t >> 4) % 2) lo.text(ctx, 'z ou espaço atira   x bomba', W / 2, 112, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`pontos ${score}`, '#ffffff'], ['enter tentar de novo', '#9ca3af'], ['esc escolher setor', '#6b7280']], '#ff4d6d', 60);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        ['setor limpo!', a, 2],
        [`inimigos ${kills}   bônus ${bonus}`, '#9ca3af'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        [`enter setor ${lvl + 2}   esc menu`, '#9ca3af'],
      ], a, 74);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['galáxia salva!', '#ffd23f', 2],
        ['a nave-mãe foi destruída', '#ffffff'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', a],
        ['enter voltar', '#9ca3af'],
      ], '#ffd23f', 74);
    }
  }
  if (isMuted()) lo.text(ctx, 'mudo', W - 4, H - 8, '#ff4d6d', 1, 'right');
  ctx.restore();
}

// Escolha de jogador antes da seleção de setor (1 save por jogador: jogo arcade)
const flow = createProfileFlow({
  gameId: ID, slots: 1, levels: SECTORS.length, title: 'STAR DEFENDER', colors: RAINBOW,
  onDone(s) {
    session = s;
    progress = s.get();
    sel = Math.min(progress.unlocked, SECTORS.length) - 1;
    setMode('select');
  },
  onExit: () => toPortal(),
});

// Depuração: abra com ?debug
if (location.search.includes('debug')) {
  window.sd = {
    get state() { return { t, mode, lvl, lives, score, kills, wt, waveIdx, bossWarn, player, boss, enemies: enemies?.length, bullets: bullets?.length }; },
    start: startSector,
    skipToBoss() { waveIdx = L.waves.length; enemies = []; },
    hit() { player.inv = 0; player.respawn = 0; hurt(); },
    spawn(type, x, y) { const e = makeEnemy(type, x, y); enemies.push(e); return e; },
  };
}

run(update, draw);
