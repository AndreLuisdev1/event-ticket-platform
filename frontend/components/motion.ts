// Animações adaptadas de https://naocodei.com/free-code/ (efeitos 21, 22 e 29).
import type { RefObject } from 'react';
import { flushSync } from 'react-dom';
import { covers } from '../src/tokens.js';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const settle = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** A janela do MUI nasce do elemento clicado e volta para ele ao fechar. */
export function growFrom(origin: RefObject<Element | null>) {
  function shrunk(paper: Element) {
    const from = origin.current?.getBoundingClientRect();
    if (!from?.width || prefersReducedMotion()) return null;
    const to = paper.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    return { transform: `translate(${x}px, ${y}px) scale(${from.width / to.width}, ${from.height / to.height})` };
  }
  function play(container: HTMLElement, closing: boolean) {
    const paper = container.querySelector('.MuiDialog-paper');
    const small = paper && shrunk(paper);
    if (!small) return;
    const frames = [small, { transform: 'none' }];
    paper.animate(closing ? frames.reverse() : frames, { duration: closing ? 240 : 460, easing: settle, fill: closing ? 'forwards' : 'none' });
  }
  return {
    onEnter: (container: HTMLElement) => play(container, false),
    onExit: (container: HTMLElement) => play(container, true),
  };
}

/** As cores novas se espalham em círculo a partir do elemento clicado. */
export function spreadFrom(origin: Element, change: () => void) {
  const root = document.documentElement;
  if (!document.startViewTransition || prefersReducedMotion() || 'spreading' in root.dataset) return change();
  const { left, top, width, height } = origin.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

  root.dataset.spreading = '';
  const transition = document.startViewTransition(() => flushSync(change));
  transition.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
    { duration: 800, easing: 'cubic-bezier(0.6, 0, 0.3, 1)', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => undefined); // O navegador pula a animação com a aba escondida; a troca acontece mesmo assim.
  void transition.finished.finally(() => { delete root.dataset.spreading; });
}

export type Spots = Map<string, { x: number; y: number }>;

/** Onde cada cartão aparece agora, mesmo no meio de um deslize anterior. */
export function readSpots(grid: HTMLElement | null): Spots {
  return new Map([...(grid?.children ?? [])].map((card) => {
    const { offsetLeft, offsetTop, dataset } = card as HTMLElement;
    const { e, f } = new DOMMatrix(getComputedStyle(card).transform);
    return [dataset.id!, { x: offsetLeft + e, y: offsetTop + f }];
  }));
}

/** FLIP: quem ficou desliza da posição antiga; quem voltou aparece. */
export function slideFrom(before: Spots, grid: HTMLElement | null) {
  if (!grid || prefersReducedMotion()) return;
  // Lê tudo antes de animar, para o navegador calcular o layout uma vez só.
  const cards = [...grid.children].map((card) => {
    const { offsetLeft: x, offsetTop: y, dataset } = card as HTMLElement;
    return { card, now: { x, y }, known: before.get(dataset.id!) };
  });
  for (const { card, now, known } of cards) {
    if (known?.x === now.x && known.y === now.y) continue;
    // Quem vem de fora da tela só aparece: deslizar de longe deixaria a lista vazia por um instante.
    const old = known && Math.abs(known.y - now.y) < window.innerHeight ? known : undefined;
    card.animate(
      old ? [{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px)` }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'none' }],
      { duration: 300, easing: settle },
    );
  }
}

export function dropConfetti() {
  if (prefersReducedMotion()) return;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  canvas.className = 'confetti';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.append(canvas);

  const tones = covers.map(([paper, , front]) => [paper, front]).flat();
  const papers = Array.from({ length: 140 }, (_, index) => ({
    x: canvas.width / 2, y: canvas.height * 0.45,
    speedX: (Math.random() - 0.5) * 18, speedY: -4 - Math.random() * 13,
    angle: Math.random() * 6, spin: (Math.random() - 0.5) * 0.3,
    width: 6 + Math.random() * 6, height: 9 + Math.random() * 9, tone: tones[index % tones.length],
  }));
  let last = performance.now();

  function fall(time: number) {
    const step = Math.min(time - last, 50) / 16.7;
    last = time;
    context!.clearRect(0, 0, canvas.width, canvas.height);
    let falling = false;
    for (const paper of papers) {
      paper.speedY += 0.32 * step;
      paper.x += paper.speedX * step;
      paper.y += paper.speedY * step;
      paper.angle += paper.spin * step;
      if (paper.y < canvas.height + 30) falling = true;
      context!.save();
      context!.translate(paper.x, paper.y);
      context!.rotate(paper.angle);
      context!.fillStyle = paper.tone;
      context!.fillRect(-paper.width / 2, -paper.height / 2, paper.width, paper.height);
      context!.restore();
    }
    if (falling) requestAnimationFrame(fall);
    else canvas.remove();
  }
  requestAnimationFrame(fall);
}
