"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { STATUSES, type Status } from "@/lib/types";
import { createStage, desk, ease, material, mesh, painted, rounded } from "./three";

export interface PipelineItem {
  id: string;
  company: string;
  role: string;
  status: Status;
}

const COLOR: Record<Status, number> = { saved: 0x9d93ab, applied: 0xc8235f, interview: 0xe0a02b, offer: 0x23855c, rejected: 0xb2480f };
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
    void document.fonts.load('600 40px "Instrument Sans Variable"').finally(() => {
      if (cancelled) return;
      const stage = createStage(el, ({ scene, camera, renderer, still, request }) => {
        const world = new THREE.Group();
        scene.add(world);
        world.add(desk(30, 20));
        // Powder-coated steel trays with a low front lip and a brass label holder.
        const steel = material(0x958ca3, 0.4, 0.55);
        const brass = material(0xc2a15a, 0.32, 0.85);

        const columns: THREE.Group[] = [];
        const cards: { mesh: THREE.Mesh; item: PipelineItem; y: number; order: number }[] = [];
        STATUSES.forEach((status, column) => {
          const group = new THREE.Group();
          world.add(group);
          columns.push(group);
          const mine = items.filter((i) => i.status === status);
          for (const [w, h, d, x, y, z] of [
            [1.55, 0.07, 1.25, 0, 0.04, 0],
            [0.06, 0.42, 1.25, -0.755, 0.21, 0],
            [0.06, 0.42, 1.25, 0.755, 0.21, 0],
            [1.55, 0.42, 0.06, 0, 0.21, -0.6],
            [1.55, 0.14, 0.06, 0, 0.09, 0.6],
          ] as const) {
            const wall = mesh(rounded(w, h, d, 0.025), steel);
            wall.position.set(x, y, z);
            group.add(wall);
          }
          const holder = mesh(rounded(1.3, 0.05, 0.42, 0.015), brass);
          holder.position.set(0, 0.03, 0.9);
          const label = mesh(
            new THREE.PlaneGeometry(1.2, 0.34),
            new THREE.MeshStandardMaterial({
              roughness: 0.9,
              map: painted(424, 120, (c) => {
                c.fillStyle = "#fbfaf5";
                c.fillRect(0, 0, 424, 120);
                c.textAlign = "center";
                c.fillStyle = "#231a2e";
                c.font = '600 56px "Instrument Sans Variable", Arial, sans-serif';
                c.fillText(`${status[0]!.toUpperCase()}${status.slice(1)}  ${mine.length}`, 212, 80);
              }),
            }),
          );
          label.rotation.x = -Math.PI / 2;
          label.position.set(0, 0.057, 0.9);
          group.add(holder, label);

          mine.slice(0, PER_STACK).forEach((item, level) => {
            const face = new THREE.MeshStandardMaterial({
              roughness: 0.9,
              map: painted(360, 264, (c) => {
                c.fillStyle = "#fbfaf5";
                c.fillRect(0, 0, 360, 264);
                c.fillStyle = `#${COLOR[status].toString(16).padStart(6, "0")}`;
                c.fillRect(0, 0, 360, 34);
                c.fillStyle = "#231a2e";
                c.font = '700 40px "Instrument Sans Variable", Arial, sans-serif';
                c.fillText(item.company.slice(0, 16), 22, 176, 320);
                c.fillStyle = "#5d546a";
                c.font = '30px "Instrument Sans Variable", Arial, sans-serif';
                c.fillText(item.role.slice(0, 22), 22, 224, 320);
              }),
            });
            const edge = material(COLOR[status], 0.6);
            const card = mesh(new THREE.BoxGeometry(1.32, 0.09, 0.98), [edge, edge, face, edge, edge, edge]);
            const y = 0.12 + level * 0.125;
            card.position.set(((level % 2) - 0.5) * 0.035, y, 0);
            card.rotation.y = ((level % 3) - 1) * 0.055;
            card.userData.item = item;
            group.add(card);
            cards.push({ mesh: card, item, y, order: column + level * 1.6 });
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
              const lift = card.mesh === over ? 0.34 : 0;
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
            camera.lookAt(0, 0.1, 0.25);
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
            distance = Math.max(narrow ? 9 : 7.4, (narrow ? 6.6 : 11) / 2 / (half * camera.aspect));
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
        <ul className="grid grid-cols-2 gap-2 p-4 text-sm sm:grid-cols-5">
          {STATUSES.map((s) => (
            <li key={s} className="rounded-lg border border-rule bg-card p-3 capitalize">{s}: {items.filter((i) => i.status === s).length}</li>
          ))}
        </ul>
      ) : (
        <div ref={host} className="h-[300px] w-full sm:h-[340px]" aria-hidden />
      )}
      <figcaption className="min-h-9 border-t border-rule bg-card px-3 py-2 text-center text-sm text-muted">
        {hover ? `${hover.role} at ${hover.company}, ${hover.status}` : onOpen ? "Point at a card to read it, select it to open." : "Point at a card to read it."}
      </figcaption>
    </figure>
  );
}
