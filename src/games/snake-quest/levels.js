// Fases do Snake Quest. A grade tem 40x21 casas de 8px, abaixo da HUD.
// '#' muro, 'a'/'b' pares de portais, '1'/'2' comportas (grupos que abrem alternados).
export const COLS = 40, ROWS = 21, CELL = 8, OY = 12;

function grid() {
  return Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1 ? '#' : '.')));
}
const fill = (g, x0, y0, x1, y1, ch = '#') => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch;
};

// speed = frames por passo no inicio (menor = mais rapido); acelera a cada 4 frutas.
export const LEVELS = [
  {
    name: 'Jardim', desc: '12 frutas. campo aberto.',
    goal: 12, speed: 9, start: { x: 8, y: 10, dir: 'right' },
    accent: '#4ade80', swatch: ['#4ade80', '#ff4d6d', '#14532d'], bg: '#0d2416', bg2: '#10301c', wall: '#3f6212',
    build() { return grid(); },
  },
  {
    name: 'Labirinto', desc: '15 frutas entre muros.',
    goal: 15, speed: 8, start: { x: 5, y: 18, dir: 'right' },
    accent: '#ffd23f', swatch: ['#ffd23f', '#a16207', '#1c1917'], bg: '#1c1917', bg2: '#221d1a', wall: '#a16207',
    build() {
      const g = grid();
      fill(g, 6, 5, 15, 5); fill(g, 24, 5, 33, 5);
      fill(g, 6, 15, 15, 15); fill(g, 24, 15, 33, 15);
      fill(g, 20, 3, 20, 17);
      fill(g, 10, 8, 10, 12); fill(g, 29, 8, 29, 12);
      return g;
    },
  },
  {
    name: 'Portais', desc: '15 frutas. entre e saia longe.',
    goal: 15, speed: 8, start: { x: 5, y: 6, dir: 'right' },
    accent: '#33d6ff', swatch: ['#33d6ff', '#ff3ea5', '#0b1630'], bg: '#0b1630', bg2: '#0e1b3a', wall: '#3b82f6',
    build() {
      const g = grid();
      fill(g, 20, 1, 20, 2); fill(g, 20, 5, 20, 19); // muro do meio com passagem em cima
      fill(g, 1, 10, 33, 10); fill(g, 36, 10, 38, 10); // muro deitado com passagem a direita
      g[15][6] = 'a'; g[5][30] = 'a';
      g[3][12] = 'b'; g[16][31] = 'b';
      return g;
    },
  },
  {
    name: 'Comportas', desc: '18 frutas. portas que abrem e fecham.',
    goal: 18, speed: 7, start: { x: 5, y: 5, dir: 'down' },
    accent: '#ff9f1c', swatch: ['#ff9f1c', '#57534e', '#1a1410'], bg: '#1a1410', bg2: '#1f1813', wall: '#78716c',
    build() {
      const g = grid();
      for (const x of [10, 20, 30]) fill(g, x, 1, x, 19);
      fill(g, 10, 9, 10, 11, '1'); fill(g, 30, 9, 30, 11, '1');
      fill(g, 20, 4, 20, 6, '2'); fill(g, 20, 14, 20, 16, '2');
      return g;
    },
  },
  {
    name: 'Caverna Escura', desc: '20 frutas. so a luz da cabeca.',
    goal: 20, speed: 7, start: { x: 5, y: 1, dir: 'right' }, dark: true,
    accent: '#b05cff', swatch: ['#b05cff', '#3b0764', '#05020a'], bg: '#0c0614', bg2: '#100818', wall: '#6b21a8',
    build() {
      const g = grid();
      fill(g, 6, 3, 12, 3); fill(g, 6, 17, 12, 17);
      fill(g, 16, 6, 16, 14);
      fill(g, 22, 1, 22, 7); fill(g, 22, 13, 22, 19);
      fill(g, 27, 10, 35, 10);
      fill(g, 30, 3, 30, 7); fill(g, 30, 13, 30, 17);
      fill(g, 9, 8, 11, 12);
      return g;
    },
  },
];

// Musica original
export const SONG = {
  bpm: 132,
  tracks: [
    { wave: 'square', vol: 0.06, notes: 'C5 . E5 G5 . E5 D5 . F5 . A5 . G5 F5 E5 . D5 . F5 A5 . F5 E5 . G5 . B5 . A5 G5 F5 .' },
    { wave: 'triangle', vol: 0.26, notes: 'C3 . C3 . G2 . G2 . D3 . D3 . A2 . A2 . D3 . D3 . G2 . G2 . G2 . G2 . C3 . C3 .' },
    { wave: 'noise', vol: 0.03, notes: 'x . x . x . x x' },
  ],
};
