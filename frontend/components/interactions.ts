// Respostas ao ponteiro: luz que acompanha o cursor, cartões que inclinam e botões magnéticos.
// Um ouvinte só para a página; cada efeito escreve direto no elemento, sem variável CSS herdada.
import './interactions.css';

const magnets = '.MuiButton-contained, .app-logout-button, .row-controls button';
const cards = ':is(.event-card, .movie-card, .manage-card, .ticket-card):not([aria-hidden])';

/** Distância do ponteiro ao centro, de -1 a 1 em cada eixo. */
function fromCenter(element: Element, event: PointerEvent) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: ((event.clientX - left) / width) * 2 - 1, y: ((event.clientY - top) / height) * 2 - 1, width };
}

export function pointerInteractions() {
  const allowed = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const light = document.createElement('div');
  light.className = 'spotlight';
  light.setAttribute('aria-hidden', 'true');
  document.body.append(light);

  let magnet: HTMLElement | null = null;
  let card: HTMLElement | null = null;

  function rest() {
    if (magnet) magnet.style.translate = '';
    if (card) card.style.transform = '';
    magnet = card = null;
    light.classList.remove('is-on');
  }

  document.addEventListener('pointermove', (event) => {
    if (!allowed.matches || event.pointerType !== 'mouse') return rest();
    const target = event.target as Element;

    const nextMagnet = target.closest<HTMLElement>(magnets);
    if (magnet && magnet !== nextMagnet) magnet.style.translate = '';
    magnet = nextMagnet;
    if (magnet) {
      const { x, y } = fromCenter(magnet, event);
      magnet.style.translate = `${(x * 7).toFixed(1)}px ${(y * 5).toFixed(1)}px`;
    }

    const nextCard = target.closest<HTMLElement>(cards);
    if (card && card !== nextCard) card.style.transform = '';
    card = nextCard;
    if (card) {
      const { x, y, width } = fromCenter(card, event);
      // Cartão largo inclina menos, para a borda andar a mesma distância.
      const tilt = Math.min(6, 1800 / width);
      card.style.transform = `perspective(900px) rotateX(${(-y * tilt).toFixed(2)}deg) rotateY(${(x * tilt).toFixed(2)}deg)`;
    }

    // A fileira 3D já responde ao ponteiro com a onda.
    light.classList.toggle('is-on', !target.closest('.poster-row'));
    light.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);
}
