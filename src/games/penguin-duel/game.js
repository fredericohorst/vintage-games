// Penguin Duel: artilharia por turnos. Dois pinguins-imperadores arremessam peixes um no outro.
import { createScreen, rect, box, text, stext, sprite, shade } from '../../engine/render.js';
import { input } from '../../engine/input.js';
import { run } from '../../engine/loop.js';
import { sfx, playMusic, stopMusic, isMuted } from '../../engine/audio.js';
import { dialog, pauseDialog, drawLevelSelect, navigate, wavyTitle, PAUSE_ITEMS } from '../../engine/ui.js';
import { createProfileFlow } from '../../engine/profiles.js';
import { SCENES, AMMO, SONGS, WEATHER, NO_WEATHER } from './levels.js';
import { createTerrain, drawSky, drawFront } from './terrain.js';

const ID = 'penguin-duel';
const { ctx, w: W, h: H } = createScreen();
const TOP = 11; // altura da HUD
const VMAX = 7.2; // velocidade com forca 100
const WIND_K = 0.0018; // aceleracao por ponto de vento
const ROUNDS = 2; // rodadas para vencer (melhor de 3)
const COLORS = ['#ffffff', '#9ad8ff', '#ffd23f', '#ff9f1c', '#4dabf7', '#e5e7eb'];
const CPU_COLOR = '#9ca3af';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (a, b) => a + Math.random() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4;

// ---------- Estado ----------
let mode = 'modes'; // modes | profile | select | ready | play | pause | round | win | over | victory
let vsCpu = true, modeSel = 0, stage = 1;
let s1 = null, s2 = null, prog1 = null, prog2 = null;
let sel = 0, lvl = 0, S = SCENES[0];
let terrain, peng = [], turn = 0, phase = 'aim', phaseT = 0, wind = 0, bob = 0;
let wins = [0, 0], round = 1, throws = [0, 0], roundWinner = 0, banner = 0;
let projs = [], particles = [], debris = [], traces = [[], []], popups = [];
let matchWinner = 0, matchScore = 0, newBest = false, unlockedNew = false;
let cpu = { plan: null, wait: 0, hold: 0, shots: 0 };
let weatherSel = 0, Wx = NO_WEATHER, drops = [], lightning = 0;
let t = 0, modeT = 0, shake = 0, pauseSel = 0, holdT = 0;

const setMode = (m) => { mode = m; modeT = 0; };

// ---------- Pinguim ----------
const PENG = [
  '...KKK...',
  '..KKKKK..',
  '..KKKWKK.',
  '..KKKKKOO',
  '..YKKKK..',
  '.KYWWWKK.',
  '.KWWWWWK.',
  'KKWWWWWK.',
  'KKWWWWWK.',
  '.KWWWWWK.',
  '.KWWWWWK.',
  '..WWWWW..',
  '..OO.OO..',
];
// Deitado (atingido): gira o desenho 90 graus
const PENG_DOWN = PENG[0].split('').map((_, c) => PENG.map((row) => row[c]).reverse().join(''));
const PENG_PAL = { K: '#1a1d2e', W: '#f5f5f0', Y: '#ffc531', O: '#ff8c1a' };

const nameOf = (i) => (i === 0 ? s1.profile.name : vsCpu ? 'CPU' : s2.profile.name);
const colorOf = (i) => (i === 0 ? s1.profile.color : vsCpu ? CPU_COLOR : s2.profile.color);
const isCpu = (i) => vsCpu && i === 1;

function makePenguin(side, x, prev) {
  return {
    side, x, y: terrain.surface(x), vy: 0, dir: side === 0 ? 1 : -1,
    angle: prev?.angle ?? 45, force: prev?.force ?? 60, field: 0, ammo: 0, local: 1,
    hit: false, out: false, throwT: 0,
  };
}
const ammoList = (p) => ['sardinha', 'atum', ...(p.local > 0 ? [S.local] : [])];
const hand = (p) => ({ x: p.x + p.dir * 4, y: p.y - 9 + bob });
const inBox = (p, x, y) => Math.abs(x - p.x) <= 4 && y >= p.y - 12 + bob && y <= p.y + bob;
const grounded = (p) => [-2, -1, 0, 1, 2].some((k) => terrain.at(p.x + k, p.y));

// ---------- Partida ----------
function startMatch(i) {
  lvl = i; S = SCENES[i];
  Wx = S.wind ? WEATHER[weatherSel] : NO_WEATHER;
  drops = [];
  wins = [0, 0]; round = 1; throws = [0, 0]; turn = 0;
  peng = [];
  newRound();
  stopMusic();
  setMode('ready');
}

function newRound() {
  terrain = createTerrain(S.id);
  const prev = peng;
  peng = [makePenguin(0, terrain.spots[0], prev[0]), makePenguin(1, terrain.spots[1], prev[1])];
  rollWind();
  projs = []; particles = []; debris = []; popups = []; traces = [[], []];
  cpu = { plan: null, wait: 0, hold: 0, shots: 0 };
  phase = 'aim'; phaseT = 0; banner = 90;
}

// Vento maximo do cenario ajustado pelo clima
function rollWind() {
  if (!S.wind) { wind = 0; return; }
  const max = Math.min(16, Math.max(Math.round(S.wind * Wx.wind), Wx.minWind || 1));
  wind = RI(-max, max);
}
const gravity = () => S.gravity * (Wx.grav || 1);

