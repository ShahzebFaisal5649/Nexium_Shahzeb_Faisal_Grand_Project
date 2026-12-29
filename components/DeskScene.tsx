"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { findSkills, mentions } from "@/lib/skills";
import { createStage, desk, ease, material, mesh, painted, pin, rounded, sheet } from "./three";

interface Mark {
  x: number;
  y: number;
  width: number;
  good: boolean;
}

/** Prints a document on canvas and records where each named skill sits, so it can be highlighted. */
function printed(width: number, height: number, text: string, skills: string[], owned: (skill: string) => boolean, job: boolean) {
  const marks: Mark[] = [];
  const texture = painted(width, height, (c) => {
    c.fillStyle = job ? "#f7f1e3" : "#fdfdfb";
    c.fillRect(0, 0, width, height);
    const body = job ? 24 : 21;
    let y = 78;
    text.split("\n").forEach((paragraph, index) => {
      const heading = /^[A-Z][A-Z ]{3,}$/.test(paragraph) || /:$/.test(paragraph);
      const name = index === 0 && !job;
      c.font = name
        ? '600 46px "Newsreader Variable", Georgia, serif'
        : `${heading ? 700 : 400} ${body}px "Instrument Sans Variable", Arial, sans-serif`;
      if (heading) y += 10;
      let line = "";
      const flush = () => {
        if (y > height - 40) return;
        for (const skill of skills) {
          const at = line.search(new RegExp(skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
          if (at >= 0 && mentions(line, skill)) {
            marks.push({ x: 44 + c.measureText(line.slice(0, at)).width, y: y - 7, width: c.measureText(line.slice(at, at + skill.length)).width, good: owned(skill) });
          }
        }
        c.fillStyle = name ? "#231a2e" : heading ? "#c8235f" : "#43384f";
        c.fillText(line, 44, y);
        y += name ? 44 : body * 1.45;
      };
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (c.measureText(next).width > width - 88 && line) {
          flush();
          line = word;
        } else line = next;
      }
      flush();
      if (heading) {
        c.fillStyle = "rgba(42,70,170,.35)";
        c.fillRect(44, y - body * 1.45 + 9, width - 88, 2);
      }
      if (!paragraph) y -= 14;
    });
  });
  return { texture, marks };
}

function pencil() {
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, color: number, x: number, roughness = 0.4, metalness = 0) => {
    const part = mesh(geometry, material(color, roughness, metalness));
    part.rotation.z = -Math.PI / 2;
    part.position.x = x;
    group.add(part);
  };
  add(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), 0xc8235f, 0);
  add(new THREE.ConeGeometry(0.09, 0.34, 6), 0xd9b184, 1.47, 0.8);
  add(new THREE.ConeGeometry(0.031, 0.12, 6), 0x23252b, 1.585);
  add(new THREE.CylinderGeometry(0.095, 0.095, 0.24, 24), 0xc2a15a, -1.4, 0.3, 0.85);
  add(new THREE.CylinderGeometry(0.088, 0.088, 0.2, 24), 0xc9766a, -1.61, 0.85);
  return group;
}

function spool() {
  const group = new THREE.Group();
  const wood = material(0xc69a68, 0.55);
  for (const y of [0.04, 0.72]) {
    const end = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 48), wood);
    end.position.y = y;
    group.add(end);
  }
  const core = mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.62, 48), material(0xc8235f, 0.75));
  core.position.y = 0.38;
  group.add(core);
  // The wound thread: thin rings stacked up the core.
  const thread = material(0xd93b74, 0.6);
  for (let i = 0; i < 19; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.295 + (i % 3) * 0.004, 0.018, 8, 48), thread);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.11 + i * 0.03;
    group.add(ring);
  }
  return group;
}

function mug() {
  const profile = [[0, 0], [0.42, 0], [0.47, 0.06], [0.49, 0.9], [0.465, 0.93], [0.44, 0.9], [0.42, 0.12], [0, 0.1]];
  const group = new THREE.Group();
  const glaze = new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.22, side: THREE.DoubleSide });
  group.add(mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 64), glaze));
  const coffee = mesh(new THREE.CircleGeometry(0.43, 48), material(0x3b2214, 0.15));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.74;
  const handle = mesh(new THREE.TorusGeometry(0.25, 0.06, 16, 40, Math.PI), glaze);
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.47, 0.47, 0);
  group.add(coffee, handle);
  return group;
}

function paperclip() {
  const path = [[0.1, 0.28], [0.1, -0.2], [0, -0.3], [-0.1, -0.2], [-0.1, 0.32], [0.02, 0.42], [0.16, 0.32], [0.16, -0.26], [0, -0.42], [-0.16, -0.26], [-0.16, 0.18]];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "catmullrom", 0.25);
  return mesh(new THREE.TubeGeometry(curve, 160, 0.016, 10), material(0xb9bdc4, 0.25, 0.95));
}

/**
 * A working desk: your resume, the advert pinned beside it and the tools of the trade. The skills the two
 * share are highlighted on both pages as the light comes up.
 */
