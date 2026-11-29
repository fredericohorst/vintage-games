// Fases do Pixel Jumper. Cada fase é uma grade de 15 linhas montada por um construtor.
// Legenda dos tiles:
//   #  chão            =  tijolo          -  plataforma (só segura por cima)
//   ^  espinhos        L  lava            S  mola           c  bloco que desmorona
//   g  gema            h  coração         F  lanterna (checkpoint)    E  portal de saída
//   P  início          s  slime           k  espinhento     b  morcego    B  chefe
//   m  plataforma móvel horizontal (3 tiles)                M  plataforma móvel vertical
// O chão "normal" ocupa as linhas 12–14; quem está de pé no chão fica na linha 11.

const ROWS = 15;

function build(width, fn) {
  const g = Array.from({ length: ROWS }, () => Array(width).fill('.'));
  const set = (x, y, c) => { if (x >= 0 && x < width && y >= 0 && y < ROWS) g[y][x] = c; };
  fn({
    ground(x0, x1, top = 12) { for (let x = x0; x <= x1; x++) for (let y = top; y < ROWS; y++) set(x, y, '#'); },
    fill(x0, y0, x1, y1, c) { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set(x, y, c); },
    row(x, y, s) { [...s].forEach((c, i) => set(x + i, y, c)); },
    at(x, y, c) { set(x, y, c); },
  });
  return g.map((r) => r.join(''));
}

export const THEMES = {
  prado: {
    sky: ['#4aa8ff', '#7cc4ff', '#b5e0ff'], ground: '#9a6233', top: '#4ade80', topDark: '#15803d',
    brick: '#c2410c', platform: '#c08a4a', accent: '#4ade80', bg: 'hills',
  },
  floresta: {
    sky: ['#123a2e', '#1d5a43', '#2f7d5b'], ground: '#5b3a1e', top: '#84cc16', topDark: '#3f6212',
    brick: '#7c4a1e', platform: '#a16207', accent: '#a3e635', bg: 'trees',
  },
  caverna: {
    sky: ['#07050d', '#0e0a1a', '#151026'], ground: '#3b3552', top: '#6b6390', topDark: '#2a2540',
    brick: '#5b4f86', platform: '#6b6390', accent: '#a78bfa', bg: 'cave',
  },
  castelo: {
    sky: ['#140b18', '#1c1022', '#24142b'], ground: '#4a4458', top: '#7a7490', topDark: '#2f2b3a',
    brick: '#6b5f80', platform: '#9ca3af', accent: '#ff8c42', bg: 'castle',
    wall: '#2a1f33', mortar: '#1a121f', window: '#3b2f6b',
  },
  chefe: {
    sky: ['#1f0808', '#2a0c0c', '#361010'], ground: '#4a3b3b', top: '#7a6060', topDark: '#2f2222',
    brick: '#6b4040', platform: '#9ca3af', accent: '#ff4d6d', bg: 'castle',
    wall: '#3a1616', mortar: '#220a0a', window: '#7f1d1d',
  },
};

