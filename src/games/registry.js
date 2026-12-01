// Lista de jogos do portal. Para adicionar um jogo: crie src/games/<id>/index.html,
// troque `ready` para true e desenhe o ícone em src/portal/icons.js.
export const GAMES = [
  { id: 'block-drop', title: 'Block Drop', genre: 'Puzzle', levels: 5, ready: true, color: '#33d6ff' },
  { id: 'pixel-jumper', title: 'Pixel Jumper', genre: 'Plataforma', levels: 5, ready: true, color: '#4ade80' },
  { id: 'neon-rush', title: 'Neon Rush', genre: 'Corrida', levels: 4, unit: 'pistas', ready: true, color: '#ff3ea5' },
  { id: 'snake-quest', title: 'Snake Quest', genre: 'Arcade', levels: 5, ready: true, color: '#4ade80' },
  { id: 'brick-breaker', title: 'Brick Breaker', genre: 'Arcade', levels: 5, ready: true, color: '#ffd23f' },
  { id: 'star-defender', title: 'Star Defender', genre: 'Nave', levels: 4, ready: true, color: '#b05cff' },
  { id: 'formula-pixel', title: 'Formula Pixel', genre: 'Corrida', levels: 5, unit: 'pistas', ready: true, color: '#e8202a' },
  { id: 'penguin-duel', title: 'Penguin Duel', genre: 'Duelo', levels: 6, ready: true, color: '#9ad8ff' },
];
