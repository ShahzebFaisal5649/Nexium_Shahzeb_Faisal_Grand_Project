"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Status } from "@/lib/types";

export const STATUS_STYLE: Record<Status, string> = {
  saved: "bg-sunk text-muted",
  applied: "bg-brand-100 text-brand-700",
  interview: "bg-chalk-100 text-chalk-800",
  offer: "bg-good-100 text-good-700",
  rejected: "bg-brick-100 text-brick-800",
};
export const STATUS_BAR: Record<Status, string> = {
  saved: "bg-[#8b909c]",
  applied: "bg-brand-500",
  interview: "bg-chalk-500",
  offer: "bg-good-500",
  rejected: "bg-brick-600",
};

export const formatDay = (value: string) =>
  new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function Alert({ children }: { children: React.ReactNode }) {
  return children ? (
    <p role="alert" className="pop mb-4 rounded-lg border border-brick-600/30 bg-brick-100 px-3 py-2 text-sm text-brick-800">
      {children}
    </p>
  ) : null;
}

export const PageTitle = ({ title, intro, children }: { title: string; intro?: React.ReactNode; children?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      <h1 className="break-words text-[2rem] leading-tight sm:text-[2.6rem]">{title}</h1>
      {intro && <p className="mt-1 max-w-xl text-sm text-muted">{intro}</p>}
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </div>
);

export const Empty = ({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) => (
  <div className="card rise border-dashed py-12 text-center">
    <svg viewBox="0 0 64 48" className="mx-auto h-12 w-16 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
      <path d="M14 4h26l10 10v30H14z M40 4v10h10" />
      <path d="M21 22h22M21 29h22M21 36h13" />
      <path d="M2 40c12-14 20 10 34-2s16-6 26-14" stroke="#c8235f" strokeDasharray="4 3" />
    </svg>
    <p className="mt-3 font-display text-2xl">{title}</p>
    {text && <p className="mx-auto mt-1 max-w-md px-4 text-sm text-muted">{text}</p>}
    {children && <div className="mt-5 flex flex-wrap justify-center gap-3 px-4">{children}</div>}
  </div>
);

export function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <div className="skeleton h-10 w-56" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
      </div>
      <div className="skeleton h-64" />
    </div>
  );
}

export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(value);
    const start = from.current;
    let frame = 0;
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const t = Math.min(1, (now - began) / 800);
      const next = Math.round(start + (value - start) * (1 - (1 - t) ** 3));
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span className="tabular-nums">{shown}{suffix}</span>;
}

export const scoreColor = (score: number) => (score >= 75 ? "#2e8b5c" : score >= 50 ? "#c8891a" : "#b03c28");

export function ScoreRing({ score, size = "h-32 w-32" }: { score: number; size?: string }) {
  const r = 52;
  const length = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className={`${size} shrink-0`} role="img" aria-label={`Match score ${score} out of 100`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="#e6e4dd" strokeWidth="9" />
      {/* A tailor's tape: fine ticks around the dial. */}
      <circle cx="60" cy="60" r="42" fill="none" stroke="#cbc9c0" strokeWidth="4" strokeDasharray="1 5.6" />
      <circle
        cx="60" cy="60" r={r} fill="none" stroke={scoreColor(score)} strokeWidth="9"
        strokeDasharray={length} strokeDashoffset={length * (1 - score / 100)} transform="rotate(-90 60 60)"
        style={{ transition: "stroke-dashoffset .9s cubic-bezier(.2,.7,.2,1), stroke .3s" }}
      />
      <text x="60" y="70" textAnchor="middle" fontSize="30" fontWeight="700" fill="#231a2e">{score}</text>
    </svg>
  );
}

/** A dialog that traps focus natively and closes on Escape. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`pop w-[calc(100%-1.5rem)] rounded-2xl border border-rule bg-card p-0 text-ink shadow-lift backdrop:bg-ink/55 ${wide ? "max-w-2xl" : "max-w-md"}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-rule px-5 py-3">
        <h2 className="text-2xl">{title}</h2>
        <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close"><X className="h-4 w-4" aria-hidden /></button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}

interface Toast { id: number; text: string; href?: string }
interface Ask { title: string; text: string; action: string; resolve: (yes: boolean) => void }

const Feedback = createContext<{
  toast: (text: string, href?: string) => void;
  confirm: (title: string, text: string, action?: string) => Promise<boolean>;
} | null>(null);

export const useFeedback = () => useContext(Feedback)!;

/** Toast messages and confirm dialogs for the whole app. */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [ask, setAsk] = useState<Ask | null>(null);
  const next = useRef(0);
  const toast = useCallback((text: string, href?: string) => {
    const id = ++next.current;
    setToasts((all) => [...all.slice(-2), { id, text, href }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 4000);
  }, []);
  const confirm = useCallback(
    (title: string, text: string, action = "Delete") => new Promise<boolean>((resolve) => setAsk({ title, text, action, resolve })),
    [],
  );
  const answer = (yes: boolean) => {
    ask?.resolve(yes);
    setAsk(null);
  };
  return (
    <Feedback.Provider value={{ toast, confirm }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-20 right-4 z-50 lg:bottom-4 flex max-w-[calc(100%-2rem)] flex-col items-end gap-2">
        {toasts.map((t) => (
          <p key={t.id} className="slide-in pointer-events-auto rounded-xl bg-ink px-4 py-3 text-sm text-paper shadow-lift">
            {t.text}
            {t.href && <Link href={t.href} className="ml-3 font-semibold text-chalk-400 underline">Open</Link>}
          </p>
        ))}
      </div>
      {ask && (
        <Modal title={ask.title} onClose={() => answer(false)}>
          <p className="text-sm text-muted">{ask.text}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => answer(false)}>Cancel</button>
            <button type="button" className="btn-danger" onClick={() => answer(true)}>{ask.action}</button>
          </div>
        </Modal>
      )}
    </Feedback.Provider>
  );
}
