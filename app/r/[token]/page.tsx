"use client";
import { use, useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { ResumePaper } from "@/components/ResumePaper";
import { api, errorText } from "@/lib/api-client";
import { downloadPdf } from "@/lib/download";
import type { Template } from "@/lib/types";

interface Shared { title: string; content: string; template: Template }

export default function SharedResume({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [resume, setResume] = useState<Shared | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Shared>(`share/${encodeURIComponent(token)}`).then(setResume).catch((e) => setError(errorText(e)));
  }, [token]);

  return (
    <main className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule bg-card px-5 py-3">
        <Logo />
        {resume && (
          <button type="button" className="btn-primary btn-sm" onClick={() => downloadPdf(resume.content, resume.title, resume.template)}>
            Download PDF
          </button>
        )}
      </header>
      <div className="mx-auto max-w-3xl p-4 sm:p-8">
        {error ? (
          <p role="alert" className="card text-center">{error}</p>
        ) : resume ? (
          <div className="rise"><ResumePaper content={resume.content} template={resume.template} /></div>
        ) : (
          <div role="status" aria-label="Loading" className="skeleton h-96" />
        )}
      </div>
    </main>
  );
}
