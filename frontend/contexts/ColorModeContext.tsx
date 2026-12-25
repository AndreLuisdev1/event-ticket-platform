import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { spreadFrom } from '../components/motion';
import { themes } from '../src/theme';
import { applyTokens } from '../src/tokens.js';

interface ColorModeValue {
  dark: boolean;
  toggle: (origin: Element) => void;
}

const ColorModeContext = createContext<ColorModeValue | undefined>(undefined);

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<keyof typeof themes>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

  function toggle(origin: Element) {
    const next = mode === 'dark' ? 'light' : 'dark';
    localStorage.setItem('color_mode', next);
    spreadFrom(origin, () => { applyTokens(next); setMode(next); });
  }

  return (
    <ColorModeContext.Provider value={{ dark: mode === 'dark', toggle }}>
      <ThemeProvider theme={themes[mode]}>{children}</ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export function useColorMode() {
  const context = useContext(ColorModeContext);
  if (!context) throw new Error('useColorMode deve ser usado dentro de ColorModeProvider');
  return context;
}
