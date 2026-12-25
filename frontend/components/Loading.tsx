import { Fragment } from 'react';
import type { ReactNode } from 'react';
import Skeleton from '@mui/material/Skeleton';

/** Repete a silhueta de um item enquanto a lista carrega. */
function Loading({ className, count, children }: { className: string; count: number; children: ReactNode }) {
  return (
    <div className={`${className} loading`} role="status" aria-label="Carregando">
      {Array.from({ length: count }, (_, index) => <Fragment key={index}>{children}</Fragment>)}
    </div>
  );
}

const block = <Skeleton variant="rounded" animation="wave" />;
const lines = (
  <div className="loading-lines">
    <Skeleton variant="rounded" animation="wave" width="85%" height={22} />
    <Skeleton variant="rounded" animation="wave" width="55%" height={14} />
    <Skeleton variant="rounded" animation="wave" width="70%" height={14} />
    <Skeleton variant="rounded" animation="wave" height={36} sx={{ mt: 1, borderRadius: 99 }} />
  </div>
);

export function LoadingPosters({ kind, count }: { kind: 'event' | 'movie'; count: number }) {
  return (
    <Loading className={`${kind}-grid`} count={count}>
      <div className={`${kind}-card`} aria-hidden="true">
        <Skeleton className={`${kind}-poster-wrap`} variant="rounded" animation="wave" height="auto" />
        {lines}
      </div>
    </Loading>
  );
}

export function LoadingTickets() {
  return (
    <Loading className="tickets-grid" count={4}>
      <div className="ticket-card" aria-hidden="true">
        {lines}
        <div className="ticket-stub"><Skeleton variant="rounded" animation="wave" width={121} height={121} /></div>
      </div>
    </Loading>
  );
}

export function LoadingSessions() {
  return (
    <Loading className="manage-grid" count={6}>
      <div className="manage-card" aria-hidden="true">
        <div className="manage-card-top"><Skeleton className="manage-poster" variant="rounded" animation="wave" height={105} />{lines}</div>
        {lines}
      </div>
    </Loading>
  );
}

export function LoadingSeats() {
  return (
    <Loading className="seat-grid" count={24}>
      <Skeleton variant="rounded" animation="wave" height="auto" sx={{ aspectRatio: 1.25 }} />
    </Loading>
  );
}

/** Guarda o lugar da fileira 3D, para a lista não pular quando ela chega. */
export function LoadingRow() {
  return <div className="poster-row" aria-hidden="true"><Loading className="loading-posters" count={6}>{block}</Loading></div>;
}
