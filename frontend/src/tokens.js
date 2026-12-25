// Fonte única de cores e fontes. main.tsx publica cada item como variável CSS:
// colors.textMuted vira --color-text-muted; fonts.body vira --font-body.
// Transparência no CSS: color-mix(in srgb, var(--color-text) 60%, transparent).
/** 'light' ou 'dark': ajusta os componentes do MUI e os controles do navegador.
 * @type {{ mode: 'light' | 'dark' }} */
export const scheme = { mode: 'light' };

export const colors = {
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
  // Reflexo do liquid glass: branco em qualquer paleta.
  shine: '#ffffff',

  // Cartazes sem imagem
  posterPink: '#ff8fa3',
  posterYellow: '#ffd166',
  posterBlue: '#7cc4fe',
  posterGreen: '#7ddfb3',
  posterLight: '#ffffff',
  onPoster: '#111a2e',
};

export const fonts = {
  body: "'Plus Jakarta Sans', system-ui, sans-serif",
  display: "'Anton', 'Arial Narrow', sans-serif",
  title: "'Fraunces', Georgia, serif",
  mono: "'DM Mono', ui-monospace, monospace",
};

/** @param {string} name */
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function applyTokens(root = document.documentElement) {
  root.style.colorScheme = scheme.mode;
  for (const [name, value] of Object.entries(colors)) root.style.setProperty(`--color-${kebab(name)}`, value);
  for (const [name, value] of Object.entries(fonts)) root.style.setProperty(`--font-${kebab(name)}`, value);
}
