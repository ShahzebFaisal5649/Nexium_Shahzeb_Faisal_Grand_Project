"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { findSkills, mentions } from "@/lib/skills";
import { createStage, ease, material, mesh, painted, pin, rounded, sheet } from "./three";

const SHEET_W = 2.6;
const SHEET_H = 3.6;
const TEX_W = 520;
const TEX_H = 720;
const COLORS = { have: 0x2e8b5c, missing: 0xb03c28, active: 0xe0a02b };

/** Draws a document and records where each skill is first mentioned (0 top, 1 bottom). */
function page(heading: string, text: string, skills: string[], missing: string[]) {
  const at = new Map<string, number>();
  const texture = painted(TEX_W, TEX_H, (c) => {
    c.fillStyle = "#fdfdfb";
    c.fillRect(0, 0, TEX_W, TEX_H);
    c.fillStyle = "#181a20";
    c.font = '600 36px "Newsreader Variable", Georgia, serif';
    c.fillText(heading, 32, 54);
    c.fillRect(32, 70, TEX_W - 64, 3);
    c.font = '17px "Instrument Sans Variable", Arial, sans-serif';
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
        c.fillStyle = found.every((s) => missing.includes(s)) ? "#f8e0da" : "#dbeee2";
        c.fillRect(26, y - 17, TEX_W - 52, 23);
      }
      c.fillStyle = "#3a3f4a";
      c.fillText(line, 32, y);
    });
  });
  // Skills mentioned below the visible part still get an anchor at the foot of the page.
  const anchors = new Map(skills.filter((s) => mentions(text, s)).map((s) => [s, (at.get(s) ?? TEX_H - 24) / TEX_H]));
  return { texture, anchors };
}

/** Your resume and the job advert side by side, with a thread for every skill they share. */
export default function MatchScene({ resume, job }: { resume: string; job: string }) {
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

    void document.fonts.load('17px "Instrument Sans Variable"').finally(() => {
      if (cancelled) return;
      stage = createStage(el, ({ scene, camera, still, request }) => {
        const wanted = findSkills(job);
        const absent = wanted.filter((s) => !mentions(resume, s));
        const world = new THREE.Group();
        scene.add(world);
        const left = page("Your resume", resume, wanted, []);
        const right = page("The job", job, wanted, absent);
        // A linen pin board behind the two pages.
        const linen = painted(512, 384, (c) => {
          c.fillStyle = "#b9ab93";
          c.fillRect(0, 0, 512, 384);
          for (let i = 0; i < 512; i += 3) {
            c.fillStyle = i % 2 ? "rgba(255,248,232,.13)" : "rgba(80,64,40,.12)";
            c.fillRect(i, 0, 1, 384);
            c.fillRect(0, i, 512, 1);
          }
        });
        const board = mesh(new THREE.PlaneGeometry(8, 4.7), new THREE.MeshStandardMaterial({ map: linen, roughness: 1 }));
        board.position.z = -0.45;
        world.add(board);
        const oak = material(0x8a6440, 0.55);
        for (const [w, h, x, y] of [[8.3, 0.18, 0, 2.43], [8.3, 0.18, 0, -2.43], [0.18, 5.04, -4.07, 0], [0.18, 5.04, 4.07, 0]] as const) {
          const rail = mesh(rounded(w, h, 0.24, 0.05), oak);
          rail.position.set(x, y, -0.38);
          world.add(rail);
        }
        const sheets = [left, right].map(({ texture }, i) => {
          const paper = sheet(SHEET_W, SHEET_H, texture, 0.1);
          paper.position.x = i ? 2.05 : -2.05;
          paper.rotation.y = i ? -0.2 : 0.2;
          const tack = pin(i ? 0xb03c28 : 0x2a46aa);
          tack.rotation.x = Math.PI / 2;
          tack.position.set(0, SHEET_H / 2 - 0.14, 0.01);
          paper.add(tack);
          world.add(paper);
          return paper;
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
          middle.z += 0.75;
          // Cotton thread hangs a little under its own weight.
          middle.y -= 0.22;
          const cotton = material(found === undefined ? COLORS.missing : COLORS.have, 0.75);
          const thread = mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, middle, to), 40, 0.02, 8, false), cotton);
          const knob = mesh(new THREE.SphereGeometry(0.065, 16, 12), material(found === undefined ? COLORS.missing : COLORS.have, 0.3));
          knob.position.copy(found === undefined ? from : to);
          thread.userData.skill = knob.userData.skill = skill;
          world.add(thread, knob);
          return { skill, mesh: thread, knob, have: found !== undefined };
        });

        let began = 0;
        let turn = 0;
        let target = 0;
        let distance = 9;

        highlight.current = (skill) => {
          for (const t of threads) {
            const on = t.skill === skill;
            for (const part of [t.mesh, t.knob]) {
              const m = part.material as THREE.MeshStandardMaterial;
              m.color.setHex(on ? COLORS.active : t.have ? COLORS.have : COLORS.missing);
              m.transparent = !!skill && !on;
              m.opacity = skill && !on ? 0.16 : 1;
            }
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
              s.rotation.y = (i ? -1 : 1) * (0.2 + (1 - settle) * 0.9);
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
            distance = Math.max(5.1 / 2 / half, 8.4 / 2 / (half * camera.aspect));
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
        <p className="text-sm text-muted">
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
                        ? "border-good-500/50 bg-good-100 text-good-700"
                        : "border-brick-600/40 bg-brick-100 text-brick-800"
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
