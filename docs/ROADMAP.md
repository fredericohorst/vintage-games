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

### ✅ M3: Mais nitidez (640x360)
Resolução lógica de **640x360** além da 320x180, com o visual retrô e o dobro de detalhe. A escala é calculada em pixels reais da tela (Retina conta 2x) e fica inteira nas telas comuns: 720p = 2x, **1080p = 3x**, 1440p = 4x e 4K = 6x. Quando a escala inteira deixaria mais de 10% de faixa preta (ex.: MacBook em tela cheia), a imagem estica até preencher.
- ✅ `render.js` aceita as duas resoluções; cada jogo diz qual usa (`createScreen(640, 360)`). Os jogos em 320x180 seguem funcionando sem mudança.
- ✅ Fonte bitmap 5x7 com acentos (á à â ã é ê í ó ô õ ú ç) para a resolução nova; a 3x5 continua para os jogos antigos.
- ✅ `ui.js` e `profiles.js` (seleção de fase, diálogos, pausa e jogadores) desenhados nas duas resoluções com `lo`, com o mesmo visual e bordas e texto mais finos.
- ✅ Linhas de varredura opcionais: a tecla **V** liga e desliga, e a escolha fica salva.
- ✅ Portal em 640x360, com cards maiores, ícones em 2x e mais informação (gênero, número de fases e recorde).
- ✅ **Penguin Duel** convertido: terreno de 640x360 (crateras, gelo, prédios e árvores com o dobro de detalhe), pinguim e munições redesenhados em 2x.
- Os jogos novos, a começar pelas corridas do M4, já nascem em 640x360.
- ✅ **Star Defender**, **Block Drop**, **Snake Quest** e **Brick Breaker** convertidos: a lógica continua em 320x180 (fases, saves e jogabilidade iguais) e o desenho é todo em 640x360, com nave, inimigos, chefes, blocos, cobra, frutas, tijolos e cenários redesenhados com o dobro de detalhe, HUD na fonte 5x7 e textos com acentos.
- ⬜ Falta converter o **Pixel Jumper**.

### ✅ M4: Corrida (2 jogos)
Física de arcade, sem simulação: aceleração, curva e derrapagem simples, que respondem bem no teclado. Os dois jogos dividem um motor de estrada pseudo-3D (segmentos projetados com curvas e subidas, câmera atrás do veículo), que fica em `src/engine/` para ser reaproveitado. Os dois usam `slots: 3`.
- ✅ Motor `src/engine/road.js`: pista montada a partir de trechos em metros (retas, curvas com raio, altura), fechamento automático do traçado, mapa visto de cima, pontes onde o traçado se cruza, desenho por linhas de varredura com bordas nítidas, sprites escalados e recortados nas lombadas, e a física de curva (velocidade-limite proporcional à raiz do raio). Som de motor contínuo em `audio.js` (`createEngine`).

- ✅ **Neon Rush (corrida antigravidade)**: naves que flutuam sobre pistas futuristas, muito rápidas, no gênero das corridas antigravidade dos anos 90.
  - Pistas suspensas com trechos sem muro, saltos, túneis e curvas inclinadas.
  - Faixas de turbo na pista, uma barra de energia que serve de escudo e de nitro, e batidas que tiram energia em vez de parar a nave.
  - 4 pistas com algo novo em cada uma (ex.: saltos, pista que some, campo de minas, chefe rival); é preciso terminar entre os 3 primeiros para liberar a próxima.
  - Feito: Ponte Solar (saltos sobre vãos), Vale Fantasma (painéis que somem de um lado, com aviso piscando, e túnel de anéis de luz), Cinturão de Minas (minas e trechos sem muro) e Coroa de Néon (o chefe Vórtex, maior, fecha a porta e solta minas). 6 naves, 4 voltas, contagem 3-2-1, nitro (Z/espaço), freio de ar (X), faixa rosa de recarga na reta, curvas inclinadas que giram a câmera.
