// Pixel art do Star Defender. '.' é transparente.

// Nave do jogador (olhando para a direita); 'o' é a chama do motor
export const SHIP = [
  '..dd..........',
  '..dbbb........',
  '.ddbbbbbbb....',
  'oddbbwwbbbbbbc',
  '.ddbbbbbbb....',
  '..dbbb........',
  '..dd..........',
];
export const SHIP_PAL = { b: '#b05cff', d: '#6d28d9', w: '#7cfff0', c: '#ffffff' };

export const DRONE = [
  '...rrrr...',
  '.rrrrrrrr.',
  'rryyrryyrr',
  '.rrrrrrrr.',
  '..r....r..',
];
export const DRONE_PAL = { r: '#ff4d6d', y: '#ffd23f' };

export const SHOOTER = [
  '.......oo..',
  '....ooooo..',
  '..ooooooooo',
  'yyoowoooooo',
  '..ooooooooo',
  '....ooooo..',
  '.......oo..',
];
export const SHOOTER_PAL = { o: '#ff9f1c', y: '#ffd23f', w: '#0b1630' };

export const ZIG = [
  '......gg.',
  '....gggg.',
  '..ggggggg',
  'gggkgggg.',
  '..ggggggg',
  '....gggg.',
  '......gg.',
];
export const ZIG_PAL = { g: '#4ade80', k: '#0b1630' };

export const KAMI = [
  '....rr.',
  '..rrrrr',
  'yrrrrrr',
  '..rrrrr',
  '....rr.',
];
export const KAMI_PAL = { r: '#f43f5e', y: '#ffd23f' };

// Mesma paleta, tudo branco (piscar ao levar tiro)
export const white = (pal) => Object.fromEntries(Object.keys(pal).map((k) => [k, '#ffffff']));
