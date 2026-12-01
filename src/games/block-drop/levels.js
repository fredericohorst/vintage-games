// Fases do Block Drop. speed = frames por linha de queda (menor = mais rápido).
// speedStep: a cada 3 linhas, a queda fica `speedStep` frames mais rápida.
// garbage: linhas de entulho no início. rise: a cada N frames sobe uma linha de entulho.
export const LEVELS = [
  {
    name: 'Aquecimento', desc: '10 linhas. sem pressa.',
    goal: 10, speed: 45, speedStep: 2, garbage: 0, rise: 0, tempo: 1,
    bg: '#0b1630', frame: '#33d6ff',
    colors: ['#33d6ff', '#ffd23f', '#b05cff', '#4ade80', '#ff4d6d', '#3b82f6', '#ff9f1c'],
  },
  {
    name: 'Entulho', desc: '12 linhas. começa com entulho.',
    goal: 12, speed: 36, speedStep: 2, garbage: 5, rise: 0, tempo: 1.05,
    bg: '#2a1410', frame: '#ff8c42',
    colors: ['#ffb347', '#ffe066', '#ff6f91', '#c3e88d', '#f25f5c', '#a78bfa', '#ff8c42'],
  },
  {
    name: 'Acelerado', desc: '15 linhas. acelera a cada 3.',
    goal: 15, speed: 32, speedStep: 5, garbage: 0, rise: 0, tempo: 1.12,
    bg: '#04140f', frame: '#00ffa3',
    colors: ['#00ffa3', '#d4ff00', '#00e1ff', '#7cff4f', '#ff3ea5', '#5d8bff', '#ffae00'],
  },
  {
    name: 'Muralha', desc: '15 linhas. muralha com buracos.',
    goal: 15, speed: 26, speedStep: 2, garbage: 9, rise: 0, tempo: 1.16,
    bg: '#0f1b2d', frame: '#a5f3fc',
    colors: ['#a5f3fc', '#fef08a', '#c4b5fd', '#86efac', '#fda4af', '#93c5fd', '#fdba74'],
  },
  {
    name: 'Maré Alta', desc: '20 linhas. o chão sobe!',
    goal: 20, speed: 22, speedStep: 2, garbage: 3, rise: 720, tempo: 1.22,
    bg: '#1c0614', frame: '#ff5e5b',
    colors: ['#ff5e5b', '#ffd166', '#ef476f', '#06d6a0', '#ff9f1c', '#8338ec', '#f15bb5'],
  },
];

export const GARBAGE = '#5a5a6e';

// Música original: progressão Am - G - F - E em arpejos
export const SONG = {
  bpm: 140,
  tracks: [
    { wave: 'square', vol: 0.09, notes: 'A4 . C5 E5 . D5 C5 . G4 . B4 D5 . C5 B4 . F4 . A4 C5 . B4 A4 . E4 . G#4 B4 - - . .' },
    { wave: 'triangle', vol: 0.28, notes: 'A2 . A3 . A2 . A3 . G2 . G3 . G2 . G3 . F2 . F3 . F2 . F3 . E2 . E3 . E2 . E3 .' },
    { wave: 'noise', vol: 0.04, notes: 'x . x . x . x . x . x . x . x .' },
  ],
};
