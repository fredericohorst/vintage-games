// Sons chiptune gerados na hora com Web Audio (nenhum arquivo de áudio).
import { save } from './save.js';
import { isCapturingText } from './input.js';

let ac = null, master, musicBus, sfxBus;
let muted = save.settings().muted;

function ensure() {
  if (!ac) {
    try {
      ac = new AudioContext();
    } catch {
      return null;
    }
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ac.destination);
    musicBus = ac.createGain();
    musicBus.gain.value = 0.35;
    musicBus.connect(master);
    sfxBus = ac.createGain();
    sfxBus.gain.value = 0.6;
    sfxBus.connect(master);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

addEventListener('keydown', (e) => {
  ensure();
  if (e.code === 'KeyM' && !e.repeat && !isCapturingText()) toggleMute();
}, true);
addEventListener('pointerdown', ensure, true);

export function isMuted() { return muted; }

export function toggleMute() {
  muted = !muted;
  save.setSettings({ muted });
  if (master) master.gain.value = muted ? 0 : 0.5;
}

function tone(freq, dur, { type = 'square', vol = 0.25, slide = 0, at = 0, bus } = {}) {
  if (!ensure()) return;
  const t = Math.max(at, ac.currentTime);
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus || sfxBus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.2, at = 0, bus } = {}) {
  if (!ensure()) return;
  const t = Math.max(at, ac.currentTime);
  const len = Math.ceil(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  const g = ac.createGain();
  src.buffer = buf;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(g).connect(bus || sfxBus);
  src.start(t);
}

function arp(freqs, step, opts = {}) {
  if (!ensure()) return;
  freqs.forEach((f, i) => tone(f, step * 1.6, { ...opts, at: ac.currentTime + i * step }));
}

const SFX = {
  move: () => tone(200, 0.03, { vol: 0.12 }),
  rotate: () => tone(420, 0.05, { vol: 0.12, slide: 640 }),
  land: () => { noise(0.05, { vol: 0.15 }); tone(110, 0.07, { type: 'triangle', vol: 0.3 }); },
  hard: () => { noise(0.08, { vol: 0.2 }); tone(320, 0.12, { vol: 0.18, slide: 60 }); },
  line: () => arp([523, 659, 784], 0.05, { vol: 0.18 }),
  quad: () => arp([523, 659, 784, 1047, 1319, 1568], 0.045, { vol: 0.2 }),
  rise: () => tone(90, 0.25, { type: 'sawtooth', vol: 0.15, slide: 140 }),
  select: () => tone(660, 0.035, { vol: 0.12 }),
  confirm: () => arp([660, 990], 0.06, { vol: 0.16 }),
  back: () => tone(330, 0.08, { vol: 0.14, slide: 200 }),
  locked: () => tone(140, 0.15, { type: 'sawtooth', vol: 0.12 }),
  pause: () => arp([880, 440], 0.06, { vol: 0.14 }),
  tick: () => tone(880, 0.06, { vol: 0.14 }),
  go: () => tone(1320, 0.18, { vol: 0.16 }),
  win: () => arp([523, 659, 784, 659, 784, 1047], 0.09, { vol: 0.18 }),
  over: () => arp([392, 330, 262, 196], 0.16, { type: 'triangle', vol: 0.3 }),
  // plataforma
  jump: () => tone(300, 0.12, { vol: 0.12, slide: 600 }),
  stomp: () => { noise(0.05, { vol: 0.15 }); tone(260, 0.1, { vol: 0.15, slide: 90 }); },
  gem: () => arp([1047, 1568], 0.04, { vol: 0.12 }),
  heart: () => arp([659, 880, 1175], 0.05, { vol: 0.14 }),
  hurt: () => tone(330, 0.2, { type: 'sawtooth', vol: 0.14, slide: 110 }),
  spring: () => tone(180, 0.25, { vol: 0.14, slide: 900 }),
  checkpoint: () => arp([523, 784, 1047], 0.07, { vol: 0.16 }),
  crumble: () => noise(0.18, { vol: 0.12 }),
  slam: () => { noise(0.25, { vol: 0.25 }); tone(80, 0.3, { type: 'triangle', vol: 0.35, slide: 40 }); },
  bossHit: () => { noise(0.1, { vol: 0.2 }); tone(200, 0.2, { vol: 0.18, slide: 70 }); },
  bossDie: () => { noise(0.8, { vol: 0.25 }); arp([392, 330, 262, 196, 131], 0.12, { vol: 0.15 }); },
  die: () => arp([494, 392, 330, 262, 196, 147], 0.09, { type: 'triangle', vol: 0.3 }),
  // nave
  shoot: () => tone(880, 0.04, { vol: 0.04, slide: 600 }),
  hit: () => tone(220, 0.03, { vol: 0.07 }),
  boom: () => { noise(0.15, { vol: 0.14 }); tone(150, 0.12, { type: 'triangle', vol: 0.2, slide: 50 }); },
  bigboom: () => { noise(0.7, { vol: 0.3 }); tone(100, 0.6, { type: 'triangle', vol: 0.35, slide: 30 }); },
  bomb: () => { noise(0.5, { vol: 0.25 }); arp([1047, 784, 523, 262], 0.06, { vol: 0.15 }); },
  power: () => arp([523, 659, 784, 1047], 0.04, { vol: 0.14 }),
  alarm: () => arp([880, 660, 880, 660, 880, 660], 0.14, { vol: 0.12 }),
  // artilharia
  toss: () => { noise(0.08, { vol: 0.06 }); tone(240, 0.16, { type: 'triangle', vol: 0.18, slide: 520 }); },
  splash: () => { noise(0.4, { vol: 0.16 }); tone(700, 0.25, { type: 'sine', vol: 0.1, slide: 180 }); },
  pff: () => { noise(0.12, { vol: 0.06 }); tone(190, 0.14, { type: 'triangle', vol: 0.12, slide: 110 }); },
  thud: () => tone(130, 0.1, { type: 'triangle', vol: 0.3, slide: 70 }),
  split: () => arp([880, 1175, 1397], 0.035, { vol: 0.1 }),
  sparkle: () => arp([1568, 2093, 1760, 2349], 0.035, { type: 'triangle', vol: 0.12 }),
  thunder: () => { noise(1.2, { vol: 0.25 }); tone(60, 1, { type: 'triangle', vol: 0.3, slide: 35 }); },
  paddle: () => tone(330, 0.05, { type: 'triangle', vol: 0.25, slide: 420 }),
  point: () => arp([523, 784, 659, 1047], 0.07, { vol: 0.16 }),
  // corrida
  light: () => tone(440, 0.18, { type: 'square', vol: 0.14 }),
  lightGo: () => tone(880, 0.5, { type: 'square', vol: 0.16 }),
  screech: () => noise(0.09, { vol: 0.05 }),
  bump: () => { noise(0.12, { vol: 0.2 }); tone(90, 0.15, { type: 'triangle', vol: 0.3, slide: 50 }); },
  crash: () => { noise(0.35, { vol: 0.28 }); tone(70, 0.3, { type: 'sawtooth', vol: 0.2, slide: 35 }); },
  shift: () => tone(160, 0.05, { type: 'square', vol: 0.08, slide: 120 }),
  lap: () => arp([784, 988, 1175], 0.06, { vol: 0.14 }),
  best: () => arp([784, 988, 1175, 1568], 0.07, { vol: 0.16 }),
  pit: () => { noise(0.05, { vol: 0.1 }); tone(1200, 0.04, { vol: 0.08 }); },
  boost: () => tone(200, 0.4, { type: 'sawtooth', vol: 0.14, slide: 900 }),
  zap: () => { noise(0.1, { vol: 0.12 }); tone(900, 0.12, { type: 'square', vol: 0.1, slide: 200 }); },
};

// Som contínuo de motor: set(frequência, volume) a cada quadro; silence() para os menus.
// Usa o mesmo volume geral, então o mudo (M) também cala o motor.
export function createEngine({ wave = 'sawtooth', cutoff = 900, sub = 0.5 } = {}) {
  let o1, o2, g, f;
  function build() {
    if (o1 || !ensure()) return !!o1;
    o1 = ac.createOscillator(); o1.type = wave;
    o2 = ac.createOscillator(); o2.type = 'square';
    f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    g = ac.createGain(); g.gain.value = 0;
    const g2 = ac.createGain(); g2.gain.value = sub;
    o1.connect(f); o2.connect(g2).connect(f); f.connect(g).connect(sfxBus);
    o1.start(); o2.start();
    return true;
  }
  return {
    set(freq, vol) {
      if (!build()) return;
      const t = ac.currentTime;
      o1.frequency.setTargetAtTime(freq, t, 0.03);
      o2.frequency.setTargetAtTime(freq / 2, t, 0.03);
      g.gain.setTargetAtTime(vol, t, 0.05);
    },
    silence() { if (g) g.gain.setTargetAtTime(0, ac.currentTime, 0.04); },
  };
}

export function sfx(name) {
  SFX[name]?.();
}

// ---------- Música: sequenciador simples em colcheias ----------
const SEMI = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
function freqOf(note) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(note);
  if (!m) return 0;
  const n = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (n / 12);
}

let timer = null;

// song = { bpm, tracks: [{ wave, vol, notes: 'A4 . C5 - ...' }] }  ('.' pausa, '-' sustenta)
export function playMusic(song, speed = 1) {
  stopMusic();
  if (!ensure()) return;
  const tracks = song.tracks.map((t) => ({ ...t, seq: t.notes.trim().split(/\s+/) }));
  const stepDur = 60 / (song.bpm * speed) / 2;
  let step = 0;
  let next = ac.currentTime + 0.1;
  timer = setInterval(() => {
    while (next < ac.currentTime + 0.2) {
      for (const tr of tracks) {
        const n = tr.seq[step % tr.seq.length];
        if (n === '.' || n === '-') continue;
        let len = 1;
        while (len < tr.seq.length && tr.seq[(step + len) % tr.seq.length] === '-') len++;
        if (tr.wave === 'noise') noise(0.04, { vol: tr.vol, at: next, bus: musicBus });
        else tone(freqOf(n), stepDur * len * 0.92, { type: tr.wave, vol: tr.vol, at: next, bus: musicBus });
      }
      next += stepDur;
      step++;
    }
  }, 25);
}

export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
}
