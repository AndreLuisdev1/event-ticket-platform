// Fonte única de cores e fontes. main.tsx publica cada item como variável CSS:
// colors.accentSoft vira --color-accent-soft; fonts.body vira --font-body.
// Transparência no CSS: color-mix(in srgb, var(--color-text) 60%, transparent).
export const colors = {
  background: '#080114',
  surface: '#120b21',
  surfaceRaised: '#1f1035',
  glow: '#711d68',

  text: '#ffffff',
  textSoft: '#faf5ff',
  textMuted: '#c4b5d4',
  textFaint: '#a78bba',

  primary: '#7c3aed',
  primaryLight: '#a855f7',
  primarySoft: '#d8b4fe',
  accent: '#ec4899',
  accentLight: '#f472b6',
  accentSoft: '#f0abfc',

  success: '#4ade80',
  successSurface: '#10361d',
  warning: '#fbbf24',
  danger: '#ef4444',
  dangerLight: '#f87171',
  dangerSoft: '#fca5a5',
  dangerSurface: '#3d101a',

  shadow: '#000000',
};

export const fonts = {
  body: "'Plus Jakarta Sans', system-ui, sans-serif",
  display: "'Playfair Display', Georgia, serif",
};

/** @param {string} name */
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export function applyTokens(root = document.documentElement) {
  for (const [name, value] of Object.entries(colors)) root.style.setProperty(`--color-${kebab(name)}`, value);
  for (const [name, value] of Object.entries(fonts)) root.style.setProperty(`--font-${kebab(name)}`, value);
}
