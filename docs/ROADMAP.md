# Roadmap

## Pronto quando…
Um jogo só conta como pronto quando:
- tem de 3 a 5 fases com dificuldade crescente e algo novo em cada uma (não só velocidade);
- tem tela de seleção de fase, pausa, fim de jogo, fase completa e vitória final;
- salva as fases liberadas e o recorde (`save.js`), e o portal mostra o progresso;
- funciona só com teclado e usa apenas as ações de `input.js`, o que já o deixa pronto para controle;
- tem música e efeitos próprios, originais;
- abre a partir do portal e volta para ele com Esc;
- foi jogado de verdade no app gerado com `npm run dist`.

## Marcos

### ✅ M1: Portal + Block Drop
App Electron com ícone, a base compartilhada (input, loop, áudio, save, render) e o Block Drop com 5 fases: Aquecimento, Entulho, Acelerado, Muralha e Maré Alta.

### ✅ M2: Pixel Jumper (plataforma)
Pip, um robozinho, em 5 fases: Prado, Floresta (molas), Caverna (morcegos e blocos que desmoronam), Castelo (lava e plataformas móveis) e o chefe Golem (3 pisões na cabeça). Tem gemas, lanternas de checkpoint, 3 corações e 3 vidas, e pontuação por gemas, inimigos e tempo. A base ganhou `tiles.js`, `ui.js` e `sprite()`.

### ⬜ M3: Neon Rush (corrida)
- Estrada pseudo-3D (segmentos projetados), curvas e subidas, rivais e nitro.
- 3 a 4 pistas; é preciso terminar entre os 3 primeiros para liberar a próxima.

### ⬜ M4: Arcades rápidos
- ✅ **Star Defender**: nave com rolagem lateral em 4 setores (Cinturão, Nebulosa, Estação e Núcleo), com ondas definidas em `levels.js` e um chefe por setor (Mineradora, Medusa, Fortaleza e Nave-mãe, esta em 2 fases). Tem arma com 3 níveis, escudo, bombas e power-ups.
- **Snake Quest**: um labirinto diferente em cada fase.
- **Brick Breaker**: layouts e power-ups.

### ⬜ M5: Linux
O código dos jogos já roda igual em qualquer sistema; falta só empacotar.
- Adicionar alvos Linux no `electron-builder` (`AppImage`, que roda sem instalar, e `.deb`) com o ícone em PNG.
- O build precisa rodar num Linux (máquina, VM ou Docker com a imagem `electronuserland/builder`) ou num GitHub Actions com `ubuntu-latest`. Gerar o pacote Linux no Mac não é confiável.
- Conferir controle (Gamepad API) e áudio numa distro comum (Ubuntu/Fedora).
- Pronto quando: o AppImage abre o portal offline, salva os perfis e roda os jogos num Linux de verdade.

### ⬜ M6: Android
O Electron não roda no Android, então o caminho é outro: empacotar a mesma pasta `src/` com o **Capacitor**, que gera um app Android nativo com os arquivos dentro e funciona offline. O código dos jogos é reaproveitado sem mudanças.
- **Controles de toque:** um direcional e botões A/B/Start na tela que disparam as mesmas ações do `input.js`. Os jogos não mudam; só aparece a camada de toque quando não há teclado nem controle.
- **Controle Bluetooth:** testar a Gamepad API dentro do WebView do Android.
- **Tela:** forçar paisagem, ajustar a escala inteira para telas de celular e lidar com o entalhe da câmera (safe area).
- **Ciclo de vida:** pausar o jogo e a música quando o app vai para segundo plano.
- **Teclado na tela para nomes:** o de `profiles.js` já funciona com toque se os botões forem clicáveis.
- O build exige Android Studio / SDK. O resultado é um APK para instalar direto, sem passar pela Play Store.
- Bônus: com tela de toque, o **Sling Smash** do backlog volta a fazer sentido.
- Pronto quando: o APK instala num celular, abre offline e todos os jogos são jogáveis com toque e com controle.

## Depois
- Testar com um controle real (Xbox/PS) e ajustar o mapeamento em `input.js`.
- Tela de opções no portal (volume, remapear teclas).
- Ideias guardadas: ver [BACKLOG.md](BACKLOG.md).
