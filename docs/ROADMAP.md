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

## Depois
- Testar com um controle real (Xbox/PS) e ajustar o mapeamento em `input.js`.
- Tela de opções no portal (volume, remapear teclas).
- Ideias guardadas: ver [BACKLOG.md](BACKLOG.md).
