"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { api, errorText } from "@/lib/api-client";

type Mode = "signin" | "signup" | "recover";

const TEXT: Record<Mode, { title: string; button: string }> = {
  signin: { title: "Sign in", button: "Sign in" },
  signup: { title: "Create your account", button: "Create account" },
  recover: { title: "Reset your password", button: "Set new password" },
};

/** Only paths inside the app may be followed after sign-in. */
const destination = () => {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return /^\/(dashboard|resumes|tailor|letters|applications|settings)([/?]|$)/.test(next) ? next : "/dashboard";
};

export default function SignIn() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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
      await api(mode === "signin" ? "auth/login" : mode === "signup" ? "auth/register" : "auth/recover", "POST", form);
      router.replace(destination());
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
    <main className="min-h-screen lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="flex flex-col justify-between gap-8 bg-ink p-6 text-paper lg:p-12">
        <Logo />
        <div className="hidden lg:block">
          <p className="max-w-md font-display text-4xl leading-tight">One resume is the cloth. Each job gets its own cut.</p>
          <svg viewBox="0 0 420 220" className="stitch mt-10 w-full max-w-md" aria-hidden>
            <g fill="#fffefa">
              <path d="M20 20h130v180H20z" transform="rotate(-4 85 110)" />
              <path d="M270 20h130v180H270z" transform="rotate(4 335 110)" />
            </g>
            <g stroke="#c9c5b7" strokeWidth="5">
              <path d="M38 60h90M38 84h70M38 108h94M38 132h60M292 58h88M292 82h66M292 106h94M292 130h74" />
            </g>
            <path d="M128 60C200 20 220 110 292 82M132 108c60 40 100-60 160-2M98 132c80 80 130-30 194-2" fill="none" stroke="#e3a02a" strokeWidth="3" />
          </svg>
        </div>
        <p className="hidden text-sm text-ink-300 lg:block">Your resumes are visible to you only, unless you turn on a share link.</p>
      </aside>

      <div className="flex items-start justify-center p-6 lg:items-center">
        <form onSubmit={submit} className="pop w-full max-w-sm space-y-4" key={mode}>
          <h1 className="text-3xl font-bold">{TEXT[mode].title}</h1>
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
              <span className="mt-1 block text-xs text-muted">The code you created in Settings. No email is sent.</span>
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
          {error && <p role="alert" className="rounded bg-brick-100 px-3 py-2 text-sm text-brick-800">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "One moment..." : TEXT[mode].button}</button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            {mode !== "signin" && <button type="button" className="link" onClick={() => switchTo("signin")}>I have an account</button>}
            {mode !== "signup" && <button type="button" className="link" onClick={() => switchTo("signup")}>Create an account</button>}
            {mode === "signin" && <button type="button" className="link" onClick={() => switchTo("recover")}>Forgot password</button>}
          </div>
        </form>
      </div>
    </main>
  );
}
