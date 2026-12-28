"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { findSkills, mentions } from "@/lib/skills";
import { createStage, ease, painted } from "./three";

const SHEET_W = 2.6;
const SHEET_H = 3.6;
const TEX_W = 520;
const TEX_H = 720;
const COLORS = { have: 0x39a377, missing: 0xd4553b, active: 0xefb443 };

/** Draws a document and records where each skill is first mentioned (0 top, 1 bottom). */
function page(heading: string, text: string, skills: string[], missing: string[]) {
  const at = new Map<string, number>();
  const texture = painted(TEX_W, TEX_H, (c) => {
    c.fillStyle = "#fffefa";
    c.fillRect(0, 0, TEX_W, TEX_H);
    c.fillStyle = "#141c19";
    c.font = 'bold 32px "Libre Caslon Text", Georgia, serif';
    c.fillText(heading, 32, 54);
    c.fillRect(32, 70, TEX_W - 64, 3);
    c.font = '17px "Libre Franklin", Arial, sans-serif';
    const lines: string[] = [];
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (c.measureText(next).width > TEX_W - 64 && line) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      lines.push(line);
    }
    lines.slice(0, 26).forEach((line, i) => {
      const y = 102 + i * 23.5;
      const found = skills.filter((s) => mentions(line, s));
      for (const skill of found) if (!at.has(skill)) at.set(skill, y - 6);
      if (found.length) {
        c.fillStyle = found.every((s) => missing.includes(s)) ? "#f6dfd9" : "#d3e4d9";
        c.fillRect(26, y - 17, TEX_W - 52, 23);
      }
      c.fillStyle = "#3b463f";
      c.fillText(line, 32, y);
    });
  });
  // Skills mentioned below the visible part still get an anchor at the foot of the page.
  const anchors = new Map(skills.filter((s) => mentions(text, s)).map((s) => [s, (at.get(s) ?? TEX_H - 24) / TEX_H]));
  return { texture, anchors };
}

