# Vintage Games

Portal de minijogos retrô offline para macOS: app Electron que carrega jogos em HTML5 Canvas + JavaScript puro (ES modules, sem framework e sem build). Textos da interface em português. Em 320x180 a fonte 3x5 remove os acentos; em 640x360 a fonte 5x7 desenha os acentos.

## Regras do projeto
- **Jogos originais.** Só o gênero/mecânica vem de clássicos. Nada de nomes, personagens, fases, músicas ou visual de jogos existentes. Isso vale também para as melodias.
- **100% offline.** Nenhuma dependência de rede em runtime: nada de CDN, fontes web ou assets baixados. Gráficos são desenhados em código e sons são gerados com Web Audio.
- **Várias fases, curtas.** Cada jogo tem de 3 a 5 fases, com progresso salvo (fases liberadas + recorde).
- **Teclado e controle.** Os jogos leem apenas ações de `input.js`, nunca `KeyboardEvent` direto. O mouse é opcional e não pode ser o único controle.
- Ideias que funcionam melhor em touch vão para `docs/BACKLOG.md` (ex.: Sling Smash).

## Estrutura
- `main.js`: casca Electron. Serve `src/` pelo protocolo `app://` e bloqueia navegação externa.
- `src/engine/`: base compartilhada; reutilize-a antes de escrever código novo.
  - `render.js`: tela lógica em duas resoluções, com escala calculada em pixels reais (Retina conta 2x): inteira quando ocupa pelo menos 90% da tela, senão estica até preencher (sem faixas pretas nas laterais): `createScreen()` = 320x180 (fonte 3x5) e `createScreen(640, 360)` = 640x360 (fonte 5x7 com acentos). `W`, `H` e `HI` exportados seguem a tela criada. Tem `rect`/`box`/`block`/`shade`, `sprite` (pixel art em strings com paleta), `text`/`stext`/`textWidth` e `lo`, que desenha em coordenadas de 320x180 em qualquer resolução (usado por `ui.js`, `profiles.js` e pelos menus dos jogos em 640x360). Para um caractere novo, adicione o glifo em `FONT` (3x5) e `FONT7` (5x7). A tecla V liga/desliga as linhas de varredura (salvo em `settings.scanlines`).
  - `input.js`: ações `left right up down a b c start back`, com `pressed`, `held`, `repeat(delay, rate)` e `confirm()`.
  - `loop.js`: `run(update, draw)` com passo fixo de 60 Hz.
  - `audio.js`: `sfx(nome)`, `playMusic(song, speed)`, `stopMusic()`. M liga/desliga o som. Efeitos novos entram na tabela `SFX`.
  - `save.js`: progresso por **jogador** (perfil com nome, até 6) e por **save** (slot): `profiles()`, `progress(jogo, perfil, slot)`, `setProgress(...)` e `ranking(jogo)`. A chave é `vintage-games:v2`; o v1, sem perfis, é migrado para "JOGADOR 1" e fica guardado como backup. Os jogos não chamam `save` direto: usam a sessão que vem do fluxo de perfis.
  - `profiles.js`: `createProfileFlow({gameId, slots, levels, title, colors, onDone, onExit})` monta as telas "quem vai jogar?", "novo jogador" (digitação ou teclado na tela) e "escolha o save". `onDone(sessao)` entrega `{label, get(), set(progresso)}`. Jogos simples usam `slots: 1`; os complexos (plataforma, corrida), `slots: 3`. Para escolher um segundo jogador, chame `reset({prompt, exclude, memo, back})` (veja o Penguin Duel).
  - `tiles.js`: `createTileMap(rows, T)` e `moveBody(map, corpo, rules)` (colisão AABB por eixo, plataformas one-way).
  - `road.js`: motor de estrada pseudo-3D das corridas. `buildTrack(trechos)` (retas `{s}` e curvas `{t, r}` em metros, com `h` de altura e marcas como `tunnel`) fecha o traçado sozinho e devolve segmentos, mapa e cruzamentos; `createRoad(ctx, {...}).render(pista, {z, x, row, cars, drawCar})` desenha o chão por linhas (o jogo passa a função `row`) e os sprites de cada segmento (`seg.sprites`). `centrifugal`/`cornerLimit` são a física de curva.
  - `ui.js`: `drawLevelSelect`, `dialog`, `pauseDialog`, `navigate` e `PAUSE_ITEMS`. Todo jogo usa essas telas para manter o mesmo visual.
- `src/portal/`: menu principal, em 640x360. Os ícones animados dos jogos ficam em `icons.js` (desenhados em 84x26 e mostrados em 2x).
- `src/games/registry.js`: lista de jogos do portal.
- `src/games/<id>/`: `index.html` (copie o do block-drop, com o mesmo CSP) + `game.js` + `levels.js`.

## Adicionar um jogo
1. Crie `src/games/<id>/` seguindo `block-drop` como modelo (jogos novos já nascem em 640x360: veja o `penguin-duel`): estados `profile → select → ready → play → pause/over/win/victory`. Esc volta um passo: da seleção de fase para a escolha de jogador, e de lá para o portal. Salve sempre por `session.set(progress)`.
2. Registre o jogo em `registry.js` com `ready: true` e desenhe o ícone em `portal/icons.js` (área de 84x26).
3. Mova o jogo de "planejado" para "pronto" em `docs/ROADMAP.md`.

