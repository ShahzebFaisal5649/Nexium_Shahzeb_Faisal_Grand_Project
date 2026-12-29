"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Modal, PageTitle, useFeedback } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { api } from "@/lib/api-client";
import { toCsv } from "@/lib/csv";
import { downloadText } from "@/lib/download";
import type { User } from "@/lib/types";

export default function Settings() {
  const { user, data, setUser, run, error, setError } = useWorkspace();
  const { toast, confirm } = useFeedback();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [deleting, setDeleting] = useState(false);
  const empty = !data.resumes.length && !data.applications.length && !data.letters.length && !data.tasks.length && !data.bullets.length;

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await run(() => api<{ user: User }>("me", "PATCH", Object.fromEntries(new FormData(event.currentTarget))));
    if (result) {
      setUser(result.user);
      toast("Profile saved.");
    }
  }

  async function changePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await run(() => api("me/password", "POST", Object.fromEntries(new FormData(form))))) {
      form.reset();
      toast("Password changed. Other devices were signed out.");
    }
  }

  async function load(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("Backup files can be up to 5 MB.");
    let body: unknown;
    try {
      body = JSON.parse(await file.text());
    } catch {
      return setError("That file is not a Resume Tailor export.");
    }
    const count = await run(() => api<{ resumes: number; applications: number; letters: number }>("data/import", "POST", body));
    if (count) toast(`Imported ${count.resumes} resumes, ${count.applications} applications and ${count.letters} letters.`);
  }

  return (
    <>
      <PageTitle title="Settings" intro={user.email} />
      <Alert>{!deleting && error}</Alert>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-2xl">Profile</h2>
          <form onSubmit={saveProfile} className="mt-3 space-y-3">
            <label className="block"><span className="label">Name</span><input name="name" className="field" required maxLength={80} defaultValue={user.name} /></label>
            <label className="block"><span className="label">Headline</span><input name="headline" className="field" maxLength={120} defaultValue={user.headline} placeholder="For example: Looking for full-stack roles" /></label>
            <button className="btn-primary">Save profile</button>
          </form>
        </section>

        <section className="card">
          <h2 className="text-2xl">Password</h2>
          <form onSubmit={changePassword} className="mt-3 space-y-3">
            <label className="block"><span className="label">Current password</span><input name="current" type="password" className="field" required autoComplete="current-password" /></label>
            <label className="block"><span className="label">New password</span><input name="password" type="password" className="field" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
            <button className="btn-primary">Change password</button>
          </form>
        </section>

        <section className="card">
          <h2 className="text-2xl">Recovery and sessions</h2>
          <p className="mt-2 text-sm text-muted">
            This app does not send email, so a recovery code is how you get back in if you forget your password.
            {user.hasRecoveryCode && !code && " You have a code. Making a new one replaces it."}
          </p>
          {code && (
            <p className="pop mt-3 rounded border border-chalk-500 bg-chalk-100 p-3 text-sm">
              <span className="block font-mono text-lg font-bold tracking-wider">{code}</span>
              Write it down now. It is shown only once.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-ghost"
              onClick={async () => {
                const result = await run(() => api<{ code: string }>("me/recovery-code", "POST"));
                if (result) {
                  setCode(result.code);
                  setUser({ ...user, hasRecoveryCode: true });
                }
              }}
            >
              {user.hasRecoveryCode ? "Make a new code" : "Create a recovery code"}
            </button>
            <button type="button" className="btn-ghost" onClick={async () => { if (await run(() => api("me/signout-others", "POST"))) toast("Other devices were signed out."); }}>
              Sign out other devices
            </button>
            <button type="button" className="btn-ghost lg:hidden" onClick={async () => { await api("auth/logout", "POST").catch(() => {}); router.replace("/"); }}>
              Sign out
            </button>
          </div>
        </section>

        <section className="card">
          <h2 className="text-2xl">Your data</h2>
          <p className="mt-2 text-sm text-muted">
            Stored in your account. When you tailor a resume, its text and the job text are processed on the server, and passed to Google Gemini if this server has a Gemini key.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => downloadText(JSON.stringify(data, null, 2), "resume-tailor-export.json", "application/json")}>Export everything</button>
            <button type="button" className="btn-ghost" disabled={!data.applications.length} onClick={() => downloadText(toCsv(data.applications), "applications.csv", "text/csv")}>Applications CSV</button>
            <label className="btn-ghost cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-chalk-500">
              Import a backup
              <input type="file" accept=".json,application/json" className="sr-only" onChange={load} />
            </label>
            {empty && (
              <button type="button" className="btn-ghost" onClick={async () => { if (await run(() => api("data/example", "POST"))) toast("Example data added."); }}>
                Add example data
              </button>
            )}
          </div>
        </section>

        <section className="card border-brick-600/30 lg:col-span-2">
          <h2 className="text-2xl">Remove data</h2>
          <p className="mt-2 text-sm text-muted">Neither of these can be undone. Export first if you want a copy.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-danger"
              disabled={empty}
              onClick={async () => {
                if (!(await confirm("Delete all your data?", "Every resume, letter, application, task and achievement is removed. Your account stays.", "Delete everything"))) return;
                if (await run(() => api("data", "DELETE"))) toast("All data deleted.");
              }}
            >
              Delete all my data
            </button>
            <button type="button" className="btn-danger" onClick={() => setDeleting(true)}>Delete my account</button>
          </div>
        </section>
      </div>

      {deleting && (
        <Modal title="Delete your account" onClose={() => { setDeleting(false); setError(""); }}>
          <form
            className="space-y-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const password = new FormData(event.currentTarget).get("password");
              try {
                await api("me", "DELETE", { password });
                router.replace("/");
              } catch (e) {
                setError(e instanceof Error ? e.message : "Could not delete the account.");
              }
            }}
          >
            <Alert>{error}</Alert>
            <p className="text-sm text-muted">Your account and everything in it is removed, including share links.</p>
            <label className="block"><span className="label">Your password</span><input name="password" type="password" className="field" required autoComplete="current-password" /></label>
            <button className="btn-danger">Delete my account</button>
          </form>
        </Modal>
      )}
    </>
  );
}
