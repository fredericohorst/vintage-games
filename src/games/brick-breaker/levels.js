// Fases do Brick Breaker. Cada linha tem 18 colunas de tijolos (16x7 px).
// '.' vazio, '1'-'3' tijolo com 1 a 3 golpes, 'X' aco (indestrutivel).
// move: { linha: [velocidade, amplitude] } faz a linha inteira deslizar de lado.
// core: chefe da ultima fase (um nucleo que se mexe e solta bombas).
export const LEVELS = [
  {
    name: 'Primeira Parede', desc: 'quebre todos os tijolos.',
    ball: 2.2, accent: '#33d6ff', swatch: ['#ff4d6d', '#ffd23f', '#33d6ff'], bg: '#0b1630',
    colors: ['#ff4d6d', '#ff9f1c', '#ffd23f', '#4ade80', '#33d6ff', '#b05cff'],
    rows: [
      '.1111111111111111.',
      '.1111111111111111.',
      '.1111111111111111.',
      '.1111111111111111.',
      '.1111111111111111.',
      '.1111111111111111.',
    ],
  },
  {
    name: 'Tijolos Duros', desc: 'alguns pedem 2 ou 3 golpes.',
    ball: 2.35, accent: '#ff9f1c', swatch: ['#9a3412', '#ff9f1c', '#fed7aa'], bg: '#1c0f08',
    colors: ['#fb923c', '#f97316', '#fdba74', '#fb923c', '#f97316', '#fdba74'],
    rows: [
      '.3333333333333333.',
      '.2222222222222222.',
      '.1111111111111111.',
      '.1111111111111111.',
      '.2222222222222222.',
      '..11..11..11..11..',
    ],
  },
  {
    name: 'Blocos de Aço', desc: 'o aço não quebra. ache o caminho.',
    ball: 2.45, accent: '#d1d5db', swatch: ['#9ca3af', '#4ade80', '#111827'], bg: '#0b0f14',
    colors: ['#4ade80', '#22c55e', '#86efac', '#4ade80', '#22c55e', '#86efac', '#4ade80'],
    rows: [
      '.1111111111111111.',
      '.X11111X..X11111X.',
      '.X22222X..X22222X.',
      '.XXXX1XX..XX1XXXX.',
      '..1111111111111...',
      '..................',
      '....XXXX..XXXX....',
    ],
  },
  {
    name: 'Em Movimento', desc: 'linhas que deslizam de lado.',
    ball: 2.55, accent: '#ff3ea5', swatch: ['#ff3ea5', '#b05cff', '#1a0b2e'], bg: '#1a0b2e',
    colors: ['#ff3ea5', '#f472b6', '#b05cff', '#c084fc', '#ff3ea5', '#f472b6'],
    move: { 1: [0.025, 40], 2: [-0.03, 40], 4: [0.02, 16] },
    rows: [
      '.2222222222222222.',
      '....11111111......',
      '......11111111....',
      '.X..X..X..X..X..X.',
      '..3333......3333..',
      '.1111111111111111.',
    ],
  },
  {
    name: 'Fortaleza', desc: 'destrua o núcleo. cuidado com as bombas.',
    ball: 2.6, accent: '#ffd23f', swatch: ['#ffd23f', '#ff4d6d', '#120408'], bg: '#120408',
    colors: ['#ff4d6d', '#ff9f1c', '#ffd23f', '#ff4d6d'],
    core: { hp: 16, y: 64, speed: 0.7, bomb: 150 },
    rows: [
      '.3333333333333333.',
      '.2222222222222222.',
      '..................',
      '..................',
      '..................',
      '..................',
      '..................',
      '..................',
      '..................',
      '...X....XX....X...',
    ],
  },
];

// Musica original
export const SONG = {
  bpm: 140,
  tracks: [
    { wave: 'square', vol: 0.06, notes: 'E5 . B4 . E5 G5 . E5 D5 . A4 . D5 F#5 . D5 C5 . G4 . C5 E5 . C5 B4 . D5 . F#5 . B5 .' },
    { wave: 'triangle', vol: 0.26, notes: 'E2 . E3 . E2 . E3 . D2 . D3 . D2 . D3 . C2 . C3 . C2 . C3 . B1 . B2 . B1 . B2 .' },
    { wave: 'noise', vol: 0.03, notes: 'x . . x x . x .' },
  ],
};
