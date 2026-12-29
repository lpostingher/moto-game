# Moto Garibaldi

Jogo de moto no navegador, na região da Av. Independência, Garibaldi/RS.

    python3 tools/serve.py           # abra http://localhost:8123
    node tests/geo.test.mjs          # checagem do mapa e das colisões
    sh tools/build.sh                # gera dist/, a versão enxuta para publicar (precisa de Node)
    python3 tools/serve.py dist      # testa essa versão, em http://localhost:8124
    python3 tools/build_map.py       # regenera data/map.json (--refresh baixa tudo de novo)

- `src/world.js`: ruas, prédios, pontos conhecidos e árvores · `src/bike.js`: moto, a partir de `moto_scrambler.glb` (com `?leve` no endereço usa `moto_scrambler_leve.glb`) · `src/finish.js`: acabamentos PBR da moto e do piloto (metal, verniz, couro, tecido) · `src/rider.js`: piloto humano com esqueleto de 20 ossos (tronco animado, braços e pernas por cinemática inversa; teste em `node tests/rider.test.mjs`) · `src/main.js`: pilotagem, câmera e HUD
- **Reais:** traçado das ruas, contorno dos prédios, ferrovia, nomes e relevo (SRTM 30 m, suavizado).
- **Inventados:** altura, cor e fachada dos prédios, larguras de rua, árvores, postes, faixas e morros ao fundo.

Mapa © colaboradores do OpenStreetMap (ODbL): manter o crédito na tela. Three.js: licença MIT em `vendor/LICENSE`.

Materiais: `src/surfaces.js` gera os mapas de normais e de rugosidade (reboco, telha, pedra, madeira, paralelepípedo…); `NOISE`, `NORMAL_POWER`, `GLOSS` e `AO`, em `src/world.js`, regulam manchas, relevo, brilho e oclusão de ambiente (calculada ao carregar em `src/ao.js`). O calçamento de paralelepípedo segue o OpenStreetMap; trechos sem informação ficam como asfalto.

