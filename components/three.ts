import * as THREE from "three";

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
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
 * Renderer, lights and lifecycle shared by the 3D views: frames are drawn only while something
 * moves and the canvas is on screen. Returns null when WebGL is not available.
 */
export function createStage(host: HTMLElement, build: (stage: Stage) => Hooks, fov = 32) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xfff8ea, 0x42504a, 1.9));
  const key = new THREE.DirectionalLight(0xfff1d6, 1.5);
  key.position.set(3, 6, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -8;
  key.shadow.camera.right = key.shadow.camera.top = 8;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fd0bd, 0.7);
  rim.position.set(-6, 1, -2);
  scene.add(rim);

  let visible = false;
  let frame = 0;
  let gone = false;
  const request = () => {
    if (!frame && visible && !gone) frame = requestAnimationFrame(draw);
  };
  const stage: Stage = { scene, camera, renderer, request, still: window.matchMedia("(prefers-reduced-motion: reduce)").matches };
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
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** A canvas painted by the caller, used as a sharp label on a 3D surface. */
export function painted(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
