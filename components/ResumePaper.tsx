import { headingKind, isBullet, stripBullet } from "@/lib/resume";
import type { Template } from "@/lib/types";

/** The resume laid out roughly as the PDF will be. */
export function ResumePaper({ content, template }: { content: string; template: Template }) {
  let named = false;
  return (
    <div
      className={`break-words rounded-sm border border-rule bg-white p-5 text-[#121724] shadow-lift sm:p-8 ${
        template === "classic" ? "font-[Georgia,'Times_New_Roman',serif]" : "font-[Helvetica,Arial,sans-serif]"
      } ${template === "compact" ? "text-[11px] leading-[1.35]" : "text-[13px] leading-normal"}`}
    >
      {content.split("\n").map((raw, i) => {
        const line = raw.trim();
        if (!line) return <div key={i} className={template === "compact" ? "h-1" : "h-2"} />;
        if (headingKind(line)) {
          return (
            <p key={i} className={`mb-1 mt-2 border-b border-[#b9bdc9] pb-0.5 font-bold uppercase ${template === "modern" ? "text-brand-600" : ""}`}>
              {line.replace(/:$/, "")}
            </p>
          );
        }
        if (!named) {
          named = true;
          return <p key={i} className={`font-bold ${template === "compact" ? "text-base" : "text-xl"}`}>{line}</p>;
        }
        if (isBullet(line)) {
          return (
            <p key={i} className="flex gap-2 pl-1">
              <span aria-hidden>&bull;</span>
              <span className="min-w-0">{stripBullet(line)}</span>
            </p>
          );
        }
        return <p key={i}>{line}</p>;
      })}
      {!content.trim() && <p className="text-muted">The preview appears as you type.</p>}
    </div>
  );
}
