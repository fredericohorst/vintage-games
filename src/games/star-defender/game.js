import { createScreen, rect, box, text, stext, shade, sprite } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { SECTORS, SONGS } from './levels.js';
import * as S from './sprites.js';

const ID = 'star-defender';
const { ctx, w: W, h: H } = createScreen();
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
const stars = Array.from({ length: 90 }, (_, i) => ({ x: (i * 73) % W, y: TOP + ((i * 37) % (H - TOP)), z: 1 + (i % 3) }));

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
  const b = { type, x, y, t: 0, flash: 0, fire: 40 + Math.random() * 60 };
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
  mother: { w: 58, h: 44, hp: 150, name: 'nave-mae' },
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

// ---------- Desenho ----------
const wrap = (v, m) => ((v % m) + m) % m;

function drawBackground() {
  const bgs = { belt: '#05060f', nebula: '#0b0418', station: '#04080f', core: '#120408' };
  rect(ctx, 0, 0, W, H, bgs[L.bg]);
  if (L.bg === 'belt') {
    const cx = 300 - ((t * 0.02) % 40), cy = 158, r = 64; // planeta distante, com faixas
    for (let dy = -r; dy < r; dy += 2) {
      const w = Math.sqrt(r * r - dy * dy) * 2;
      rect(ctx, cx - w / 2, cy + dy, w, 2, (dy >> 3) % 3 === 0 ? '#241e14' : '#1c1810');
    }
    for (let dy = -r; dy < r; dy += 2) { // borda iluminada
      const w = Math.sqrt(r * r - dy * dy);
      rect(ctx, cx - w, cy + dy, 2, 2, '#3a3020');
    }
    for (let i = 0; i < 10; i++) {
      const x = wrap(i * 47 - t * 0.25, W + 30) - 15, y = TOP + ((i * 41) % (H - TOP - 10));
      rect(ctx, x, y, 5, 4, '#2a2622'); rect(ctx, x + 1, y - 1, 3, 1, '#2a2622');
    }
  } else if (L.bg === 'nebula') {
    const cols = ['#2a0f4a', '#3b0f3a', '#0f2a4a'];
    for (let i = 0; i < 6; i++) {
      const x = wrap(i * 90 - t * 0.15, W + 120) - 60, y = TOP + ((i * 53) % (H - 50));
      ctx.globalAlpha = 0.55;
      rect(ctx, x, y + 6, 70, 22, cols[i % 3]); rect(ctx, x + 12, y, 44, 34, cols[i % 3]);
      ctx.globalAlpha = 1;
    }
  } else if (L.bg === 'station') {
    for (let i = 0; i < 12; i++) {
      const x = wrap(i * 40 - t * 0.6, W + 40) - 20;
      rect(ctx, x, TOP, 30, 8, '#1a2433'); rect(ctx, x, H - 8, 30, 8, '#1a2433');
      rect(ctx, x + 2, TOP + 2, 4, 2, (t >> 4) % 2 && i % 3 === 0 ? '#ff9f1c' : '#2c3a4f');
      rect(ctx, x + 14, H - 6, 12, 1, '#2c3a4f');
    }
  } else {
    const pulse = 0.25 + Math.sin(t / 25) * 0.1;
    ctx.globalAlpha = pulse;
    rect(ctx, W - 90, TOP, 90, H - TOP, '#7f1d1d'); rect(ctx, W - 50, TOP, 50, H - TOP, '#b91c1c');
    ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i++) {
      const y = TOP + 8 + i * 21, x = wrap(-t * (1 + (i % 3)) + i * 61, W + 60) - 30;
      rect(ctx, x, y, 24, 1, '#3f0d14');
    }
  }
  for (const s of stars) rect(ctx, s.x, s.y, s.z === 3 ? 2 : 1, 1, s.z === 3 ? '#ffffff' : s.z === 2 ? '#8b8bb0' : '#3a3a5a');
}

function drawRock(x, y, w, h, col) {
  rect(ctx, x + 2, y, w - 4, h, col);
  rect(ctx, x, y + 2, w, h - 4, col);
  rect(ctx, x + 2, y + 2, 3, 2, shade(col, 0.25));
  rect(ctx, x + w - 5, y + h - 4, 3, 2, shade(col, -0.35));
  if (w > 10) rect(ctx, x + 6, y + 5, 2, 2, shade(col, -0.3));
}

