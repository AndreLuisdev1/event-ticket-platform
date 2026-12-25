import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import useMediaQuery from '@mui/material/useMediaQuery';
import { prefersReducedMotion } from './motion';
import { coverFonts, drawCover } from './posterCover';
import type { PosterScene } from './posterScene';
import './posterRow.css';

export type RowItem = { id: number; title: string; posterUrl: string | null };

export function Poster({ title, url }: { title: string; url: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawn = !url || url === failedUrl;

  useEffect(() => {
    if (drawn) void coverFonts().then(() => { if (canvas.current) drawCover(canvas.current, title); });
  }, [drawn, title]);

  return drawn
    ? <canvas className="poster" ref={canvas} role="img" aria-label={`Pôster de ${title}`} />
    : <img className="poster" src={url} alt={`Pôster de ${title}`} draggable={false} loading="lazy" decoding="async" onError={() => setFailedUrl(url)} />;
}

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Mantém a caixa da letra real, para a palavra embaralhada ocupar quase a mesma largura. */
function randomLetter(real: string) {
  const letter = letters[Math.floor(Math.random() * letters.length)];
  return real === real.toUpperCase() ? letter : letter.toLowerCase();
}

/** As letras giram como painel de aeroporto e travam da esquerda para a direita (naocodei.com, efeito 15). */
export function HallTitle({ title }: { title: string }) {
  const [locked, setLocked] = useState(() => prefersReducedMotion() ? title.length : 0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function spin(time) {
      const next = Math.floor((time - start) / Math.min(50, 900 / title.length));
      setLocked(next);
      if (next < title.length) frame = requestAnimationFrame(spin);
    });
    return () => cancelAnimationFrame(frame);
  }, [title]);

  // A palavra real guarda o espaço; a embaralhada é desenhada por cima, sem mexer nas linhas.
  const words = [...title.matchAll(/\S+/g)].map(({ 0: word, index }) => ({
    word,
    index,
    mixed: locked < index + word.length
      ? [...word].map((letter, place) => index + place < locked ? letter : randomLetter(letter)).join('')
      : undefined,
  }));

  return (
    <h1 className="row-title" aria-label={title} style={{ '--letters': Math.min(Math.max(title.length, 11), 30) } as CSSProperties}>
      <span>{words.map(({ word, index, mixed }) => <Fragment key={index}><b data-mixed={mixed}>{word}</b> </Fragment>)}</span>
    </h1>
  );
}

type Props = {
  items: RowItem[];
  /** Sem onSelect, a fileira é só decoração. */
  onSelect?: (id: number, origin: Element) => void;
  /** Para o passeio enquanto uma janela cobre a fileira. */
  covered?: boolean;
  children?: (index: number, open: () => void) => ReactNode;
};

/** Letreiro gigante com uma fileira de cartazes 3D que sobem em onda perto do ponteiro. */
export function PosterRow({ items: allItems, onSelect, covered = false, children }: Props) {
  // shortcut: a fileira mostra 15 filmes; a lista abaixo traz todos.
  const items = allItems.slice(0, 15);
  const count = items.length;
  const itemsKey = JSON.stringify(items);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);
  const row = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const scene = useRef<PosterScene | null>(null);
  const still = paused || covered;
  const stillNow = useRef(still);

  useEffect(() => {
    let left = false;
    // O three.js vem em arquivo separado; sem ele ou sem WebGL, letreiro, botões e lista seguem funcionando.
    void import('./posterScene').then(({ createPosterScene }) => {
      if (left || !stage.current) return;
      scene.current = createPosterScene(stage.current, { items: JSON.parse(itemsKey) as RowItem[], reducedMotion, onFront: setFront });
      scene.current.tour(!stillNow.current);
    }).catch(() => undefined);
    return () => {
      left = true;
      scene.current?.dispose();
      scene.current = null;
      setFront(0);
    };
  }, [itemsKey, reducedMotion]);

  useLayoutEffect(() => {
    stillNow.current = still;
    scene.current?.tour(!still);
  }, [still]);

  function goTo(index: number) {
    setFront(index);
    scene.current?.walkTo(index);
  }

  function open(index: number, slot?: number) {
    const area = scene.current?.frameOf(index, slot);
    if (area) Object.assign(anchor.current!.style, { left: `${area.left}px`, top: `${area.top}px`, width: `${area.width}px`, height: `${area.height}px` });
    onSelect?.(items[index].id, anchor.current!);
  }

  const place = (event: { clientX: number; clientY: number }) => {
    const { left, top } = stage.current!.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };

  function follow(event: ReactPointerEvent) {
    if ((event.target as Element).closest('.row-panel, .row-links')) return;
    scene.current?.point(place(event));
  }

  function pick(event: ReactMouseEvent) {
    if ((event.target as Element).closest('button, a, .row-panel')) return;
    const { x, y } = place(event);
    const slot = scene.current?.hit(x, y) ?? -1;
    if (slot >= 0) open(scene.current!.itemAt(slot), slot);
  }

  return (
    <section className="poster-row" ref={row} aria-label={onSelect && 'Galeria de cartazes'} aria-hidden={!onSelect}
             onPointerMove={follow} onPointerLeave={() => scene.current?.point(null)} onClick={onSelect && pick}>
      <p className="row-wordmark" aria-hidden="true">Cine.Pass</p>
      {onSelect && (
        <nav className="row-links" aria-label="Filmes em cartaz">
          {items.slice(0, 4).map((item, index) => (
            <button key={item.id} type="button" aria-label={`Ver ${item.title}`} aria-current={index === front || undefined}
                    onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) goTo(index); }}
                    onPointerEnter={(event) => { if (event.pointerType === 'mouse') goTo(index); }}
                    onClick={() => open(index)}>{item.title}</button>
          ))}
          <a href="#lista">Lista completa</a>
        </nav>
      )}
      <div className="row-stage" ref={stage} />
      <span className="row-anchor" ref={anchor} />
      {onSelect && children && (
        <div className="row-panel" onPointerEnter={() => scene.current?.hold(true)} onPointerLeave={() => scene.current?.hold(false)}
             onFocus={() => scene.current?.hold(true)} onBlur={() => scene.current?.hold(false)}>
          {children(Math.min(front, count - 1), () => open(Math.min(front, count - 1)))}
          <div className="row-controls">
            <button type="button" aria-label="Cartaz anterior" onClick={() => goTo((front - 1 + count) % count)}><ArrowBackIcon /></button>
            <button type="button" aria-label="Próximo cartaz" onClick={() => goTo((front + 1) % count)}><ArrowForwardIcon /></button>
            {!reducedMotion && (
              <button type="button" aria-label={paused ? 'Retomar passeio' : 'Pausar passeio'} onClick={() => setPaused(!paused)}>
                {paused ? <PlayArrowIcon /> : <PauseIcon />}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