// Músicas originais (colcheias; '.' pausa, '-' sustenta)
export const SONGS = {
  campo: {
    bpm: 150,
    tracks: [
      { wave: 'square', vol: 0.08, notes: 'C5 . E5 G5 . E5 C5 . D5 . F5 A5 . F5 D5 . E5 . G5 C6 . G5 E5 . D5 . B4 G4 - - . .' },
      { wave: 'triangle', vol: 0.26, notes: 'C3 . G2 . C3 . G2 . D3 . A2 . D3 . A2 . E3 . B2 . E3 . B2 . G2 . D3 . G2 . B2 .' },
      { wave: 'noise', vol: 0.035, notes: 'x . . . x . x . x . . . x . x .' },
    ],
  },
  caverna: {
    bpm: 100,
    tracks: [
      { wave: 'triangle', vol: 0.24, notes: 'A4 - . E4 . . C5 - B4 . . G4 - - . . F4 - . A4 . . C5 - B4 . . E4 - - . .' },
      { wave: 'square', vol: 0.04, notes: 'A2 - - - - - - - E2 - - - - - - - F2 - - - - - - - E2 - - - - - - -' },
    ],
  },
  castelo: {
    bpm: 120,
    tracks: [
      { wave: 'square', vol: 0.08, notes: 'D5 . D5 F5 . E5 D5 . C5 . C5 E5 . D5 C5 . Bb4 . Bb4 D5 . C5 Bb4 . A4 . C#5 E5 . A5 - . .' },
      { wave: 'sawtooth', vol: 0.05, notes: 'D2 . D3 . D2 . D3 . C2 . C3 . C2 . C3 . Bb1 . Bb2 . Bb1 . Bb2 . A1 . A2 . A1 . A2 .' },
      { wave: 'noise', vol: 0.03, notes: 'x . . x . . x . x . . x . . x x' },
    ],
  },
  chefe: {
    bpm: 170,
    tracks: [
      { wave: 'square', vol: 0.08, notes: 'E5 E5 . G5 . E5 . B4 . E5 E5 . A5 . G5 F#5 E5 E5 . G5 . E5 . B4 . D5 - C5 - B4 - .' },
      { wave: 'triangle', vol: 0.28, notes: 'E2 E3 E2 E3 E2 E3 E2 E3 C2 C3 C2 C3 D2 D3 D2 D3 E2 E3 E2 E3 E2 E3 E2 E3 B1 B2 B1 B2 B1 B2 B1 B2' },
      { wave: 'noise', vol: 0.04, notes: 'x . x . x . x . x . x . x x x x' },
    ],
  },
};