// Escolha de clima (a Lua pula essa tela)
function chooseWeather(i) {
  sel = i;
  if (!SCENES[i].wind) startMatch(i);
  else setMode('weather');
}

function burst(x, y, cols, n, speed = 2, up = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = Math.random() * speed;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, life: 18 + Math.random() * 24, col: cols[i % cols.length] });
  }
}

function throwFrom(p) {
  const key = ammoList(p)[p.ammo], A = AMMO[key];
  let force = p.force;
  if (A.jitter) force *= 1 + (Math.random() * 2 - 1) * A.jitter;
  const v = (force / 100) * VMAX, a = (p.angle * Math.PI) / 180, h = hand(p);
  const pr = { key, x: h.x, y: h.y, vx: Math.cos(a) * v * p.dir, vy: -Math.sin(a) * v, side: p.side, age: 0, bounced: false, child: false };
  if (A.poof && Math.random() < A.poof) pr.poofAt = RI(22, 45);
  projs.push(pr);
  if (A.local) { p.local--; p.ammo = 0; }
  p.throwT = 16;
  throws[p.side]++;
  traces[p.side] = [];
  phase = 'fly'; phaseT = 0;
  sfx('toss');
}

// Sorteio da arma local: de "pff" a explosao enorme
function rollLocal() {
  const q = Math.random();
  if (q < 0.3) return { r: 3, label: 'pff...' };
  if (q < 0.7) return { r: RI(8, 13), label: '' };
  return { r: RI(19, 26), label: 'bum!!' };
}

function explode(pr) {
  pr.dead = true;
  const A = AMMO[pr.key];
  let r = A.radius, label = '';
  if (A.local) {
    const roll = rollLocal();
    r = Math.max(3, Math.round(roll.r * (pr.child ? 0.6 : 1)));
    label = roll.label;
  }
  blast(pr.x, pr.y, r, label, pr.key);
}

function blast(x, y, r, label, key) {
  terrain.carve(Math.round(x), Math.round(y - bob), r);
  for (const p of peng) if (!p.out && Math.hypot(p.x - x, p.y - 6 + bob - y) < r + 5) p.hit = true;
  const cols = key === 'estrela' ? ['#ffd23f', '#ffffff', '#ff9f1c'] : ['#ffffff', '#ffd23f', '#ff9f1c', '#9ca3af'];
  burst(x, y, cols, 8 + r * 2, 1 + r / 8);
  if (key === 'estrela') { burst(x, y, ['#ffd23f', '#fff3b0'], 24, 3.5); sfx('sparkle'); }
  shake = Math.min(14, Math.round(r / 2) + 2);
  sfx(r >= 18 ? 'bigboom' : r <= 4 ? 'pff' : 'boom');
  if (label) popups.push({ x, y: y - 10, s: label, life: 70, col: r <= 4 ? '#9ca3af' : '#ffd23f' });
  let loose = terrain.dropLoose();
  if (loose.length > 2500) { const k = Math.ceil(loose.length / 2500); loose = loose.filter((_, i) => i % k === 0); }
  for (const d of loose) debris.push({ x: d.x, y: d.y + bob, vx: R(-0.3, 0.3), vy: 0, life: R(40, 80), c: d.c });
}

function splash(x, y) {
  burst(x, y, ['#ffffff', '#9fd0f2', '#4dabf7'], 18, 1.6, 1.5);
  sfx('splash');
}

function updateProj(pr) {
  const A = AMMO[pr.key];
  pr.age++;
  if (pr.poofAt && pr.age === pr.poofAt) {
    pr.dead = true;
    burst(pr.x, pr.y, ['#ffffff', '#e3f2fd'], 14, 1.2);
    popups.push({ x: pr.x, y: pr.y - 8, s: 'desmanchou!', life: 70, col: '#9ca3af' });
    sfx('pff');
    return;
  }
  pr.vx += wind * WIND_K * A.wind;
  pr.vy += gravity() * (A.grav || 1);
  if (A.split && !pr.child && pr.vy >= 0 && pr.age > 5) {
    pr.dead = true;
    for (const dvx of [-0.9, 0, 0.9]) projs.push({ ...pr, vx: pr.vx + dvx, child: true, dead: false });
    burst(pr.x, pr.y, ['#e8b04b', '#c98a2b'], 8, 1);
    sfx('split');
    return;
  }
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(pr.vx), Math.abs(pr.vy))));
  for (let k = 0; k < n; k++) {
    pr.x += pr.vx / n; pr.y += pr.vy / n;
    if (pr.x < -40 || pr.x > W + 40 || pr.y >= H) { pr.dead = true; return; }
    if (pr.y < 0) continue;
    if (terrain.water && pr.y >= terrain.water && !terrain.at(pr.x, pr.y - bob)) { pr.dead = true; splash(pr.x, terrain.water); return; }
    for (const p of peng) {
      if (!p.out && (p.side !== pr.side || pr.age > 20) && inBox(p, pr.x, pr.y)) { explode(pr); return; }
    }
    if (terrain.at(pr.x, pr.y - bob)) {
      if (A.bounce && !pr.bounced) { // coco quica uma vez
        pr.bounced = true;
        pr.x -= pr.vx / n; pr.y -= pr.vy / n;
        pr.vy = -Math.abs(pr.vy) * 0.55; pr.vx *= 0.7;
        sfx('thud');
        break;
      }
      explode(pr);
      return;
    }
  }
  if (pr.age % 2 === 0) traces[pr.side].push({ x: pr.x, y: pr.y });
}

