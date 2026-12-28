"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase, isDemo } from "@/lib/client";

type Mode = "signin" | "signup" | "link";

const TITLES: Record<Mode, string> = { signin: "Sign in", signup: "Create account", link: "Email me a link" };

export default function SignIn() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isDemo) {
      router.replace("/dashboard");
      return;
    }
    const { data } = getSupabase()!.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace("/dashboard");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const auth = getSupabase()!.auth;
    setBusy(true);
    setMessage(null);
    const emailRedirectTo = `${window.location.origin}/signin`;
    const { error, data } =
      mode === "signin"
        ? await auth.signInWithPassword({ email, password })
        : mode === "signup"
          ? await auth.signUp({ email, password, options: { emailRedirectTo } })
          : await auth.signInWithOtp({ email, options: { emailRedirectTo } });
    setBusy(false);
    if (error) setMessage({ error: true, text: error.message });
    else if (mode === "link" || (mode === "signup" && !data.session)) {
      setMessage({ error: false, text: "Check your email to finish signing in." });
    }
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-20">
      <Link href="/" className="text-sm text-brand-700">&larr; Back</Link>
      <form onSubmit={submit} className="card mt-4 space-y-4">
        <h1 className="text-2xl font-bold">{TITLES[mode]}</h1>
        <label className="block">
          <span className="label">Email</span>
          <input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        {mode !== "link" && (
          <label className="block">
            <span className="label">Password</span>
            <input
              className="field"
              type="password"
              required
              minLength={8}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        {message && (
          <p role="alert" className={`text-sm ${message.error ? "text-rose-700" : "text-emerald-700"}`}>{message.text}</p>
        )}
        <button className="btn-primary w-full" disabled={busy || isDemo}>{busy ? "Please wait..." : TITLES[mode]}</button>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-brand-700">
          {(Object.keys(TITLES) as Mode[]).filter((m) => m !== mode).map((m) => (
            <button type="button" key={m} className="underline" onClick={() => { setMode(m); setMessage(null); }}>
              {TITLES[m]}
            </button>
          ))}
        </div>
      </form>
    </main>
  );
}
