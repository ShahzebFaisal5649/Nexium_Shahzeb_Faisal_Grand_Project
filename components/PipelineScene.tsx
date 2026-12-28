"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { STATUSES, type Status } from "@/lib/types";
import { createStage, ease, painted } from "./three";

export interface PipelineItem {
  id: string;
  company: string;
  role: string;
  status: Status;
}

const COLOR: Record<Status, number> = { saved: 0x8d968f, applied: 0x2f7a5b, interview: 0xe3a02a, offer: 0x46b384, rejected: 0xa93a26 };
const GAP = 1.75;
const PER_STACK = 8;

/** Every application as a card, stacked in the tray for its stage. */
export default function PipelineScene({ items, onOpen }: { items: PipelineItem[]; onOpen?: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<PipelineItem | null>(null);
  const [failed, setFailed] = useState(false);
  const open = useRef(onOpen);
  open.current = onOpen;

  useEffect(() => {
    const el = host.current!;
    let cancelled = false;
    let cleanup = () => {};
    void document.fonts.load('600 40px "Libre Franklin"').finally(() => {
      if (cancelled) return;
      const stage = createStage(el, ({ scene, camera, renderer, still, request }) => {
        const world = new THREE.Group();
        scene.add(world);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.ShadowMaterial({ opacity: 0.22 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        world.add(floor);

        const columns: THREE.Group[] = [];
        const cards: { mesh: THREE.Mesh; item: PipelineItem; y: number; order: number }[] = [];
        STATUSES.forEach((status, column) => {
          const group = new THREE.Group();
          world.add(group);
          columns.push(group);
          const mine = items.filter((i) => i.status === status);
          const tray = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 1.25), new THREE.MeshStandardMaterial({ color: 0x3a4842, roughness: 0.6 }));
          tray.position.set(0, 0.04, 0);
          tray.receiveShadow = true;
          group.add(tray);
          const label = new THREE.Mesh(
            new THREE.PlaneGeometry(1.7, 0.48),
            new THREE.MeshBasicMaterial({
              transparent: true,
              toneMapped: false,
              map: painted(424, 120, (c) => {
                c.textAlign = "center";
                c.fillStyle = "#f3f1ea";
                c.font = '600 54px "Libre Franklin", Arial, sans-serif';
                c.fillText(`${status[0]!.toUpperCase()}${status.slice(1)}  ${mine.length}`, 212, 72);
              }),
            }),
          );
          label.position.set(0, 0.05, 0.98);
          label.rotation.x = -0.75;
          group.add(label);

          mine.slice(0, PER_STACK).forEach((item, level) => {
            const face = new THREE.MeshStandardMaterial({
              roughness: 0.8,
              map: painted(360, 264, (c) => {
                c.fillStyle = "#fffefa";
                c.fillRect(0, 0, 360, 264);
                c.fillStyle = "#141c19";
                c.font = '700 40px "Libre Franklin", Arial, sans-serif';
                c.fillText(item.company.slice(0, 16), 22, 190, 320);
                c.fillStyle = "#59645e";
                c.font = '30px "Libre Franklin", Arial, sans-serif';
                c.fillText(item.role.slice(0, 22), 22, 232, 320);
              }),
            });
            const edge = new THREE.MeshStandardMaterial({ color: COLOR[status], roughness: 0.55 });
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.13, 0.95), [edge, edge, face, edge, edge, edge]);
            const y = 0.16 + level * 0.19;
            mesh.position.set(0, y, 0);
            mesh.rotation.y = ((level % 3) - 1) * 0.07;
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.userData.item = item;
            group.add(mesh);
            cards.push({ mesh, item, y, order: column + level * 1.6 });
          });
        });

        let began = 0;
        let swing = 0;
        let target = 0;
        let distance = 12;
        let over: THREE.Object3D | null = null;
        const ray = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const pick = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
          ray.setFromCamera(pointer, camera);
          return ray.intersectObjects(cards.map((c) => c.mesh))[0]?.object ?? null;
        };
        const move = (e: PointerEvent) => {
          const next = pick(e);
          if (next !== over) {
            over = next;
            setHover((next?.userData.item as PipelineItem) ?? null);
            renderer.domElement.style.cursor = next && open.current ? "pointer" : "default";
          }
          if (!still && e.pointerType === "mouse") target = pointer.x * 0.2;
          request();
        };
        const click = (e: PointerEvent) => {
          const hit = pick(e);
          if (hit) open.current?.((hit.userData.item as PipelineItem).id);
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("click", click as EventListener);

        return {
          frame(now) {
            began ||= now;
            const t = still ? 20 : (now - began) / 1000;
            let moving = false;
            for (const card of cards) {
              const k = ease((t - card.order * 0.09) / 0.7);
              const lift = card.mesh === over ? 0.22 : 0;
              const goal = card.y + (1 - k) * 3.5 + lift;
              card.mesh.position.y += (goal - card.mesh.position.y) * (still ? 1 : 0.35);
              card.mesh.visible = k > 0;
              if (k < 1 || Math.abs(goal - card.mesh.position.y) > 0.002) moving = true;
            }
            swing += (target - swing) * 0.06;
            const settle = ease(t / 1.6);
            const angle = swing + (1 - settle) * -0.5;
            const flat = Math.cos(0.7) * distance;
            camera.position.set(Math.sin(angle) * flat, Math.sin(0.7) * distance, Math.cos(angle) * flat);
            camera.lookAt(0, 0.25, 0.15);
            return moving || t < 1.6 || Math.abs(target - swing) > 0.001;
          },
          resize() {
            const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            // Narrow screens stack the stages in two rows so the cards stay readable.
            const narrow = camera.aspect < 1.7;
            columns.forEach((group, i) => {
              const row = narrow && i > 2 ? 1 : 0;
              group.position.set((narrow ? (row ? i - 3.5 : i - 1) : i - 2) * GAP, 0, narrow ? (row ? 1.25 : -1.15) : 0);
            });
            distance = Math.max(narrow ? 8 : 5.6, (narrow ? 6 : 9.6) / 2 / (half * camera.aspect));
          },
          dispose() {
            el.removeEventListener("pointermove", move);
            el.removeEventListener("click", click as EventListener);
          },
        };
      }, 30);
      if (!stage) setFailed(true);
      else cleanup = stage.dispose;
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [items]);

  return (
    <figure className="min-w-0">
      {failed ? (
        <ul className="grid grid-cols-2 gap-2 text-sm text-paper sm:grid-cols-5">
          {STATUSES.map((s) => (
            <li key={s} className="rounded border border-ink-700 p-3 capitalize">{s}: {items.filter((i) => i.status === s).length}</li>
          ))}
        </ul>
      ) : (
        <div ref={host} className="h-[300px] w-full sm:h-[340px]" aria-hidden />
      )}
      <figcaption className="min-h-5 text-center text-sm text-ink-300">
        {hover ? `${hover.role} at ${hover.company}, ${hover.status}` : onOpen ? "Point at a card to read it, select it to open." : "Point at a card to read it."}
      </figcaption>
    </figure>
  );
}
