"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStage, ease, painted } from "./three";

/** Real bullets from the example resume, in their original order, with what the advert asks of each. */
const BULLETS = [
  { text: "Wrote documentation and onboarded two new starters", hits: 0 },
  { text: "Built a customer dashboard in React and TypeScript", hits: 3 },
  { text: "Cut API response times 40% with PostgreSQL indexes", hits: 2 },
  { text: "Kept the office booking calendar up to date", hits: 0 },
  { text: "Set up pipelines that run tests on every pull request", hits: 1 },
];
const SORTED = BULLETS.map((b, i) => ({ b, i })).sort((a, z) => z.b.hits - a.b.hits || a.i - z.i).map((x) => x.i);

/** The page lies flat; as you scroll, the lines the job cares about lift out and move to the top. */
export default function ReorderScene() {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current!;
    let cancelled = false;
    let cleanup = () => {};
    void document.fonts.load('600 26px "Libre Franklin"').finally(() => {
      if (cancelled) return;
      const stage = createStage(el, ({ scene, camera, still, request }) => {
        const world = new THREE.Group();
        scene.add(world);
        const sheet = new THREE.Mesh(new THREE.BoxGeometry(6.6, 5.6, 0.12), new THREE.MeshStandardMaterial({ color: 0xf3f1ea, roughness: 0.95 }));
        sheet.position.z = -0.12;
        sheet.receiveShadow = true;
        world.add(sheet);
        const heading = new THREE.Mesh(
          new THREE.PlaneGeometry(6, 0.55),
          new THREE.MeshBasicMaterial({
            transparent: true,
            toneMapped: false,
            map: painted(960, 88, (c) => {
              c.fillStyle = "#141c19";
              c.font = 'bold 44px "Libre Caslon Text", Georgia, serif';
              c.fillText("Experience", 4, 56);
              c.fillRect(0, 78, 960, 4);
            }),
          }),
        );
        heading.position.set(0, 2.2, -0.04);
        world.add(heading);

        const rows = BULLETS.map(({ text, hits }) => {
          const face = new THREE.MeshBasicMaterial({
            toneMapped: false,
            map: painted(960, 108, (c) => {
              c.fillStyle = hits ? "#fffefa" : "#ebe8dd";
              c.fillRect(0, 0, 960, 108);
              c.fillStyle = hits ? "#1f5c43" : "#b6b2a3";
              c.fillRect(0, 0, 14, 108);
              c.fillStyle = hits ? "#141c19" : "#5d665f";
              c.font = '600 30px "Libre Franklin", Arial, sans-serif';
              c.fillText(text, 40, 52);
              c.font = '24px "Libre Franklin", Arial, sans-serif';
              c.fillStyle = hits ? "#1f5c43" : "#6b736d";
              c.fillText(hits ? `${hits} skill${hits > 1 ? "s" : ""} the advert asks for` : "Not asked for", 40, 88);
            }),
          });
          const side = new THREE.MeshStandardMaterial({ color: hits ? 0x1f5c43 : 0xcbc7b8, roughness: 0.7 });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(6, 0.68, 0.14), [side, side, side, side, face, side]);
          mesh.castShadow = true;
          world.add(mesh);
          return mesh;
        });
        const y = (slot: number) => 1.45 - slot * 0.86;

        let shown = still ? 1 : 0;
        const target = () => {
          if (still) return 1;
          const r = el.getBoundingClientRect();
          return Math.min(1, Math.max(0, (window.innerHeight * 0.85 - r.top) / (window.innerHeight * 0.65)));
        };
        const onScroll = () => request();
        window.addEventListener("scroll", onScroll, { passive: true });
        let distance = 11;
        return {
          frame() {
            const goal = target();
            shown += (goal - shown) * 0.1;
            rows.forEach((mesh, i) => {
              const k = ease(shown * 1.5 - i * 0.1);
              const to = SORTED.indexOf(i);
              mesh.position.set(0, THREE.MathUtils.lerp(y(i), y(to), k), Math.sin(k * Math.PI) * (BULLETS[i]!.hits ? 1.1 : 0.2));
            });
            world.rotation.x = -0.34 + shown * 0.2;
            world.rotation.y = 0.3 - shown * 0.36;
            camera.position.set(0, 0, distance);
            return Math.abs(goal - shown) > 0.002;
          },
          resize() {
            const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            distance = Math.max(6.4 / 2 / half, 7.4 / 2 / (half * camera.aspect));
          },
          dispose: () => window.removeEventListener("scroll", onScroll),
        };
      });
      if (!stage) setFailed(true);
      else cleanup = stage.dispose;
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  const list = (
    <ol className="space-y-2">
      {SORTED.map((i) => (
        <li key={i} className="rounded border border-rule bg-card px-3 py-2 text-sm text-ink">{BULLETS[i]!.text}</li>
      ))}
    </ol>
  );
  return failed ? (
    list
  ) : (
    <>
      <div ref={host} className="h-[300px] w-full sm:h-[440px]" aria-hidden />
      <div className="sr-only">{list}</div>
    </>
  );
}
