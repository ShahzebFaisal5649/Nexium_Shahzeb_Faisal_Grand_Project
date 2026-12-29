import Link from "next/link";

export function Logo({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-[1.35rem] font-semibold ${light ? "text-paper" : "text-ink"}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <rect width="32" height="32" rx="6" fill="#2a46aa" />
        <path d="M9 7h11l4 4v14H9z" fill="#ffffff" />
        <path d="M4 21c6-7 10 4 16-1s6-3 9-7" fill="none" stroke="#e0a02b" strokeWidth="2" strokeDasharray="3.5 2.2" />
      </svg>
      Resume Tailor
    </Link>
  );
}
