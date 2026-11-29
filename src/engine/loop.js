import { input } from './input.js';

// Loop com passo fixo de 60 Hz: a lógica roda igual em telas de 60, 120 ou 144 Hz.
export function run(update, draw) {
  const STEP = 1000 / 60;
  // Com ?debug usa timer em vez de requestAnimationFrame (que para em abas/painéis ocultos durante testes)
  const nextFrame = location.search.includes('debug')
    ? (cb) => setTimeout(() => cb(performance.now()), 16)
    : (cb) => requestAnimationFrame(cb);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(now - last, 250);
    last = now;
    let n = 0;
    while (acc >= STEP && n < 5) {
      input.update();
      update();
      acc -= STEP;
      n++;
    }
    if (n === 5) acc = 0;
    draw();
    nextFrame(frame);
  }
  nextFrame(frame);
}
