type Point = readonly [x: number, y: number];

/** Contorno fechado e macio que passa entre os pontos. Sempre os mesmos comandos, para o navegador interpolar. */
function smooth(points: Point[]) {
  const middle = ([ax, ay]: Point, [bx, by]: Point) => `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
  const last = points[points.length - 1];
  return `M${middle(last, points[0])}` + points.map((point, index) =>
    `Q${point[0].toFixed(1)} ${point[1].toFixed(1)} ${middle(point, points[(index + 1) % points.length])}`).join('') + 'Z';
}

const spokes = 120;
const drops = 26;

/**
 * Quadros de `clip-path` de uma mancha de tinta que nasce em (x, y) e cobre a tela:
 * a borda avança em línguas de tamanhos diferentes e engole os respingos que caíram à frente.
 */
export function inkFrames(x: number, y: number, width: number, height: number, count = 24) {
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const phases = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
  // 0 na borda que atrasa, 1 na ponta da língua.
  const tongue = Array.from({ length: spokes }, (_, index) => {
    const angle = index / spokes * Math.PI * 2;
    const wave = Math.sin(angle * 5 + phases[0]) * 0.34 + Math.sin(angle * 9 + phases[1]) * 0.3
      + Math.sin(angle * 16 + phases[2]) * 0.22 + Math.sin(angle * 27 + phases[3]) * 0.14;
    return ((wave + 1) / 2) ** 1.6;
  });
  // Os respingos caem para o lado da tela, não para fora dela.
  const inward = Math.atan2(height / 2 - y, width / 2 - x);
  const splashes = Array.from({ length: drops }, (_, index) => {
    const angle = inward + (Math.random() - 0.5) * Math.PI * 1.1;
    const distance = reach * (0.1 + 0.75 * (index + Math.random()) / drops);
    return {
      x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance,
      size: reach * (0.008 + Math.random() ** 2 * 0.05),
      born: distance / reach * 0.42,
      dents: Array.from({ length: 10 }, () => 0.82 + Math.random() * 0.36),
    };
  });

  return Array.from({ length: count + 1 }, (_, frame) => {
    const time = frame / count;
    // No fim, até a borda que atrasa já passou do canto mais distante.
    const base = reach * 1.06 * time;
    const stretch = reach * 0.3 * Math.sin(Math.PI * Math.min(time * 1.15, 1)) ** 1.6 + 10 * Math.min(time * 12, 1);
    const stain = tongue.map((length, index): Point => {
      const angle = index / spokes * Math.PI * 2;
      const radius = base + stretch * length;
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    });
    const splash = splashes.map((drop) => {
      // Cai rápido e continua se abrindo devagar no papel.
      const age = Math.min(Math.max(time - drop.born, 0) / 0.3, 1);
      const size = drop.size * (1 - (1 - age) ** 3);
      return smooth(drop.dents.map((dent, index): Point => {
        const angle = index / drop.dents.length * Math.PI * 2;
        return [drop.x + Math.cos(angle) * size * dent, drop.y + Math.sin(angle) * size * dent];
      }));
    });
    return `path("${smooth(stain)}${splash.join('')}")`;
  });
}
