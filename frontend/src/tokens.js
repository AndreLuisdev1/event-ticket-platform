// Fonte única de cores e fontes. applyTokens publica cada item como variável CSS:
// textMuted vira --color-text-muted; fonts.body vira --font-body.
// Transparência no CSS: color-mix(in srgb, var(--color-text) 60%, transparent).
/** @typedef {'light' | 'dark'} Mode */

// O botão de tema mostra sempre as mesmas duas cenas: dia à esquerda, noite à direita.
const toggle = {
  daySky: '#3c62c2',
  dayHorizon: '#a9c0ea',
  cloud: '#fffdf8',
  sun: '#ffd48a',
  sunDeep: '#e07a4f',
  nightSky: '#08090b',
  nightHorizon: '#39414f',
  moon: '#f1f3f6',
  moonDeep: '#9ba3ae',
};

// Claro: creme com azul; a terceira cor é terracota, o tom quente oposto ao azul.
// Escuro: preto com prata; a terceira é cobre, um metal quente que se destaca da prata.
// A terceira cor aparece pouco (preço, seleção, aviso de foco): perto de 10% da tela.
const light = {
  ...toggle,
  background: '#f6efe1',
  surface: '#fcf8ef',
  surfaceRaised: '#fffdf8',
  // Brilho difuso atrás do conteúdo, que o vidro refrata.
  glowCool: '#a9c0ea',
  glowWarm: '#f0c9ae',

  text: '#14213d',
  textMuted: '#4a5468',

  primary: '#1e3a8a',
  onPrimary: '#fffdf8',
  secondary: '#3f639f',
  accent: '#a5421f',
  // Degradê do letreiro e dos botões principais.
  sheenLight: '#3c62c2',
  sheenDark: '#182f70',

  success: '#1a6b3f',
  successSurface: '#dcefdf',
  warning: '#7d4a00',
  danger: '#a81c2b',
  dangerSurface: '#fbe0dd',

  shine: '#ffffff',
  shadow: '#2b2a3a',
};

/** @type {Record<Mode, typeof light>} */
export const palettes = {
  light,
  dark: {
    ...toggle,
    background: '#08090b',
    surface: '#131519',
    surfaceRaised: '#1d2026',
    glowCool: '#39414f',
    glowWarm: '#3a2a22',

    text: '#f1f3f6',
    textMuted: '#b0b7c1',

    primary: '#d3d8df',
    onPrimary: '#0b0c0f',
    secondary: '#aab2bd',
    accent: '#e8a27c',
    sheenLight: '#ffffff',
    sheenDark: '#9ba3ae',

    success: '#74d69d',
    successSurface: '#10291b',
    warning: '#f0c66a',
    danger: '#ff959b',
    dangerSurface: '#3a161a',

    shine: '#dfe6f0',
    shadow: '#000000',
  },
};

/** Cartazes desenhados para filmes sem imagem: fundo, tinta do título e duas formas. */
export const covers = [
  ['#1e3a8a', '#f6efe1', '#e07a4f', '#8fb0e6'],
  ['#c4512d', '#fff4e2', '#f2b75c', '#5c1f14'],
  ['#efe4cc', '#14213d', '#a5421f', '#7d9bd0'],
  ['#14161c', '#e6eaef', '#aab2bd', '#e8a27c'],
  ['#2f5d50', '#f6efe1', '#e6b655', '#173a31'],
  ['#dfa03c', '#221a14', '#a5421f', '#fff1d0'],
  ['#8db1d9', '#14213d', '#fcf8ef', '#1e3a8a'],
  ['#5a2338', '#f8e3d6', '#e07a4f', '#2f0f1c'],
];

/** Luzes da cena 3D: quente de frente, fria por trás. */
export const stageLights = { key: '#fff3e4', rim: '#bfd2ff', fill: '#ffffff' };

export const fonts = {
  body: "'Inter', system-ui, sans-serif",
  display: "'Libre Caslon Display', Georgia, serif",
  title: "'Libre Caslon Text', Georgia, serif",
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
