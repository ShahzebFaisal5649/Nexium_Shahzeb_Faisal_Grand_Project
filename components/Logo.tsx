import Link from "next/link";

export function Logo({ href = "/", dark = false }: { href?: string; dark?: boolean }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-xl font-bold ${dark ? "text-ink" : "text-paper"}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <rect width="32" height="32" rx="6" fill="#e3a02a" />
        <path d="M9 7h11l4 4v14H9z" fill="#fffefa" />
        <path d="M4 21c6-7 10 4 16-1s6-3 9-7" fill="none" stroke="#141c19" strokeWidth="2" strokeDasharray="3.5 2.2" />
      </svg>
      Resume Tailor
    </Link>
  );
}
