# Vintage Games

Portal de minijogos retrô **offline**, com jogos originais em gêneros clássicos. Os gráficos (pixel art) e os sons (chiptune) são gerados em código, sem nenhum download.

## Jogos

| Jogo | Gênero | Status |
|---|---|---|
| Block Drop | Puzzle de blocos que caem, 5 fases | ✅ jogável |
| Pixel Jumper | Plataforma | em breve |
| Neon Rush | Corrida | em breve |
| Snake Quest, Brick Breaker, Star Defender | Arcade | em breve |

Próximos passos em [docs/ROADMAP.md](docs/ROADMAP.md); ideias guardadas para depois em [docs/BACKLOG.md](docs/BACKLOG.md).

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
python3 -m http.server 8080 --directory src
```

Depois, abra http://localhost:8080/portal/

## Controles

| Ação | Teclado | Controle |
|---|---|---|
| Mover | setas / WASD | direcional ou analógico |
| Confirmar / girar | Z, Enter, ↑ | A |
| Girar ao contrário | X | B |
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
