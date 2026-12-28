"use client";
import { useState } from "react";
import { Alert, PageTitle, useData } from "@/components/ui";
import { restore } from "@/lib/backup";
import { getStore, isDemo } from "@/lib/client";
import { downloadText } from "@/lib/download";

export default function Settings() {
  const { data, error, run } = useData();
  const [done, setDone] = useState("");

  async function load(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setDone("");
    await run(async () => {
      if (file.size > 5 * 1024 * 1024) throw new Error("Backup files can be up to 5 MB.");
      const count = await restore(await file.text(), getStore());
      setDone(`Imported ${count.resumes} resumes and ${count.applications} applications.`);
    });
    input.value = "";
  }

  return (
    <>
      <PageTitle title="Settings" />
      <Alert>{error}</Alert>
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Your data</h2>
        <p className="text-sm text-slate-600">
          {isDemo
            ? "Demo mode: resumes and applications are kept in this browser's storage. Tailoring sends the resume and job text to this app's server, which passes them to Google Gemini if a key is set."
            : "Your resumes and applications are stored in your account. Tailoring passes the resume and job text to Google Gemini if the server has a key."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" disabled={!data} onClick={() => downloadText(JSON.stringify(data, null, 2), "resume-tailor-export.json", "application/json")}>
            Export as JSON
          </button>
          <label className="btn-ghost cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-brand-600">
            Import from JSON
            <input type="file" accept=".json,application/json" className="sr-only" onChange={load} />
          </label>
          <button
            className="btn-danger"
            onClick={async () => {
              if (!window.confirm("Delete every resume and application? This cannot be undone.")) return;
              if (await run(() => getStore().clear())) setDone("All data deleted.");
            }}
          >
            Delete all my data
          </button>
        </div>
        {done && <p role="status" className="text-sm text-emerald-700">{done}</p>}
      </section>
    </>
  );
}
