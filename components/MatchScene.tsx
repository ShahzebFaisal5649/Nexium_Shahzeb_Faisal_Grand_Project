"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { findSkills, mentions } from "@/lib/skills";

const SHEET_W = 2.6;
const SHEET_H = 3.6;
const TEX_W = 520;
const TEX_H = 720;
const COLORS = { have: 0x1f5c43, missing: 0xb4233c, active: 0xc98a00 };

/** Draws a document and returns where each skill is first mentioned (0 top, 1 bottom). */
function paint(canvas: HTMLCanvasElement, heading: string, text: string, skills: string[], missing: string[]) {
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, TEX_W, TEX_H);
  c.fillStyle = "#18211d";
  c.font = 'bold 30px "Libre Caslon Text", Georgia, serif';
  c.fillText(heading, 32, 52);
  c.fillRect(32, 68, TEX_W - 64, 2);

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

  const at = new Map<string, number>();
  lines.slice(0, 26).forEach((line, i) => {
    const y = 100 + i * 23.5;
    const found = skills.filter((s) => mentions(line, s));
    for (const skill of found) if (!at.has(skill)) at.set(skill, y - 6);
    if (found.length) {
      c.fillStyle = found.every((s) => missing.includes(s)) ? "#f8dce1" : "#d6e6dc";
      c.fillRect(26, y - 17, TEX_W - 52, 23);
    }
    c.fillStyle = "#3c4641";
    c.fillText(line, 32, y);
  });
  // Skills mentioned below the visible part still get an anchor at the foot of the page.
  return new Map(skills.filter((s) => mentions(text, s)).map((s) => [s, (at.get(s) ?? TEX_H - 24) / TEX_H]));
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
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    const wanted = findSkills(job);
    const absent = wanted.filter((s) => !mentions(resume, s));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    const world = new THREE.Group();
    scene.add(world);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a938e, 2.3));
    const sun = new THREE.DirectionalLight(0xffffff, 0.8);
    sun.position.set(2, 3, 6);
    scene.add(sun);

    const canvases = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: TEX_W, height: TEX_H }));
    const textures = canvases.map((cv) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });

    const side = new THREE.MeshStandardMaterial({ color: 0xcfd3cc, roughness: 0.9 });
    const sheets = textures.map((map, i) => {
      const face = new THREE.MeshBasicMaterial({ map });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(SHEET_W, SHEET_H, 0.08), [side, side, side, side, face, side]);
      mesh.position.x = i ? 2.05 : -2.05;
      mesh.rotation.y = i ? -0.24 : 0.24;
      world.add(mesh);
      return mesh;
    });

    let visible = true;
    let frame = 0;
    let progress = still.matches ? 1 : 0;
    let began = 0;
    let turn = 0;
    let target = 0;
    const threads: { skill: string; mesh: THREE.Mesh<THREE.TubeGeometry, THREE.MeshStandardMaterial>; have: boolean }[] = [];

    const draw = (now: number) => {
      frame = 0;
      let busy = false;
      if (progress < 1) {
        began ||= now;
        progress = Math.min(1, (now - began) / 1400);
        busy = progress < 1;
      }
      threads.forEach((t, i) => {
        const k = Math.min(1, Math.max(0, progress * 1.6 - (i / threads.length) * 0.6));
        const total = t.mesh.geometry.index!.count;
        t.mesh.geometry.setDrawRange(0, Math.floor((total * k) / 36) * 36);
      });
      turn += (target - turn) * 0.1;
      if (Math.abs(target - turn) > 0.001) busy = true;
      world.rotation.y = turn;
      renderer.render(scene, camera);
      if (busy) request();
    };
    // Frames are drawn only while something moves and the scene is on screen.
    const request = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw);
    };

    const build = () => {
      const left = paint(canvases[0]!, "Your resume", resume, wanted, []);
      const right = paint(canvases[1]!, "The job", job, wanted, absent);
      textures.forEach((t) => (t.needsUpdate = true));
      world.updateMatrixWorld(true);
      const anchor = (i: number, v: number) =>
        sheets[i]!.localToWorld(new THREE.Vector3(i ? -SHEET_W / 2 + 0.05 : SHEET_W / 2 - 0.05, SHEET_H * (0.5 - v), 0.07));
      for (const skill of wanted) {
        const found = left.get(skill);
        const to = anchor(1, right.get(skill) ?? 0.95);
        // A missing skill leaves the job advert and ends in mid air.
        const from = found === undefined ? new THREE.Vector3(-0.15, to.y, to.z + 0.35) : anchor(0, found);
        const middle = from.clone().lerp(to, 0.5);
        middle.z += 0.55;
        const curve = new THREE.QuadraticBezierCurve3(from, middle, to);
        const material = new THREE.MeshStandardMaterial({ color: found === undefined ? COLORS.missing : COLORS.have, roughness: 0.6 });
        const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.018, 6, false), material);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), material);
        knob.position.copy(found === undefined ? from : to);
        mesh.userData.skill = knob.userData.skill = skill;
        world.add(mesh, knob);
        threads.push({ skill, mesh, have: found !== undefined });
      }
      request();
    };

    highlight.current = (skill) => {
      for (const t of threads) {
        const on = t.skill === skill;
        t.mesh.material.color.setHex(on ? COLORS.active : t.have ? COLORS.have : COLORS.missing);
        t.mesh.material.transparent = !!skill && !on;
        t.mesh.material.opacity = skill && !on ? 0.18 : 1;
      }
      request();
    };

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.z = Math.max((SHEET_H + 0.3) / 2 / half, 7 / 2 / (half * camera.aspect));
      camera.updateProjectionMatrix();
      request();
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting;
      request();
    });
    seen.observe(el);

    const ray = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(world.children).find((h) => h.object.userData.skill);
      setActive((hit?.object.userData.skill as string) ?? null);
      if (!still.matches && e.pointerType === "mouse") {
        target = pointer.x * 0.12;
        request();
      }
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", move);

    let gone = false;
    document.fonts.load('17px "Libre Franklin"').finally(() => {
      if (!gone) build();
    });

    return () => {
      gone = true;
      highlight.current = () => {};
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", move);
      world.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) m.dispose();
        }
      });
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [resume, job]);

  return (
    <figure>
      {!failed && <div ref={host} className="h-[240px] w-full min-w-0 sm:h-[400px]" aria-hidden />}
      <figcaption>
        <p className="text-sm text-slate-600">
          {skills.length
            ? `${have.length} of ${skills.length} skills in the advert are on the resume. A thread joins each shared skill; a red one has nothing to join.`
            : "No skills from the built-in list were found in this advert."}
        </p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {[...have, ...missing].map((skill) => (
            <li key={skill}>
              <button
                type="button"
                aria-pressed={active === skill}
                onClick={() => setActive(active === skill ? null : skill)}
                onMouseEnter={() => setActive(skill)}
                onMouseLeave={() => setActive(null)}
                className={`chip border ${have.includes(skill) ? "border-brand-600 text-brand-700" : "border-rose-700 text-rose-800"} ${active === skill ? "bg-amber-100" : "bg-white"}`}
              >
                {skill}
                <span className="sr-only">{have.includes(skill) ? ", on your resume" : ", missing"}</span>
              </button>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
