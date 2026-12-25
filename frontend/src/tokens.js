// Fonte única de cores e fontes. main.tsx publica cada item como variável CSS:
// colors.textMuted vira --color-text-muted; fonts.body vira --font-body.
// Transparência no CSS: color-mix(in srgb, var(--color-text) 60%, transparent).
/** 'light' ou 'dark': ajusta os componentes do MUI e os controles do navegador.
 * @type {{ mode: 'light' | 'dark' }} */
export const scheme = { mode: 'light' };

export const colors = {
  // Paredes e chão da galeria
  background: '#fdf3e3',
  surface: '#fffaf1',
  surfaceRaised: '#ffffff',
  floor: '#f0d6ad',
  frame: '#cfa066',

  text: '#3a2b4f',
  textMuted: '#6a5a7d',

  primary: '#3a2b4f',
  onPrimary: '#fffaf1',
  accent: '#b8420f',

  success: '#1d6b3c',
  successSurface: '#e2f2e0',
  warning: '#8f4d00',
  danger: '#ab1f2d',
  dangerSurface: '#fbe3dd',

  shadow: '#5b3d1a',
  // Reflexo do liquid glass: branco em qualquer paleta.
  shine: '#ffffff',

  // Cartazes sem imagem
  posterPink: '#f4a3b5',
  posterYellow: '#fbd549',
  posterBlue: '#8fb4f2',
  posterOrange: '#f58a4b',
  posterLight: '#fffaf1',
  onPoster: '#3a2b4f',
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