function drawEnemy(e) {
  const fl = e.flash > 0;
  const spr = (rows, pal, flip = false) => sprite(ctx, rows, fl ? S.white(pal) : pal, e.x, e.y, flip);
  switch (e.type) {
    case 'drone': spr(S.DRONE, S.DRONE_PAL); break;
    case 'shooter': spr(S.SHOOTER, S.SHOOTER_PAL); break;
    case 'zig': spr(S.ZIG, S.ZIG_PAL); break;
    case 'kami': spr(S.KAMI, S.KAMI_PAL, e.vx > 0); break;
    case 'turret': {
      const c = fl ? '#ffffff' : '#9ca3af';
      rect(ctx, e.x + 2, e.y, 10, 12, c);
      rect(ctx, e.x, e.y + 3, 14, 6, shade(c, -0.25));
      rect(ctx, e.x + 5, e.y + 4, 4, 4, '#ff4d6d');
      const p = core(), a = Math.atan2(p.y - (e.y + 6), p.x - (e.x + 7));
      for (let k = 4; k < 10; k++) rect(ctx, e.x + 7 + Math.cos(a) * k, e.y + 6 + Math.sin(a) * k, 2, 2, '#d1d5db');
      break;
    }
    case 'mine': {
      const c = fl ? '#ffffff' : '#6b7280';
      rect(ctx, e.x + 1, e.y + 1, 6, 6, c);
      rect(ctx, e.x + 3, e.y - 1, 2, 10, c); rect(ctx, e.x - 1, e.y + 3, 10, 2, c);
      const blink = e.armed ? (t >> 1) % 2 : (t >> 4) % 2;
      rect(ctx, e.x + 3, e.y + 3, 2, 2, blink ? '#ff4d6d' : '#7f1d1d');
      break;
    }
    default: drawRock(e.x, e.y, e.w, e.h, fl ? '#ffffff' : e.type === 'rock' ? '#78716c' : '#a8a29e');
  }
}

function drawBoss() {
  const b = boss;
  if (!b || b.dead > 100) return;
  let x = Math.round(b.x);
  const y = Math.round(b.y);
  if (b.dead) x += (t % 4 < 2 ? 1 : -1);
  const fl = b.flash > 0;
  const c = (col) => (fl ? '#ffffff' : col);
  const T = b.t;
  if (b.kind === 'miner') {
    rect(ctx, x + 12, y + 4, 34, 26, c('#a16207'));
    rect(ctx, x + 16, y, 26, 34, c('#ca8a04'));
    for (let k = 0; k < 6; k++) rect(ctx, x + 12 - k * 2, y + 9 + k, 2, 16 - k * 2, c(k % 2 ? '#d1d5db' : '#9ca3af')); // broca
    rect(ctx, x + 24, y + 10, 10, 6, c('#0b1630'));
    rect(ctx, x + 26, y + 12, 3, 2, '#7cfff0');
    rect(ctx, x + 42, y + 6, 4, 6, c('#ff9f1c')); rect(ctx, x + 42, y + 22, 4, 6, c('#ff9f1c'));
    rect(ctx, x + 18, y + 26, 20, 2, c('#713f12'));
  } else if (b.kind === 'medusa') {
    for (let k = 0; k < 5; k++) { // tentáculos
      for (let s = 0; s < 8; s++) {
        rect(ctx, x + 28 + s * 3, y + 6 + k * 7 + Math.sin(T / 10 + k + s * 0.6) * 3, 3, 2, c('#7e22ce'));
      }
    }
    rect(ctx, x + 6, y + 4, 28, 32, c('#a855f7'));
    rect(ctx, x + 2, y + 10, 36, 20, c('#a855f7'));
    rect(ctx, x + 8, y + 6, 6, 4, c('#d8b4fe'));
    const p = core(), ea = Math.atan2(p.y - (y + 20), p.x - (x + 20));
    rect(ctx, x + 12, y + 14, 14, 12, '#f5f3ff');
    rect(ctx, x + 17 + Math.cos(ea) * 3, y + 18 + Math.sin(ea) * 3, 4, 4, '#ff4d6d');
  } else if (b.kind === 'fortress') {
    rect(ctx, x, y, 44, 46, c('#4b5563'));
    rect(ctx, x + 2, y + 2, 40, 2, c('#9ca3af'));
    for (let k = 0; k < 4; k++) rect(ctx, x + 4, y + 6 + k * 10, 36, 1, c('#374151'));
    rect(ctx, x - 4, y + 4, 8, 6, c('#9ca3af')); rect(ctx, x - 4, y + 36, 8, 6, c('#9ca3af'));
    const pulse = (T >> 3) % 2;
    rect(ctx, x + 14, y + 15, 16, 16, '#1f2937');
    rect(ctx, x + 17, y + 18, 10, 10, pulse ? '#ff4d6d' : '#b91c1c');
  } else {
    const rage = b.hp < b.max / 2;
    rect(ctx, x + 10, y + 6, 48, 32, c('#334155'));
    rect(ctx, x, y + 14, 58, 16, c('#475569'));
    rect(ctx, x + 20, y, 30, 44, c('#334155'));
    for (let k = 0; k < 5; k++) rect(ctx, x + 24 + k * 5, y + 3, 2, 2, (T >> 3) % 5 === k ? '#ffd23f' : '#1e293b');
    rect(ctx, x + 2, y + 18, 6, 8, c('#94a3b8'));
    const glow = rage ? ((T >> 2) % 2 ? '#ff4d6d' : '#ffd23f') : '#7cfff0';
    rect(ctx, x + 28, y + 16, 14, 12, '#0f172a');
    rect(ctx, x + 31, y + 19, 8, 6, glow);
    rect(ctx, x + 54, y + 10, 4, 6, c('#ff9f1c')); rect(ctx, x + 54, y + 28, 4, 6, c('#ff9f1c'));
  }
}