/** Your resume and the job advert side by side, with a thread for every skill they share. */
export default function MatchScene({ resume, job, dark = false }: { resume: string; job: string; dark?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const highlight = useRef<(skill: string | null) => void>(() => {});
  const skills = findSkills(job);
  const have = skills.filter((s) => mentions(resume, s));
  const missing = skills.filter((s) => !have.includes(s));

  useEffect(() => highlight.current(active), [active]);

  useEffect(() => {
    const el = host.current!;
    let cancelled = false;
    let stage: ReturnType<typeof createStage> = null;
    let cleanup = () => {};

    void document.fonts.load('17px "Libre Franklin"').finally(() => {
      if (cancelled) return;
      stage = createStage(el, ({ scene, camera, still, request }) => {
        const wanted = findSkills(job);
        const absent = wanted.filter((s) => !mentions(resume, s));
        const world = new THREE.Group();
        scene.add(world);
        const left = page("Your resume", resume, wanted, []);
        const right = page("The job", job, wanted, absent);
        const side = new THREE.MeshStandardMaterial({ color: 0xd9d5c6, roughness: 0.9 });
        const sheets = [left, right].map(({ texture }, i) => {
          const face = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(SHEET_W, SHEET_H, 0.09), [side, side, side, side, face, side]);
          mesh.position.x = i ? 2.05 : -2.05;
          mesh.rotation.y = i ? -0.28 : 0.28;
          mesh.castShadow = true;
          world.add(mesh);
          return mesh;
        });
        world.updateMatrixWorld(true);
        const anchor = (i: number, v: number) =>
          sheets[i]!.localToWorld(new THREE.Vector3(i ? -SHEET_W / 2 + 0.05 : SHEET_W / 2 - 0.05, SHEET_H * (0.5 - v), 0.07));

        const threads = wanted.map((skill) => {
          const found = left.anchors.get(skill);
          const to = anchor(1, right.anchors.get(skill) ?? 0.95);
          // A missing skill leaves the job advert and ends in mid air.
          const from = found === undefined ? new THREE.Vector3(-0.2, to.y, to.z + 0.45) : anchor(0, found);
          const middle = from.clone().lerp(to, 0.5);
          middle.z += 0.7;
          const material = new THREE.MeshStandardMaterial({ color: found === undefined ? COLORS.missing : COLORS.have, roughness: 0.45 });
          const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, middle, to), 40, 0.022, 8, false), material);
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), material);
          knob.position.copy(found === undefined ? from : to);
          mesh.castShadow = knob.castShadow = true;
          mesh.userData.skill = knob.userData.skill = skill;
          world.add(mesh, knob);
          return { skill, mesh, knob, have: found !== undefined };
        });

        let began = 0;
        let turn = 0;
        let target = 0;
        let distance = 9;

        highlight.current = (skill) => {
          for (const t of threads) {
            const on = t.skill === skill;
            t.mesh.material.color.setHex(on ? COLORS.active : t.have ? COLORS.have : COLORS.missing);
            t.mesh.material.transparent = !!skill && !on;
            t.mesh.material.opacity = skill && !on ? 0.14 : 1;
          }
          request();
        };

        const ray = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
          ray.setFromCamera(pointer, camera);
          const hit = ray.intersectObjects(world.children).find((h) => h.object.userData.skill);
          setActive((hit?.object.userData.skill as string) ?? null);
          if (!still && e.pointerType === "mouse") {
            target = pointer.x * 0.16;
            request();
          }
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerdown", move);

        return {
          frame(now) {
            began ||= now;
            const t = still ? 10 : (now - began) / 1000;
            // The sheets swing into place, then each thread is stitched across.
            const settle = ease(t / 1.2);
            sheets.forEach((s, i) => {
              s.rotation.y = (i ? -1 : 1) * (0.28 + (1 - settle) * 0.9);
            });
            camera.position.set(0, (1 - settle) * 1.4, distance * (1 + (1 - settle) * 0.25));
            camera.lookAt(0, 0, 0);
            threads.forEach((thread, i) => {
              const k = ease((t - 0.8 - i * 0.12) / 0.8);
              const total = thread.mesh.geometry.index!.count;
              thread.mesh.geometry.setDrawRange(0, Math.floor((total * k) / 48) * 48);
              thread.knob.scale.setScalar(k >= 0.98 ? 1 : 0.001);
            });
            turn += (target - turn) * 0.08;
            world.rotation.y = turn;
            return t < 1.8 + threads.length * 0.12 || Math.abs(target - turn) > 0.001;
          },
          resize() {
            const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            distance = Math.max((SHEET_H + 0.35) / 2 / half, 7 / 2 / (half * camera.aspect));
          },
          dispose() {
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerdown", move);
            highlight.current = () => {};
          },
        };
      });
      if (!stage) setFailed(true);
      else cleanup = stage.dispose;
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [resume, job]);

  return (
    <figure className="min-w-0">
      {!failed && <div ref={host} className="h-[250px] w-full min-w-0 sm:h-[420px]" aria-hidden />}
      <figcaption>
        <p className={`text-sm ${dark ? "text-ink-300" : "text-muted"}`}>
          {skills.length
            ? `${have.length} of ${skills.length} skills in the advert are on the resume. A thread joins each shared skill; a red one has nothing to join.`
            : "No skills from the built-in list were found in this advert."}
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {[...have, ...missing].map((skill) => {
            const owned = have.includes(skill);
            const on = active === skill;
            return (
              <li key={skill}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setActive(on ? null : skill)}
                  onMouseEnter={() => setActive(skill)}
                  onMouseLeave={() => setActive(null)}
                  className={`chip border transition ${
                    on
                      ? "border-chalk-500 bg-chalk-400 text-ink"
                      : owned
                        ? dark ? "border-brand-500 text-brand-100" : "border-brand-600 bg-card text-brand-700"
                        : dark ? "border-brick-600 text-brick-100" : "border-brick-600 bg-card text-brick-800"
                  }`}
                >
                  {skill}
                  <span className="sr-only">{owned ? ", on your resume" : ", missing"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </figcaption>
    </figure>
  );
}
