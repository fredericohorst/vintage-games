// Lista de jogos do portal. Para adicionar um jogo: crie src/games/<id>/index.html,
// troque `ready` para true e desenhe o ícone em src/portal/icons.js.
export const GAMES = [
  { id: 'block-drop', title: 'Block Drop', genre: 'Puzzle', levels: 5, ready: true, color: '#33d6ff' },
  { id: 'pixel-jumper', title: 'Pixel Jumper', genre: 'Plataforma', levels: 5, ready: false, color: '#ff4d6d' },
  { id: 'neon-rush', title: 'Neon Rush', genre: 'Corrida', levels: 4, ready: false, color: '#ff3ea5' },
  { id: 'snake-quest', title: 'Snake Quest', genre: 'Arcade', levels: 5, ready: false, color: '#4ade80' },
  { id: 'brick-breaker', title: 'Brick Breaker', genre: 'Arcade', levels: 5, ready: false, color: '#ffd23f' },
  { id: 'star-defender', title: 'Star Defender', genre: 'Nave', levels: 4, ready: false, color: '#b05cff' },
];
