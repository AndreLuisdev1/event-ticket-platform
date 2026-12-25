// Fonte única de cores e fontes. applyTokens publica cada item como variável CSS:
// textMuted vira --color-text-muted; fonts.body vira --font-body.
// Transparência no CSS: color-mix(in srgb, var(--color-text) 60%, transparent).
/** @typedef {'light' | 'dark'} Mode */

// Iguais nos dois modos: cartazes sem imagem e o reflexo do liquid glass.
const shared = {
  shine: '#ffffff',
  posterPink: '#ff8fa3',
  posterYellow: '#ffd166',
  posterBlue: '#7cc4fe',
  posterGreen: '#7ddfb3',
  posterLight: '#ffffff',
  onPoster: '#111a2e',
};

const light = {
  ...shared,
  // Paredes e chão da galeria
  background: '#ffffff',
  surface: '#f3f6fb',
  surfaceRaised: '#ffffff',
  floor: '#d3def2',
  frame: '#1c2b4a',

  text: '#111a2e',
  textMuted: '#4a566e',

  primary: '#1d4ed8',
  onPrimary: '#ffffff',
  accent: '#1d4ed8',

  success: '#1a6b3f',
  successSurface: '#e0f3e7',
  warning: '#8a4b00',
  danger: '#b3202e',
  dangerSurface: '#fde5e6',

  shadow: '#1c2b4a',
};

/** @type {Record<Mode, typeof light>} */
export const palettes = {
  light,
  dark: {
    ...shared,
    background: '#0b1120',
    surface: '#151e33',
    surfaceRaised: '#1c2742',
    floor: '#1b2947',
    frame: '#3d5080',

    text: '#eaf0fb',
    textMuted: '#a6b3cc',

    primary: '#8ab0ff',
    onPrimary: '#0b1426',
    accent: '#8ab0ff',

    success: '#6fd79c',
    successSurface: '#12331f',
    warning: '#f5bd63',
    danger: '#ff9099',
    dangerSurface: '#40171c',

    shadow: '#000000',
  },
};

export const fonts = {
  body: "'Plus Jakarta Sans', system-ui, sans-serif",
  display: "'Anton', 'Arial Narrow', sans-serif",
  title: "'Fraunces', Georgia, serif",
  mono: "'DM Mono', ui-monospace, monospace",
};

/** @param {string} name */
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** @param {Mode} mode */
export function applyTokens(mode, root = document.documentElement) {
  root.dataset.theme = mode;
  for (const [name, value] of Object.entries(palettes[mode])) root.style.setProperty(`--color-${kebab(name)}`, value);
  for (const [name, value] of Object.entries(fonts)) root.style.setProperty(`--font-${kebab(name)}`, value);
}
