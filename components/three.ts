import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  key: THREE.DirectionalLight;
  still: boolean;
  /** Ask for one more frame. */
  request: () => void;
}

interface Hooks {
  /** Draws nothing itself. Return true to keep animating. */
  frame?: (time: number) => boolean;
  resize?: (width: number, height: number) => void;
  dispose?: () => void;
}

/**
 * Renderer, lights and lifecycle shared by the 3D views: a soft room for reflections, one window-like
 * key light with soft shadows, and frames drawn only while something moves and the canvas is on screen.
 * Returns null when WebGL is not available.
 */
export function createStage(host: HTMLElement, build: (stage: Stage) => Hooks, fov = 30) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();
  room.dispose();

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xf4f6ff, 0x6b5a48, 0.75));
  const key = new THREE.DirectionalLight(0xfff0da, 2.1);
  key.position.set(-4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = key.shadow.camera.bottom = -9;
  key.shadow.camera.right = key.shadow.camera.top = 9;
  key.shadow.camera.far = 40;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  let visible = false;
  let frame = 0;
  let gone = false;
  const request = () => {
    if (!frame && visible && !gone) frame = requestAnimationFrame(draw);
  };
  const stage: Stage = { scene, camera, renderer, key, request, still: window.matchMedia("(prefers-reduced-motion: reduce)").matches };
  const hooks = build(stage);

  function draw(time: number) {
    frame = 0;
    const busy = hooks.frame?.(time) ?? false;
    renderer.render(scene, camera);
    if (busy) request();
  }

  const sizes = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    hooks.resize?.(w, h);
    camera.updateProjectionMatrix();
    request();
  });
  sizes.observe(host);
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    request();
  });
  seen.observe(host);

  return {
    request,
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      hooks.dispose?.();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** A canvas painted by the caller, used as a sharp texture on a 3D surface. */
export function painted(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** The same "random" numbers on every visit, so grain and clutter never jump about. */
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export const material = (color: number, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function mesh(geometry: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]) {
  const made = new THREE.Mesh(geometry, mat);
  made.castShadow = made.receiveShadow = true;
  return made;
}

export const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);

/** Oiled oak, drawn line by line: planks, long grain and a few knots. */
export function woodTexture(repeat = 1) {
  const random = seeded(41);
  const texture = painted(1024, 1024, (c) => {
    for (let plank = 0; plank < 4; plank++) {
      const top = plank * 256;
      c.fillStyle = ["#4f3848", "#553d4e", "#4a3443", "#523a4b"][plank]!;
      c.fillRect(0, top, 1024, 256);
      for (let i = 0; i < 150; i++) {
        const y = top + random() * 256;
        const wave = random() * 8;
        c.strokeStyle = random() > 0.5 ? `rgba(70,40,18,${0.05 + random() * 0.16})` : `rgba(255,224,180,${0.04 + random() * 0.09})`;
        c.lineWidth = 0.6 + random() * 2.2;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(300, y + wave, 700, y - wave, 1024, y);
        c.stroke();
      }
      c.fillStyle = "rgba(48,28,12,0.5)";
      c.fillRect(0, top, 1024, 3);
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

/** A desk surface lying flat at y = 0. */
export function desk(width: number, depth: number) {
  const top = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({ map: woodTexture(2), roughness: 0.62 }),
  );
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  return top;
}

/**
 * A sheet of paper facing +z, with its corners lifting slightly the way a real page does.
 * The texture is what is printed on it.
 */
export function sheet(width: number, height: number, texture: THREE.Texture, curl = 0.07) {
  const geometry = new THREE.PlaneGeometry(width, height, 24, 24);
  const points = geometry.attributes.position!;
  for (let i = 0; i < points.count; i++) {
    const u = points.getX(i) / (width / 2);
    const v = points.getY(i) / (height / 2);
    points.setZ(i, curl * (Math.max(0, u * -v) ** 3 + 0.35 * u ** 4));
  }
  geometry.computeVertexNormals();
  return mesh(geometry, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.93, side: THREE.DoubleSide }));
}

/** A map pin: coloured head, steel needle. Points down the -y axis. */
export function pin(color: number) {
  const group = new THREE.Group();
  const head = mesh(new THREE.SphereGeometry(0.085, 24, 18), material(color, 0.28));
  head.position.y = 0.17;
  const collar = mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.07, 24), material(color, 0.28));
  collar.position.y = 0.09;
  const needle = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8), material(0xc9ccd1, 0.3, 0.9));
  group.add(head, collar, needle);
  return group;
}
