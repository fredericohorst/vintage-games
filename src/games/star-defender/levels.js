// Setores do Star Defender. Cada onda: { at: frame, e: tipo, n, y (número ou 'r' aleatório),
// gap: distância horizontal entre naves, dy: deslocamento vertical entre naves, drop: item da última nave }.
// Tipos: drone, shooter, zig, kami, turret, mine, rock. Itens: P (arma), S (escudo), B (bomba).
// Quando todas as ondas saíram e a tela esvaziou, chega o chefe do setor.

export const SECTORS = [
  {
    name: 'Cinturao', desc: 'asteroides e drones. chefe: mineradora.', bg: 'belt', song: 'voo', boss: 'miner',
    accent: '#ffd23f', swatch: ['#ffd23f', '#a8a29e', '#ff4d6d'],
    waves: [
      { at: 60, e: 'drone', n: 5, y: 60 },
      { at: 220, e: 'drone', n: 5, y: 120 },
      { at: 380, e: 'rock', n: 3, y: 'r', gap: 60 },
      { at: 560, e: 'drone', n: 6, y: 40, gap: 18, dy: 16 },
      { at: 720, e: 'shooter', n: 3, y: 90, gap: 40, drop: 'P' },
      { at: 900, e: 'rock', n: 4, y: 'r', gap: 50 },
      { at: 1060, e: 'drone', n: 6, y: 140, gap: 18, dy: -16 },
      { at: 1220, e: 'shooter', n: 4, y: 50, gap: 36, dy: 22 },
      { at: 1400, e: 'rock', n: 5, y: 'r', gap: 45, drop: 'S' },
      { at: 1560, e: 'drone', n: 5, y: 50 },
      { at: 1560, e: 'drone', n: 5, y: 130 },
      { at: 1740, e: 'turret', n: 1, y: 90, drop: 'P' },
      { at: 1900, e: 'rock', n: 4, y: 'r', gap: 40 },
      { at: 2040, e: 'shooter', n: 5, y: 'r', gap: 30 },
    ],
  },
  {
    name: 'Nebulosa', desc: 'zigue-zague e kamikazes. chefe: medusa.', bg: 'nebula', song: 'voo', boss: 'medusa',
    accent: '#b05cff', swatch: ['#b05cff', '#4ade80', '#f43f5e'],
    waves: [
      { at: 60, e: 'zig', n: 5, y: 60, gap: 20 },
      { at: 240, e: 'zig', n: 5, y: 120, gap: 20 },
      { at: 420, e: 'kami', n: 4, y: 'r', gap: 40 },
      { at: 600, e: 'shooter', n: 4, y: 40, gap: 30, dy: 30, drop: 'P' },
      { at: 780, e: 'zig', n: 7, y: 90, gap: 16 },
      { at: 960, e: 'mine', n: 3, y: 'r', gap: 70 },
      { at: 1120, e: 'kami', n: 6, y: 'r', gap: 26 },
      { at: 1300, e: 'turret', n: 2, y: 55, gap: 50, dy: 70, drop: 'S' },
      { at: 1500, e: 'zig', n: 6, y: 50, gap: 18 },
      { at: 1500, e: 'zig', n: 6, y: 130, gap: 18 },
      { at: 1700, e: 'shooter', n: 6, y: 'r', gap: 24, drop: 'B' },
      { at: 1880, e: 'kami', n: 8, y: 'r', gap: 20 },
      { at: 2060, e: 'mine', n: 4, y: 'r', gap: 50 },
    ],
  },
  {
    name: 'Estacao', desc: 'torretas e minas. chefe: fortaleza.', bg: 'station', song: 'nucleo', boss: 'fortress',
    accent: '#33d6ff', swatch: ['#33d6ff', '#9ca3af', '#ff9f1c'],
    waves: [
      { at: 60, e: 'drone', n: 8, y: 90, gap: 16 },
      { at: 220, e: 'turret', n: 2, y: 50, gap: 40, dy: 80 },
      { at: 440, e: 'mine', n: 4, y: 'r', gap: 50 },
      { at: 620, e: 'shooter', n: 5, y: 30, gap: 24, dy: 28, drop: 'P' },
      { at: 800, e: 'zig', n: 6, y: 'r', gap: 22 },
      { at: 980, e: 'turret', n: 3, y: 40, gap: 40, dy: 50 },
      { at: 1200, e: 'kami', n: 6, y: 'r', gap: 24, drop: 'S' },
      { at: 1360, e: 'drone', n: 6, y: 40, gap: 18 },
      { at: 1360, e: 'drone', n: 6, y: 140, gap: 18 },
      { at: 1520, e: 'mine', n: 5, y: 'r', gap: 40 },
      { at: 1700, e: 'shooter', n: 6, y: 'r', gap: 24, drop: 'B' },
      { at: 1880, e: 'turret', n: 2, y: 60, gap: 60, dy: 60 },
      { at: 2060, e: 'zig', n: 8, y: 'r', gap: 16 },
    ],
  },
  {
    name: 'Nucleo', desc: 'tudo ao mesmo tempo. chefe: nave-mae.', bg: 'core', song: 'nucleo', boss: 'mother',
    accent: '#ff4d6d', swatch: ['#ff4d6d', '#ff9f1c', '#7cfff0'],
    waves: [
      { at: 60, e: 'kami', n: 6, y: 'r', gap: 22 },
      { at: 220, e: 'zig', n: 6, y: 60, gap: 18 },
      { at: 220, e: 'zig', n: 6, y: 120, gap: 18 },
      { at: 420, e: 'turret', n: 2, y: 50, gap: 30, dy: 80, drop: 'P' },
      { at: 620, e: 'rock', n: 5, y: 'r', gap: 40 },
      { at: 780, e: 'shooter', n: 6, y: 'r', gap: 22 },
      { at: 960, e: 'mine', n: 5, y: 'r', gap: 40, drop: 'S' },
      { at: 1140, e: 'kami', n: 10, y: 'r', gap: 16 },
      { at: 1320, e: 'turret', n: 3, y: 40, gap: 30, dy: 50 },
      { at: 1520, e: 'drone', n: 8, y: 40, gap: 16, dy: 14, drop: 'B' },
      { at: 1700, e: 'zig', n: 8, y: 'r', gap: 16 },
      { at: 1880, e: 'shooter', n: 8, y: 'r', gap: 20, drop: 'P' },
      { at: 2060, e: 'kami', n: 8, y: 'r', gap: 18 },
    ],
  },
];

