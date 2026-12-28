"use client";
import { useCallback, useEffect, useState } from "react";
import { getStore } from "@/lib/client";
import type { Application, Resume, Status } from "@/lib/types";

export const errorText = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");

/** Loads the user's data once and again after each change. */
export function useData() {
  const [data, setData] = useState<{ resumes: Resume[]; applications: Application[] } | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const store = getStore();
      const [resumes, applications] = await Promise.all([store.listResumes(), store.listApplications()]);
      setData({ resumes, applications });
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  /** Runs a change, reports failures and refreshes. Resolves to false when it failed. */
  const run = useCallback(
    async (change: () => Promise<unknown>) => {
      setError("");
      try {
        await change();
        await reload();
        return true;
      } catch (e) {
        setError(errorText(e));
        return false;
      }
    },
    [reload],
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, setError, run };
}

export const Alert = ({ children }: { children: React.ReactNode }) =>
  children ? (
    <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {children}
    </p>
  ) : null;

export const PageTitle = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-3xl font-bold">{title}</h1>
    {children}
  </div>
);

export const Empty = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="card py-10 text-center">
    <p className="font-semibold">{title}</p>
    <div className="mt-3 flex flex-wrap justify-center gap-3 text-sm text-slate-600">{children}</div>
  </div>
);

export const STATUS_STYLE: Record<Status, string> = {
  saved: "bg-slate-100 text-slate-700",
  applied: "bg-brand-100 text-brand-700",
  interview: "bg-amber-100 text-amber-800",
  offer: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
};

export const scoreColor = (score: number) => (score >= 75 ? "#059669" : score >= 50 ? "#d97706" : "#e11d48");

export function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const length = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0" role="img" aria-label={`Match score ${score} out of 100`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
      <circle
        cx="60" cy="60" r={r} fill="none" stroke={scoreColor(score)} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={length} strokeDashoffset={length * (1 - score / 100)} transform="rotate(-90 60 60)"
        style={{ transition: "stroke-dashoffset .8s ease" }}
      />
      <text x="60" y="68" textAnchor="middle" fontSize="28" fontWeight="700" fill="#18211d">{score}</text>
    </svg>
  );
}
