// Mapa em tiles (grade de caracteres) + movimento com colisão por eixo (AABB).

export function createTileMap(rows, T) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(w, '.').split(''));
  return {
    w, h, T, grid,
    // Fora das laterais conta como parede ('|'); acima/abaixo é vazio
    get(tx, ty) {
      if (tx < 0 || tx >= w) return '|';
      if (ty < 0 || ty >= h) return '.';
      return grid[ty][tx];
    },
    set(tx, ty, c) {
      if (tx >= 0 && tx < w && ty >= 0 && ty < h) grid[ty][tx] = c;
    },
  };
}

// Move o corpo b ({x,y,w,h,vx,vy}) pelo mapa. rules.solid(c) / rules.oneWay(c) dizem o que bloqueia.
// Plataformas "one-way" só seguram quem vem de cima.
export function moveBody(map, b, rules) {
  const T = map.T;
  const res = { hitX: false, ceiling: false, ground: false, grounds: [] };

  if (b.vx) {
    b.x += b.vx;
    const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
    const tx = b.vx > 0 ? Math.floor((b.x + b.w - 0.01) / T) : Math.floor(b.x / T);
    for (let ty = y0; ty <= y1; ty++) {
      if (!rules.solid(map.get(tx, ty))) continue;
      b.x = b.vx > 0 ? tx * T - b.w : (tx + 1) * T;
      res.hitX = true;
      break;
    }
  }

  if (b.vy) {
    const prevBottom = b.y + b.h;
    b.y += b.vy;
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    if (b.vy > 0) {
      const ty = Math.floor((b.y + b.h - 0.01) / T);
      for (let tx = x0; tx <= x1; tx++) {
        const c = map.get(tx, ty);
        if (rules.solid(c) || (rules.oneWay(c) && prevBottom <= ty * T + 0.01)) res.grounds.push({ tx, ty, c });
      }
      if (res.grounds.length) {
        b.y = res.grounds[0].ty * T - b.h;
        b.vy = 0;
        res.ground = true;
      }
    } else {
      const ty = Math.floor(b.y / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (!rules.solid(map.get(tx, ty))) continue;
        b.y = (ty + 1) * T;
        b.vy = 0;
        res.ceiling = true;
        break;
      }
    }
  }
  return res;
}
