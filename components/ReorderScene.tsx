"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createStage, ease, material, mesh, painted } from "./three";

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
    void document.fonts.load('600 26px "Instrument Sans Variable"').finally(() => {
      if (cancelled) return;
      const stage = createStage(el, ({ scene, camera, still, request }) => {
        const world = new THREE.Group();
        scene.add(world);
        // A cutting mat with its printed centimetre grid, under a clean page.
        const grid = painted(700, 600, (c) => {
          c.fillStyle = "#4d3862";
          c.fillRect(0, 0, 700, 600);
          for (let i = 0; i <= 700; i += 25) {
            c.fillStyle = i % 125 ? "rgba(230,245,238,.14)" : "rgba(230,245,238,.34)";
            c.fillRect(i, 0, 1, 600);
            c.fillRect(0, i, 700, 1);
          }
        });
        const mat = mesh(new THREE.BoxGeometry(8, 6.8, 0.1), [
          material(0x3f2b52), material(0x3f2b52), material(0x3f2b52), material(0x3f2b52),
          new THREE.MeshStandardMaterial({ map: grid, roughness: 0.9 }), material(0x3f2b52),
        ]);
        mat.position.z = -0.24;
        world.add(mat);
        const paper = mesh(new THREE.BoxGeometry(6.6, 5.6, 0.04), material(0xf1efe8, 0.95));
        paper.position.z = -0.14;
        world.add(paper);
        const heading = new THREE.Mesh(
          new THREE.PlaneGeometry(6, 0.55),
          new THREE.MeshBasicMaterial({
            transparent: true,
            toneMapped: false,
            map: painted(960, 88, (c) => {
              c.fillStyle = "#231a2e";
              c.font = '600 50px "Newsreader Variable", Georgia, serif';
              c.fillText("Experience", 4, 56);
              c.fillRect(0, 78, 960, 3);
            }),
          }),
        );
        heading.position.set(0, 2.2, -0.1);
        world.add(heading);

        const rows = BULLETS.map(({ text, hits }) => {
          const face = new THREE.MeshStandardMaterial({
            roughness: 0.9,
            map: painted(960, 108, (c) => {
              c.fillStyle = hits ? "#fdfdfb" : "#e6e4dd";
              c.fillRect(0, 0, 960, 108);
              c.fillStyle = hits ? "#c8235f" : "#b4b2aa";
              c.fillRect(0, 0, 14, 108);
              c.fillStyle = hits ? "#231a2e" : "#5b606b";
              c.font = '600 30px "Instrument Sans Variable", Arial, sans-serif';
              c.fillText(text, 40, 52);
              c.font = '24px "Instrument Sans Variable", Arial, sans-serif';
              c.fillStyle = hits ? "#c8235f" : "#6b707b";
              c.fillText(hits ? `${hits} skill${hits > 1 ? "s" : ""} the advert asks for` : "Not asked for", 40, 88);
            }),
          });
          const side = material(hits ? 0xe6e3da : 0xd4d1c8, 0.9);
          const strip = mesh(new THREE.BoxGeometry(6, 0.68, 0.06), [side, side, side, side, face, side]);
          world.add(strip);
          return strip;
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
            distance = Math.max(6.9 / 2 / half, 7.7 / 2 / (half * camera.aspect));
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