- ✅ **Formula Pixel (F1 retrô)**: fórmula 1 no estilo das corridas pseudo-3D do fim dos anos 80, com câmera baixa atrás do carro e retrovisor.
  - 5 circuitos com o traçado de pistas reais: **Interlagos**, **Monaco**, **Monza**, **Suzuka** e **Xangai** (China). Só o traçado e o nome do lugar; nada de marcas, equipes ou pilotos reais.
  - **Sem fases para liberar** (exceção à regra das fases): qualquer circuito pode ser escolhido desde o início. O save guarda o melhor tempo de volta e a melhor posição em cada pista.
  - **Escolha de carro**: 4 carros iguais no desempenho, só a pintura muda, inspirada nas cores das equipes do fim dos anos 80, sem nomes nem logos: vermelho e branco; todo vermelho; multicolorido (verde, azul, amarelo e vermelho); azul e branco.
  - Câmbio automático ou manual, largada com semáforo, rivais com estilos diferentes e pit stop opcional.
  - Modo campeonato (opcional): os 5 circuitos em sequência, com pontos por posição em cada corrida.
  - Feito: 8 carros no grid (7 rivais com nomes inventados e estilos: agressivo, técnico, veloz nas retas, defensivo, cauteloso, imprevisível e regular), 3 ou 5 voltas, semáforo de 5 luzes, 6 marchas, desgaste de pneus e box na reta (entrar pela direita troca os pneus), túnel em Monaco, ponte no oito de Suzuka, nome das curvas ao chegar, minimapa e retrovisor. O campeonato fica salvo entre uma corrida e outra (pontos 9-6-4-3-2-1).

### ✅ M5: Arcades rápidos
- ✅ **Star Defender**: nave com rolagem lateral em 4 setores (Cinturão, Nebulosa, Estação e Núcleo), com ondas definidas em `levels.js` e um chefe por setor (Mineradora, Medusa, Fortaleza e Nave-mãe, esta em 2 fases). Tem arma com 3 níveis, escudo, bombas e power-ups.
- ✅ **Snake Quest**: cobrinha em 5 labirintos, cada um com algo novo: Jardim (campo aberto), Labirinto (muros), Portais (pares que levam de um canto a outro), Comportas (portas que abrem e fecham alternadas) e Caverna Escura (só a luz em volta da cabeça). Fruta dourada que some depois de um tempo e vale bônus.
- ✅ **Brick Breaker**: 5 fases: Primeira Parede, Tijolos Duros (2 a 3 golpes), Blocos de Aço (indestrutíveis), Em Movimento (linhas que deslizam) e Fortaleza (um núcleo-chefe que se mexe e solta bombas que travam a raquete). Power-ups: raquete larga, multibola, bola de fogo, bola lenta e vida extra.
- ✅ **Penguin Duel**: jogo de artilharia para dois jogadores, por turnos, inspirado na ideia do Gorillas. Dois pinguins-imperadores, um em cada lado do cenário, arremessam peixes um no outro: cada um escolhe **ângulo** e **força**, e o peixe segue uma parábola. Visual e personagens próprios.
  - Ângulo e força ajustados com o direcional (cima/baixo muda o valor, esquerda/direita troca o campo); o mouse é opcional.
  - Vento que muda a cada rodada e terreno que perde pedaços com cada acerto.
  - **Munição**, escolhida antes de cada arremesso:
    - **Sardinha**: leve e precisa; o vento quase não a desvia, mas abre uma cratera pequena.
    - **Atum**: pesado e impreciso; o vento desvia mais e a força varia um pouco a cada arremesso, mas abre uma cratera grande.
    - **Arma do local**: uma por rodada para cada pinguim. O estrago é sorteado no impacto, de um "pff" quase inútil até uma explosão enorme, e cada uma tem um jeito próprio de cair.
  - **Cenários** (6, uma exceção à regra de 3 a 5 fases, porque aqui são arenas de duelo e não fases longas):
    1. **Antártica**: penhascos de gelo e neve. Arma: **bola de neve**, que às vezes se desfaz no ar e às vezes vira avalanche.
    2. **Icebergs**: cada pinguim num iceberg grande que balança na água; acertar perto da borda derruba pedaços no mar. Arma: **bola de neve**.
    3. **Floresta Amazônica**: árvores altas e copas que seguram os arremessos baixos. Arma: **cupuaçu**, pesado, que cai em linha mais reta.
    4. **Praia do Rio de Janeiro**: quiosques, prédios da orla e morros ao fundo, com vento do mar mais forte. Arma: **coco**, que quica uma vez antes de estourar.
    5. **Avenida Paulista**: prédios altos de São Paulo, com a cidade à noite. Arma: **pastel de feira**, que se abre no ar e espalha recheio em vários pontos menores.
    6. **Lua**: gravidade baixa, sem vento, com os pinguins de traje de astronauta. Arma: **estrelinha**, que voa longe e explode em faíscas.
  - **Clima**, escolhido antes de cada partida (menos na Lua): **sol e verão** (vento fraco), **inverno e ventania** (vento forte que muda a cada arremesso, com neve caindo) ou **muita chuva** (o peixe molhado pesa mais, o rastro do último arremesso some e há relâmpagos).
  - Modos: 2 jogadores no mesmo teclado, revezando, ou contra o computador (que mira por tentativa e erro e acerta mais nos cenários finais). Vence quem ganhar a melhor de 3 rodadas.
  - O fluxo de perfis precisa escolher **dois jogadores**: estender `profiles.js` para isso. O save guarda os cenários liberados e as vitórias de cada um contra o outro e contra o computador.