// Trajetoria prevista (sem sorte) para o computador mirar
function simulate(p, angle, force, key, target) {
  const A = AMMO[key], v = (force / 100) * VMAX, a = (angle * Math.PI) / 180, h = hand(p);
  let x = h.x, y = h.y, vx = Math.cos(a) * v * p.dir, vy = -Math.sin(a) * v;
  for (let f = 0; f < 900; f++) {
    vx += wind * WIND_K * A.wind;
    vy += gravity() * (A.grav || 1);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vy))));
    for (let k = 0; k < n; k++) {
      x += vx / n; y += vy / n;
      if (x < -40 || x > W + 40 || y >= H) return { x, hit: false };
      if (y < 0) continue;
      if (terrain.water && y >= terrain.water && !terrain.at(x, y - bob)) return { x, hit: false };
      if (inBox(target, x, y)) return { x, hit: true };
      if (f > 20 && inBox(p, x, y)) return { x: p.x, hit: false };
      if (terrain.at(x, y - bob)) return { x, hit: false };
    }
  }
  return { x: -999, hit: false };
}

function planCpu(p, target) {
  const list = ammoList(p);
  let ammo = 0;
  if (p.local > 0 && Math.random() < 0.3) ammo = 2;
  else if (Math.random() < 0.4) ammo = 1;
  const key = list[ammo];
  let best = { d: Infinity, angle: 50, force: 60 };
  for (const angle of [30, 40, 50, 60, 70, 80]) {
    for (let force = 10; force <= 100; force += 2) {
      const r = simulate(p, angle, force, key, target);
      const d = r.hit ? -1 : Math.abs(r.x - target.x) + (Math.abs(r.x - p.x) < 16 ? 500 : 0);
      if (d < best.d) best = { d, angle, force };
    }
  }
  // Erra bastante no comeco e vai ajustando; nos cenarios finais erra menos
  const err = (4 + (SCENES.length - 1 - lvl) * 2) * 0.7 ** cpu.shots;
  return {
    ammo,
    angle: clamp(Math.round(best.angle + gauss() * err * 0.4), 5, 85),
    force: clamp(Math.round(best.force + gauss() * err), 5, 100),
  };
}

function updateCpu(p) {
  if (!cpu.plan) { cpu.plan = planCpu(p, peng[0]); cpu.wait = 30; cpu.hold = 0; }
  const pl = cpu.plan;
  if (cpu.wait > 0) { cpu.wait--; return; }
  if (p.ammo !== pl.ammo) { p.field = 2; p.ammo = pl.ammo; sfx('move'); cpu.wait = 14; return; }
  if (p.angle !== pl.angle) { p.field = 0; p.angle += Math.sign(pl.angle - p.angle); if (t % 3 === 0) sfx('move'); return; }
  if (p.force !== pl.force) { p.field = 1; p.force += Math.sign(pl.force - p.force); if (t % 3 === 0) sfx('move'); return; }
  if (++cpu.hold > 24) { throwFrom(p); cpu.plan = null; cpu.shots++; }
}

function updateHuman(p) {
  if (input.repeat('left')) { p.field = (p.field + 2) % 3; sfx('select'); }
  if (input.repeat('right')) { p.field = (p.field + 1) % 3; sfx('select'); }
  holdT = input.held('up') || input.held('down') ? holdT + 1 : 0;
  const d = (input.repeat('up', 12, 2) ? 1 : 0) - (input.repeat('down', 12, 2) ? 1 : 0);
  if (d) {
    const step = holdT > 60 ? 3 : 1;
    if (p.field === 0) p.angle = clamp(p.angle + d * step, 0, 90);
    else if (p.field === 1) p.force = clamp(p.force + d * step, 5, 100);
    else { const n = ammoList(p).length; p.ammo = (p.ammo + d + n) % n; }
    sfx('move');
  }
  if (input.confirm() || input.pressed('c')) throwFrom(p);
}

function updatePenguins() {
  for (const p of peng) {
    if (p.throwT > 0) p.throwT--;
    if (p.out) continue;
    if (grounded(p)) { p.vy = 0; continue; }
    p.vy = Math.min(4, p.vy + 0.2);
    for (let k = 0; k < Math.ceil(p.vy); k++) {
      p.y++;
      if (terrain.water && p.y >= terrain.water) { p.out = true; splash(p.x, terrain.water); break; }
      if (p.y >= H + 14) { p.out = true; sfx('hurt'); break; }
      if (grounded(p)) break;
    }
  }
}

function resolveTurn() {
  const lost = peng.map((p) => p.hit || p.out);
  if (!lost[0] && !lost[1]) {
    turn = 1 - turn;
    if (Wx.gusts) rollWind();
    phase = 'aim'; phaseT = 0;
    return;
  }
  // quem se acerta sozinho da o ponto para o outro
  roundWinner = lost[0] && lost[1] ? 1 - turn : lost[0] ? 1 : 0;
  wins[roundWinner]++;
  sfx(isCpu(roundWinner) ? 'hurt' : 'point');
  setMode('round');
}

