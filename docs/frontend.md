# Frontend: visual, temas e animações

Como o visual do Cine.Pass é montado e o que manter ao alterá-lo. Para instalar e rodar, veja o [README](../README.md).

## Onde fica cada coisa

| Arquivo, em `frontend/` | Papel |
| --- | --- |
| `src/tokens.js` | Fonte única de cores e fontes dos dois modos |
| `src/theme.ts` | Temas do Material UI, criados a partir dos tokens |
| `src/glass.css` | Aparência do vidro |
| `components/liquidGlass.ts` | Refração nas bordas do vidro, só no Chromium |
| `src/fields.css` | Campos de formulário |
| `components/PosterRow.tsx` | Letreiro, ficha do filme e controles da fileira |
| `components/posterScene.ts` | Cena Three.js com os 32 cartazes |
| `components/posterCover.ts` | Cartaz desenhado para filme sem imagem |
| `components/motion.ts` | Animações das janelas, da busca, da troca de tema e do confete |
| `components/ink.ts` | Forma da tinta na troca de tema |
| `contexts/ColorModeContext.tsx` | Modo atual e troca de tema |

## Cores e fontes

| Papel | Claro | Escuro |
| --- | --- | --- |
| Fundo | creme `#f6efe1` | preto `#08090b` |
| Primária | azul `#1e3a8a` | prata `#d3d8df` |
| Secundária | azul médio `#3f639f` | prata média `#aab2bd` |
| Terceira cor | terracota `#a5421f` | cobre `#e8a27c` |

A terceira cor aparece pouco: preço, seleção e aviso de foco.

As fontes vêm do Google Fonts: Libre Caslon Display no letreiro, Libre Caslon Text nos títulos, Inter no texto e DM Mono nos códigos.

Para mudar uma cor, edite só `tokens.js`. Cada item vira uma variável CSS: `textMuted` vira `--color-text-muted` e `fonts.body` vira `--font-body`. No CSS, use a variável em vez do valor. Para transparência, use `color-mix(in srgb, var(--color-text) 60%, transparent)`.

## Modo claro e escuro

Um script em `index.html` escolhe o modo antes da primeira pintura. A escolha salva em `localStorage` (`color_mode`) vence; sem ela, vale a preferência do sistema. O botão de tema troca o modo, e as cores novas se espalham como tinta a partir dele. Durante a troca, o botão fica por cima da tinta e continua se movendo.

## Vidro

O vidro segue a receita dos componentes [Liquid Glass do 21st.dev](https://21st.dev/community/components/s/liquid-glass). Ele fica na ficha do filme, nas janelas, nos cartões, nos campos e nos botões. A barra de navegação e a paginação não usam vidro.

No Chromium, as bordas da ficha, das janelas e do formulário de entrada também curvam o que está atrás. Nos outros navegadores fica o vidro fosco. Para dar refração a outra peça, inclua o seletor dela em `lensed`, em `liquidGlass.ts`.

## Campos

O nome fica acima do campo, em Libre Caslon Text, e o valor fica em Inter. O ajuste está em `theme.ts` e `fields.css` e vale para todo `TextField`. Dê a cada campo um ícone no início. Campos de busca não têm nome visível: use `aria-label`. Para pôr dois campos lado a lado, use a classe `field-row`.

No preço, os dígitos entram pela direita, como nos apps de banco: `2050` vira `R$ 20,50`. A conta está em `pages/organizer/price.ts`.

## Fileira 3D

- A fileira tem 32 cartazes e mostra até 15 filmes, repetidos para preencher o espaço. A lista abaixo traz todos.
- Só a ficha abre um filme: ela inteira recebe o clique, e os cartazes não. As setas da ficha trocam o filme.
- Os cartazes perto do ponteiro sobem em onda, e o filme muda quando o ponteiro para em um cartaz. A caminho da ficha, o destaque não muda. Sem interação, um passeio troca o destaque a cada 4 segundos. Ele para com o botão de pausa, com o ponteiro ou o foco na ficha e com a janela de compra aberta.
- As telas de login e cadastro usam a mesma fileira como decoração, com uma vitrine fixa de 15 cartazes do TMDB (`pages/auth/AuthHero.tsx`).
- Um filme sem imagem, ou com imagem que não carrega, ganha um cartaz desenhado. O mesmo título sempre recebe o mesmo desenho.
- Sem WebGL, o letreiro, os botões e a lista continuam funcionando.

### Desempenho

Mantenha estes cuidados ao mexer na cena:

- O Three.js é carregado à parte, com `import()`. Não o importe em arquivos do pacote principal.
- A luz do ambiente é uma `HemisphereLight` calibrada. Não use `scene.environment` nem mapas de reflexo: eles travavam a abertura e pesavam em cada quadro.
- A cena só entra depois que os shaders compilam e para de desenhar quando nada se move.
- Se muitos quadros seguidos passam de 24 ms, a resolução da cena diminui.

O ganho foi medido em um navegador sem placa de vídeo. Falta medir em celulares reais.

## Animações

| Animação | Onde |
| --- | --- |
| Letras que giram até formar o título | Ficha do filme |
| Janela que nasce do elemento clicado | Compra, QR Code e criação de sessão |
| Cartões que deslizam para o novo lugar | Busca do catálogo de eventos |
| Confete | Compra concluída |
| Transição entre telas | Navegação |

Parte delas foi adaptada de [naocodei.com](https://naocodei.com/free-code/).

Toda animação nova precisa respeitar `prefers-reduced-motion`. No TypeScript, use `prefersReducedMotion()`, de `motion.ts`. Prefira animar `transform` e `opacity`, que não recalculam o layout.

## Testes

`frontend/e2e/flows.spec.ts` cobre a fileira, a busca, o confete, o vidro e o modo escuro. A galeria, a busca, o confete e a troca de tema rodam com e sem movimento reduzido. Atualize esses testes junto com o visual.

## Composição em vídeo

`frontend/motion/cinema/index.html` é a fonte de `public/motion/cinema.mp4` e `cinema.webp`. Nenhuma tela usa esses arquivos hoje. Para gerar de novo, rode a partir de `frontend/motion/cinema`:

```sh
npx --yes hyperframes@0.10.45 check --json
npx --yes hyperframes@0.10.45 render --fps 24 --quality standard -o ../../public/motion/cinema.mp4
ffmpeg -ss 2 -i ../../public/motion/cinema.mp4 -frames:v 1 ../../public/motion/cinema.webp
```
