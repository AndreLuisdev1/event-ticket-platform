import { covers, fonts } from '../src/tokens.js';

export const coverSize = { width: 512, height: 768 };

type Draw = (context: CanvasRenderingContext2D, front: string, back: string, paper: string) => void;

function disc(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

const drawings: Draw[] = [
  // Sol descendo no mar
  (context, front, back) => {
    disc(context, 256, 330, 170, front);
    context.fillStyle = back;
    for (let line = 0; line < 9; line++) context.fillRect(0, 330 + line * 26, 512, 4 + line * 2.4);
  },
  // Persiana de filme noir
  (context, front, back) => {
    context.fillStyle = back;
    for (let line = 0; line < 13; line++) context.fillRect(28 + line * 36, 40, 6 + line * 1.7, 440);
    disc(context, 356, 190, 84, front);
  },
  // Arcos de luz do projetor
  (context, front, back) => {
    for (let ring = 7; ring > 0; ring--) disc(context, 512, 60, ring * 74, ring % 2 ? front : back);
  },
  // Fases da lua
  (context, front, back, paper) => {
    for (let phase = 0; phase < 9; phase++) {
      const x = 116 + (phase % 3) * 140;
      const y = 120 + Math.floor(phase / 3) * 140;
      disc(context, x, y, 56, phase === 4 ? front : back);
      // Um disco na cor do papel cobre parte da lua; ele se afasta até a cheia e volta.
      context.save();
      context.beginPath();
      context.arc(x, y, 57, 0, Math.PI * 2);
      context.clip();
      if (phase < 4) disc(context, x - 18 - phase * 22, y, 57, paper);
      if (phase > 4) disc(context, x + 18 + (8 - phase) * 22, y, 57, paper);
      context.restore();
    }
  },
  // Estrada até o horizonte
  (context, front, back) => {
    disc(context, 340, 220, 92, front);
    context.fillStyle = back;
    context.beginPath();
    context.moveTo(0, 300); context.lineTo(150, 210); context.lineTo(270, 300); context.lineTo(400, 236); context.lineTo(512, 300);
    context.lineTo(512, 500); context.lineTo(0, 500);
    context.fill();
    context.fillStyle = front;
    context.beginPath();
    context.moveTo(250, 300); context.lineTo(262, 300); context.lineTo(350, 500); context.lineTo(162, 500);
    context.fill();
  },
  // Recortes de papel
  (context, front, back) => {
    context.fillStyle = back;
    context.beginPath();
    context.moveTo(0, 60);
    context.bezierCurveTo(240, -40, 200, 250, 330, 220);
    context.bezierCurveTo(470, 190, 420, 470, 512, 430);
    context.lineTo(512, 500); context.lineTo(0, 500);
    context.fill();
    context.fillStyle = front;
    context.beginPath();
    context.ellipse(180, 320, 78, 150, 0.5, 0, Math.PI * 2);
    context.fill();
    disc(context, 402, 116, 50, front);
  },
];

/** Quebra o título em até 4 linhas, na maior letra que cabe. */
function setTitle(context: CanvasRenderingContext2D, title: string, font: (size: number) => string) {
  for (let size = 92; ; size -= 6) {
    context.font = font(size);
    const lines = [''];
    for (const word of title.split(/\s+/)) {
      const next = `${lines.at(-1)} ${word}`.trim();
      if (lines.at(-1) && context.measureText(next).width > 436) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    const fits = lines.length * size <= 200 && lines.every((line) => context.measureText(line).width <= 436);
    if (fits || size <= 26) {
      lines.slice(0, 7).forEach((line, index, all) => context.fillText(line, 38, 728 - (all.length - 1 - index) * size, 436));
      return;
    }
  }
}

/** O mesmo título sempre recebe o mesmo desenho e as mesmas cores. */
export function drawCover(canvas: HTMLCanvasElement, title: string) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const seed = [...title].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
  const [paper, ink, front, back] = covers[seed % covers.length];
  Object.assign(canvas, coverSize);
  context.fillStyle = paper;
  context.fillRect(0, 0, coverSize.width, coverSize.height);
  drawings[(seed >>> 3) % drawings.length](context, front, back, paper);
  context.fillStyle = paper;
  context.fillRect(0, 500, 512, 268);
  context.fillStyle = ink;
  const family = seed % 3 ? fonts.display : fonts.body;
  setTitle(context, title, (size) => `${seed % 3 ? 400 : 600} ${size}px ${family}`);
}

export const coverFonts = () => Promise.all([
  document.fonts.load(`400 40px ${fonts.display}`),
  document.fonts.load(`600 40px ${fonts.body}`),
]).catch(() => undefined);
