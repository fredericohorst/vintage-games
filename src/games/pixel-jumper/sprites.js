// Pixel art do Pixel Jumper. Cada string é uma linha; '.' é transparente.

// Pip, o robozinho (10x12, olhando para a direita)
export const HERO_TOP = [
  '....y.....',
  '....d.....',
  '.bbbbbbbb.',
  'bvvvvvvvvb',
  'bvvvvevevb',
  'bvvvvvvvvb',
  '.bbbbbbbb.',
  '..dbbbbd..',
  '.dbbwwbbd.',
  '..bbbbbb..',
];
export const LEGS = {
  idle: ['..d....d..', '.ff....ff.'],
  walkA: ['...d..d...', '..ff.ff...'],
  walkB: ['.d......d.', 'ff......ff'],
  jump: ['..dd..dd..', '..........'],
};
export const HERO_PAL = { y: '#ffd23f', d: '#1e7fa8', b: '#33d6ff', v: '#0b1630', e: '#7cfff0', w: '#ffd23f', f: '#ff4d6d' };
export const HERO_DEAD_PAL = { ...HERO_PAL, e: '#ff4d6d', b: '#7aa7b8' };

export const SLIME_A = [
  '...gggg...',
  '.gggggggg.',
  'gggggggggg',
  'ggwkggwkgg',
  'gggggggggg',
  'gggggggggg',
  'gggggggggg',
  '.dddddddd.',
];
export const SLIME_B = [
  '..........',
  '...gggg...',
  '.gggggggg.',
  'ggwkggwkgg',
  'gggggggggg',
  'gggggggggg',
  'gggggggggg',
  'dddddddddd',
];
export const SLIME_PAL = { g: '#4ade80', d: '#15803d', w: '#ffffff', k: '#000000' };

// Espinhento: não dá para pisar
export const SPIKY_A = [
  '.w.w.w.w..',
  'wpwpwpwpw.',
  'pppppppppp',
  'pppppppkwp',
  'pppppppppp',
  'pppppppppn',
  '.pppppppp.',
  '.o..o..o..',
];
export const SPIKY_B = [...SPIKY_A.slice(0, 7), '..o..o..o.'];
export const SPIKY_PAL = { w: '#e5e7eb', p: '#7c3aed', k: '#000000', n: '#f472b6', o: '#4c1d95' };

export const BAT_A = [
  'w........w',
  'ww.bbbb.ww',
  'wwbbbbbbww',
  '.bbrbbrbb.',
  '..bbbbbb..',
  '...b..b...',
];
export const BAT_B = [
  '...bbbb...',
  '..bbbbbb..',
  'wbbrbbrbbw',
  'wwbbbbbbww',
  'ww......ww',
  'w........w',
];
export const BAT_PAL = { w: '#a855f7', b: '#581c87', r: '#ff4d6d' };

export const GEM = [
  '...w...',
  '..wcc..',
  '.wcccc.',
  'wcccccd',
  '.ccccd.',
  '..ccd..',
  '...d...',
];
export const GEM_PAL = { w: '#ffffff', c: '#33d6ff', d: '#1e7fa8' };

export const HEART = [
  '.rr.rr.',
  'rwrrrrr',
  'rrrrrrr',
  '.rrrrr.',
  '..rrr..',
  '...r...',
];
export const HEART_PAL = { r: '#ff4d6d', w: '#ffffff' };
export const HEART_EMPTY = { r: '#3a3a48', w: '#4b5563' };