function updatePlay() {
  if (input.pressed('back')) {
    pauseSel = 0; sfx('pause'); stopMusic(); setMode('pause');
    return;
  }
  phaseT++;
  if (banner > 0) banner--;
  updatePenguins();
  if (phase === 'aim') {
    if (banner > 40) return;
    const p = peng[turn];
    if (isCpu(turn)) updateCpu(p);
    else updateHuman(p);
  } else if (phase === 'fly') {
    for (const pr of [...projs]) if (!pr.dead) updateProj(pr);
    projs = projs.filter((pr) => !pr.dead);
    if (!projs.length) { phase = 'settle'; phaseT = 0; }
  } else if (phase === 'settle') {
    const falling = peng.some((p) => !p.out && !grounded(p));
    if (phaseT > 45 && !falling) resolveTurn();
  }
}

// ---------- Fim de partida e progresso ----------
function matchPoints(i) {
  return (matchWinner === i ? 1000 : 0) + wins[i] * 300 + Math.max(0, 600 - throws[i] * 50);
}

function record(prog, i, oppKey) {
  const pts = matchPoints(i);
  const best = pts > (prog.best[lvl] || 0);
  if (best) prog.best[lvl] = pts;
  prog.vs = { ...prog.vs };
  const r = { w: 0, l: 0, ...prog.vs[oppKey] };
  if (matchWinner === i) r.w++; else r.l++;
  prog.vs[oppKey] = r;
  if (matchWinner === i) {
    if (lvl + 2 > prog.unlocked) unlockedNew = true;
    prog.unlocked = Math.max(prog.unlocked, Math.min(SCENES.length, lvl + 2));
    if (lvl === SCENES.length - 1) prog.done = true;
  }
  return { pts, best };
}

function endMatch(w) {
  matchWinner = w; unlockedNew = false;
  if (vsCpu) {
    const r = record(prog1, 0, 'cpu');
    s1.set(prog1);
    matchScore = r.pts; newBest = r.best && w === 0;
  } else {
    const r1 = record(prog1, 0, s2.profile.id), r2 = record(prog2, 1, s1.profile.id);
    s1.set(prog1); s2.set(prog2);
    const r = w === 0 ? r1 : r2;
    matchScore = r.pts; newBest = r.best;
  }
  stopMusic();
  if (isCpu(w)) { sfx('over'); setMode('over'); }
  else { sfx('win'); setMode(lvl === SCENES.length - 1 ? 'victory' : 'win'); }
}

// Progresso mostrado na selecao: em dupla, o melhor dos dois
function shownProgress() {
  if (vsCpu) return prog1;
  const best = {};
  for (let i = 0; i < SCENES.length; i++) best[i] = Math.max(prog1.best[i] || 0, prog2.best[i] || 0);
  return { unlocked: Math.max(prog1.unlocked, prog2.unlocked), best, done: prog1.done || prog2.done };
}

function vsLine() {
  if (vsCpu) {
    const r = { w: 0, l: 0, ...prog1.vs?.cpu };
    return `${s1.profile.name} x cpu  ${r.w}-${r.l}`;
  }
  const r = { w: 0, l: 0, ...prog1.vs?.[s2.profile.id] };
  return `${s1.profile.name} x ${s2.profile.name}  ${r.w}-${r.l}`;
}

function toSelect() {
  stopMusic();
  sel = clamp(lvl + (mode === 'win' ? 1 : 0), 0, shownProgress().unlocked - 1);
  setMode('select');
}

function toPortal() {
  stopMusic();
  location.href = '../../portal/index.html';
}

function updatePause() {
  pauseSel = navigate(pauseSel, PAUSE_ITEMS.length);
  const resume = () => { sfx('confirm'); setMode('play'); playMusic(SONGS[S.song]); };
  if (input.pressed('back')) return resume();
  if (!input.confirm()) return;
  if (pauseSel === 0) resume();
  else if (pauseSel === 1) { sfx('confirm'); startMatch(lvl); }
  else if (pauseSel === 2) { sfx('back'); toSelect(); }
  else toPortal();
}

// ---------- Fluxo de jogadores ----------
const flow = createProfileFlow({
  gameId: ID, slots: 1, levels: SCENES.length, title: 'PENGUIN DUEL', colors: COLORS,
  onDone(s) {
    if (stage === 1) {
      s1 = s; prog1 = s.get();
      if (!vsCpu) {
        stage = 2;
        flow.reset({ prompt: 'jogador 2: quem vai jogar?', exclude: s.profile.id, memo: 'p2', back: 'voltar' });
        return;
      }
    } else { s2 = s; prog2 = s.get(); }
    sel = shownProgress().unlocked - 1;
    setMode('select');
  },
  onExit() {
    if (stage === 2) { stage = 1; flow.reset({ prompt: 'jogador 1: quem vai jogar?', back: 'voltar' }); }
    else setMode('modes');
  },
});

function startProfiles() {
  stage = 1;
  flow.reset({ prompt: vsCpu ? 'quem vai jogar?' : 'jogador 1: quem vai jogar?', back: 'voltar' });
  setMode('profile');
}