### ⬜ M6: Linux
O código dos jogos já roda igual em qualquer sistema; falta só empacotar.
- Adicionar alvos Linux no `electron-builder` (`AppImage`, que roda sem instalar, e `.deb`) com o ícone em PNG.
- O build precisa rodar num Linux (máquina, VM ou Docker com a imagem `electronuserland/builder`) ou num GitHub Actions com `ubuntu-latest`. Gerar o pacote Linux no Mac não é confiável.
- Conferir controle (Gamepad API) e áudio numa distro comum (Ubuntu/Fedora).
- Pronto quando: o AppImage abre o portal offline, salva os perfis e roda os jogos num Linux de verdade.

### ⬜ M7: Android
O Electron não roda no Android, então o caminho é outro: empacotar a mesma pasta `src/` com o **Capacitor**, que gera um app Android nativo com os arquivos dentro e funciona offline. O código dos jogos é reaproveitado sem mudanças.
- **Controles de toque:** um direcional e botões A/B/Start na tela que disparam as mesmas ações do `input.js`. Os jogos não mudam; só aparece a camada de toque quando não há teclado nem controle.
- **Controle Bluetooth:** testar a Gamepad API dentro do WebView do Android.
- **Tela:** forçar paisagem, ajustar a escala inteira para telas de celular e lidar com o entalhe da câmera (safe area).
- **Ciclo de vida:** pausar o jogo e a música quando o app vai para segundo plano.
- **Teclado na tela para nomes:** o de `profiles.js` já funciona com toque se os botões forem clicáveis.
- O build exige Android Studio / SDK. O resultado é um APK para instalar direto, sem passar pela Play Store.
- Bônus: com tela de toque, o **Sling Smash** do backlog volta a fazer sentido.
- Pronto quando: o APK instala num celular, abre offline e todos os jogos são jogáveis com toque e com controle.

### ⬜ M8: Instalador para Mac
Hoje o `npm run dist` já gera um `.app` de verdade em `dist/mac-arm64/`, mas ele precisa ser copiado à mão. O objetivo é instalar como qualquer app e abrir pelo Launchpad, pelo Dock ou pelo Spotlight, sem terminal.
- Gerar um **`.dmg`** com o atalho "arraste para Aplicativos" (alvo `dmg` no `electron-builder`, com fundo e ícone próprios).
- Versão no nome do arquivo e na tela "Sobre" (ex.: `Vintage Games 0.2.dmg`).
- Assinatura ad-hoc, sem conta de desenvolvedor da Apple: na primeira vez o macOS bloqueia o app, e é preciso clicar com o botão direito e escolher "Abrir". Documentar isso num `LEIA-ME`. Assinar e notarizar de verdade exige a conta paga da Apple (opcional).
- Opcional: build universal (Apple Silicon e Intel) para rodar em Macs mais antigos.
- Pronto quando: o `.dmg` abre num Mac sem o projeto, o app vai para Aplicativos, aparece no Launchpad e mantém os saves entre versões.

## Depois
- Testar com um controle real (Xbox/PS) e ajustar o mapeamento em `input.js`.
- Tela de opções no portal (volume, remapear teclas).
- Ideias guardadas: ver [BACKLOG.md](BACKLOG.md).
