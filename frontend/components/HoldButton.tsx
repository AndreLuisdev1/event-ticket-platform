import { useRef } from 'react';
import Button from '@mui/material/Button';

type Props = { label: string; busyLabel: string; busy: boolean; onConfirm: () => void };

/** Com o ponteiro, a ação só acontece depois de segurar. Pelo teclado, um toque basta: a janela já pediu a confirmação. */
export function HoldButton({ label, busyLabel, busy, onConfirm }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const hold = (on: boolean) => button.current?.toggleAttribute('data-holding', on);
  const release = () => hold(false);

  return (
    <Button ref={button} className="hold-button" disabled={busy} disableRipple
            onPointerDown={(event) => { if (event.isPrimary && event.button === 0) hold(true); }}
            onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
            onContextMenu={(event) => event.preventDefault()}
            onClick={(event) => { if (event.detail === 0) onConfirm(); }}>
      {busy ? busyLabel : label}
      <span className="hold-fill" aria-hidden="true"
            onTransitionEnd={() => {
              if (!button.current?.hasAttribute('data-holding')) return;
              release();
              onConfirm();
            }}>{busy ? busyLabel : label}</span>
    </Button>
  );
}