function drawPlayer() {
  const p = player;
  if (mode === 'dead' || mode === 'over') return;
  if (p.inv > 0 && (p.inv >> 2) % 2 && mode === 'play') return;
  const flame = ['#ff9f1c', '#ffd23f', '#ff4d6d'][(t >> 1) % 3];
  sprite(ctx, S.SHIP, { ...S.SHIP_PAL, o: flame }, p.x, p.y);
  if ((t >> 1) % 2) rect(ctx, p.x - 2, p.y + 3, 2, 1, flame);
}

const ITEM_COL = { P: '#ff9f1c', S: '#4ade80', B: '#ff4d6d' };

function drawHud() {
  rect(ctx, 0, 0, W, TOP, '#000000cc');
  text(ctx, 'escudo', 3, 3, '#9ca3af');
  for (let i = 0; i < 3; i++) rect(ctx, 30 + i * 6, 3, 5, 5, i < player.hp ? '#4ade80' : '#333344');
  text(ctx, `naves ${lives}`, 52, 3, '#ffffff');
  text(ctx, 'bomba', 88, 3, '#9ca3af');
  for (let i = 0; i < player.bombs; i++) rect(ctx, 110 + i * 6, 3, 5, 5, '#ff4d6d');
  text(ctx, `arma ${player.power}`, 132, 3, '#ff9f1c');
  text(ctx, `setor ${lvl + 1} - ${L.name}`, 214, 3, L.accent, 1, 'center');
  text(ctx, String(score), W - 3, 3, '#ffffff', 1, 'right');
  if (boss && !boss.dead && !boss.entering) {
    text(ctx, boss.name, W / 2, TOP + 3, '#ff4d6d', 1, 'center');
    box(ctx, W / 2 - 50, TOP + 10, 100, 5, '#000000', '#ff4d6d');
    rect(ctx, W / 2 - 49, TOP + 11, Math.ceil((98 * boss.hp) / boss.max), 3, '#ff4d6d');
  }
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1));

  if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'STAR DEFENDER', colors: RAINBOW,
      levels: SECTORS.map((s) => ({ name: s.name, desc: s.desc, accent: s.accent, swatch: s.swatch })),
      sel, progress, t, player: session.label,
    });
  } else {
    drawBackground();
    for (const it of items) {
      box(ctx, it.x, it.y, 9, 7, ITEM_COL[it.kind], '#ffffff');
      text(ctx, it.kind, it.x + 3, it.y + 1, '#000000');
    }
    for (const e of enemies) drawEnemy(e);
    drawBoss();
    for (const s of shots) rect(ctx, s.x, s.y, s.w, s.h, '#7cfff0');
    drawPlayer();
    for (const b of bullets) {
      rect(ctx, b.x, b.y, 3, 3, '#ff4d6d');
      rect(ctx, b.x + 1, b.y + 1, 1, 1, '#ffffff');
    }
    for (const p of particles) rect(ctx, p.x, p.y, 2, 2, p.col);
    if (flash) { ctx.globalAlpha = flash / 25; rect(ctx, 0, 0, W, H, '#ffffff'); ctx.globalAlpha = 1; }
    drawHud();

    const a = L.accent;
    if (bossWarn && (bossWarn >> 4) % 2) {
      rect(ctx, 0, 70, W, 30, '#7f1d1dcc');
      stext(ctx, 'alerta!', W / 2, 74, '#ffffff', 2, 'center');
      text(ctx, `${BOSSES[L.boss].name} se aproximando`, W / 2, 90, '#ffd23f', 1, 'center');
    }
    if (mode === 'ready') {
      ctx.globalAlpha = 0.7; rect(ctx, 0, 45, W, 80, '#000000'); ctx.globalAlpha = 1;
      stext(ctx, `setor ${lvl + 1}`, W / 2, 55, a, 2, 'center');
      stext(ctx, L.name, W / 2, 71, '#ffffff', 3, 'center');
      text(ctx, L.desc, W / 2, 94, '#9ca3af', 1, 'center');
      if ((t >> 4) % 2) text(ctx, 'z ou espaco atira   x bomba', W / 2, 110, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [['fim de jogo', '#ff4d6d', 2], [`pontos ${score}`, '#ffffff'], ['enter tentar de novo', '#9ca3af'], ['esc escolher setor', '#6b7280']], '#ff4d6d', 60);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        ['setor limpo!', a, 2],
        [`inimigos ${kills}   bonus ${bonus}`, '#9ca3af'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        [`enter setor ${lvl + 2}   esc menu`, '#9ca3af'],
      ], a, 74);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['galaxia salva!', '#ffd23f', 2],
        ['a nave-mae foi destruida', '#ffffff'],
        [`pontos ${score}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', a],
        ['enter voltar', '#9ca3af'],
      ], '#ffd23f', 74);
    }
  }
  if (isMuted()) text(ctx, 'mudo', W - 4, H - 8, '#ff4d6d', 1, 'right');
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
  };
}

run(update, draw);