## Comandos
- `npm start`: abre o app em modo desenvolvimento.
- `npm run dist`: gera `dist/mac-arm64/Vintage Games.app` (assinatura ad-hoc, sem hardened runtime). Rode de novo depois de qualquer mudança.
- `npm run web`: serve `src/` sem cache (`scripts/serve.py`) em http://localhost:8080/portal/ para testar no navegador.
- `npm run check`: verifica se dá para terminar cada fase do Pixel Jumper e pegar todas as gemas. Rode depois de mexer em `levels.js`; `--map N` imprime a fase N com régua.
- `npm run icon`: gera de novo `build/icon.png` e `build/icon.icns` a partir de `scripts/make-icon.py`.

## Armadilhas conhecidas
- O npm 11+ pode não rodar o script de instalação do Electron. Se `node_modules/electron/dist` não existir, rode `node node_modules/electron/install.js`.
- No navegador embutido com o painel oculto, `requestAnimationFrame` para. Abra a página com `?debug`: o loop passa a usar timer, e o Pixel Jumper expõe `window.pj` (`state`, `start(n)`, `teleport(col, linha)`). Para segurar teclas, dispare `KeyboardEvent('keydown', {code})` e depois o `keyup`. Os jogos rodam em tempo real: pause (Esc) antes de analisar uma captura.
- Star Defender, Block Drop, Snake Quest e Brick Breaker rodam em 640x360, mas a lógica continua em coordenadas de 320x180 (posições, tamanhos, velocidades, `levels.js` e os ganchos de `?debug`): só o desenho dobra, com `X(v) = Math.round(v * 2)` e sprites e efeitos com o dobro de detalhe. Ao mexer na jogabilidade, pense em 320x180; ao desenhar, em pixels de 640x360.
- Star Defender com `?debug` expõe `window.sd` (`state`, `start(n)`, `skipToBoss()`, `hit()`, `spawn(tipo, x, y)`). Testes longos (lutas com chefe) estouram o limite de 45 s da ferramenta de JS: rode o robô numa IIFE assíncrona, guarde os resultados em `window` e consulte depois.
- Penguin Duel (em 640x360) com `?debug` expõe `window.pd` (`state`, `start(n)`, `aim(angulo, forca, municao)`, `plan()` e `setWind(v)`). O terreno é uma máscara de pixels de 640x360 (`terrain.js`): depois de cada explosão, tudo que não está ligado à linha de baixo da tela cai. Os perfis do terreno são escritos em 320x180 e amostrados em dobro com `up()`.
- Para testar 640x360 nítido no navegador embutido, use uma janela de 1280x720 (2x); abaixo de 640 de largura a escala fica fracionária.
- Block Drop com `?debug` expõe `window.bd` (`state`, `start(n)`, `fill(linhas, buraco)`). Para testar a limpeza de linhas, preencha a linha de baixo menos as colunas da peça atual e solte com espaço.
- Snake Quest com `?debug` expõe `window.sq` (`state`, `start(n)`, `snake`, `portals`, `blocked`, `cell`, `turn(dir)`, `eat()`); Brick Breaker expõe `window.bb` (`state`, `start(n)`, `clear()`, `power(L|M|F|S|V)`). Para robôs: no Snake, faça uma busca em largura até a fruta e chame `turn`; no Brick, iguale `bb.state.paddle.x` ao `x` da bola. Com o painel oculto o timer fica lento: as fases levam minutos.
- Formula Pixel com `?debug` expõe `window.fp` (`state`, `track`, `start(pista)`, `skipLights()`, `autopilot()`, `teleport(seg, x)`, `sim(quadros)`). `sim` roda a lógica sem esperar o relógio: com piloto automático, uma corrida inteira leva menos de 1 s. Enter na corrida (com `?debug`) liga o piloto automático.
- Neon Rush com `?debug` expõe `window.nr` (`state`, `track`, `start(pista)`, `skipCount()`, `autopilot()`, `teleport(seg, x)`, `unlock()`, `sim(quadros)`), igual ao `fp`. A nave anda mais de um segmento por quadro: para detectar algo na pista (rampa, vão), olhe alguns segmentos à frente, não só o atual.
- Pixel Jumper: o pulo sobe no máximo 3 tiles (9 com mola). Uma plataforma precisa estar no máximo 3 linhas acima do chão de onde se pula: com chão na linha 12, a plataforma vai na linha 9 ou abaixo.
- Para testar sem depender da sorte, sobrescreva `Math.random` antes de `startLevel` (ele é usado no saco de peças e nos buracos do entulho).
- O progresso do app (Electron, origem `app://`) e o do navegador (localhost) ficam em lugares separados. Nunca apague o save do app do usuário em testes; no navegador, limpe o `localStorage` ao terminar.
- Quando um nome está sendo digitado (`setTextCapture`), as teclas M e F não ativam o mudo nem a tela cheia: ao criar um atalho global novo, cheque `isCapturingText()`.
- O shell do Claude não acessa as credenciais do Git. Faça o push pelo Terminal do usuário.
