"use client";
import { Copy, Mail } from "lucide-react";
import { useState } from "react";
import { useWorkspace } from "@/components/Workspace";
import { useFeedback } from "@/components/ui";
import { api } from "@/lib/api-client";
import { MESSAGE_KINDS, followUpMessage, type MessageKind } from "@/lib/follow-up";
import { localDay } from "@/lib/notices";
import type { Application } from "@/lib/types";

const START: Partial<Record<Application["status"], MessageKind>> = { interview: "thanks", offer: "time" };

export function FollowUp({ application }: { application: Application }) {
  const { user, run, setError } = useWorkspace();
  const { toast } = useFeedback();
  const [kind, setKind] = useState<MessageKind>(START[application.status] ?? "applied");
  const [draft, setDraft] = useState(() => followUpMessage(kind, application, user.name));
  const [busy, setBusy] = useState(false);

  function choose(next: MessageKind) {
    setKind(next);
    setDraft(followUpMessage(next, application, user.name));
  }

  async function sent() {
    setBusy(true);
    const nextWeek = localDay(new Date(Date.now() + 7 * 86_400_000));
    const ok = await run(async () => {
      await api(`applications/${application.id}/events`, "POST", { text: `Sent a message: ${draft.subject}`.slice(0, 1000) });
      return api(`applications/${application.id}`, "PATCH", { followUpOn: nextWeek });
    });
    setBusy(false);
    if (ok) toast("Logged. A follow-up is set for a week from now.");
  }

  return (
    <section className="card space-y-3">
      <p className="text-sm text-muted">A starting point for you to edit. Send it from your own email, then log it here.</p>
      <label className="block">
        <span className="label">Kind of message</span>
        <select className="field" value={kind} onChange={(e) => choose(e.target.value as MessageKind)}>
          {MESSAGE_KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="label">Subject</span>
        <input className="field" maxLength={200} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Message</span>
        <textarea className="field h-56" maxLength={4000} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={() => navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`).then(() => toast("Message copied."), () => setError("Copy is blocked in this browser."))}>
          <Copy className="h-4 w-4" aria-hidden /> Copy
        </button>
        <a className="btn-ghost" href={`mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`}>
          <Mail className="h-4 w-4" aria-hidden /> Open in email
        </a>
        <button type="button" className="btn-primary" onClick={sent} disabled={busy || !draft.subject.trim()}>I sent it</button>
      </div>
    </section>
  );
}