// ---------- Update ----------
function update() {
  t++; modeT++;
  if (shake > 0) shake--;
  bob = S.id === 'icebergs' && mode !== 'select' ? Math.round(Math.sin(t / 45) * 1.5) : 0;
  particles = particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.vx *= 0.97; return --p.life > 0; });
  debris = debris.filter((d) => { d.x += d.vx; d.y += d.vy; d.vy += 0.15; return --d.life > 0 && d.y < H; });
  popups = popups.filter((p) => { p.y -= 0.3; return --p.life > 0; });
  if (['ready', 'play', 'pause', 'round'].includes(mode)) updateWeather();

  switch (mode) {
    case 'modes':
      modeSel = navigate(modeSel, 2);
      if (input.confirm()) { sfx('confirm'); vsCpu = modeSel === 0; startProfiles(); }
      else if (input.pressed('back')) { sfx('back'); toPortal(); }
      break;
    case 'profile': flow.update(); break;
    case 'weather':
      weatherSel = navigate(weatherSel, WEATHER.length);
      if (input.confirm()) { sfx('confirm'); startMatch(sel); }
      else if (input.pressed('back')) { sfx('back'); setMode('select'); }
      break;
    case 'select':
      sel = navigate(sel, SCENES.length);
      if (input.confirm()) {
        if (sel < shownProgress().unlocked) { sfx('confirm'); chooseWeather(sel); } else sfx('locked');
      }
      if (input.pressed('back')) { sfx('back'); startProfiles(); }
      break;
    case 'ready':
      if (modeT >= 150 || (modeT > 20 && input.confirm())) { setMode('play'); banner = 90; playMusic(SONGS[S.song]); }
      else if (modeT > 20 && input.pressed('back')) { sfx('back'); toSelect(); }
      break;
    case 'play': updatePlay(); break;
    case 'pause': updatePause(); break;
    case 'round':
      updatePenguins();
      if (modeT > 150 || (modeT > 50 && input.confirm())) {
        if (wins[roundWinner] >= ROUNDS) endMatch(roundWinner);
        else { round++; turn = 1 - roundWinner; newRound(); setMode('play'); }
      }
      break;
    case 'over':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); startMatch(lvl); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'win':
      if (modeT > 40 && input.confirm()) { sfx('confirm'); chooseWeather(lvl + 1); }
      else if (modeT > 20 && input.pressed('back')) toSelect();
      break;
    case 'victory':
      if (modeT > 60 && (input.confirm() || input.pressed('back'))) toSelect();
      break;
  }
}

// ---------- Desenho ----------
function drawPenguin(p) {
  if (p.out) return;
  const x = Math.round(p.x), y = Math.round(p.y + bob), col = colorOf(p.side), moon = S.id === 'lua';
  if (p.hit) {
    sprite(ctx, PENG_DOWN, PENG_PAL, x - 6, y - 9, p.dir < 0);
    for (let k = 0; k < 3; k++) { // estrelinhas de tontura
      const a = t / 8 + (k * Math.PI * 2) / 3;
      rect(ctx, x + Math.cos(a) * 7, y - 12 + Math.sin(a) * 2, 2, 2, '#ffd23f');
    }
    return;
  }
  const sx = x - 4, sy = y - 13, flip = p.dir < 0, fx = (c) => (flip ? sx + 8 - c : sx + c);
  if (moon) rect(ctx, fx(-1), sy + 5, 2, 6, '#9ca3af'); // mochila do traje
  sprite(ctx, PENG, PENG_PAL, sx, sy, flip);
  // cachecol na cor do jogador
  for (let c = 2; c <= 6; c++) rect(ctx, fx(c), sy + 5, 1, 1, col);
  rect(ctx, fx(1), sy + 6, 1, 2, col);
  if (p.throwT > 0) { rect(ctx, fx(8), sy + 4, 1, 4, '#1a1d2e'); rect(ctx, fx(9), sy + 3, 1, 2, '#1a1d2e'); }
  if (moon) { // capacete
    ctx.globalAlpha = 0.75;
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      rect(ctx, sx + 4 + Math.round(Math.cos(a) * 6), sy + 3 + Math.round(Math.sin(a) * 5), 1, 1, '#cfe8ff');
    }
    ctx.globalAlpha = 1;
  }
}

function drawAmmo(key, x, y, dir, size = 1) {
  x = Math.round(x); y = Math.round(y);
  const f = (dx) => x + dx * dir;
  if (key === 'sardinha') {
    rect(ctx, x - 2, y - 1, 4, 2, '#c0c8d0'); rect(ctx, f(-3), y - 1, 1, 2, '#8a96a3'); rect(ctx, f(1), y - 1, 1, 1, '#1a1d2e');
  } else if (key === 'atum') {
    rect(ctx, x - 3, y - 1, 6, 3, '#2b4f81'); rect(ctx, x - 3, y + 1, 6, 1, '#9fb4c8');
    rect(ctx, f(-4), y - 2, 1, 5, '#22406a'); rect(ctx, f(2), y - 1, 1, 1, '#ffffff');
  } else if (key === 'neve') {
    rect(ctx, x - 1, y - 2, 3, 5, '#ffffff'); rect(ctx, x - 2, y - 1, 5, 3, '#ffffff'); rect(ctx, x + 1, y + 1, 1, 1, '#b8def7');
  } else if (key === 'cupuacu') {
    rect(ctx, x - 2, y - 2, 5, 4, '#8b5a2b'); rect(ctx, x - 3, y - 1, 7, 2, '#8b5a2b'); rect(ctx, x - 1, y - 1, 1, 1, '#a8743f'); rect(ctx, x + 1, y, 1, 1, '#6b4423');
  } else if (key === 'coco') {
    rect(ctx, x - 2, y - 2, 4, 4, '#6b4423'); rect(ctx, x - 1, y - 2, 2, 1, '#8d6e4a'); rect(ctx, x, y, 1, 1, '#3b2414');
  } else if (key === 'pastel') {
    rect(ctx, x - 3 * size, y - 1, 6 * size, 3, '#e8b04b'); rect(ctx, x - 3 * size, y - 2, 6 * size, 1, '#c98a2b');
  } else {
    const c = (t >> 2) % 2 ? '#ffd23f' : '#fff3b0';
    rect(ctx, x - 2, y, 5, 1, c); rect(ctx, x, y - 2, 1, 5, c); rect(ctx, x - 1, y - 1, 3, 3, c);
  }
}

