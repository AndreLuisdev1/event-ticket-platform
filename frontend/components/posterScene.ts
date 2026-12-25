import * as THREE from 'three';
import { stageLights } from '../src/tokens.js';
import { coverFonts, drawCover } from './posterCover';

export type SceneItem = { title: string; posterUrl: string | null };

type Options = {
  items: SceneItem[];
  reducedMotion: boolean;
  /** O filme em destaque mudou por causa do ponteiro ou do passeio. */
  onFront: (item: number) => void;
  /** Avisa uma vez, com todas as respostas em mãos, quais imagens não carregaram. */
  onMissing: (urls: string[]) => void;
};

const slots = 32;
/** Posição do primeiro filme: no meio da parte visível da fileira. */
const home = 8;
/** Trecho da fileira que o passeio e os botões percorrem, sempre dentro da tela. */
const near = 3;
const far = 17;
/** Com até 15 filmes, todos têm um cartaz nesse trecho. */
export const sceneLimit = far - near + 1;
const stiffness = 70;
const damping = 12.5;
const tourPause = 4000;
/** Quadro acima disto é lento; depois de tantos seguidos, a cena baixa a resolução. */
const slowFrame = 24;
const slowLimit = 20;

export function createPosterScene(host: HTMLElement, { items, reducedMotion, onFront, onMissing }: Options) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  let ratio = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  // Uma luz de céu e chão calibrada para imitar um mapa de reflexos, que travava a abertura e pesava em cada quadro.
  const sky = new THREE.HemisphereLight(stageLights.fill, new THREE.Color(stageLights.fill).multiplyScalar(0.52), 3.12);
  const key = new THREE.DirectionalLight(stageLights.key, 2.4);
  key.position.set(-4, 6, 6);
  const rim = new THREE.DirectionalLight(stageLights.rim, 1.1);
  rim.position.set(6, 3, -4);
  scene.add(key, rim, sky);
  const camera = new THREE.PerspectiveCamera(19.5, 1, 0.1, 60);

  const itemAt = (slot: number) => (((slot - home) % items.length) + items.length) % items.length;
  const textures = new Set<THREE.Texture>();
  let disposed = false;

  function toTexture(source: HTMLCanvasElement | ImageBitmap) {
    const texture = new THREE.Texture(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    if (source instanceof ImageBitmap) {
      // O WebGL não vira ImageBitmap no envio; a textura é lida de baixo para cima.
      texture.flipY = false;
      texture.repeat.y = -1;
      texture.offset.y = 1;
    }
    texture.needsUpdate = true;
    textures.add(texture);
    return texture;
  }

  /** A lateral usa a cor média do cartaz. */
  function averageColor(source: CanvasImageSource) {
    const pixel = document.createElement('canvas');
    pixel.width = pixel.height = 1;
    const context = pixel.getContext('2d', { willReadFrequently: true })!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(source, 0, 0, 1, 1);
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return new THREE.Color().setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace).multiplyScalar(0.62);
  }

  // Com um mapa desde o início, trocar de cartaz não recompila o shader.
  const blankPixel = document.createElement('canvas');
  blankPixel.width = blankPixel.height = 1;
  const blank = toTexture(blankPixel);

  const missing: string[] = [];
  const arrivals: Promise<void>[] = [];
  const looks = items.map((item) => {
    const cover = new THREE.MeshPhysicalMaterial({ map: blank, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.35 });
    const edge = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    const wear = (source: HTMLCanvasElement | ImageBitmap) => {
      const old = cover.map!;
      cover.map = toTexture(source);
      if (old !== blank) { old.dispose(); textures.delete(old); }
      edge.color = averageColor(source);
      wake();
    };
    const canvas = document.createElement('canvas');
    void coverFonts().then(() => {
      if (disposed || cover.map !== blank) return;
      drawCover(canvas, item.title);
      wear(canvas);
    });
    const { posterUrl } = item;
    if (posterUrl) {
      // createImageBitmap decodifica fora da thread principal. O cartaz desenhado só cobre a espera.
      arrivals.push(fetch(posterUrl)
        .then((response) => response.ok ? response.blob() : Promise.reject(new Error(response.statusText)))
        .then(createImageBitmap)
        .then((image) => { if (!disposed) wear(image); })
        .catch(() => { missing.push(posterUrl); }));
    }
    return { cover, edge };
  });
  void Promise.all(arrivals).then(() => { if (!disposed && missing.length) onMissing(missing); });

  // Um desenho para as laterais e um para a capa, em vez de um por face; as costas nunca aparecem.
  const geometry = new THREE.BoxGeometry(1, 1.5, 0.12);
  geometry.clearGroups();
  geometry.addGroup(0, 24, 0);
  geometry.addGroup(24, 6, 1);
  const books = Array.from({ length: slots }, (_, slot) => {
    const { cover, edge } = looks[itemAt(slot)];
    const mesh = new THREE.Mesh(geometry, [edge, cover]);
    const group = new THREE.Group();
    group.position.set(1.55 - slot * 0.5, -1.12, 0.9 - slot * 0.2);
    group.rotation.y = 0.32;
    group.add(mesh);
    scene.add(group);
    const start = reducedMotion ? 0 : -3;
    mesh.position.y = start;
    return { mesh, y: start, speedY: 0, z: 0, speedZ: 0 };
  });

  let width = 1;
  let height = 1;
  let frame = 0;
  let visible = true;
  let last = 0;
  let slow = 0;
  let ready = false;
  let born = 0;
  let pointer: { x: number; y: number } | null = null;
  /** Posição do passeio na fileira; as teclas e botões também passam por aqui. */
  let walk = home;
  let walkTarget = home;
  let direction = 1;
  let touring = !reducedMotion;
  let held = false;
  let tourTimer = 0;
  let candidate = home;
  /** Cartaz do filme em destaque: é para ele que a fileira volta quando o ponteiro sai. */
  let shown = home;
  let candidateSince = 0;
  let front = 0;
  /** Onde cada cartaz descansa na tela. O cartaz que sobe não muda a conta, então a onda não treme. */
  let spots: { x: number; y: number }[] = [];

  function show(slot: number) {
    const item = itemAt(slot);
    shown = slot;
    if (item === front) return;
    front = item;
    onFront(item);
  }

  function scheduleTour() {
    clearTimeout(tourTimer);
    if (touring && !held && visible) tourTimer = window.setTimeout(() => {
      if (pointer) settle();
      if (walkTarget + direction > far || walkTarget + direction < near) direction = -direction;
      walkTarget += direction;
      show(walkTarget);
      wake();
      scheduleTour();
    }, tourPause);
  }

  function settle() {
    pointer = null;
    walk = walkTarget = shown >= near && shown <= far ? shown : slotOf(front);
  }

  function influenceOf(slot: number) {
    if (!pointer) return Math.exp(-(((slot - walk) / 1.5) ** 2));
    const spread = Math.max(width, height) * 0.085;
    const x = spots[slot].x - pointer.x;
    const y = (spots[slot].y - pointer.y) * 0.55;
    return Math.exp(-(x * x + y * y) / (spread * spread));
  }

  function tick(time: number) {
    frame = 0;
    const gap = time - last;
    const elapsed = Math.min(gap / 1000 || 0.016, 0.05);
    last = time;
    // Intervalo longo é volta do repouso, não quadro lento.
    if (gap < 250) slow = gap > slowFrame ? slow + 1 : Math.max(slow - 1, 0);
    if (slow > slowLimit && ratio > 1) {
      ratio = Math.max(ratio - 0.5, 1);
      renderer.setPixelRatio(ratio);
      slow = 0;
    }
    walk = reducedMotion ? walkTarget : walk + (walkTarget - walk) * Math.min(elapsed * 5, 1);
    let moving = Math.abs(walkTarget - walk) > 0.001;
    let best = 0;
    let closest = candidate;

    for (const [slot, book] of books.entries()) {
      const influence = influenceOf(slot);
      if (influence > best) { best = influence; closest = slot; }
      const waiting = !reducedMotion && (time - born) / 1000 < 0.25 + (slots - slot) * 0.035;
      const targetY = waiting ? -3 : 0.78 * influence;
      const targetZ = waiting ? 0 : targetY * 0.35;
      if (reducedMotion) {
        book.y = targetY;
        book.z = targetZ;
      } else {
        const step = elapsed / 4;
        for (let part = 0; part < 4; part++) {
          book.speedY += ((targetY - book.y) * stiffness - book.speedY * damping) * step;
          book.y += book.speedY * step;
          book.speedZ += ((targetZ - book.z) * stiffness - book.speedZ * damping) * step;
          book.z += book.speedZ * step;
        }
      }
      if (waiting || Math.abs(book.speedY) + Math.abs(targetY - book.y) > 0.001) moving = true;
      book.mesh.position.set(0, book.y, book.z);
      book.mesh.rotation.x = -book.speedY * 0.012;
    }

    if (pointer && best > 0.3) {
      if (closest !== candidate) { candidate = closest; candidateSince = time; }
      // O destaque só muda quando o ponteiro para um instante, para dar tempo de chegar ao botão.
      if (time - candidateSince > 220) show(candidate);
      else moving = true;
    }
    renderer.render(scene, camera);
    if (moving) wake();
  }

  function wake() {
    if (!frame && ready && visible && !disposed) frame = requestAnimationFrame(tick);
  }

  /** Retângulo do cartaz na tela, para a janela nascer dele. */
  function frameOf(slot: number) {
    const corners = [[-0.5, -0.75], [0.5, -0.75], [-0.5, 0.75], [0.5, 0.75]].map(([x, y]) => {
      const corner = books[slot].mesh.localToWorld(new THREE.Vector3(x, y, 0.06)).project(camera);
      return { x: (corner.x + 1) / 2 * width, y: (1 - corner.y) / 2 * height };
    });
    const left = Math.min(...corners.map(({ x }) => x));
    const top = Math.min(...corners.map(({ y }) => y));
    return { left, top, width: Math.max(...corners.map(({ x }) => x)) - left, height: Math.max(...corners.map(({ y }) => y)) - top };
  }

  function slotOf(item: number) {
    const options = books.map((_, slot) => slot).filter((slot) => itemAt(slot) === item);
    const inside = options.filter((slot) => slot >= near && slot <= far);
    return (inside.length ? inside : options).reduce((best, slot) => Math.abs(slot - walkTarget) < Math.abs(best - walkTarget) ? slot : best);
  }

  const sizes = new ResizeObserver(() => {
    width = host.clientWidth || 1;
    height = host.clientHeight || 1;
    camera.aspect = width / height;
    camera.fov = width < height ? 40 : 19.5;
    camera.position.set(3.6, 2.15, 7.4);
    // Em pé, a câmera mira mais baixo para a fileira subir para perto do letreiro.
    camera.lookAt(-1.4, width < height ? -0.4 : 0.05, -0.6);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    spots = books.map(({ mesh }) => {
      mesh.parent!.updateWorldMatrix(true, false);
      const { x, y } = new THREE.Vector3(0, 0.3, 0).applyMatrix4(mesh.parent!.matrixWorld).project(camera);
      return { x: (x + 1) / 2 * width, y: (1 - y) / 2 * height };
    });
    renderer.setSize(width, height, false);
    if (!ready) return;
    cancelAnimationFrame(frame);
    tick(performance.now());
  });
  sizes.observe(host);

  const onScreen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
    scheduleTour();
  });
  onScreen.observe(host);

  // Os shaders compilam em segundo plano; a fileira só entra quando pode se mover sem travar.
  void renderer.compileAsync(scene, camera).then(() => {
    if (disposed) return;
    ready = true;
    born = performance.now();
    host.append(renderer.domElement);
    tick(born);
    scheduleTour();
  });

  return {
    frameOf: (item: number) => frameOf(slotOf(item)),
    point(next: { x: number; y: number } | null) {
      if (next) pointer = next;
      else settle();
      wake();
      scheduleTour();
    },
    walkTo(item: number) {
      pointer = null;
      candidate = shown = walkTarget = slotOf(item);
      front = item;
      wake();
      scheduleTour();
    },
    tour(on: boolean) {
      touring = on && !reducedMotion;
      scheduleTour();
    },
    hold(on: boolean) {
      held = on;
      // Sem isto, o último cartaz do caminho até a ficha ainda trocaria o filme dela.
      if (on && pointer) { settle(); wake(); }
      scheduleTour();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(tourTimer);
      sizes.disconnect();
      onScreen.disconnect();
      for (const texture of textures) texture.dispose();
      for (const { cover, edge } of looks) { cover.dispose(); edge.dispose(); }
      geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export type PosterScene = ReturnType<typeof createPosterScene>;
