"use client";
import { useState } from "react";
import { useWorkspace } from "@/components/Workspace";
import { useFeedback } from "@/components/ui";
import { api } from "@/lib/api-client";
import type { Application, Offer } from "@/lib/types";

const whole = (value: string) => (value.trim() === "" ? null : Number(value));
const text = (value: number | null | undefined) => (value === null || value === undefined ? "" : String(value));
const fields = (offer: Offer | null) => ({
  currency: offer?.currency ?? "USD",
  base: text(offer?.base),
  bonus: text(offer?.bonus),
  leaveDays: text(offer?.leaveDays),
  startOn: offer?.startOn ?? "",
  replyBy: offer?.replyBy ?? "",
  note: offer?.note ?? "",
});

export function OfferForm({ application }: { application: Application }) {
  const { run } = useWorkspace();
  const { toast } = useFeedback();
  const [form, setForm] = useState(() => fields(application.offer));
  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: e.target.value }),
  });
  const amount = { type: "number", min: 0, max: 1_000_000_000, step: 1, inputMode: "numeric" } as const;
  const patch = (offer: Offer | null) => run(() => api(`applications/${application.id}`, "PATCH", { offer }));

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const ok = await patch({
      currency: form.currency,
      base: whole(form.base),
      bonus: whole(form.bonus),
      leaveDays: whole(form.leaveDays),
      startOn: form.startOn || null,
      replyBy: form.replyBy || null,
      note: form.note,
    });
    if (ok) toast("Offer terms saved.", "/offers");
  }

  return (
    <form onSubmit={save} className="card grid gap-3 sm:grid-cols-2">
      <label><span className="label">Currency</span><input className="field uppercase" required pattern="[A-Za-z]{3}" title="Three letters, such as USD" maxLength={3} {...bind("currency")} /></label>
      <label><span className="label">Base pay per year</span><input className="field" {...amount} {...bind("base")} /></label>
      <label><span className="label">Bonus per year</span><input className="field" {...amount} {...bind("bonus")} /></label>
      <label><span className="label">Paid leave, days per year</span><input className="field" {...amount} max={366} {...bind("leaveDays")} /></label>
      <label><span className="label">Start date</span><input type="date" className="field" {...bind("startOn")} /></label>
      <label><span className="label">Answer needed by</span><input type="date" className="field" {...bind("replyBy")} /></label>
      <label className="sm:col-span-2"><span className="label">Note</span><textarea className="field h-24" maxLength={1000} placeholder="Pension, remote days, anything else that matters to you" {...bind("note")} /></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className="btn-primary">Save offer terms</button>
        {application.offer && (
          <button type="button" className="btn-ghost" onClick={async () => { if (await patch(null)) setForm(fields(null)); }}>Clear</button>
        )}
      </div>
    </form>
  );
}