function drawAim(p) {
  const a = (p.angle * Math.PI) / 180, h = hand(p), n = 3 + Math.round(p.force / 12);
  for (let k = 1; k <= n; k++) {
    if ((k + (t >> 2)) % 3 === 0) continue;
    rect(ctx, h.x + Math.cos(a) * k * 3 * p.dir, h.y - Math.sin(a) * k * 3, 1, 1, colorOf(p.side));
  }
  if ((t >> 4) % 2) text(ctx, 'v', p.x, p.y - 22 + bob, colorOf(p.side), 1, 'center');
}

function drawPanel(p) {
  const bw = 96, bh = 31, x = p.side === 0 ? 3 : W - bw - 3, y = TOP + 3, col = colorOf(p.side);
  ctx.globalAlpha = 0.85; rect(ctx, x, y, bw, bh, '#05050c'); ctx.globalAlpha = 1;
  box(ctx, x, y, bw, bh, null, col);
  const key = ammoList(p)[p.ammo];
  const rows = [['angulo', String(p.angle)], ['forca', String(p.force)], ['tiro', AMMO[key].name]];
  rows.forEach(([label, val], i) => {
    const yy = y + 4 + i * 8, active = p.field === i && phase === 'aim';
    text(ctx, (active ? '>' : ' ') + label, x + 3, yy, active ? '#ffffff' : '#6b7280');
    text(ctx, val, x + bw - 4, yy, active ? col : '#9ca3af', 1, 'right');
  });
  if (isCpu(p.side)) text(ctx, 'pensando', x + bw / 2, y + bh + 2, CPU_COLOR, 1, 'center');
}

function drawHud() {
  rect(ctx, 0, 0, W, TOP, '#000000cc');
  for (let i = 0; i < 2; i++) {
    const right = i === 1, x = right ? W - 3 : 3, col = colorOf(i);
    text(ctx, nameOf(i), x, 3, col, 1, right ? 'right' : 'left');
    const nx = right ? W - 3 - nameOf(i).length * 4 - 4 - ROUNDS * 7 : 3 + nameOf(i).length * 4 + 4;
    for (let k = 0; k < ROUNDS; k++) {
      const won = right ? k >= ROUNDS - wins[i] : k < wins[i];
      drawAmmo('sardinha', nx + 3 + k * 7, 5, 1);
      if (!won) { ctx.globalAlpha = 0.75; rect(ctx, nx + k * 7, 3, 6, 4, '#000000'); ctx.globalAlpha = 1; }
    }
  }
  // vento
  if (!S.wind) text(ctx, 'sem vento', W / 2, 3, '#9ca3af', 1, 'center');
  else {
    text(ctx, `vento ${Math.abs(wind)}`, W / 2 - 4, 3, '#9ca3af', 1, 'right');
    const len = Math.abs(wind) * 3, dir = Math.sign(wind), x0 = W / 2 + 2;
    if (!wind) text(ctx, '-', x0 + 4, 3, '#9ca3af');
    else {
      const sx = dir > 0 ? x0 : x0 + len;
      rect(ctx, Math.min(sx, sx + dir * len), 5, len, 1, '#ffffff');
      const tip = sx + dir * len;
      rect(ctx, tip - dir * 2, 4, 1, 3, '#ffffff'); rect(ctx, tip - dir, 5, 1, 1, '#ffffff');
    }
  }
}

function drawScene() {
  drawSky(ctx, S.id, t);
  terrain.draw(ctx, bob);
  if (terrain.antenna && (t >> 5) % 2) rect(ctx, terrain.antenna.x, terrain.antenna.y + bob, 1, 1, '#ff4d6d');
  // rastro do ultimo arremesso de cada um
  ctx.globalAlpha = 0.45;
  if (!Wx.noTrace) for (let i = 0; i < 2; i++) for (let k = 0; k < traces[i].length; k += 2) rect(ctx, traces[i][k].x, traces[i][k].y, 1, 1, colorOf(i));
  ctx.globalAlpha = 1;
  for (const p of peng) drawPenguin(p);
  for (const pr of projs) drawAmmo(pr.key, pr.x, pr.y, pr.vx >= 0 ? 1 : -1, pr.child ? 0.6 : 1);
  for (const pr of projs) if (pr.y < TOP) text(ctx, '^', pr.x, TOP + 2, '#ffffff', 1, 'center');
  drawFront(ctx, terrain, t);
  drawWeather();
  for (const d of debris) rect(ctx, d.x, d.y, 1, 1, d.c);
  for (const p of particles) rect(ctx, p.x, p.y, 1, 1, p.col);
  for (const p of popups) stext(ctx, p.s, p.x, p.y, p.col, 1, 'center');
}