// Músicas originais
export const SONGS = {
  voo: {
    bpm: 140,
    tracks: [
      { wave: 'square', vol: 0.08, notes: 'E5 . B4 E5 . G5 F#5 E5 D5 . A4 D5 . F#5 E5 D5 C5 . G4 C5 . E5 D5 C5 B4 - . B4 D5 F#5 B5 -' },
      { wave: 'sawtooth', vol: 0.045, notes: 'E2 E3 E2 E3 E2 E3 E2 E3 D2 D3 D2 D3 D2 D3 D2 D3 C2 C3 C2 C3 C2 C3 C2 C3 B1 B2 B1 B2 B1 B2 B1 B2' },
      { wave: 'noise', vol: 0.035, notes: 'x . x . x x x .' },
    ],
  },
  nucleo: {
    bpm: 150,
    tracks: [
      { wave: 'square', vol: 0.08, notes: 'D5 . F5 . A5 . F5 . C5 . E5 . G5 . E5 . Bb4 . D5 . F5 . D5 . A4 . C#5 . E5 . A5 .' },
      { wave: 'triangle', vol: 0.28, notes: 'D2 . D2 D3 . D2 . D3 C2 . C2 C3 . C2 . C3 Bb1 . Bb1 Bb2 . Bb1 . Bb2 A1 . A1 A2 . A1 . A2' },
      { wave: 'noise', vol: 0.035, notes: 'x . . x x . x .' },
    ],
  },
  chefe: {
    bpm: 168,
    tracks: [
      { wave: 'square', vol: 0.07, notes: 'A4 C5 E5 A5 G5 E5 C5 E5 F4 A4 C5 F5 E5 C5 A4 C5 G4 B4 D5 G5 F5 D5 B4 D5 E4 G#4 B4 E5 G#5 E5 B4 G#4' },
      { wave: 'square', vol: 0.04, notes: 'A2 . A2 . F2 . F2 . G2 . G2 . E2 . E2 .' },
      { wave: 'noise', vol: 0.04, notes: 'x x . x x . x x' },
    ],
  },
};
