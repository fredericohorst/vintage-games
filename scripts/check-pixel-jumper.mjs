// Verificação aproximada das fases do Pixel Jumper: dá para chegar ao portal e pegar todas as gemas?
// Usa os limites de pulo do jogo: sobe até 3 tiles (9 com mola), alcança ~4–5 tiles na horizontal.
// Uso: node scripts/check-pixel-jumper.mjs [--map N]  (--map imprime a fase N com régua)
import { LEVELS } from '../src/games/pixel-jumper/levels.js';

const SOLID = new Set('#=cS');
const args = process.argv.slice(2);
const showMap = args.includes('--map') ? Number(args[args.indexOf('--map') + 1]) : -1;
let failures = 0;

LEVELS.forEach((L, i) => {
  const rows = L.rows, h = rows.length, w = rows[0].length;
  const get = (x, y) => (x < 0 || x >= w ? '#' : y < 0 || y >= h ? '.' : rows[y][x]);
  const support = (c) => SOLID.has(c) || c === '-';
  const stands = new Map(); // "x,y" -> { x, y, spring }
  const add = (x, y, spring = false) => { if (x >= 0 && x < w && y >= 0 && y < h) stands.set(`${x},${y}`, { x, y, spring }); };

  let start = null, exit = null, boss = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = get(x, y);
    if (c === 'P') start = { x, y };
    if (c === 'E') exit = { x, y };
    if (c === 'B') boss = true;
    if (!SOLID.has(c) && c !== '^' && c !== 'L' && support(get(x, y + 1))) add(x, y, get(x, y + 1) === 'S');
    if (c === 'm') for (let dx = -3; dx <= 5; dx++) add(x + dx, y - 1);
    if (c === 'M') for (let dy = -3; dy <= 3; dy++) for (let dx = 0; dx <= 2; dx++) add(x + dx, y - 1 + dy);
  }

  const canReach = (a, b) => {
    const up = a.y - b.y, dx = Math.abs(b.x - a.x);
    if (up > (a.spring ? 9 : 3)) return false;
    if (up > 0) return dx <= 4;
    if (up === 0) return dx <= 5;
    return dx <= Math.min(8, 5 - up);
  };

  const list = [...stands.values()];
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [stands.get(`${start.x},${start.y}`)];
  while (queue.length) {
    const a = queue.shift();
    for (const b of list) {
      const k = `${b.x},${b.y}`;
      if (!seen.has(k) && canReach(a, b)) { seen.add(k); queue.push(b); }
    }
  }
  const reached = list.filter((s) => seen.has(`${s.x},${s.y}`));

  const problems = [];
  if (!boss && (!exit || !seen.has(`${exit.x},${exit.y}`))) problems.push('portal de saida inalcancavel');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = get(x, y);
    if (c !== 'g' && c !== 'h') continue;
    const ok = reached.some((s) => Math.abs(s.x - x) <= 2 && s.y - y >= 0 && s.y - y <= (s.spring ? 9 : 3));
    if (!ok) problems.push(`${c === 'g' ? 'gema' : 'coracao'} inalcancavel em (${x},${y})`);
  }
  const gems = rows.join('').split('g').length - 1;
  console.log(`${problems.length ? 'FALHA' : 'ok   '}  fase ${i + 1} ${L.name.padEnd(9)} ${w} colunas, ${gems} gemas`);
  problems.forEach((p) => console.log('       - ' + p));
  failures += problems.length;

  if (showMap === i + 1) {
    const ruler = Array.from({ length: w }, (_, x) => (x % 10 === 0 ? String((x / 10) % 10) : ' ')).join('');
    console.log('    ' + ruler);
    rows.forEach((r, y) => console.log(String(y).padStart(3) + ' ' + r));
  }
});

process.exit(failures ? 1 : 0);