// ---------- Clima ----------
function updateWeather() {
  if (Wx.id === 'chuva' || Wx.id === 'inverno') {
    const rain = Wx.id === 'chuva', want = rain ? 110 : 70;
    while (drops.length < want) drops.push({ x: R(-20, W + 20), y: drops.length < want / 2 && !drops.started ? R(0, H) : R(-20, 0), s: R(0.6, 1.4) });
    drops.started = true;
    for (const d of drops) {
      d.x += wind * (rain ? 0.25 : 0.35) * d.s + (rain ? 0 : Math.sin((t + d.s * 99) / 20) * 0.3);
      d.y += rain ? 4.5 * d.s : 0.8 * d.s;
      if (d.y > H || d.x < -30 || d.x > W + 30) { d.y = R(-20, 0); d.x = R(-20, W + 20); }
    }
    if (rain) {
      if (lightning > 0) lightning--;
      else if (Math.random() < 0.002) { lightning = 14; sfx('thunder'); }
    }
  }
}

function drawWeather() {
  if (Wx.tint) { ctx.globalAlpha = Wx.alpha * (Wx.id === 'sol' ? 1 + Math.sin(t / 40) * 0.3 : 1); rect(ctx, 0, 0, W, H, Wx.tint); ctx.globalAlpha = 1; }
  if (Wx.id === 'chuva') {
    const slant = Math.round(wind * 0.25);
    for (const d of drops) { rect(ctx, d.x, d.y, 1, 3, '#9fc5e8'); if (slant) rect(ctx, d.x - slant, d.y - 2, 1, 2, '#9fc5e8'); }
    if (lightning > 8 || lightning === 4) { ctx.globalAlpha = 0.5; rect(ctx, 0, 0, W, H, '#ffffff'); ctx.globalAlpha = 1; }
  } else if (Wx.id === 'inverno') {
    for (const d of drops) rect(ctx, d.x, d.y, d.s > 1.1 ? 2 : 1, d.s > 1.1 ? 2 : 1, '#ffffff');
  } else if (Wx.id === 'sol') {
    for (let k = 0; k < 4; k++) { // brilho do sol
      ctx.globalAlpha = 0.06;
      rect(ctx, 0, 0, 60 + k * 30, 30 + k * 15, '#fff3b0');
    }
    ctx.globalAlpha = 1;
  }
}

function drawWeatherPick() {
  rect(ctx, 0, 0, W, H, '#0a0a1f');
  wavyTitle(ctx, 'PENGUIN DUEL', 10, COLORS, t);
  text(ctx, `${SCENES[sel].name}: escolha o clima`, W / 2, 32, SCENES[sel].accent, 1, 'center');
  WEATHER.forEach((w, i) => {
    const y = 46 + i * 34, active = i === weatherSel;
    box(ctx, 60, y, 200, 28, active ? '#1a1a3a' : '#10101f', active ? ((t >> 3) % 2 ? w.col : shade(w.col, 0.4)) : '#25254a');
    if (active) text(ctx, '>', 52, y + 11, w.col);
    // icone
    const ix = 70, iy = y + 6;
    if (w.id === 'sol') {
      rect(ctx, ix + 3, iy + 3, 10, 10, '#ffd23f');
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + t / 40; rect(ctx, ix + 7.5 + Math.cos(a) * 8, iy + 7.5 + Math.sin(a) * 8, 1, 1, '#ffd23f'); }
    } else if (w.id === 'inverno') {
      rect(ctx, ix + 1, iy + 4, 14, 5, '#cfe8ff'); rect(ctx, ix + 4, iy + 2, 8, 3, '#cfe8ff');
      for (let k = 0; k < 4; k++) rect(ctx, ix + ((k * 5 + t / 4) % 16), iy + 11 + (k % 2) * 3, 1, 1, '#ffffff');
    } else {
      rect(ctx, ix + 1, iy + 3, 14, 5, '#6b7280'); rect(ctx, ix + 4, iy + 1, 8, 3, '#6b7280');
      for (let k = 0; k < 5; k++) rect(ctx, ix + 1 + k * 3, iy + 9 + ((t >> 1) + k * 3) % 7, 1, 2, '#4dabf7');
    }
    stext(ctx, w.name, 92, y + 6, '#ffffff', 1);
    text(ctx, w.desc, 92, y + 16, '#9ca3af');
  });
  text(ctx, 'enter jogar   esc voltar', W / 2, H - 8, '#6b7280', 1, 'center');
}

function drawModes() {
  rect(ctx, 0, 0, W, H, '#0a0a1f');
  ctx.globalAlpha = 0.07;
  for (let i = 0; i < 24; i++) {
    const x = (i * 41) % W, y = ((t * 0.15 * (1 + (i % 3)) + i * 53) % (H + 16)) - 16;
    rect(ctx, x, y, 6, 6, COLORS[i % COLORS.length]);
  }
  ctx.globalAlpha = 1;
  wavyTitle(ctx, 'PENGUIN DUEL', 10, COLORS, t);
  text(ctx, 'escolha o modo', W / 2, 32, '#9ca3af', 1, 'center');
  const items = [['contra o computador', '1 jogador'], ['2 jogadores', 'revezando no mesmo teclado']];
  items.forEach(([a, b], i) => {
    const y = 50 + i * 30, active = i === modeSel, col = i ? '#ffd23f' : '#9ad8ff';
    box(ctx, 70, y, 180, 24, active ? '#1a1a3a' : '#10101f', active ? ((t >> 3) % 2 ? col : shade(col, 0.4)) : '#25254a');
    if (active) text(ctx, '>', 62, y + 10, col);
    stext(ctx, a, 80, y + 5, '#ffffff', 1);
    text(ctx, b, 80, y + 14, '#9ca3af');
  });
  // dois pinguins se encarando
  const jump = Math.round(Math.abs(Math.sin(t / 15)) * 3);
  sprite(ctx, PENG, PENG_PAL, 96, 132 - jump);
  sprite(ctx, PENG, PENG_PAL, 215, 132 - (jump ? 0 : 2), true);
  rect(ctx, 80, 145, 160, 3, '#e3f2fd');
  const fx = 110 + ((t * 1.5) % 100), fy = 128 - Math.sin(((fx - 110) / 100) * Math.PI) * 20;
  drawAmmo('sardinha', fx, fy, 1);
  text(ctx, 'enter escolher   esc portal   m som   f tela cheia', W / 2, H - 8, '#6b7280', 1, 'center');
}

