import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, AlertTriangle } from "lucide-react";

import { createAdminClient } from "@/lib/supabase/server";
import { stripeClient, tuitionPaymentsEnabled } from "@/lib/stripe";
import { formatCents } from "@/lib/pricing";
import { camperDisplayName, checkPaymentText, isPayToken, joinNames } from "@/lib/family-payments";
import PayButton from "./PayButton";
import CampBrandHeader from "@/components/CampBrandHeader";
import { campBrand } from "@/lib/camp-brand";

export const dynamic = "force-dynamic";

// The token is the whole credential: keep the page out of search engines and
// the URL out of the Referer header sent to Stripe and anywhere else.
export const metadata: Metadata = {
  title: "Camp payment",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * The public page behind one invoice's `pay_token`.
 *
 * Families who registered through an admin-built form have no portal login,
 * so this is where Stripe returns them and where their emails link. It shows
 * that one household's invoice and nothing else: the lookup is by the token
 * alone, and no id from the URL is ever trusted on its own.
 */
export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ paid?: string; session_id?: string }>;
}) {
  const { token } = await params;
  const { paid, session_id: sessionId } = await searchParams;
  if (!isPayToken(token)) notFound();

  const db = createAdminClient();
  const { data: invoice } = await db
    .from("family_invoices")
    .select("id, camp_id, family_id, camper_count, total_due_cents, amount_paid_cents, pay_token")
    .eq("pay_token", token)
    .maybeSingle();
  if (!invoice) notFound();

  const [{ data: camp }, { data: campCheck }, { data: family }, { data: campers }, { data: nextItem }] = await Promise.all([
    db.from("camps").select("name, logo_url, primary_color").eq("id", invoice.camp_id).maybeSingle(),
    db.from("camps").select("check_payment_instructions").eq("id", invoice.camp_id).maybeSingle(),
    db.from("families").select("household_name").eq("id", invoice.family_id).maybeSingle(),
    db
      .from("campers")
      .select("preferred_name, legal_first_name, legal_last_name")
      .eq("family_id", invoice.family_id)
      .eq("camp_id", invoice.camp_id),
    db
      .from("payment_schedule_items")
      .select("due_on, amount_cents")
      .eq("invoice_id", invoice.id)
      .in("status", ["scheduled", "late", "failed"])
      .order("due_on", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  const campName = camp?.name ?? "Camp";
  const totalDue = invoice.total_due_cents ?? 0;
  const balance = Math.max(0, totalDue - invoice.amount_paid_cents);
  const online = tuitionPaymentsEnabled();
  const camperNames = joinNames((campers ?? []).map((c) => camperDisplayName(c)));

  // A return from Stripe is only called a payment once Stripe says so, and
  // only for a session that belongs to this invoice.
  let confirmed = false;
  if (paid === "1" && online && sessionId?.startsWith("cs_")) {
    try {
      const session = await stripeClient().checkout.sessions.retrieve(sessionId);
      confirmed = session.metadata?.invoice_id === invoice.id && session.payment_status === "paid";
    } catch {
      confirmed = false;
    }
  }

  return (
    <>
    <CampBrandHeader brand={camp ? campBrand(camp) : null} showSignIn={false} />
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div>
        <span className="font-mono text-xs font-bold text-forest-800 bg-forest-100 px-3 py-1 rounded-full uppercase">
          {campName} &bull; Tuition
        </span>
        <h1 className="font-display font-black text-3xl sm:text-4xl text-stone-900 mt-3">
          {family?.household_name ?? "Your household"}
        </h1>
        {camperNames && <p className="text-stone-600 mt-1">For {camperNames}</p>}
      </div>

      {paid === "1" && confirmed && (
        <Banner tone="ok" title="Payment received, thank you">
          Stripe has confirmed your payment. A receipt is on its way by email. The balance below can take a minute to update.
        </Banner>
      )}
      {paid === "1" && !confirmed && (
        <Banner tone="ok" title="Thank you">
          We are confirming your payment with the card processor. A receipt will follow by email once it clears.
        </Banner>
      )}
      {paid === "0" && (
        <Banner tone="warn" title="Payment not completed">
          You have not been charged. You can try again below, or pay by check.
        </Banner>
      )}

      <div className="rounded-2xl border-2 border-stone-200 bg-white p-5 sm:p-6 space-y-3">
        <Row label={`Tuition (${invoice.camper_count} ${invoice.camper_count === 1 ? "camper" : "campers"})`} value={formatCents(totalDue)} />
        <Row label="Paid so far" value={formatCents(invoice.amount_paid_cents)} />
        <div className="border-t border-stone-200 pt-3">
          <Row label="Still due" value={formatCents(balance)} strong />
        </div>
        {balance > 0 && nextItem && (
          <p className="text-xs text-stone-600">
            Next payment: {formatCents(Math.min(nextItem.amount_cents, balance))} due {nextItem.due_on}.
          </p>
        )}
      </div>

      {balance <= 0 ? (
        <p className="text-sm font-semibold text-forest-800">This invoice is paid in full. Nothing more is needed.</p>
      ) : (
        <div className="space-y-4">
          {online && (
            <PayButton
              invoiceId={invoice.id}
              payToken={token}
              label={paid === "0" ? "Try the payment again" : nextItem ? "Pay the next payment online" : "Pay online"}
            />
          )}
          <p className="text-sm text-stone-600 whitespace-pre-line">
            {online ? "Or pay by check. " : ""}
            {checkPaymentText(campName, campCheck?.check_payment_instructions)}
          </p>
        </div>
      )}
    </main>
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className={strong ? "font-bold text-stone-900" : "text-stone-600"}>{label}</span>
      <span className={`font-mono tabular-nums ${strong ? "font-black text-stone-900" : "text-stone-800"}`}>{value}</span>
    </div>
  );
}

function Banner({ tone, title, children }: { tone: "ok" | "warn"; title: string; children: React.ReactNode }) {
  const Icon = tone === "ok" ? CheckCircle2 : AlertTriangle;
  return (
    <div
      className={`flex gap-3 rounded-2xl border-2 p-4 ${
        tone === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900"
      }`}
    >
      <Icon className="h-5 w-5 shrink-0 mt-0.5" />
      <div>
        <p className="font-bold">{title}</p>
        <p className="text-sm mt-0.5">{children}</p>
      </div>
    </div>
  );
}
