# Vintage Games

Portal de minijogos retrô **offline**, com jogos originais em gêneros clássicos. Os gráficos (pixel art) e os sons (chiptune) são gerados em código, sem nenhum download.

## Jogos

| Jogo | Gênero | Conteúdo |
|---|---|---|
| Block Drop | Puzzle de blocos que caem | 5 fases |
| Pixel Jumper | Plataforma com rolagem lateral | 4 fases + chefe |
| Star Defender | Nave com rolagem lateral | 4 setores com chefes |
| Snake Quest | Arcade (cobrinha) | 5 labirintos |
| Brick Breaker | Arcade (quebra-tijolos) | 5 fases com power-ups |
| Penguin Duel | Artilharia para 2 jogadores | 6 cenários, vento e clima |
| Formula Pixel | Fórmula 1 retrô (pseudo-3D) | 5 circuitos livres, 4 pinturas de carro, campeonato |
| Neon Rush | Corrida antigravidade (pseudo-3D) | 4 pistas, a última com chefe |

O portal e todos os jogos, menos o Pixel Jumper, rodam em **640x360**, com o dobro de detalhe. O Pixel Jumper ainda está em 320x180 e vai ser convertido depois.

Próximos passos em [docs/ROADMAP.md](docs/ROADMAP.md); ideias guardadas para depois em [docs/BACKLOG.md](docs/BACKLOG.md).

## Jogadores e saves

Ao entrar em um jogo, escolha quem vai jogar ou crie um **novo jogador** com nome (até 6). Cada jogador tem o próprio progresso em todos os jogos. Nos jogos maiores (Pixel Jumper, Formula Pixel e Neon Rush) cada jogador ainda tem **3 saves**. Na tela de escolha, **X** apaga o jogador ou o save selecionado, sempre com confirmação. O portal mostra o melhor recorde de cada jogo e quem fez.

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
| Linhas de varredura (jogos em 640x360) | V | — |

### Corridas

| Ação | Teclado | Controle |
|---|---|---|
| Acelerar / frear | ↑ / ↓ | direcional |
| Virar | ← / → | direcional ou analógico |
| Subir / descer marcha (Formula Pixel, câmbio manual) | Z / X | A / B |
| Nitro / freio de ar (Neon Rush) | Z ou Espaço / X | A / B |

No Formula Pixel, para fazer o pit stop, entre pela direita na reta dos boxes: os pneus são trocados.

## Estrutura

- `main.js` e `preload.js`: casca Electron (janela, protocolo `app://`, bloqueio de internet, tela cheia da janela)
- `src/engine/`: base compartilhada: `input` (teclado + controle), `loop` (60 Hz), `audio`, `save` e `profiles` (jogadores e saves), `render` (tela pixelada em 320x180 ou 640x360 + fontes bitmap), `ui` (telas comuns), `tiles` (mapas e colisão) e `road` (motor de estrada pseudo-3D)
- `src/portal/`: menu principal
- `src/games/<id>/`: cada jogo; a lista fica em `src/games/registry.js`
- `scripts/make-icon.py`: gera `build/icon.png` e `build/icon.icns`
