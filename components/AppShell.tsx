"use client";
import { Bell, Briefcase, FileText, LayoutDashboard, LogOut, Mail, Plus, Scissors, Search, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api-client";
import { notices } from "@/lib/notices";
import { Logo } from "./Logo";
import { FeedbackProvider, Loading, Modal } from "./ui";
import { WorkspaceProvider, useWorkspace } from "./Workspace";

const NAV = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/resumes", label: "Resumes", icon: FileText },
  { href: "/tailor", label: "Tailor", icon: Scissors },
  { href: "/letters", label: "Letters", icon: Mail },
  { href: "/applications", label: "Jobs", long: "Applications", icon: Briefcase },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface Hit { label: string; detail: string; href: string }

function Palette({ onClose }: { onClose: () => void }) {
  const { data } = useWorkspace();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const all = useMemo<Hit[]>(
    () => [
      { label: "Tailor a resume to a job", detail: "Action", href: "/tailor" },
      { label: "Add an application", detail: "Action", href: "/applications?add=1" },
      { label: "Write a new resume", detail: "Action", href: "/resumes?new=1" },
      ...NAV.map((n) => ({ label: n.long ?? n.label, detail: "Page", href: n.href })),
      ...data.applications.map((a) => ({ label: `${a.role} at ${a.company}`, detail: `Application, ${a.status}`, href: `/applications/${a.id}` })),
      ...data.resumes.map((r) => ({ label: r.title, detail: r.kind === "base" ? "Resume" : "Tailored version", href: `/resumes/${r.id}` })),
      ...data.letters.map((l) => ({ label: l.title, detail: "Cover letter", href: `/letters?open=${l.id}` })),
    ],
    [data],
  );
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = all.filter((h) => words.every((w) => `${h.label} ${h.detail}`.toLowerCase().includes(w))).slice(0, 9);
  const go = (hit?: Hit) => {
    if (!hit) return;
    onClose();
    router.push(hit.href);
  };
  return (
    <Modal title="Search" onClose={onClose} wide>
      <input
        autoFocus
        className="field"
        placeholder="Search resumes, letters, applications and actions"
        aria-label="Search"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt((i) => Math.min(i + 1, hits.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt((i) => Math.max(i - 1, 0)); }
          if (e.key === "Enter") { e.preventDefault(); go(hits[at]); }
        }}
      />
      <ul className="mt-3">
        {hits.map((h, i) => (
          <li key={h.href + h.label}>
            <button
              type="button"
              className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-sm ${i === at ? "bg-brand-50" : ""}`}
              onMouseEnter={() => setAt(i)}
              onClick={() => go(h)}
            >
              <span className="min-w-0 truncate font-semibold">{h.label}</span>
              <span className="shrink-0 text-xs text-muted">{h.detail}</span>
            </button>
          </li>
        ))}
        {!hits.length && <li className="px-3 py-4 text-sm text-muted">Nothing matches that.</li>}
      </ul>
    </Modal>
  );
}

function Notices({ onClose }: { onClose: () => void }) {
  const { data } = useWorkspace();
  const list = notices(data.applications);
  return (
    <Modal title="Reminders" onClose={onClose}>
      {!list.length && <p className="text-sm text-muted">Nothing is due. Set a follow-up date or interview time on an application and it shows up here.</p>}
      <ul className="divide-y divide-rule">
        {list.map((n) => (
          <li key={n.id}>
            <Link href={`/applications/${n.applicationId}`} onClick={onClose} className="block py-3 hover:bg-brand-50">
              <span className="block text-sm font-semibold">{n.title}</span>
              <span className="text-xs text-muted">{n.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">Reminders appear here in the app. No emails are sent.</p>
    </Modal>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, data, setUser } = useWorkspace();
  const [panel, setPanel] = useState<"search" | "notices" | null>(null);
  const list = notices(data.applications);
  const now = new Date().toISOString();
  const unread = list.filter((n) => n.since <= now && (!user.noticesSeenAt || n.since > user.noticesSeenAt)).length;

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPanel((p) => (p === "search" ? null : "search"));
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const openNotices = () => {
    setPanel("notices");
    if (unread) void api<{ user: typeof user }>("me/notices-seen", "POST").then((r) => setUser(r.user)).catch(() => {});
  };
  const signOut = async () => {
    await api("auth/logout", "POST").catch(() => {});
    router.replace("/");
  };
  const active = (href: string) => path === href || path.startsWith(`${href}/`);

  const tools = (
    <>
      <button type="button" className="btn btn-sm text-paper hover:bg-ink-700" onClick={() => setPanel("search")} aria-label="Search">
        <Search className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className="btn btn-sm relative text-paper hover:bg-ink-700" onClick={openNotices} aria-label={`Reminders, ${unread} new`}>
        <Bell className="h-4 w-4" aria-hidden />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-chalk-500 px-1 text-[10px] font-bold leading-4 text-ink">{unread}</span>}
      </button>
    </>
  );

  return (
    <div className="min-h-screen lg:flex">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-ink px-4 py-2 text-paper lg:hidden">
        <Logo href="/dashboard" />
        <div className="flex">{tools}</div>
      </header>

      <aside className="hidden bg-ink text-paper lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col">
        <div className="flex items-center justify-between px-5 py-5">
          <Logo href="/dashboard" />
        </div>
        <div className="mx-3 mb-4 flex gap-1">
          <Link href="/tailor" className="btn-accent flex-1"><Plus className="h-4 w-4" aria-hidden /> Tailor</Link>
          {tools}
        </div>
        <nav aria-label="Main" className="flex-1 space-y-0.5 px-3">
          {NAV.map(({ href, label, long, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded px-3 py-2 text-sm font-semibold transition ${
                active(href) ? "bg-ink-700 text-paper" : "text-ink-300 hover:bg-ink-800 hover:text-paper"
              }`}
            >
              <Icon className={`h-4 w-4 ${active(href) ? "text-chalk-400" : ""}`} aria-hidden />
              {long ?? label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-ink-700 px-5 py-4 text-sm">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="truncate text-xs text-ink-300">{user.email}</p>
          <button type="button" className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-300 underline hover:text-paper" onClick={signOut}>
            <LogOut className="h-3 w-3" aria-hidden /> Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 pb-24 lg:pb-10">
        <div key={path} className="rise mx-auto max-w-6xl p-4 sm:p-8">{children}</div>
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 bg-ink text-paper lg:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex flex-col items-center gap-1 border-t-2 py-2 text-[10px] font-semibold ${
              active(href) ? "border-chalk-400 text-chalk-400" : "border-transparent text-ink-300"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>

      {panel === "search" && <Palette onClose={() => setPanel(null)} />}
      {panel === "notices" && <Notices onClose={() => setPanel(null)} />}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <FeedbackProvider>
      <WorkspaceProvider
        fallback={(error) => (
          <main className="mx-auto max-w-5xl p-6">
            {error ? (
              <div className="card">
                <h1 className="text-2xl font-bold">We could not load your workspace</h1>
                <p role="alert" className="mt-2 text-sm text-muted">{error}</p>
                <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>Try again</button>
              </div>
            ) : (
              <Loading />
            )}
          </main>
        )}
      >
        <Shell>{children}</Shell>
      </WorkspaceProvider>
    </FeedbackProvider>
  );
}