Hora e clima reais: `src/live.js` põe no jogo a hora e o tempo de Garibaldi agora. O sol, a lua e as fases são calculados em `src/sun.js`; o clima vem do [Open-Meteo](https://open-meteo.com) (`src/weather.js`, sem chave, CC BY 4.0: manter o crédito na tela; o plano grátis é só para uso não comercial), consultado a cada 10 min. Só as coordenadas da cidade são enviadas. Sem internet, o relógio continua certo e o céu fica com sol e poucas nuvens. Tecla **N**: agora, dia, tarde, noite. Tecla **T**: agora, sol, nublado, chuva, trovoada, neblina, depois da chuva. No endereço: `?hora=18.5`, `?clima=chuva`. As intensidades de luz ficam em `apply()`; o teste é `node tests/weather.test.mjs`.

Céu: `src/sky.js`. As cores por altura do sol ficam em `palette`; as nuvens são do HDRI [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), Poly Haven, CC0 (`assets/sky.hdr`). Chuva e trovão: `src/rain.js`.

Sombras: penumbra variável em `src/shadows.js`; `SOFT` (maciez) e `S` (raio da área com sombra) ficam no início de `src/main.js`.

Anti-aliasing: MSAA + superamostragem; os degraus de resolução (`SHARP`) ficam em `src/main.js` e descem sozinhos se o jogo ficar abaixo de ~48 fps.

Água: reflexo planar da barragem em `src/water.js` (cor, ondas e alcance `REACH`); o fundo visto por refração (areia, pedras, limo) fica em `below`, no mesmo arquivo.

Rua molhada: segue o clima (`?seco` no endereço para abrir com sol). Poças, umidade, pingos e reflexo planar em `src/wet.js`. O reflexo desliga sozinho se o jogo precisar baixar a resolução duas vezes; aí as poças refletem só o céu.

Árvores à distância: `src/forest.js`. Até `NEAR` m, modelo completo; até `FAR` m, modelo simples; além disso, uma imagem virada para a câmera, fotografada do próprio modelo ao carregar (teste em `node tests/forest.test.mjs`).

O que está escondido atrás de prédios e morros não é desenhado: `src/occlusion.js`, por blocos de 160 m, com consultas à placa de vídeo. Para comparar, no console: `game.hide.on = false`.

Ruas niveladas: `src/grade.js` corta e aterra o relevo para cada rua ficar plana de um lado ao outro, mantendo subidas e descidas; no cruzamento, a menor se ajusta à maior (teste em `node tests/grade.test.mjs`).

Beira das ruas (capim, pedras e flores): `src/verge.js`; `DENSITY`, `WIDE` e `REACH` regulam quantidade, largura da faixa e alcance.

Pássaros: `src/birds.js`; `FLOCKS` regula os bandos (urubus e pombos). Não aparecem à noite.

Luz volumétrica: `src/volumetric.js` (`strength` regula, 0 desliga). Névoa distante e folhas contra a luz: `SCATTER` em `src/world.js`. Alcance dos detalhes dos prédios: `DETAIL` em `src/world.js`.

Desfoque de movimento: `blur` em `src/volumetric.js` (0 desliga; desligado sozinho se o sistema pede menos movimento).

Profundidade de campo e correção de cor: `focus` e `grade` em `src/volumetric.js` (0 desliga); as distâncias de foco ficam em `blurred`, e contraste, tons, saturação e vinheta em `graded`.

Estátua de Giuseppe Garibaldi: `src/statue.js`, modelo próprio feito a partir de fotos de turismo usadas só como referência (nenhuma foto entra no jogo). Fica de costas para a avenida, olhando para os trilhos e para quem entra na cidade. 

Cooperativa Cairú: `src/cairu.js`, modelo próprio a partir da foto da fachada no site da cooperativa (03/2023) e, no antigo moinho e silo da esquina, de outra foto do mesmo site e de uma de 1977; o que é dedução está anotado no arquivo.

Estação da Maria Fumaça: `src/patio.js` deixa o pátio plano e põe a rua e a pista de caminhada no lugar (teste em `node tests/patio.test.mjs`; também refina a malha do relevo para 5 m); `src/estacao.js` faz os prédios e o jardim; `src/trem.js`, a locomotiva nº 156 (ALCo 2-8-2, 1941) e os carros. Modelos próprios, com fotos da prefeitura, de turismo e do Wikimedia só como referência; o que é dedução está anotado no início dos arquivos.

Rodoviária: `src/rodoviaria.js`, **versão provisória, sem foto de referência**. Vêm de fontes o contorno (OpenStreetMap), o ano (1972) e as 5 plataformas; a aparência é dedução, anotada no arquivo. Ferramentas comuns aos prédios especiais ficam em `src/parts.js`.

Posto SIM: `src/posto.js`, modelo próprio a partir da foto da unidade no site da rede ([Garibaldi Centro](https://www.simrede.com.br/unidade/garibaldi-centro)), usada só como referência. Terreno do OpenStreetMap; medidas estimadas pela perspectiva da foto; o que é dedução está anotado no arquivo. Os preços do cavalete são os da foto. Pátio aberto à moto, com entrada pelas duas pontas; `clearPosto`, em `src/lots.js`, tira a alça de rua que o mapa desenha ali dentro.

Mercado Ortafrutti (Av. Independência, 944): `src/ortafrutti.js`, modelo próprio a partir da foto da fachada no [site da rede](https://ortafrutti.com.br/nossas-lojas/) e da vista aérea do [site da vinícola](https://vinicolagaribaldi.com.br/cooperativa/), só como referência. O nome tem dois "t"; o OpenStreetMap escreve "Ortafruti", e `data/map.json` fica como veio. Contorno e acesso de serviço do OpenStreetMap; medidas, parte oeste da fachada, laterais, fundos, vagas e carros do pátio (`CARS`) são dedução. O pátio é aberto à moto. As extremosas (`EXTREMOSAS`) aparecem nas duas fotos; quantidade e posição exatas são dedução. São o tipo de árvore 4 de `greenery()`, e podem ser usadas em outros lugares com `trees.push({ x, z, t: 4, s })`. Teste: `node tests/ortafrutti.test.mjs`.

Prédio cinza entre o Ortafrutti e a vinícola: `src/templo.js`, modelo próprio a partir da mesma vista aérea do [site da vinícola](https://vinicolagaribaldi.com.br/cooperativa/), só como referência. Da foto: caixa de painéis cinza-claros com juntas, telhado baixo de duas águas, mureta do lado do mercado e janelinha escura nos fundos. Do OpenStreetMap: o contorno e o uso, templo religioso, sem nome nem religião; por isso não tem letreiro nem símbolo. Medidas, laterais e toda a frente (porta, vidros, marquise, piso) são dedução. Teste: `node tests/templo.test.mjs`.

Vinícola Garibaldi, frente baixa para a avenida (Av. Independência, 845; Complexo Enoturístico e Wine Bar): `src/enoturismo.js`, modelo próprio a partir da [imagem do projeto de reforma](https://quegostoso.tur.br/tag/cooperativa-vinicola-garibaldi/) (Vanja Hertcert Arquitetura, 2022) e da [foto da fachada do Wine Bar](https://mundoviajar.com.br/vinicola-na-serra-gaucha-inaugura-wine-bar/) (Augusto Tomasi, 2023), só como referência. Da imagem do projeto: o corpo comprido ocre com telhado de barro, as janelas de caixilho preto e suas posições, muros de pedra, marquise fina, toldos e portão na lateral; o que foi construído pode diferir. Da foto: tijolo claro, cobertura de aço, letreiros, totem, pérgula e laje. No mapa a frente e o conjunto alto são um contorno só: `splitVinicola`, em `lots.js`, separa os dois. Medidas, o trecho em que fica o Wine Bar, a ponta leste e as árvores são dedução. Corpos em `PARTS`, muros em `MUROS`. Teste: `node tests/enoturismo.test.mjs`.

Vinícola Garibaldi, conjunto alto atrás dessa frente: `src/cantina.js`, modelo próprio a partir da vista aérea do [site da vinícola](https://vinicolagaribaldi.com.br/cooperativa/), só como referência. A posição da câmera da foto foi calculada com os prédios já no mapa, e dela saíram comprimentos, alturas e janelas (erro de até 10 pixels nos pontos de controle, uns 3 m). Da foto: o pavilhão de chapa com exaustores, o silo branco, o prédio claro de três andares, a torre com caixa-d'água e o bloco de telhado marrom (`LESTE`). O prédio claro foi puxado uns 17 m para oeste, para caber no contorno do OpenStreetMap. Deduzido: as naves a oeste do pavilhão (`OESTE`), que a foto não mostra, as paredes voltadas para a Av. Rio Branco e o acesso aos portões. Teste: `node tests/cantina.test.mjs`.

Vinícola Garibaldi, pavilhões ao lado do Mercado Ortafrutti: `src/vinicola.js`, modelo próprio a partir da vista aérea publicada no [site da vinícola](https://vinicolagaribaldi.com.br/cooperativa/), só como referência. Da foto: os dois telhados em arco, o pátio murado com 18 tanques de inox (`TANKS`) e as passarelas. Do OpenStreetMap: o contorno. A frente para a avenida (portões, janelas e letreiro), a parede do lado do mercado e todas as medidas são dedução. O conjunto principal, do outro lado da avenida, continua genérico. Teste: `node tests/vinicola.test.mjs`.

Café Luna Park (R. Buarque de Macedo, 3113): `src/luna.js`, modelo próprio a partir de fotos públicas da fachada ([site do café](https://cafelunapark.com.br/), [blog de 2016](https://trocandoaroupadaalmablog.wordpress.com/)) e de uma foto de dia da rua, para as cores ([Jornal do Comércio, 2025](https://www.jornaldocomercio.com/jornal-cidades/2025/08/1214509-preservacao-historica-da-buarque-de-macedo-atrai-visitantes-em-garibaldi.html)), só como referência. O café não está no OpenStreetMap: o ponto foi somado em `tools/build_map.py`, conferido pela ordem das casas nas fotos (Comunello, café, Casa Déco, portão, Pharmacia Providência, Rua Arduino Darrigo). Alturas, laterais e telhado são dedução. Teste: `node tests/luna.test.mjs`.

Centro histórico (Rua Buarque de Macedo): `src/centro.js` tem o plano, sem Three.js: a lista `CASAS` (cores, andares, vãos, coroamento) e `TRECHOS` (quem fica de cada lado, de sul para norte, e a largura); `src/casario.js` desenha as fachadas, os postes, bancos, mesas, cadeiras e floreiras. Para trocar uma casa de lugar ou de cor, basta mexer nessas listas. Referências, só para olhar: [rota Passadas](https://turismo.garibaldi.rs.gov.br/rotas-atrativos/passadas-a-arquitetura-do-olhar), [Garibaldi Vintage](https://www.garibaldi.rs.gov.br/noticias/garibaldi-vintage-ocorre-nesta-sexta-feira-e-promete-uma-noite-de-nostalgia-no-centro-historico), [Jornal do Comércio](https://www.jornaldocomercio.com/jornal-cidades/2025/08/1214665-confira-a-historia-das-casas-da-rota-passadas-em-garibaldi.html). O OpenStreetMap quase não tem prédios ali: larguras, fundos, alturas, posição exata das casas e dos móveis e as casas sem nome (`n`) são dedução. O mapa marca asfalto ao norte da Av. Presidente Vargas; o certo é paralelepípedo em toda a rua, confirmado por quem mora lá (`planCentro`). O mapa foi estendido 50 m a oeste e 70 m ao norte (`GROW_W`, `GROW_N` em `tools/build_map.py`). Teste: `node tests/centro.test.mjs`.

Praça das Rosas (nome oficial: Praça Loureiro da Silva): `src/praca.js`, modelo próprio a partir de fotos públicas, só como referência ([Portal Adesso, 2025](https://www.portaladesso.com.br/noticias/18490/adeus-ao-posto-de-combustivel-secretaria-anuncia-projeto-de-nova-praca-das-rosas.html), [2018](https://www.portaladesso.com.br/noticias/5264/cobertura-da-praca-loureiro-da-silva-ganha-extensao.html), [Turismo de Garibaldi](https://turismo.garibaldi.rs.gov.br/noticias/piccola-garibaldi-aberta-para-contemplacao)). `MID`, `IN` e `OUT` dão lugar e tamanho da cobertura; `PAREDAO`, o contorno da pedra. Medidas, posições, altura do paredão e canteiros de rosas são dedução. Níveis (`gradePraca` em `src/centro.js`): praça e Av. Presidente Vargas planas e juntas, travessa subindo até o Clube 31 de Outubro, mais alto; contado por quem mora lá, porque o relevo SRTM diz o contrário. `CLUBE` e `SUBIDA` ajustam o desnível (o tamanho é dedução) e `MESA`, o trecho elevado da avenida. A cobertura existe (confirmado em 29/12/2026), mas a prefeitura anunciou a retirada. Teste: `node tests/praca.test.mjs`.

Frentistas: `src/frentistas.js`. `ROUNDS` são as rondas (paradas em metros dentro do posto); eles desviam da moto e nunca saem do terreno. O teste `node tests/frentistas.test.mjs` monta o posto e confere isso com 400 passagens de moto.

Trânsito e pedestres, só na Avenida Independência: `src/avenue.js` calcula o caminho dos carros, as faixas de segurança e as vagas; `src/traffic.js` tem as regras (seguir o da frente, parar na faixa para o pedestre, contornar a moto parada, desviar dela a pé); `src/street.js` carrega e desenha, e no início dele ficam as quantidades (`CARS`, `BIKES`, `PEOPLE`). Os modelos, com medidas e frequência, estão em `MODELS`, em `src/fleet.js`. Teste: `node tests/avenida.test.mjs`. Vagas, faixas, volume de trânsito e duas faixas de rolamento por sentido são dedução, não levantamento.

Canteiro central: vai pela avenida inteira, com árvores e postes, e abre nos cruzamentos, nas travessias e em frente à rodoviária (`BUS_GATE`, em `src/world.js`). No mapa as pistas quase se encostam em alguns trechos; `widenAvenue`, em `src/lots.js`, as afasta até 10 m entre os eixos. Fonte: relato de quem mora na cidade; os postes de braço duplo foram confirmados; largura do canteiro e tamanho do vão são dedução.

Som do trânsito: `src/horns.js`, gerado no navegador (pneu, motor e buzina, com distância, lado e efeito Doppler; volumes no início do arquivo); as outras motos usam os laços gravados da nossa. Quem buzina e quando está em `src/traffic.js` (`honk`): moto trancando a rua ou fechada; esperando pedestre na faixa, ninguém buzina.

Modelos de veículos: 14, de autores do Sketchfab, **CC BY 4.0** (crédito obrigatório: autores, links e o que foi modificado em `assets/veiculos_LICENSE.md`), convertidos por `tools/build_vehicles.html`. Pedestres: 10 avatares do Microsoft Rocketbox (MIT), por `tools/build_people.html`. Os motoqueiros são cópias da moto e do piloto do jogo.

Chuva e cobertura: quem constrói um teto aberto põe `{ p: contorno, y: altura }` em `roofs`; ali não chove e o piso fica seco (canal azul do mapa de `bakeLamps`, em `src/ao.js`).

Som da moto: `src/engine.js` (câmbio de 5 marchas e mistura; teste em `node tests/engine.test.mjs`) toca os laços de `assets/moto.wav`, gerados por `tools/build_sound.py` (ffmpeg, numpy, scipy) a partir de "[Engines - Startup, Idle & Rev](https://opengameart.org/content/engines-startup-idle-rev)", de dklon, CC BY-SA 3.0. O pneu é "[Screeching tires 3](https://bigsoundbank.com/screeching-tires-3-s2370.html)", de Joseph Sardin (BigSoundBank, CC0); o vento é gerado no navegador. `assets/moto.wav` é obra derivada e segue a CC BY-SA 3.0.

Mapas de emissão: `src/glow.js` desenha os interiores acesos (casas e lojas) projetados nos vidros; `GLOW` regula o brilho. O halo das luzes fica em `src/volumetric.js` (`halo`, 0 desliga); farol, lanterna e pisca, no campo `glow` de `src/finish.js`.

Piloto: `assets/piloto.glb` e `assets/piloto_*.jpg` vêm do avatar Male_Adult_12 do [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (licença MIT, cópia em `assets/piloto_LICENSE.md`), convertidos por `tools/build_rider.mjs`, que junta ossos, fecha os dedos na manopla e separa luvas e botas. O capacete é feito em `src/rider.js`; as cores ficam em `C`.

Derrapagem (`src/slide.js`, teste em `node tests/slide.test.mjs`): **Espaço** é o freio traseiro. Com curva, correndo, dá drift; perto de 35 km/h, cavalo de pau; parado e acelerando junto, zerinho. `DRIFT` regula tudo. As marcas de pneu ficam em `src/marks.js`.

Segurar **Q** ou **E** mostra a moto de lado (esquerda ou direita) ou, na câmera do piloto, vira o olhar.

Suspensão: `src/suspension.js`. Mola e amortecedor em cada roda; `SUSP`, no início do arquivo, regula quanto mergulha (`dive`), a rapidez (`hz`), o balanço (`damp`) e o curso (`min`, `max`). O teste é `node tests/suspension.test.mjs`. O trânsito usa a mesma mola: as motos da rua com `SUSP`, os carros com `CAR` (mais mole, e a carroceria rola nas curvas; valores estimados). Quem apoia cada veículo no chão é `settle`, em `src/street.js`; o giro das rodas e o garfo são feitos no shader (`RIG`, em `src/fleet.js`), que também desenha a sombra de contato. Como na nossa moto, no asfalto não há ondulação: a mola responde ao relevo, à freada, à arrancada e à curva.

Prédios e calçadas: `src/lots.js` gira, recua ou apara cada prédio para ficar paralelo à rua e atrás da calçada (as larguras ficam em `walk`) e estende o piso até a parede quando sobra um vão (`aprons`); `src/sidewalk.js` eleva a calçada (`TOP`) e a recorta nas ruas, entradas e trilhos, e dá à moto a altura do piso. O teste é `node tests/lots.test.mjs`. Fim do mapa: barreiras de obra e tela laranja em `src/barrier.js`.

Saltos: `src/air.js`. Quando o chão cai mais rápido que a moto, ela voa; `AIR` regula a gravidade e a altura (`kick`: maior, salta mais). No ar não há tração, freio nem curva. A ondulação da grama fica em `bumps`, no mesmo arquivo: só mexe as rodas, o relevo desenhado é liso. O teste `node tests/air.test.mjs` percorre todas as ruas acelerando tudo e lista os maiores saltos; use-o ao mexer em `AIR`. O som do pouso e das batidas é `thump`, em `src/engine.js`.

Primeira pessoa: tecla **C** até a terceira câmera. O painel (`src/dash.js`) tem velocímetro, conta-giros com a marcha e manetes que se movem: o do freio com S, o da embreagem nas trocas. A câmera sai de `eye`, em `src/rider.js`; `LOOK`, em `src/main.js`, regula quanto ela olha para baixo.

Retrovisores: `src/mirrors.js`, uma câmera virada para trás, desenhada quadro sim, quadro não e só na câmera do piloto.

Noite: estrelas e farol em `src/night.js`. A poça de luz dos postes é um mapa feito em `src/ao.js` (`bakeLamps`). O farol não faz sombra.

A largada é provisória e acompanha o ponto em trabalho (`reset(…)` em `src/main.js`). Ao recarregar, a moto volta para o último lugar e direção, guardados no `localStorage` do navegador (`PLACE`, em `src/main.js`); para abrir na largada, use `?inicio` no endereço.

Partículas (fumaça, poeira, freada, impacto, respingo, folhas): `src/particles.js`.
