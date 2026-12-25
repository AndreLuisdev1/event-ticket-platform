import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import { useColorMode } from '../contexts/ColorModeContext';
import './colorModeSwitch.css';

export function ColorModeSwitch() {
  const { dark, toggle } = useColorMode();

  return (
    <button type="button" role="switch" className="mode-switch" aria-label="Modo escuro" aria-checked={dark}
            onClick={(event) => toggle(event.currentTarget)}>
      <span className="mode-switch-knob"><LightModeIcon /><DarkModeIcon /></span>
    </button>
  );
}
