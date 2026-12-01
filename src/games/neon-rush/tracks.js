// Pistas do Neon Rush: circuitos inventados, suspensos no vazio.
// Trechos como no motor (road.js): S(m) reta, R/L(graus, raio) curvas. Marcas:
//   bank   curva inclinada (segura melhor e a câmera gira junto)
//   open   sem muro: sair da pista é cair
//   gap    vão (salto): a rampa fica no fim do trecho anterior; devagar demais, cai
//   fade   painéis que somem (metade esquerda ou direita, alternando)
//   mines  campo de minas
//   tunnel anéis de luz
//   pad: x faixa de turbo no começo do trecho, na posição x (-1 a 1)
const S = (s, o = {}) => ({ s, ...o });
const R = (t, r, o = {}) => ({ t, r, ...o });
const L = (t, r, o = {}) => ({ t: -t, r, ...o });

export const TRACKS = [
  {
    id: 'ponte-solar', name: 'Ponte Solar', desc: 'saltos sobre o vazio', novelty: 'saltos: acelere para cruzar os vãos',
    accent: '#ffb347', swatch: ['#ffb347', '#ff3ea5', '#2a1640'], song: 'solar', bg: 'sun',
    sky: ['#1a0b2e', '#ff6b3d'], voidC: '#12061f', grid: '#5a1f5e', road: ['#2a1640', '#24123a'], edge: '#ffd23f', line: '#ff3ea5',
    ops: [
      S(350, { pad: 0 }),
      R(90, 140, { bank: 1 }),
      S(200, { h: 12 }),
      S(40, { gap: 1 }),
      S(150, { h: 4, pad: -0.5 }),
      L(60, 120, { bank: 1 }),
      R(150, 90, { bank: 1 }),
      S(250, { h: 16 }),
      S(45, { gap: 1 }),
      S(100, { h: 6 }),
      R(120, 100, { bank: 1, pad: 0.5 }),
      S(180),
      L(45, 150),
      R(105, 110, { bank: 1 }),
      S(200, { h: 0 }),
    ],
  },
  {
    id: 'vale-fantasma', name: 'Vale Fantasma', desc: 'painéis que somem e túnel de luz', novelty: 'painéis somem: fique no lado aceso',
    accent: '#4ade80', swatch: ['#4ade80', '#33d6ff', '#0b2a24'], song: 'fantasma', bg: 'peaks',
    sky: ['#03130f', '#1f7a5a'], voidC: '#020b09', grid: '#0f4a3a', road: ['#123028', '#0f2922'], edge: '#4ade80', line: '#33d6ff',
    ops: [
      S(300, { pad: 0 }),
      L(100, 120, { bank: 1 }),
      S(240, { fade: 1 }),
      R(70, 100),
      S(150, { tunnel: 1, h: -6 }),
      L(140, 90, { bank: 1, tunnel: 1 }),
      S(220, { fade: 1, h: 4 }),
      L(90, 130, { bank: 1 }),
      S(120, { pad: 0.5 }),
      R(50, 120),
      S(220, { fade: 1 }),
      L(150, 100, { bank: 1 }),
      S(120, { h: 10 }),
      S(32, { gap: 1 }),
      S(150, { h: 0 }),
    ],
  },
  {
    id: 'cinturao', name: 'Cinturão de Minas', desc: 'minas na pista e trechos sem muro', novelty: 'minas: desvie ou gaste o escudo',
    accent: '#ff4d6d', swatch: ['#ff4d6d', '#ffd23f', '#2a0a14'], song: 'minas', bg: 'planet',
    sky: ['#0a0418', '#6b1a3a'], voidC: '#07030f', grid: '#4a1430', road: ['#2a0f1e', '#240c1a'], edge: '#ff4d6d', line: '#ffd23f',
    ops: [
      S(300, { pad: 0 }),
      R(80, 140, { bank: 1 }),
      S(320, { mines: 1, open: 1 }),
      L(60, 110, { open: 1 }),
      R(140, 100, { bank: 1 }),
      S(260, { mines: 1, h: 14 }),
      S(36, { gap: 1 }),
      S(150, { h: 4, open: 1 }),
      R(90, 120, { bank: 1, pad: -0.4 }),
      S(220, { mines: 1, open: 1 }),
      L(40, 150),
      R(150, 95, { bank: 1 }),
      S(200, { h: 0 }),
    ],
  },
  {
    id: 'coroa', name: 'Coroa de Néon', desc: 'o chefe Vórtex e tudo junto', novelty: 'chefe: o Vórtex solta minas e fecha a porta',
    accent: '#b05cff', swatch: ['#b05cff', '#ff3ea5', '#1a0b2e'], song: 'coroa', bg: 'city',
    sky: ['#05030f', '#5a1fa0'], voidC: '#04020c', grid: '#3a1a6e', road: ['#1e1238', '#1a0f30'], edge: '#ff3ea5', line: '#b05cff',
    boss: true,
    ops: [
      S(300, { pad: 0 }),
      L(90, 130, { bank: 1 }),
      S(220, { fade: 1 }),
      R(60, 110),
      S(220, { mines: 1, open: 1, h: 12 }),
      S(40, { gap: 1 }),
      S(120, { h: 2 }),
      L(150, 95, { bank: 1, tunnel: 1 }),
      S(200, { pad: 0.4 }),
      L(80, 120, { bank: 1 }),
      R(40, 140),
      S(200, { fade: 1 }),
      L(140, 100, { bank: 1 }),
      S(200, { h: 0 }),
    ],
  },
];

