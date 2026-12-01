// Pixel art do Star Defender, desenhada para 640x360 (o dobro do tamanho lógico). '.' é transparente.

// Nave do jogador (olhando para a direita), 28x14; 'o' é a chama do motor
export const SHIP = [
  '....kkk.....................',
  '....kddl....................',
  '....kdbbll..................',
  '...kkdbbbbll................',
  '..kkddbbbbbbll..............',
  '.kkddbbbbllllllbbl..........',
  'okddbbbwwWWbbbbbbbbbbbbbllcc',
  'okddbbbwwwwbbbbbbbbbbbbbddcc',
  '.kkddbbbbddddddbbd..........',
  '..kkddbbbbbbdd..............',
  '...kkdbbbbdd................',
  '....kdbbdd..................',
  '....kddd....................',
  '....kkk.....................',
];
export const SHIP_PAL = { b: '#b05cff', l: '#d8a6ff', d: '#6d28d9', k: '#3b1773', w: '#7cfff0', W: '#ffffff', c: '#ffffff' };

// Disco com dois olhos e pernas, 20x10
export const DRONE = [
  '.......RRRRRR.......',
  '....RRrrrrrrrrRR....',
  '..RrrrrrrrrrrrrrrR..',
  '.rrryyyrrrrrryyyrrr.',
  'rrrryYyrrddrryYyrrrr',
  '.ddrrrrrrrrrrrrrrdd.',
  '..ddddrrrrrrrrdddd..',
  '....dd........dd....',
  '...dd..........dd...',
  '..dd............dd..',
];
export const DRONE_PAL = { r: '#ff4d6d', R: '#ff9fb0', d: '#a3243f', y: '#ffd23f', Y: '#ffffff' };

// Atirador (cano amarelo à esquerda), 22x14
export const SHOOTER = [
  '..............OOOO....',
  '..............oooo....',
  '........OOOOOOoooo....',
  '........oooooooooodd..',
  '....OOOOoooooooooooood',
  '....oooooooooooooooodd',
  'yyYYoooowwwWoooooooodd',
  'yyYYoooowwwwoooooooodd',
  '....oooooooooooooooodd',
  '....ddddoooooooooooood',
  '........ddddoooooodd..',
  '........dddddddddd....',
  '..............oooo....',
  '..............dddd....',
];
export const SHOOTER_PAL = { o: '#ff9f1c', O: '#ffc56b', d: '#b45309', y: '#ffd23f', Y: '#fff3b0', w: '#0b1630', W: '#7cfff0' };

// Ponta de flecha verde que quica, 18x14
export const ZIG = [
  '............GG....',
  '...........GggG...',
  '........GGGgggggG.',
  '.......Gggggggggdd',
  '....GGGggggggggdd.',
  '...Gggggggggggdd..',
  'GGgggkkKggggggd...',
  'ddgggkkkggggggG...',
  '...dgggggggggggGG.',
  '....dddggggggggggG',
  '.......dgggggggggd',
  '........dddggggdd.',
  '...........dggd...',
  '............dd....',
];
export const ZIG_PAL = { g: '#4ade80', G: '#a7f3c0', d: '#15803d', k: '#0b1630', K: '#7cfff0' };

// Dardo kamikaze (ponta amarela à esquerda), 14x10
export const KAMI = [
  '........RR....',
  '......RRrr....',
  '....RRrrrrrRRR',
  '..rrrrrrrrrrrr',
  'YYrrwwrrrrrrdd',
  'yyrrwwrrrrrrdd',
  '..rrrrrrrrrrrr',
  '....ddrrrrrddd',
  '......ddrr....',
  '........dd....',
];
export const KAMI_PAL = { r: '#f43f5e', R: '#fda4af', d: '#9f1239', y: '#ffd23f', Y: '#ffffff', w: '#0b1630' };

// Mesma paleta, tudo branco (piscar ao levar tiro)
export const white = (pal) => Object.fromEntries(Object.keys(pal).map((k) => [k, '#ffffff']));
