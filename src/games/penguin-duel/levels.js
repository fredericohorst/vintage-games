// Cenarios do Penguin Duel (em 640x360). gravity em px/frame²; wind = vento maximo (sorteado a cada rodada);
// local = arma tipica do lugar; water = linha d'agua (cair abaixo dela e splash).
export const SCENES = [
  {
    id: 'antartica', name: 'Antartica', desc: 'gelo e neve. aprenda a mirar.',
    accent: '#9ad8ff', swatch: ['#ffffff', '#b8def7', '#5b9bd5'],
    gravity: 0.2, wind: 5, local: 'neve', song: 'polar',
  },
  {
    id: 'icebergs', name: 'Icebergs', desc: 'o gelo balanca. cuidado com o mar.',
    accent: '#4dabf7', swatch: ['#cfeaff', '#4dabf7', '#1c5d99'],
    gravity: 0.2, wind: 7, local: 'neve', song: 'polar', water: 300,
  },
  {
    id: 'amazonia', name: 'Amazonia', desc: 'as copas seguram os tiros baixos.',
    accent: '#4ade80', swatch: ['#388e3c', '#6b4423', '#b7e4c7'],
    gravity: 0.2, wind: 4, local: 'cupuacu', song: 'mata',
  },
  {
    id: 'praia', name: 'Praia do Rio', desc: 'vento forte vindo do mar.',
    accent: '#ffd23f', swatch: ['#f0cf7a', '#1f8fd1', '#2e8b3e'],
    gravity: 0.2, wind: 12, local: 'coco', song: 'praia',
  },
  {
    id: 'paulista', name: 'Av. Paulista', desc: 'predios altos na noite de sp.',
    accent: '#ff9f1c', swatch: ['#4c566a', '#ffd36b', '#0b1026'],
    gravity: 0.2, wind: 8, local: 'pastel', song: 'cidade',
  },
  {
    id: 'lua', name: 'Lua', desc: 'gravidade baixa e nenhum vento.',
    accent: '#e5e7eb', swatch: ['#b3b3b3', '#2b6cb0', '#000000'],
    gravity: 0.08, wind: 0, local: 'estrela', song: 'lua',
  },
];

// Clima escolhido antes da partida (a Lua nao tem clima).
// wind: multiplica o vento maximo; gusts: o vento muda a cada arremesso; grav: peso dos tiros;
// noTrace: a chuva apaga o rastro do ultimo arremesso.
export const WEATHER = [
  { id: 'sol', name: 'sol e verao', desc: 'vento fraco e dia claro', col: '#ffd23f', wind: 0.5, tint: '#ffb703', alpha: 0.07 },
  { id: 'inverno', name: 'inverno e ventania', desc: 'vento forte que muda a cada vez', col: '#9ad8ff', wind: 2, minWind: 6, gusts: true, tint: '#cfe8ff', alpha: 0.12 },
  { id: 'chuva', name: 'muita chuva', desc: 'peixe molhado pesa mais. sem rastro', col: '#4dabf7', wind: 1, grav: 1.15, noTrace: true, tint: '#0b1630', alpha: 0.3 },
];
export const NO_WEATHER = { id: 'none', name: 'sem atmosfera', wind: 1 };

// wind: quanto o vento desvia; radius: tamanho da cratera; jitter: variacao da forca.
// As armas locais (local: true) sorteiam o estrago no impacto.
export const AMMO = {
  sardinha: { name: 'sardinha', wind: 0.3, radius: 14 },
  atum: { name: 'atum', wind: 1.4, radius: 26, jitter: 0.07 },
  neve: { name: 'bola de neve', wind: 1, local: true, poof: 0.2 },
  cupuacu: { name: 'cupuacu', wind: 0.15, grav: 0.8, local: true },
  coco: { name: 'coco', wind: 0.8, bounce: true, local: true },
  pastel: { name: 'pastel', wind: 1.1, split: true, local: true },
  estrela: { name: 'estrelinha', wind: 0, sparkle: true, local: true },
};

// Musicas originais
export const SONGS = {
  polar: {
    bpm: 108,
    tracks: [
      { wave: 'triangle', vol: 0.22, notes: 'E5 . G5 . C6 - B5 . A5 . G5 . E5 - . . F5 . A5 . D6 - C6 . B5 . G5 . D5 - . .' },
      { wave: 'square', vol: 0.04, notes: 'C3 . G2 . C3 . G2 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 . C3 . G2 . C3 . . .' },
      { wave: 'noise', vol: 0.02, notes: 'x . . . x . . .' },
    ],
  },
  mata: {
    bpm: 120,
    tracks: [
      { wave: 'square', vol: 0.06, notes: 'A4 . C5 D5 . E5 . G5 E5 . D5 . C5 . A4 . G4 . A4 C5 . D5 . E5 - . . D5 C5 . A4 .' },
      { wave: 'triangle', vol: 0.26, notes: 'A2 . . A2 E2 . . E2 G2 . . G2 D2 . . D2' },
      { wave: 'noise', vol: 0.03, notes: 'x . x x . x x .' },
    ],
  },
  praia: {
    bpm: 132,
    tracks: [
      { wave: 'square', vol: 0.06, notes: 'G5 . E5 G5 . E5 C5 . D5 . F5 D5 . B4 G4 . C5 . E5 C5 . G5 E5 . F5 E5 D5 . C5 - . .' },
      { wave: 'triangle', vol: 0.26, notes: 'C3 . . C3 G2 . . G2 F2 . . F2 G2 . . G2' },
      { wave: 'noise', vol: 0.035, notes: 'x . x x x . x x' },
    ],
  },
  cidade: {
    bpm: 112,
    tracks: [
      { wave: 'square', vol: 0.06, notes: 'D5 . F5 . A5 . G5 F5 E5 . C5 . . . E5 . F5 . A4 . C5 . D5 . . . F5 E5 D5 . . .' },
      { wave: 'sawtooth', vol: 0.035, notes: 'D2 . D3 . C2 . C3 . Bb1 . Bb2 . A1 . A2 .' },
      { wave: 'noise', vol: 0.025, notes: '. . x . . . x x' },
    ],
  },
  lua: {
    bpm: 80,
    tracks: [
      { wave: 'triangle', vol: 0.2, notes: 'C5 - - G5 - - E5 - - D5 - - . . . . A4 - - E5 - - C5 - - B4 - - . . . .' },
      { wave: 'triangle', vol: 0.16, notes: 'C3 - - - - - - - A2 - - - - - - - F2 - - - - - - - G2 - - - - - - -' },
    ],
  },
};
