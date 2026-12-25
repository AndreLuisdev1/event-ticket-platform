import { useColorMode } from '../contexts/ColorModeContext';
import './colorModeSwitch.css';

export function ColorModeSwitch() {
  const { dark, toggle } = useColorMode();

  return (
    <button type="button" role="switch" className="mode-switch" aria-label="Modo escuro" aria-checked={dark}
            onClick={(event) => toggle(event.currentTarget)}>
      <span className="mode-switch-track">
        <svg className="mode-switch-stars" viewBox="0 0 80 36" aria-hidden="true">
          <path d="M14 9l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM31 20l.8 2.2L34 23l-2.2.8L31 26l-.8-2.2L28 23l2.2-.8z" />
          <circle cx="25" cy="9" r="1" /><circle cx="17" cy="26" r="1.1" /><circle cx="37" cy="12" r=".9" />
        </svg>
        <svg className="mode-switch-clouds" viewBox="0 0 80 36" aria-hidden="true">
          <path opacity=".5" d="M40 38a8 8 0 0 1 9-10 9 9 0 0 1 15-5 8 8 0 0 1 11-5 9 9 0 0 1 9 2v18z" />
          <path d="M46 38a7 7 0 0 1 9-6 8 8 0 0 1 13-4 8 8 0 0 1 14-3v13z" />
        </svg>
        <span className="mode-switch-knob"><span className="mode-switch-moon" /></span>
      </span>
    </button>
  );
}
