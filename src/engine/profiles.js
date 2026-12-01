// Fluxo "quem vai jogar?" comum a todos os jogos: escolher/criar/apagar jogador e,
// nos jogos com slots, escolher/apagar o save. Ao terminar chama onDone(sessao), onde
// sessao = { profile, slot, label, get(), set(progresso) }.
// Jogos de dupla chamam reset({ prompt, exclude, memo }) para escolher o segundo jogador:
// `exclude` esconde o id do primeiro e `memo` separa o "ultimo escolhido" de cada lado.
import { lo, shade } from './render.js';
import { input, setTextCapture } from './input.js';
import { sfx } from './audio.js';
import { save, MAX_PROFILES } from './save.js';
import { dialog, navigate, wavyTitle } from './ui.js';

// Desenhado em coordenadas de 320x180 com `lo`: serve às duas resoluções
const { rect, box, block, text, stext } = lo;
const W = 320, H = 180;
const MAX_NAME = 10;
// Teclado na tela (para controle): 10 colunas
const KEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ' ', '<', 'OK'];
const COLS = 10;
const keyLabel = (k) => (k === ' ' ? 'esp' : k === '<' ? '<-' : k);

export function createProfileFlow({ gameId, slots = 1, levels, title, colors, onDone, onExit }) {
  let screen = 'who'; // who | name | slot
  let sel = 0, slotSel = 0, keySel = 0, name = '', profile = null;
  let msg = '', msgT = 0, confirm = null;
  let prompt = 'quem vai jogar?', exclude = null, memo = gameId, backTo = 'portal';

  const list = () => save.profiles().filter((p) => p.id !== exclude);
  const canAdd = () => save.profiles().length < MAX_PROFILES;
  const rows = () => list().length + (canAdd() ? 1 : 0);

  function reset(opts = {}) {
    prompt = opts.prompt || 'quem vai jogar?';
    backTo = opts.back || 'portal';
    exclude = opts.exclude || null;
    memo = opts.memo ? `${gameId}:${opts.memo}` : gameId;
    screen = 'who';
    confirm = null;
    const last = save.settings().lastProfile[memo];
    sel = Math.max(0, list().findIndex((p) => p.id === last));
  }

  function flash(m) { msg = m; msgT = 100; sfx('locked'); }

  function choose(p) {
    profile = p;
    const s = save.settings();
    save.setSettings({ lastProfile: { ...s.lastProfile, [memo]: p.id } });
    if (slots > 1) {
      screen = 'slot';
      slotSel = s.lastSlot[`${gameId}:${p.id}`] ?? 0;
    } else finish(0);
  }

  function finish(slot) {
    const s = save.settings();
    if (slots > 1) save.setSettings({ lastSlot: { ...s.lastSlot, [`${gameId}:${profile.id}`]: slot } });
    const p = profile;
    onDone({
      profile: p, slot,
      label: slots > 1 ? `${p.name} - save ${slot + 1}` : p.name,
      get: () => save.progress(gameId, p.id, slot),
      set: (v) => save.setProgress(gameId, p.id, slot, v),
    });
  }

  // ----- Digitar nome -----
  function startName() { screen = 'name'; name = ''; keySel = 0; setTextCapture(onKey); }
  function stopName(to = 'who') { setTextCapture(null); screen = to; }
  function typeChar(ch) {
    if (name.length >= MAX_NAME) return flash(`maximo ${MAX_NAME} letras`);
    if (ch === ' ' && (!name || name.endsWith(' '))) return;
    name += ch; sfx('select');
  }
  function erase() { if (name) { name = name.slice(0, -1); sfx('move'); } }
  function submitName() {
    const n = name.trim();
    if (!n) return flash('digite um nome');
    if (save.profiles().some((p) => p.name === n)) return flash('esse nome ja existe');
    stopName();
    const p = save.addProfile(n);
    sel = list().length - 1;
    sfx('confirm');
    choose(p);
  }
  function onKey(k) {
    if (k === 'Enter') submitName();
    else if (k === 'Escape') { sfx('back'); stopName(); }
    else if (k === 'Backspace') erase();
    else if (/^[a-z0-9 ]$/i.test(k)) typeChar(k.toUpperCase());
  }
  function pressKey() {
    const k = KEYS[keySel];
    if (k === 'OK') submitName();
    else if (k === '<') erase();
    else typeChar(k);
  }

  function update() {
    if (msgT > 0) msgT--;
    if (confirm) {
      if (input.confirm()) { confirm.action(); confirm = null; sfx('back'); }
      else if (input.pressed('back') || input.pressed('b')) { confirm = null; sfx('select'); }
      return;
    }
    if (screen === 'who') {
      const ps = list();
      sel = Math.min(navigate(sel, Math.max(1, rows())), rows() - 1);
      if (input.confirm()) {
        sfx('confirm');
        if (sel < ps.length) choose(ps[sel]);
        else startName();
      } else if (input.pressed('b') && sel < ps.length) {
        const p = ps[sel];
        confirm = {
          title: `apagar ${p.name}?`, sub: 'todo o progresso em todos os jogos some',
          action: () => { save.removeProfile(p.id); sel = 0; },
        };
        sfx('pause');
      } else if (input.pressed('back')) { sfx('back'); onExit(); }
    } else if (screen === 'name') {
      const n = KEYS.length;
      if (input.repeat('left')) { keySel = (keySel + n - 1) % n; sfx('select'); }
      if (input.repeat('right')) { keySel = (keySel + 1) % n; sfx('select'); }
      if (input.repeat('up') && keySel >= COLS) { keySel -= COLS; sfx('select'); }
      if (input.repeat('down') && keySel + COLS < n) { keySel += COLS; sfx('select'); }
      if (input.pressed('a')) pressKey(); // controle: A aperta a tecla da tela
      if (input.pressed('b')) erase(); // controle: B apaga
      if (input.pressed('start')) submitName(); // controle: Start confirma
      if (input.pressed('back')) { sfx('back'); stopName(); } // controle: Select volta
    } else if (screen === 'slot') {
      slotSel = navigate(slotSel, slots);
      if (input.confirm()) { sfx('confirm'); finish(slotSel); }
      else if (input.pressed('b') && save.hasProgress(gameId, profile.id, slotSel)) {
        const s = slotSel;
        confirm = {
          title: `apagar save ${s + 1}?`, sub: `de ${profile.name} neste jogo`,
          action: () => save.clearProgress(gameId, profile.id, s),
        };
        sfx('pause');
      } else if (input.pressed('back')) { sfx('back'); screen = 'who'; }
    }
  }

  // ----- Desenho -----
  function background(t) {
    rect(ctx0, 0, 0, W, H, '#0a0a1f');
    ctx0.globalAlpha = 0.07;
    for (let i = 0; i < 24; i++) {
      const x = (i * 41) % W, y = ((t * 0.15 * (1 + (i % 3)) + i * 53) % (H + 16)) - 16;
      rect(ctx0, x, y, 6, 6, colors[i % colors.length]);
    }
    ctx0.globalAlpha = 1;
    wavyTitle(ctx0, title, 10, colors, t);
  }

  function summary(p) {
    let unlocked = 0, done = false, score = 0;
    for (let s = 0; s < slots; s++) {
      if (!save.hasProgress(gameId, p.id, s)) continue;
      const pr = save.progress(gameId, p.id, s);
      unlocked = Math.max(unlocked, pr.unlocked); done ||= pr.done;
      score = Math.max(score, save.totalScore(pr));
    }
    if (!unlocked) return ['novo neste jogo', '#6b7280'];
    return [done ? `completo! ${score} pts` : `fase ${unlocked}/${levels}  ${score} pts`, done ? '#ffd23f' : '#9ca3af'];
  }

  let ctx0;
  function draw(ctx, t) {
    ctx0 = ctx;
    background(t);
    const blink = (t >> 3) % 2;

    if (screen === 'who') {
      text(ctx, prompt, W / 2, 32, '#ffffff', 1, 'center');
      const ps = list();
      const y0 = 44;
      ps.forEach((p, i) => {
        const y = y0 + i * 17, active = i === sel;
        box(ctx, 70, y, 180, 15, active ? '#1a1a3a' : '#10101f', active ? (blink ? p.color : shade(p.color, 0.4)) : '#25254a');
        if (active) text(ctx, '>', 62, y + 5, p.color);
        block(ctx, 75, y + 4, 7, p.color);
        text(ctx, p.name, 87, y + 5, '#ffffff');
        const [s, c] = summary(p);
        text(ctx, s, 245, y + 5, c, 1, 'right');
      });
      if (canAdd()) {
        const i = ps.length, y = y0 + i * 17, active = i === sel;
        box(ctx, 70, y, 180, 15, active ? '#1a1a3a' : '#10101f', active ? (blink ? '#4ade80' : '#bbf7d0') : '#25254a');
        if (active) text(ctx, '>', 62, y + 5, '#4ade80');
        text(ctx, '+ novo jogador', 87, y + 5, '#4ade80');
      }
      if (!ps.length) text(ctx, 'crie seu jogador para salvar o progresso', W / 2, y0 + 24, '#9ca3af', 1, 'center');
      text(ctx, ps.length ? `enter escolher   x apagar   esc ${backTo}` : `enter criar   esc ${backTo}`, W / 2, H - 8, '#6b7280', 1, 'center');
    } else if (screen === 'name') {
      text(ctx, 'novo jogador: digite o nome', W / 2, 32, '#ffffff', 1, 'center');
      box(ctx, 90, 42, 140, 18, '#05050c', '#4ade80');
      stext(ctx, name + (blink && name.length < MAX_NAME ? '_' : ''), 96, 46, '#ffffff', 2);
      const kx = (W - COLS * 20) / 2, ky = 68;
      KEYS.forEach((k, i) => {
        const x = kx + (i % COLS) * 20, y = ky + Math.floor(i / COLS) * 15, active = i === keySel;
        box(ctx, x + 1, y, 18, 13, active ? '#1a3a2a' : '#10101f', active ? '#4ade80' : '#25254a');
        text(ctx, keyLabel(k), x + 10, y + 4, active ? '#ffffff' : '#9ca3af', 1, 'center');
      });
      if (msgT > 0) text(ctx, msg, W / 2, 132, '#ff4d6d', 1, 'center');
      text(ctx, 'teclado: digite, enter ok, esc volta', W / 2, H - 18, '#6b7280', 1, 'center');
      text(ctx, 'controle: a tecla, b apaga, start ok', W / 2, H - 9, '#6b7280', 1, 'center');
    } else if (screen === 'slot') {
      text(ctx, `${profile.name}: escolha o save`, W / 2, 32, profile.color, 1, 'center');
      for (let s = 0; s < slots; s++) {
        const y = 46 + s * 34, active = s === slotSel;
        box(ctx, 50, y, 220, 30, active ? '#1a1a3a' : '#10101f', active ? (blink ? profile.color : shade(profile.color, 0.4)) : '#25254a');
        if (active) text(ctx, '>', 42, y + 12, profile.color);
        stext(ctx, `save ${s + 1}`, 58, y + 6, '#ffffff', 2);
        if (save.hasProgress(gameId, profile.id, s)) {
          const pr = save.progress(gameId, profile.id, s);
          text(ctx, pr.done ? 'completo!' : `fase ${pr.unlocked}/${levels}`, 262, y + 7, pr.done ? '#ffd23f' : '#ffffff', 1, 'right');
          text(ctx, `${save.totalScore(pr)} pontos`, 262, y + 17, '#9ca3af', 1, 'right');
        } else {
          text(ctx, 'vazio - novo jogo', 262, y + 12, '#6b7280', 1, 'right');
        }
      }
      text(ctx, 'enter jogar   x apagar save   esc voltar', W / 2, H - 8, '#6b7280', 1, 'center');
    }

    if (confirm) dialog(ctx, [[confirm.title, '#ff4d6d', 2], [confirm.sub, '#9ca3af'], ['enter sim   esc nao', '#ffffff']], '#ff4d6d', 52, 220);
  }

  reset();
  return { update, draw, reset };
}
