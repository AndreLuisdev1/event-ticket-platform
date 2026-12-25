import { createTheme } from '@mui/material/styles';
import { colors, fonts } from '../../src/tokens.js';

export const authTheme = createTheme({
  palette: {
    mode: 'dark',

    primary: {
      main: colors.primary,
    },

    secondary: {
      main: colors.accentLight,
    },

    background: {
      default: colors.background,
      paper: colors.surfaceRaised,
    },

    text: {
      primary: colors.textSoft,
      secondary: colors.textMuted,
    },
  },

  typography: {
    fontFamily: fonts.body,

    button: {
      fontWeight: 700,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
    },
  },

  components: {
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
        fullWidth: true,
      },
    },

    MuiOutlinedInput: {
    styleOverrides: {
        root: {
        borderRadius: 12,

        backgroundColor: 'color-mix(in srgb, var(--color-text) 5.5%, transparent)',

        '& .MuiOutlinedInput-notchedOutline': {
            borderColor: 'color-mix(in srgb, var(--color-text) 18%, transparent)',
        },

        '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: 'color-mix(in srgb, var(--color-primary-soft) 70%, transparent)',
        },

        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: colors.accentSoft,
            borderWidth: 2,
        },

        /* ============================================================
            AUTOFILL - Chrome / Edge
            ============================================================ */

        '& input:-webkit-autofill': {
            WebkitBoxShadow:
            '0 0 0 1000px color-mix(in srgb, var(--color-text) 5.5%, transparent) inset',

            WebkitTextFillColor: colors.textSoft,

            caretColor: colors.textSoft,

            borderRadius: 'inherit',

            transition:
            'background-color 9999s ease-out 0s',
        },

        '& input:-webkit-autofill:hover': {
            WebkitBoxShadow:
            '0 0 0 1000px color-mix(in srgb, var(--color-text) 7.5%, transparent) inset',

            WebkitTextFillColor: colors.textSoft,
        },

        '& input:-webkit-autofill:focus': {
            WebkitBoxShadow:
            '0 0 0 1000px color-mix(in srgb, var(--color-text) 7.5%, transparent) inset',

            WebkitTextFillColor: colors.textSoft,

            caretColor: colors.textSoft,
        },

        '& input:-webkit-autofill:active': {
            WebkitBoxShadow:
            '0 0 0 1000px color-mix(in srgb, var(--color-text) 7.5%, transparent) inset',

            WebkitTextFillColor: colors.textSoft,
        },
        },
    },
    },

    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: colors.textMuted,

          '&.Mui-focused': {
            color: colors.accentSoft,
          },
        },
      },
    },

    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,

          minHeight: 52,

          boxShadow: 'none',
        }
      },
    },
  },
});