// Entrada unificada: teclado + controle (Gamepad API, mapeamento "standard").
// Os jogos só falam em ações: left/right/up/down/a/b/c/start/back.

const KEYMAP = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  a: ['KeyZ', 'KeyJ'],
  b: ['KeyX', 'KeyK'],
  c: ['Space', 'KeyL'],
  start: ['Enter', 'KeyP'],
  back: ['Escape', 'Backspace'],
};

// Botões do mapeamento standard: 0=A 1=B 2=X 3=Y 8=Select 9=Start 12-15=direcional
const PADMAP = {
  a: [0], b: [1], c: [2, 3], start: [9], back: [8],
  up: [12], down: [13], left: [14], right: [15],
};

const ACTIONS = Object.keys(KEYMAP);
const MAPPED = new Set(Object.values(KEYMAP).flat());
const keys = new Set();
const tapped = new Set(); // teclas apertadas e soltas dentro do mesmo frame
const frames = Object.fromEntries(ACTIONS.map((a) => [a, 0]));

// Captura de texto (digitar nome): letras, números, Backspace, Enter e Esc vão para o handler
// e não viram ações. Setas continuam navegando.
let textHandler = null;
export function setTextCapture(fn) {
  textHandler = fn;
  keys.clear();
}
export const isCapturingText = () => !!textHandler;

addEventListener('keydown', (e) => {
  if (textHandler && !e.metaKey && !e.ctrlKey &&
      (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Escape')) {
    e.preventDefault();
    if (!e.repeat || e.key === 'Backspace') textHandler(e.key);
    return;
  }
  if (MAPPED.has(e.code)) e.preventDefault();
  keys.add(e.code);
  tapped.add(e.code);
  input.device = 'keyboard';
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function pads() {
  if (!navigator.getGamepads) return [];
  return [...navigator.getGamepads()].filter(Boolean);
}

export const input = {
  device: 'keyboard',

  // Chamado uma vez por tick pelo loop
  update() {
    const list = pads();
    for (const a of ACTIONS) {
      let down = KEYMAP[a].some((k) => keys.has(k) || tapped.has(k));
      for (const p of list) {
        const btn = PADMAP[a].some((i) => p.buttons[i]?.pressed);
        const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
        const stick =
          (a === 'left' && ax < -0.5) || (a === 'right' && ax > 0.5) ||
          (a === 'up' && ay < -0.5) || (a === 'down' && ay > 0.5);
        if (btn || stick) { down = true; this.device = 'gamepad'; }
      }
      frames[a] = down ? frames[a] + 1 : 0;
    }
    tapped.clear();
  },

  held: (a) => frames[a] > 0,
  pressed: (a) => frames[a] === 1,
  // Auto-repetição: dispara ao apertar e depois a cada `rate` frames após `delay`
  repeat(a, delay = 12, rate = 4) {
    const f = frames[a];
    return f === 1 || (f > delay && (f - delay) % rate === 0);
  },
  confirm() { return this.pressed('a') || this.pressed('start'); },
  gamepadConnected: () => pads().length > 0,
};