// Rivais (nomes inventados). top: velocidade final; corner: quanto arriscam nas curvas
export const RIVALS = [
  { name: 'Nova', code: 'NOV', color: '#33d6ff', top: 0.99, corner: 0.95, block: 0.2 },
  { name: 'Kairo', code: 'KAI', color: '#ffd23f', top: 0.97, corner: 0.98, block: 0 },
  { name: 'Zeph', code: 'ZEP', color: '#4ade80', top: 1.0, corner: 0.9, block: 0 },
  { name: 'Luma', code: 'LUM', color: '#ff9f1c', top: 0.96, corner: 0.95, block: 0.5 },
  { name: 'Orla', code: 'ORL', color: '#e5e7eb', top: 0.95, corner: 0.93, block: 0 },
];
export const BOSS = { name: 'Vórtex', code: 'VTX', color: '#ff3ea5', top: 1.04, corner: 0.98, block: 0.9, boss: true };

export const SONGS = {
  menu: {
    bpm: 120,
    tracks: [
      { wave: 'square', vol: 0.05, notes: 'A4 . C5 . E5 . A5 . G5 . E5 . C5 . D5 . F4 . A4 . C5 . F5 . E5 . C5 . A4 . B4 .' },
      { wave: 'sawtooth', vol: 0.03, notes: 'A2 A2 . A2 A2 . A2 . F2 F2 . F2 F2 . G2 .' },
      { wave: 'noise', vol: 0.025, notes: 'x . x . x . x x' },
    ],
  },
  solar: {
    bpm: 140,
    tracks: [
      { wave: 'square', vol: 0.05, notes: 'E5 . B4 . E5 . G5 F#5 . E5 . D5 . B4 . C5 . G4 . C5 . E5 D5 . C5 . B4 - . .' },
      { wave: 'sawtooth', vol: 0.035, notes: 'E2 E3 E2 E3 E2 E3 E2 E3 C2 C3 C2 C3 D2 D3 D2 D3' },
      { wave: 'noise', vol: 0.03, notes: 'x . x . x . x x' },
    ],
  },
  fantasma: {
    bpm: 128,
    tracks: [
      { wave: 'triangle', vol: 0.2, notes: 'D5 . A4 . F5 . E5 . D5 . C5 . A4 - . . D5 . A4 . G5 . F5 . E5 . C5 . D5 - . .' },
      { wave: 'square', vol: 0.035, notes: 'D2 . D3 . D2 . D3 . Bb1 . Bb2 . C2 . C3 .' },
      { wave: 'noise', vol: 0.025, notes: 'x . . x x . x .' },
    ],
  },
  minas: {
    bpm: 150,
    tracks: [
      { wave: 'square', vol: 0.05, notes: 'G4 G4 . Bb4 . C5 . G4 Bb4 . C5 Db5 C5 . Bb4 . G4 G4 . Bb4 . C5 . Eb5 D5 . C5 . Bb4 . G4 .' },
      { wave: 'sawtooth', vol: 0.035, notes: 'G2 . G2 G2 . G2 . G2 Eb2 . Eb2 Eb2 F2 . F2 F2' },
      { wave: 'noise', vol: 0.035, notes: 'x . x x x . x x' },
    ],
  },
  coroa: {
    bpm: 146,
    tracks: [
      { wave: 'square', vol: 0.05, notes: 'B4 . D5 . F#5 . B5 . A5 . F#5 . D5 . E5 . G5 . B5 . D6 - C#6 . A5 . F#5 . E5 .' },
      { wave: 'sawtooth', vol: 0.035, notes: 'B1 B2 B1 B2 G1 G2 G1 G2 D2 D3 D2 D3 A1 A2 A1 A2' },
      { wave: 'noise', vol: 0.035, notes: 'x . x . x x x .' },
    ],
  },
  win: {
    bpm: 132,
    tracks: [
      { wave: 'square', vol: 0.06, notes: 'C5 E5 G5 C6 - . G5 C6 E6 - - - . . . .' },
      { wave: 'triangle', vol: 0.24, notes: 'C3 . G2 . C3 . G2 . C3 - - - . . . .' },
    ],
  },
};
