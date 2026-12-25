import { createTheme } from '@mui/material/styles';
import { fonts, palettes } from './tokens.js';

const createMode = (mode: keyof typeof palettes, colors = palettes[mode]) => createTheme({
  palette: {
    mode,
    primary: { main: colors.primary, contrastText: colors.onPrimary },
    secondary: { main: colors.accent },
    success: { main: colors.success },
    warning: { main: colors.warning },
    error: { main: colors.danger },
    background: { default: colors.background, paper: colors.surface },
    text: { primary: colors.text, secondary: colors.textMuted },
  },
  typography: {
    fontFamily: fonts.body,
    button: { fontWeight: 600, textTransform: 'none' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 99, paddingInline: 20, whiteSpace: 'nowrap' } },
    },
    MuiOutlinedInput: {
      styleOverrides: { root: { borderRadius: 12, backgroundColor: 'var(--color-surface)' } },
    },
  },
});

export const themes = { light: createMode('light'), dark: createMode('dark') };
