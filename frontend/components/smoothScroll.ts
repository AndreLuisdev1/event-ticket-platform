import Lenis from 'lenis';

let lenis: Lenis | undefined;

/** A roda do mouse ganha inércia. Toque, teclado e movimento reduzido seguem com a rolagem do navegador. */
export function smoothScroll() {
  if (!window.matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  // As janelas travam a página e rolam por dentro, então ficam com a rolagem nativa.
  lenis = new Lenis({ autoRaf: true, lerp: 0.14, prevent: (node) => node.classList.contains('MuiModal-root') });
}

export function scrollToTop() {
  // Sem isto, a inércia da tela anterior continuaria na tela nova.
  lenis?.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, behavior: 'instant' });
}
