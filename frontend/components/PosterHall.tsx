import { Fragment, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import useMediaQuery from '@mui/material/useMediaQuery';
import { prefersReducedMotion } from './motion';
import './posterHall.css';

export type HallItem = { id: number; title: string; posterUrl: string | null; note: string };

const tones = ['pink', 'yellow', 'blue', 'orange'];

export function Poster({ title, url }: { title: string; url: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (url && url !== failedUrl) {
    return <img className="poster" src={url} alt={`Pôster de ${title}`} draggable={false} onError={() => setFailedUrl(url)} />;
  }
  return (
    <span className="poster poster-blank" role="img" aria-label={`Pôster de ${title}`}
          style={{ '--tone': `var(--color-poster-${tones[title.length % tones.length]})`, '--letters': Math.min(Math.max(...title.split(/\s+/).map((word) => word.length), 5), 12) } as CSSProperties}>
      <span>{title}</span>
    </span>
  );
}

const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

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
      ? [...word].map((letter, place) => index + place < locked ? letter : letters[Math.floor(Math.random() * letters.length)]).join('')
      : undefined,
  }));

  return (
    <h1 className="hall-title" aria-label={title} style={{ '--letters': Math.min(Math.max(title.length, 11), 30) } as CSSProperties}>
      <span>{words.map(({ word, index, mixed }) => <Fragment key={index}><b data-mixed={mixed}>{word}</b> </Fragment>)}</span>
    </h1>
  );
}

type Props = {
  items: HallItem[];
  /** Sem onSelect, o corredor é só decoração. */
  onSelect?: (id: number, origin: Element) => void;
  children?: (index: number) => ReactNode;
};

export function PosterHall({ items: allItems, onSelect, children }: Props) {
  // shortcut: o corredor mostra 12 cartazes; a lista abaixo traz todos.
  const items = allItems.slice(0, 12);
  const count = items.length;
  const slots = count * Math.ceil(18 / count);
  const step = 360 / slots;
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);
  const ring = useRef<HTMLDivElement>(null);
  const target = useRef(0);
  const held = useRef(false);
  const dragged = useRef(false);

  useEffect(() => {
    let current = target.current;
    let lastScroll = window.scrollY;
    let lastTime = performance.now();
    let frame = 0;

    function walk(time: number) {
      const elapsed = Math.min(time - lastTime, 50);
      lastTime = time;
      if (!reducedMotion) {
        target.current -= (window.scrollY - lastScroll) * 0.05;
        if (!paused && !held.current) target.current -= elapsed * 0.0022;
      }
      lastScroll = window.scrollY;
      current = reducedMotion ? target.current : current + (target.current - current) * Math.min(elapsed * 0.006, 1);

      if (ring.current) {
        ring.current.style.transform = `rotateY(${current}deg)`;
        for (const [slot, element] of [...ring.current.children].entries()) {
          const angle = ((slot * step + current) % 360 + 540) % 360 - 180;
          (element as HTMLElement).style.visibility = Math.abs(angle) > 112 ? 'hidden' : 'visible';
        }
      }
      setFront(((Math.round(-current / step) % slots) + slots) % slots);
      frame = requestAnimationFrame(walk);
    }

    frame = requestAnimationFrame(walk);
    return () => cancelAnimationFrame(frame);
  }, [paused, reducedMotion, slots, step]);

  function walkTo(slot: number) {
    const turns = Math.round((-target.current / step - slot) / slots);
    target.current = -(slot + turns * slots) * step;
  }

  function startDrag(event: ReactPointerEvent) {
    if (event.button !== 0) return;
    let x = event.clientX;
    dragged.current = false;
    held.current = true;
    const move = (next: PointerEvent) => {
      if (Math.abs(next.clientX - event.clientX) > 6) dragged.current = true;
      target.current += (next.clientX - x) * 0.09;
      x = next.clientX;
    };
    const stop = () => {
      held.current = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  }

  return (
    <section className="hall" style={{ '--slots': slots } as CSSProperties} aria-label={onSelect && 'Galeria de cartazes'} aria-hidden={!onSelect}>
      <div className="hall-stage" onPointerDown={onSelect && startDrag}>
        <div className="hall-world">
          <div className="hall-floor" />
          <div className="hall-ring" ref={ring}>
            {Array.from({ length: slots }, (_, slot) => {
              const item = items[slot % count];
              const place = { '--angle': `${slot * step}deg` } as CSSProperties;
              const className = `hall-poster${slot === front ? ' hall-poster-front' : ''}`;
              const content = (
                <>
                  <Poster title={item.title} url={item.posterUrl} />
                  <span className="hall-label"><b>{item.title}</b>{item.note}</span>
                </>
              );
              return onSelect ? (
                <button key={slot} type="button" className={className} style={place} aria-label={`Ver ${item.title}`}
                        aria-hidden={slot >= count} tabIndex={slot >= count ? -1 : 0}
                        onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) { setPaused(true); walkTo(slot); } }}
                        onClick={(event) => { if (!dragged.current) onSelect(item.id, event.currentTarget); }}>
                  {content}
                </button>
              ) : <div key={slot} className={className} style={place}>{content}</div>;
            })}
          </div>
        </div>
      </div>

      {onSelect && (
        <>
          <div className="hall-controls">
            <button type="button" aria-label="Cartaz anterior" onClick={() => walkTo(Math.round(-target.current / step) - 1)}><ArrowBackIcon /></button>
            <button type="button" aria-label="Próximo cartaz" onClick={() => walkTo(Math.round(-target.current / step) + 1)}><ArrowForwardIcon /></button>
            {!reducedMotion && (
              <button type="button" aria-label={paused ? 'Retomar passeio' : 'Pausar passeio'} onClick={() => setPaused(!paused)}>
                {paused ? <PlayArrowIcon /> : <PauseIcon />}
              </button>
            )}
          </div>
          <div className="hall-hint">
            <p>Role ou arraste para caminhar<br />Clique em um cartaz para ver de perto</p>
            <div className="hall-switch"><span>Galeria</span><a href="#lista">Lista</a></div>
          </div>
        </>
      )}
      {children && <div className="hall-caption">{children(front % count)}</div>}
    </section>
  );
}
