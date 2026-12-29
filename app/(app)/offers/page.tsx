"use client";
import Link from "next/link";
import { Alert, Empty, PageTitle, formatDay } from "@/components/ui";
import { useWorkspace } from "@/components/Workspace";
import { yearTotal } from "@/lib/offers";

const money = (value: number | null, currency: string) =>
  value === null ? "Not entered" : `${currency} ${value.toLocaleString("en-US")}`;

export default function Offers() {
  const { data, error } = useWorkspace();
  const offers = data.applications.filter((a) => a.status === "offer");
  const currencies = new Set(offers.flatMap((a) => (a.offer ? [a.offer.currency] : [])));
  const totals = offers.flatMap((a) => yearTotal(a.offer) ?? []);
  // Totals are only ranked when there are two or more and every one is in the same currency.
  const best = currencies.size === 1 && totals.length > 1 ? Math.max(...totals) : null;

  return (
    <>
      <PageTitle title="Offers" intro="Put the offers you have side by side. The figures are the ones you type in." />
      <Alert>{error}</Alert>
      {!offers.length && (
        <Empty title="No offers yet" text="When an application reaches the Offer stage it appears here.">
          <Link href="/applications" className="btn-primary">Open applications</Link>
        </Empty>
      )}
      {currencies.size > 1 && <p className="mb-4 text-sm text-muted">These offers use different currencies, so they are not ranked. No exchange rate is applied.</p>}
      <ul className="stagger grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {offers.map((a) => {
          const o = a.offer;
          const total = yearTotal(o);
          return (
            <li key={a.id} className="card flex min-w-0 flex-col">
              <p className="eyebrow truncate">{a.company}</p>
              <h2 className="mt-1 break-words text-2xl">{a.role}</h2>
              {!o && <p className="mt-3 flex-1 text-sm text-muted">No terms entered yet. Open the application and choose Offer terms.</p>}
              {o && (
                <>
                  <p className="mt-4 break-words font-display text-3xl font-extrabold">{money(total, o.currency)}</p>
                  <p className="text-xs text-muted">
                    Base plus bonus, per year
                    {total !== null && total === best && <span className="chip ml-2 bg-good-100 text-good-700">Highest</span>}
                  </p>
                  <dl className="mt-4 flex-1 divide-y divide-rule border-t border-rule text-sm">
                    {[
                      ["Base pay", money(o.base, o.currency)],
                      ["Bonus", money(o.bonus, o.currency)],
                      ["Paid leave", o.leaveDays === null ? "Not entered" : `${o.leaveDays} days`],
                      ["Start date", o.startOn ? formatDay(o.startOn) : "Not entered"],
                      ["Answer by", o.replyBy ? formatDay(o.replyBy) : "Not entered"],
                      ["Location", a.location || "Not entered"],
                    ].map(([name, value]) => (
                      <div key={name} className="flex justify-between gap-3 py-2">
                        <dt className="text-muted">{name}</dt>
                        <dd className="min-w-0 break-words text-right font-semibold">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {o.note && <p className="mt-3 break-words text-sm">{o.note}</p>}
                </>
              )}
              <Link href={`/applications/${a.id}`} className="btn-ghost btn-sm mt-4 self-start">Open application</Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