export default function DeskScene({ resume, job, className = "h-[360px] sm:h-[520px]" }: { resume: string; job: string; className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current!;
    let cancelled = false;
    let cleanup = () => {};
    void Promise.all([document.fonts.load('400 21px "Instrument Sans Variable"'), document.fonts.load('600 46px "Newsreader Variable"')]).finally(() => {
      if (cancelled) return;
      const stage = createStage(el, ({ scene, camera, still, request }) => {
        scene.add(desk(26, 18));
        const wanted = findSkills(job);
        const has = (skill: string) => mentions(resume, skill);
        const strokes: { mesh: THREE.Mesh; width: number; delay: number }[] = [];

        const place = (text: string, w: number, h: number, isJob: boolean, x: number, z: number, angle: number, lift: number) => {
          const px = 640;
          const { texture, marks } = printed(px, Math.round((px * h) / w), text, wanted, has, isJob);
          const page = sheet(w, h, texture, 0.09);
          const holder = new THREE.Group();
          page.rotation.x = -Math.PI / 2;
          holder.add(page);
          holder.position.set(x, lift, z);
          holder.rotation.y = angle;
          const scale = w / px;
          marks.forEach((m) => {
            const geometry = new THREE.PlaneGeometry(m.width * scale + 0.03, 0.085);
            geometry.translate((m.width * scale + 0.03) / 2, 0, 0);
            const stroke = new THREE.Mesh(
              geometry,
              new THREE.MeshBasicMaterial({ color: m.good ? 0x8fdcae : 0xf3a391, transparent: true, opacity: 0.55, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false, depthWrite: false }),
            );
            stroke.rotation.x = -Math.PI / 2;
            stroke.position.set(-w / 2 + m.x * scale - 0.015, 0.016, -h / 2 + m.y * scale);
            stroke.scale.x = 0.001;
            holder.add(stroke);
            strokes.push({ mesh: stroke, width: 1, delay: 0.9 + strokes.length * 0.14 });
          });
          scene.add(holder);
          return holder;
        };

        place(resume, 3.5, 4.9, false, -1.35, 0.1, 0.07, 0.02);
        const advert = place(job, 2.75, 3.4, true, 2.05, -0.35, -0.11, 0.05);
        const red = pin(0xb2480f);
        red.position.set(0.02, 0.02, -1.55);
        red.rotation.z = -0.25;
        advert.add(red);

        const clip = paperclip();
        clip.position.set(0.72, 0.03, -2.05);
        clip.rotation.y = 0.25;
        const lead = pencil();
        lead.position.set(1.75, 0.1, 2.05);
        lead.rotation.y = 0.32;
        const thread = spool();
        thread.position.set(3.75, 0, 1.25);
        const cup = mug();
        cup.position.set(-4.1, 0, -1.6);
        cup.rotation.y = 0.6;
        scene.add(clip, lead, thread, cup);
        // A loose end of thread trails from the spool across the desk.
        const loose = new THREE.CatmullRomCurve3(
          [[3.42, 0.5, 1.28], [3.0, 0.03, 1.5], [2.3, 0.02, 1.35], [1.2, 0.02, 1.95], [0.3, 0.02, 2.7], [-0.8, 0.02, 2.95]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        );
        scene.add(mesh(new THREE.TubeGeometry(loose, 120, 0.016, 8), material(0xd93b74, 0.6)));

        const card = mesh(rounded(1.5, 0.04, 0.95, 0.02), material(0xc8235f, 0.7));
        card.position.set(-4.0, 0.02, 1.3);
        card.rotation.y = -0.3;
        scene.add(card);

        let began = 0;
        const aim = { x: 0, y: 0 };
        const at = { x: 0, y: 0 };
        let wide = 1;
        const move = (e: PointerEvent) => {
          if (still || e.pointerType !== "mouse") return;
          const r = el.getBoundingClientRect();
          aim.x = ((e.clientX - r.left) / r.width) * 2 - 1;
          aim.y = ((e.clientY - r.top) / r.height) * 2 - 1;
          request();
        };
        el.addEventListener("pointermove", move);
        return {
          frame(now) {
            began ||= now;
            const t = still ? 30 : (now - began) / 1000;
            at.x += (aim.x - at.x) * 0.05;
            at.y += (aim.y - at.y) * 0.05;
            const settle = ease(t / 2.4);
            const distance = wide * (1 + (1 - settle) * 0.3);
            const tilt = 1.04 - at.y * 0.05;
            const swing = at.x * 0.14 - (1 - settle) * 0.35;
            camera.position.set(Math.sin(swing) * Math.cos(tilt) * distance, Math.sin(tilt) * distance, Math.cos(swing) * Math.cos(tilt) * distance);
            camera.lookAt(0, 0, 0.15);
            for (const s of strokes) s.mesh.scale.x = Math.max(0.001, ease((t - s.delay) / 0.45));
            return t < 1.5 + strokes.length * 0.14 + 1 || Math.abs(aim.x - at.x) + Math.abs(aim.y - at.y) > 0.002;
          },
          resize() {
            const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            wide = Math.max(6.2 / 2 / half, 8.7 / 2 / (half * camera.aspect));
          },
          dispose: () => el.removeEventListener("pointermove", move),
        };
      }, 32);
      if (!stage) setFailed(true);
      else cleanup = stage.dispose;
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [resume, job]);

  if (failed) {
    return (
      <div className="rounded-xl border border-rule bg-card p-5 pb-12 text-sm">
        <p className="font-semibold">Skills this advert asks for</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {findSkills(job).map((s) => (
            <li key={s} className={`chip ${mentions(resume, s) ? "bg-good-100 text-good-700" : "bg-brick-100 text-brick-800"}`}>{s}{mentions(resume, s) ? "" : " (missing)"}</li>
          ))}
        </ul>
      </div>
    );
  }
  return <div ref={host} className={`${className} w-full min-w-0`} role="img" aria-label="A resume and a job advert on a desk, with the skills they share highlighted" />;
}