export const LEVELS = [
  {
    name: 'Prado', desc: 'pule buracos e amasse slimes.', theme: 'prado', song: 'campo', par: 90,
    rows: build(150, (m) => {
      m.ground(0, 26);
      m.at(2, 11, 'P');
      m.row(6, 9, 'ggg');
      m.row(12, 9, '==='); m.at(13, 8, 'g');
      m.at(18, 11, 's');
      // buraco 27–29
      m.ground(30, 52);
      m.fill(35, 10, 35, 11, '#'); m.at(35, 9, 'g');
      m.fill(41, 9, 41, 11, '#'); m.at(41, 8, 'g');
      m.row(44, 8, '----'); m.row(44, 7, 'gggg');
      m.at(47, 11, 's');
      // buraco 53–56 com um degrau no meio
      m.row(54, 10, '==');
      m.ground(57, 84);
      m.at(59, 11, 'F');
      m.at(66, 11, 's');
      m.at(70, 11, '#'); m.fill(71, 10, 71, 11, '#'); m.fill(72, 9, 72, 11, '#');
      m.at(72, 6, 'h'); m.row(74, 8, 'gg');
      m.at(77, 11, 's');
      // buraco 85–87
      m.ground(88, 116);
      m.at(92, 11, 'S'); m.row(91, 3, 'ggg');
      m.row(98, 9, '====='); m.at(100, 8, 's'); m.row(99, 5, 'ggg');
      m.at(110, 11, 's');
      // buraco 117–120
      m.ground(121, 149);
      m.row(124, 9, 'ggg');
      m.at(130, 11, 's');
      m.at(144, 11, 'E');
    }),
  },
  {
    name: 'Floresta', desc: 'molas, galhos e espinhentos.', theme: 'floresta', song: 'campo', par: 110,
    rows: build(170, (m) => {
      m.ground(0, 20);
      m.at(2, 11, 'P');
      m.row(5, 9, 'ggg');
      m.at(14, 11, 'k');
      m.ground(21, 34, 10);
      m.at(27, 9, 's');
      m.row(24, 7, '-----'); m.row(25, 6, 'ggg');
      // buraco 35–38
      m.ground(39, 60);
      m.at(44, 11, 'S');
      m.row(46, 4, '------'); m.row(47, 3, 'gggg');
      m.row(55, 6, '----');
      m.at(52, 11, 'k'); m.at(58, 11, 's');
      // buraco 61–64
      m.ground(65, 95);
      m.at(67, 11, 'F');
      m.row(72, 11, '^^^');
      m.row(78, 9, '----'); m.row(79, 8, 'gg');
      m.at(84, 11, 'k'); m.at(90, 11, 'k');
      m.ground(96, 99, 9);
      // buraco 100–103
      m.ground(104, 130, 11);
      m.at(106, 10, 'S'); m.row(105, 2, 'ggg');
      m.at(112, 10, 's'); m.at(118, 10, 'k');
      m.row(121, 8, '-----'); m.row(122, 7, 'ggg');
      m.at(126, 10, 's');
      // buraco 131–134
      m.ground(135, 169);
      m.row(138, 11, '^^');
      m.at(145, 11, 'k'); m.at(152, 11, 's');
      m.row(148, 8, 'ggg');
      m.at(164, 11, 'E');
    }),
  },
  {
    name: 'Caverna', desc: 'morcegos e chao que desmorona.', theme: 'caverna', song: 'caverna', par: 110,
    rows: build(160, (m) => {
      m.fill(0, 0, 159, 1, '#');
      m.ground(0, 18);
      m.at(2, 11, 'P');
      m.row(6, 9, 'gg');
      m.at(12, 7, 'b');
      m.row(19, 12, 'cccccccccc'); // ponte que desmorona sobre o buraco
      m.ground(29, 50);
      m.at(33, 11, 's'); m.at(40, 6, 'b');
      m.row(43, 11, '^^^^'); m.row(44, 8, 'gggg');
      m.at(49, 11, 'F');
      // abismo 51–66 com pedras que desmoronam
      m.row(53, 10, 'cc'); m.row(58, 9, 'cc'); m.row(63, 10, 'cc');
      m.ground(67, 95);
      m.at(70, 6, 'b'); m.at(75, 11, 's'); m.at(82, 11, 's');
      m.fill(86, 2, 95, 8, '#'); m.row(88, 10, 'ggggg'); // túnel baixo
      // buraco 96–99
      m.ground(100, 130);
      m.at(102, 11, 'F');
      m.row(106, 11, '^^'); m.row(112, 11, '^^');
      m.at(109, 6, 'b'); m.at(120, 7, 'b');
      m.row(115, 9, '==='); m.at(116, 8, 'h');
      m.at(124, 11, 's');
      // escada que desmorona sobre o buraco 131–141
      m.row(131, 11, 'cc'); m.row(135, 9, 'cc'); m.row(139, 8, 'cc');
      m.ground(142, 159, 10);
      m.at(150, 9, 's');
      m.at(155, 9, 'E');
    }),
  },
  {
    name: 'Castelo', desc: 'lava e plataformas moveis.', theme: 'castelo', song: 'castelo', par: 120,
    rows: build(170, (m) => {
      m.fill(0, 0, 169, 0, '=');
      m.ground(0, 16);
      m.at(2, 11, 'P');
      m.at(10, 11, 'k');
      m.fill(17, 13, 28, 14, 'L'); m.at(19, 10, 'm');
      m.ground(29, 50);
      m.row(33, 11, '^^'); m.at(40, 11, 'k');
      m.row(44, 8, '==='); m.at(45, 7, 'g');
      m.at(48, 11, 'F');
      m.fill(51, 13, 57, 14, 'L'); m.at(52, 9, 'M');
      m.ground(58, 75, 6); // torre
      m.row(60, 4, 'ggg'); m.at(68, 5, 'k');
      m.ground(76, 83);
      m.at(78, 11, 'F');
      m.fill(84, 13, 90, 14, 'L'); m.at(85, 10, 'm');
      m.ground(91, 100);
      m.at(93, 11, '^'); m.at(97, 11, 'k');
      // mar de lava 101–140
      m.fill(101, 13, 140, 14, 'L');
      m.row(103, 10, '==='); m.row(104, 9, 'g');
      m.row(108, 8, '==='); m.row(109, 7, 'g');
      m.row(113, 10, '===');
      m.at(119, 10, 'm');
      m.row(126, 9, '===');
      m.row(131, 8, '==='); m.at(132, 7, 'h');
      m.row(136, 10, '===');
      m.ground(141, 169);
      m.at(145, 11, 'k'); m.row(150, 11, '^^');
      m.at(164, 11, 'E');
    }),
  },
  {
    name: 'Golem', desc: 'pule na cabeca dele 3 vezes!', theme: 'chefe', song: 'chefe', par: 60,
    rows: build(34, (m) => {
      m.fill(0, 0, 33, 0, '=');
      m.ground(0, 33);
      m.fill(0, 1, 0, 11, '='); m.fill(33, 1, 33, 11, '=');
      m.at(3, 11, 'P');
      m.row(6, 8, '---'); m.row(25, 8, '---');
      m.at(22, 11, 'B');
    }),
  },
];
