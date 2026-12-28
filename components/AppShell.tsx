"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FileText, KanbanSquare, LayoutDashboard, LogOut, Settings, Sparkles } from "lucide-react";
import { getSupabase, isDemo } from "@/lib/client";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/resumes", label: "Resumes", icon: FileText },
  { href: "/tailor", label: "Tailor", icon: Sparkles },
  { href: "/applications", label: "Applications", icon: KanbanSquare },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  // Nothing is rendered until we know who is using the app (and localStorage is available).
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setReady(true);
      return;
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setReady(false);
        router.replace("/signin");
        return;
      }
      setEmail(session.user.email ?? "");
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  return (
    <div className="min-h-screen md:flex">
      <header className="border-b border-slate-200 bg-white md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0 md:border-b-0 md:border-r">
        <Link href="/" className="block px-5 py-4 font-display text-xl font-bold text-brand-700">Resume Tailor</Link>
        <nav aria-label="Main" className="flex overflow-x-auto px-2 pb-2 md:block md:space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-semibold md:border-b-0 md:border-l-[3px] ${
                path === href ? "border-brand-600 bg-brand-50 text-brand-700" : "border-transparent text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="hidden h-4 w-4 sm:block" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        {!isDemo && ready && (
          <div className="hidden px-5 py-4 text-xs text-slate-500 md:block">
            <p className="truncate">{email}</p>
            <button className="mt-2 inline-flex items-center gap-1 underline" onClick={() => getSupabase()!.auth.signOut()}>
              <LogOut className="h-3 w-3" aria-hidden /> Sign out
            </button>
          </div>
        )}
      </header>
      <div className="min-w-0 flex-1">
        {isDemo && (
          <p className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-900">
            <strong>Local demo mode.</strong> No account. Your data is stored only in this browser.
          </p>
        )}
        <main className="mx-auto max-w-5xl p-4 sm:p-8">
          {ready ? children : <p role="status" className="text-slate-500">Loading...</p>}
        </main>
      </div>
    </div>
  );
}
