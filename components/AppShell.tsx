"use client";
import { BadgeDollarSign, Bell, Briefcase, CalendarDays, ChartNoAxesColumn, Ellipsis, FileText, LayoutDashboard, LogOut, Mail, Plus, Scissors, Search, Settings, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api-client";
import { notices } from "@/lib/notices";
import { Logo } from "./Logo";
import { FeedbackProvider, Loading, Modal } from "./ui";
import { WorkspaceProvider, useWorkspace } from "./Workspace";

const GROUPS = [
  {
    title: "Write",
    items: [
      { href: "/resumes", label: "Resumes", icon: FileText },
      { href: "/tailor", label: "Tailor", icon: Scissors },
      { href: "/letters", label: "Cover letters", icon: Mail },
      { href: "/bank", label: "Achievements", icon: Trophy },
    ],
  },
  {
    title: "Follow through",
    items: [
      { href: "/applications", label: "Applications", icon: Briefcase },
      { href: "/offers", label: "Offers", icon: BadgeDollarSign },
      { href: "/planner", label: "Planner", icon: CalendarDays },
      { href: "/insights", label: "Insights", icon: ChartNoAxesColumn },
    ],
  },
];
const HOME = { href: "/dashboard", label: "Home", icon: LayoutDashboard };
const SETTINGS = { href: "/settings", label: "Settings", icon: Settings };
const NAV = [HOME, ...GROUPS.flatMap((g) => g.items), SETTINGS];
/** The four places a phone visitor needs most; the rest sit behind "More". */
const TABS = ["/dashboard", "/resumes", "/tailor", "/applications"];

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
      ...NAV.map((n) => ({ label: n.label, detail: "Page", href: n.href })),
      ...data.tasks.filter((t) => !t.done).map((t) => ({ label: t.title, detail: "Task", href: "/planner" })),
      ...data.bullets.map((b) => ({ label: b.text, detail: "Achievement", href: "/bank" })),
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
          <li key={`${h.detail}-${h.href}-${h.label}-${i}`}>
            <button
              type="button"
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === at ? "bg-brand-50" : ""}`}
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
  const [panel, setPanel] = useState<"search" | "notices" | "more" | null>(null);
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
  useEffect(() => setPanel(null), [path]);

  const openNotices = () => {
    setPanel("notices");
    if (unread) void api<{ user: typeof user }>("me/notices-seen", "POST").then((r) => setUser(r.user)).catch(() => {});
  };
  const signOut = async () => {
    await api("auth/logout", "POST").catch(() => {});
    router.replace("/");
  };
  const active = (href: string) => path === href || path.startsWith(`${href}/`);

  const item = ({ href, label, icon: Icon }: (typeof NAV)[number]) => (
    <Link
      key={href}
      href={href}
      aria-current={active(href) ? "page" : undefined}
      className={`group flex items-center gap-3 border-l-4 px-3 py-2 text-sm font-semibold transition ${
        active(href) ? "border-brand-600 bg-sunk text-ink" : "border-transparent text-muted hover:text-ink"
      }`}
    >
      <Icon className={`h-4 w-4 ${active(href) ? "text-brand-600" : ""}`} aria-hidden />
      {label}
    </Link>
  );

  const bell = (
    <button type="button" className="btn-ghost btn-sm relative" onClick={openNotices} aria-label={`Reminders, ${unread} new`}>
      <Bell className="h-4 w-4" aria-hidden />
      {unread > 0 && <span className="pop absolute -right-1 -top-1 min-w-4 rounded-full bg-chalk-400 px-1 text-[10px] font-bold leading-4 text-ink">{unread}</span>}
    </button>
  );

  return (
    <div className="min-h-screen">
      <header className="masthead sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2 sm:px-8">
          <Logo href="/dashboard" />
          <span className="flex-1" />
          <button type="button" className="btn-ghost btn-sm lg:w-64 lg:justify-start lg:font-normal lg:text-muted" onClick={() => setPanel("search")} aria-label="Search">
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden lg:inline">Search everything</span>
            <kbd className="ml-auto hidden border border-rule px-1.5 font-sans text-[10px] lg:inline">Ctrl K</kbd>
          </button>
          {bell}
          <Link href="/settings" className="btn-ghost btn-sm hidden lg:inline-flex" aria-label={`Settings for ${user.name}`} aria-current={active("/settings") ? "page" : undefined}>
            <Settings className="h-4 w-4" aria-hidden /> <span className="max-w-[9rem] truncate">{user.name}</span>
          </Link>
          <button type="button" className="btn-ghost btn-sm hidden lg:inline-flex" onClick={signOut} aria-label="Sign out">
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <nav aria-label="Main" className="hidden border-t border-rule lg:block">
          <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-6">
            {NAV.filter((n) => n.href !== "/settings").map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={`whitespace-nowrap border-b-[3px] px-2 py-2.5 text-[13px] font-bold transition ${
                  active(href) ? "border-brand-600 text-ink" : "border-transparent text-muted hover:border-ink/30 hover:text-ink"
                }`}
              >
                {label}
              </Link>
            ))}
            <Link href="/tailor" className="btn-primary btn-sm ml-auto whitespace-nowrap"><Plus className="h-4 w-4" aria-hidden /> New version</Link>
          </div>
        </nav>
      </header>

      <main className="pb-28 lg:pb-12">
        <div key={path} className="rise mx-auto max-w-6xl p-4 sm:p-8">
          {path === "/dashboard" && !user.hasRecoveryCode && (
            <p className="mb-4 rounded border border-chalk-500 bg-chalk-100 p-3 text-sm">
              You have no recovery code, so a forgotten password could not be reset.{" "}
              <Link href="/settings" className="link">Create one in Settings</Link>.
            </p>
          )}
          {children}
        </div>
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-rule bg-card lg:hidden">
        {NAV.filter((n) => TABS.includes(n.href)).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? "page" : undefined}
            className={`flex flex-col items-center gap-1 border-t-2 py-2 text-[10px] font-semibold ${
              active(href) ? "border-brand-600 text-brand-700" : "border-transparent text-muted"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {href === "/applications" ? "Jobs" : label}
          </Link>
        ))}
        <button type="button" onClick={() => setPanel("more")} className="flex flex-col items-center gap-1 border-t-2 border-transparent py-2 text-[10px] font-semibold text-muted">
          <Ellipsis className="h-5 w-5" aria-hidden />
          More
        </button>
      </nav>

      {panel === "search" && <Palette onClose={() => setPanel(null)} />}
      {panel === "notices" && <Notices onClose={() => setPanel(null)} />}
      {panel === "more" && (
        <Modal title="More" onClose={() => setPanel(null)}>
          <nav aria-label="More pages" className="space-y-1">{NAV.filter((n) => !TABS.includes(n.href)).map(item)}</nav>
          <button type="button" className="btn-ghost mt-4 w-full" onClick={signOut}><LogOut className="h-4 w-4" aria-hidden /> Sign out</button>
        </Modal>
      )}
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
                <h1 className="text-2xl">We could not load your workspace</h1>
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
