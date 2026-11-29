# Vintage Games

Portal de minijogos retrô **offline**, com jogos originais em gêneros clássicos. Os gráficos (pixel art) e os sons (chiptune) são gerados em código, sem nenhum download.

## Jogos

| Jogo | Gênero | Status |
|---|---|---|
| Block Drop | Puzzle de blocos que caem, 5 fases | ✅ jogável |
| Pixel Jumper | Plataforma com rolagem lateral, 4 fases + chefe | ✅ jogável |
| Neon Rush | Corrida | em breve |
| Star Defender | Nave com rolagem lateral, 4 setores com chefes | ✅ jogável |
| Snake Quest, Brick Breaker | Arcade | em breve |

Próximos passos em [docs/ROADMAP.md](docs/ROADMAP.md); ideias guardadas para depois em [docs/BACKLOG.md](docs/BACKLOG.md).

## Jogadores e saves

Ao entrar em um jogo, escolha quem vai jogar ou crie um **novo jogador** com nome (até 6). Cada jogador tem o próprio progresso em todos os jogos. Nos jogos maiores (Pixel Jumper e, depois, Neon Rush) cada jogador ainda tem **3 saves**. Na tela de escolha, **X** apaga o jogador ou o save selecionado, sempre com confirmação. O portal mostra o melhor recorde de cada jogo e quem fez.

## Rodar como app (Electron)

Precisa de Node.js (`brew install node`).

```bash
npm install
```

Se o `npm start` reclamar que o Electron não foi instalado (o npm 11+ pode bloquear o script que baixa o Electron), rode:

```bash
node node_modules/electron/install.js
```

```bash
npm start
```

Para gerar o `.app` com o ícone (sai em `dist/mac-arm64/Vintage Games.app`; dá para arrastar para Aplicativos):

```bash
npm run dist
```

## Rodar no navegador (desenvolvimento)

```bash
npm run web
```

Depois, abra http://localhost:8080/portal/

## Controles

| Ação | Teclado | Controle |
|---|---|---|
| Mover | setas / WASD | direcional ou analógico |
| Confirmar / girar / pular | Z, Enter, ↑ (pular também com Espaço) | A |
| Girar ao contrário / correr / bomba | X (correr no Pixel Jumper, bomba no Star Defender) | B |
| Atirar (Star Defender) | segurar Z ou Espaço | A / X |
| Queda instantânea | Espaço | X / Y |
| Pausa / voltar | Esc | Start / Select |
| Tela cheia | F | — |
| Som liga/desliga | M | — |

## Estrutura

- `main.js`: casca Electron (janela, protocolo `app://`, bloqueio de internet)
- `src/engine/`: base compartilhada: `input` (teclado + controle), `loop` (60 Hz), `audio`, `save`, `render` (tela pixelada + fonte bitmap)
- `src/portal/`: menu principal
- `src/games/<id>/`: cada jogo; a lista fica em `src/games/registry.js`
- `scripts/make-icon.py`: gera `build/icon.png` e `build/icon.icns`