function draw() {
  ctx.save();
  if (shake) ctx.translate(Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1));

  if (mode === 'modes') drawModes();
  else if (mode === 'weather') drawWeatherPick();
  else if (mode === 'profile') flow.draw(ctx, t);
  else if (mode === 'select') {
    drawLevelSelect(ctx, {
      title: 'PENGUIN DUEL', colors: COLORS,
      levels: SCENES.map((s) => ({ name: s.name, desc: s.desc, accent: s.accent, swatch: s.swatch })),
      sel, progress: shownProgress(), t, player: vsLine(),
    });
  } else {
    drawScene();
    drawHud();
    const a = S.accent;
    if (mode === 'play' && phase === 'aim' && banner <= 40) {
      drawAim(peng[turn]);
      drawPanel(peng[turn]);
    }
    if (mode === 'play' && banner > 0) {
      ctx.globalAlpha = 0.6; rect(ctx, 0, 62, W, 30, '#000000'); ctx.globalAlpha = 1;
      stext(ctx, `rodada ${round}`, W / 2, 66, a, 2, 'center');
      text(ctx, `vez de ${nameOf(turn)}`, W / 2, 82, colorOf(turn), 1, 'center');
    }
    if (mode === 'ready') {
      ctx.globalAlpha = 0.75; rect(ctx, 0, 40, W, 92, '#000000'); ctx.globalAlpha = 1;
      stext(ctx, `cenario ${lvl + 1}`, W / 2, 46, a, 2, 'center');
      stext(ctx, S.name, W / 2, 61, '#ffffff', 3, 'center');
      text(ctx, S.desc, W / 2, 82, '#9ca3af', 1, 'center');
      text(ctx, `${Wx.name}   melhor de 3   arma local: ${AMMO[S.local].name}`, W / 2, 92, '#ffffff', 1, 'center');
      text(ctx, 'esq/dir escolhe   cima/baixo ajusta', W / 2, 106, a, 1, 'center');
      if ((t >> 4) % 2) text(ctx, 'z, espaco ou enter arremessa', W / 2, 116, a, 1, 'center');
    } else if (mode === 'pause') {
      pauseDialog(ctx, pauseSel, a);
    } else if (mode === 'round' && modeT > 30) {
      const done = wins[roundWinner] >= ROUNDS;
      dialog(ctx, [
        [`${nameOf(roundWinner)} venceu a rodada`, colorOf(roundWinner)],
        [`${wins[0]} x ${wins[1]}`, '#ffffff', 3],
        [done ? 'fim da partida!' : 'enter proxima rodada', '#9ca3af'],
      ], colorOf(roundWinner), 50, 200);
    } else if (mode === 'over' && modeT > 20) {
      dialog(ctx, [
        ['o computador venceu', '#ff4d6d', 2],
        [`placar ${wins[0]} x ${wins[1]}   pontos ${matchScore}`, '#ffffff'],
        [vsLine(), '#9ca3af'],
        ['enter revanche   esc cenarios', '#6b7280'],
      ], '#ff4d6d', 60, 220);
    } else if (mode === 'win' && modeT > 20) {
      dialog(ctx, [
        [`${nameOf(matchWinner)} venceu!`, colorOf(matchWinner), 2],
        [`placar ${wins[0]} x ${wins[1]}   pontos ${matchScore}`, '#ffffff'],
        [newBest ? 'novo recorde!' : unlockedNew ? 'novo cenario liberado!' : '', '#ffd23f'],
        [vsLine(), '#9ca3af'],
        ['enter proximo cenario   esc menu', '#6b7280'],
      ], a, 72, 220);
    } else if (mode === 'victory' && modeT > 20) {
      dialog(ctx, [
        ['campeao!', '#ffd23f', 2],
        [`${nameOf(matchWinner)} venceu ate na lua`, colorOf(matchWinner)],
        [`pontos ${matchScore}`, '#ffffff'],
        [newBest ? 'novo recorde!' : '', '#ffd23f'],
        ['enter voltar', '#9ca3af'],
      ], '#ffd23f', 72, 220);
    }
  }
  if (isMuted()) text(ctx, 'mudo', W / 2, ['modes', 'profile', 'select', 'weather'].includes(mode) ? H - 16 : TOP + 3, '#ff4d6d', 1, 'center');
  ctx.restore();
}

// Depuracao: abra com ?debug
if (location.search.includes('debug')) {
  window.pd = {
    get state() { return { mode, phase, lvl, turn, wind, wins, round, throws, peng, projs: projs.length }; },
    get terrain() { return terrain; },
    start: startMatch,
    aim(angle, force, ammo = 0) { const p = peng[turn]; Object.assign(p, { angle, force, ammo }); throwFrom(p); },
    plan: () => planCpu(peng[turn], peng[1 - turn]),
    setWind(v) { wind = v; },
  };
}

run(update, draw);
