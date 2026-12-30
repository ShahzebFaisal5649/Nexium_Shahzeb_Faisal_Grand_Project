"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { DeskScene } from "@/components/scenes";
import { api, errorText } from "@/lib/api-client";
import { EXAMPLE_JOB, EXAMPLE_RESUME } from "@/lib/example";

type Mode = "signin" | "signup" | "recover";

const TEXT: Record<Mode, { title: string; button: string }> = {
  signin: { title: "Sign in", button: "Sign in" },
  signup: { title: "Create your account", button: "Create account" },
  recover: { title: "Reset your password", button: "Set new password" },
};

/** Only paths inside the app may be followed after sign-in. */
const destination = () => {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/(dashboard|resumes|tailor|letters|applications|settings|planner|insights|bank)([/?]|$)/.test(next) ? next : "/dashboard";
};

export default function SignIn() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Set after sign-up or a reset: the new recovery code is shown once before going on.
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  // The 3D desk is only loaded where there is room to show it.
  const [wide, setWide] = useState(false);
  useEffect(() => setWide(window.matchMedia("(min-width: 1024px)").matches), []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("new")) setMode("signup");
    api<{ user: unknown }>("me").then((r) => r.user && router.replace(destination())).catch((e) => setError(errorText(e)));
  }, [router]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await api<{ recoveryCode?: string }>(mode === "signin" ? "auth/login" : mode === "signup" ? "auth/register" : "auth/recover", "POST", form);
      if (result.recoveryCode) setCode(result.recoveryCode);
      else router.replace(destination());
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  const switchTo = (next: Mode) => {
    setMode(next);
    setError("");
  };

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <aside className="relative flex flex-col gap-4 border-b border-rule bg-sunk p-6 lg:border-b-0 lg:border-r lg:p-10">
        <Logo />
        <p className="hidden max-w-md font-display text-4xl leading-tight lg:block">One resume is the cloth. Each job gets its own cut.</p>
        <div className="stage hidden flex-1 border border-rule bg-[#4f3848] shadow-lift lg:block">
          {wide && <DeskScene resume={EXAMPLE_RESUME} job={EXAMPLE_JOB} className="h-full min-h-[360px]" />}
        </div>
        <p className="hidden text-sm text-muted lg:block">Your resumes are visible to you only, unless you turn on a share link.</p>
      </aside>

      <div className="flex items-start justify-center p-6 lg:items-center">
        {code ? (
          <div className="pop w-full max-w-sm space-y-4">
            <h1 className="text-4xl">Save your recovery code</h1>
            <p className="text-sm text-muted">This app sends no email. If you forget your password, this code is the only way back in. It is shown only once.</p>
            <p className="rounded border border-chalk-500 bg-chalk-100 p-3 text-center font-mono text-lg font-bold tracking-wider">{code}</p>
            <button type="button" className="btn-ghost w-full" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}>{copied ? "Copied" : "Copy the code"}</button>
            <button type="button" className="btn-primary w-full" onClick={() => router.replace(destination())}>I have saved it, continue</button>
          </div>
        ) : (
        <form onSubmit={submit} className="pop w-full max-w-sm space-y-4" key={mode}>
          <h1 className="text-4xl">{TEXT[mode].title}</h1>
          {mode === "signup" && (
            <label className="block">
              <span className="label">Your name</span>
              <input className="field" name="name" required maxLength={80} autoComplete="name" />
            </label>
          )}
          <label className="block">
            <span className="label">Email</span>
            <input className="field" name="email" type="email" required autoComplete="email" />
          </label>
          {mode === "recover" && (
            <label className="block">
              <span className="label">Recovery code</span>
              <input className="field uppercase" name="code" required autoComplete="off" />
              <span className="mt-1 block text-xs text-muted">The code shown when you signed up, or the latest one made in Settings. No email is sent.</span>
            </label>
          )}
          <label className="block">
            <span className="label">{mode === "recover" ? "New password" : "Password"}</span>
            <input
              className="field" name="password" type="password" required minLength={8} maxLength={128}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
            />
            {mode !== "signin" && <span className="mt-1 block text-xs text-muted">At least 8 characters.</span>}
          </label>
          {error && <p role="alert" className="rounded-lg bg-brick-100 px-3 py-2 text-sm text-brick-800">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "One moment..." : TEXT[mode].button}</button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {mode !== "signin" && <button type="button" className="link" onClick={() => switchTo("signin")}>I have an account</button>}
            {mode !== "signup" && <button type="button" className="link" onClick={() => switchTo("signup")}>Create an account</button>}
            {mode === "signin" && <button type="button" className="link" onClick={() => switchTo("recover")}>Forgot password</button>}
          </div>
        </form>
        )}
      </div>
    </main>
  );
}
