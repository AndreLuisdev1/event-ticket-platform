// Refração do liquid glass (referência: https://21st.dev/community/components/s/liquid-glass).
// Cada peça ganha um filtro SVG do seu tamanho: o meio fica nítido e as bordas curvam o que está atrás.
const lensed = '.app-header, .hall-controls button, .hall-switch, .auth-form-panel, .MuiDialog-paper';
const svgNS = 'http://www.w3.org/2000/svg';

/** Mapa de deslocamento, não são cores da interface: vermelho empurra em x, verde em y, meio-tom não mexe. */
function lensMap(width: number, height: number, radius: number, edge: number) {
  return 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="${svgNS}" width="${width}" height="${height}">`
    + '<linearGradient id="x"><stop stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>'
    + '<linearGradient id="y" x2="0" y2="1"><stop stop-color="#000"/><stop offset="1" stop-color="#0f0"/></linearGradient>'
    + '<rect width="100%" height="100%" fill="url(#x)"/>'
    + '<rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/>'
    + `<rect x="${edge}" y="${edge}" width="${width - edge * 2}" height="${height - edge * 2}" `
    + `rx="${Math.max(radius - edge, 0)}" fill="#808000" style="filter:blur(${edge / 2}px)"/></svg>`,
  );
}

/** Três deslocamentos um pouco diferentes (R, G e B) dão a franja de cor na borda. */
function lensFilter(map: string, width: number, height: number, edge: number) {
  const channels = ['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0'];
  return `<feImage href="${map}" x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" result="map"/>`
    + channels.map((matrix, index) =>
      `<feDisplacementMap in="SourceGraphic" in2="map" scale="${-edge * (2.4 - index * 0.3)}" xChannelSelector="R" yChannelSelector="G"/>`
      + `<feColorMatrix values="${matrix}  0 0 0 1 0" result="c${index}"/>`).join('')
    + '<feBlend in="c0" in2="c1" mode="screen"/><feBlend in2="c2" mode="screen"/>';
}

export function liquidGlass() {
  // Só o Chromium desenha filtro SVG em backdrop-filter; `userAgentData` existe só nele.
  if (!('userAgentData' in navigator) || window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;

  const defs = document.createElementNS(svgNS, 'svg');
  defs.setAttribute('width', '0');
  defs.setAttribute('height', '0');
  defs.setAttribute('aria-hidden', 'true');
  defs.style.position = 'absolute';
  document.body.append(defs);

  const filters = new WeakMap<Element, SVGFilterElement>();
  let count = 0;

  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const element = target as HTMLElement;
      const { offsetWidth: width, offsetHeight: height } = element;
      let filter = filters.get(element);
      if (!width || !height) {
        filter?.remove();
        filters.delete(element);
        element.style.backdropFilter = '';
        continue;
      }
      if (!filter) {
        filter = document.createElementNS(svgNS, 'filter');
        filter.id = `liquid-glass-${++count}`;
        filter.setAttribute('color-interpolation-filters', 'sRGB');
        filters.set(element, filter);
        defs.append(filter);
      }
      const style = getComputedStyle(element);
      const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, width / 2, height / 2);
      const edge = Math.round(Math.min(22, width / 4, height / 4));
      filter.innerHTML = lensFilter(lensMap(width, height, radius, edge), width, height, edge);
      element.style.backdropFilter = `url(#${filter.id}) blur(calc(var(--glass-blur) / 2)) saturate(1.8)`;
    }
  });

  // Observar de novo a mesma peça não faz nada; o ResizeObserver também avisa quando ela sai da página.
  const scan = () => document.querySelectorAll(lensed).forEach((element) => sizes.observe(element));
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
}
