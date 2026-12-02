import { createAdminClient } from "@/lib/supabase/server";
import { getSiteUrl, tuitionPaymentsEnabled } from "@/lib/stripe";
import { checkPaymentText, isPayToken, payPagePath, payPageUrl } from "@/lib/family-payments";

type Db = ReturnType<typeof createAdminClient>;

/** The site origin, or null when NEXT_PUBLIC_SITE_URL is unset. Never throws. */
export function siteUrlOrNull(): string | null {
  try {
    return getSiteUrl();
  } catch {
    return null;
  }
}

export type PaymentContext = {
  payToken: string | null;
  /** Relative, for a page on this site. */
  payPath: string | null;
  /** Absolute, for an email. Null when the site origin is not configured. */
  payUrl: string | null;
  onlinePayment: boolean;
  checkInstructions: string;
};

/**
 * How a family can pay one invoice. Every read is allowed to fail: a database
 * that has not had the pay-link migration yet answers with no link and the
 * generic check line, and the caller carries on.
 */
export async function loadPaymentContext(db: Db, invoiceId: string, campId: string): Promise<PaymentContext> {
  const [{ data: invoice }, { data: campName }, { data: campCheck }] = await Promise.all([
    db.from("family_invoices").select("pay_token").eq("id", invoiceId).maybeSingle(),
    db.from("camps").select("name").eq("id", campId).maybeSingle(),
    db.from("camps").select("check_payment_instructions").eq("id", campId).maybeSingle(),
  ]);
  const token = isPayToken(invoice?.pay_token) ? invoice.pay_token : null;
  const base = siteUrlOrNull();
  return {
    payToken: token,
    payPath: token ? payPagePath(token) : null,
    payUrl: token && base ? payPageUrl(base, token) : null,
    onlinePayment: tuitionPaymentsEnabled(),
    checkInstructions: checkPaymentText(campName?.name ?? "the camp", campCheck?.check_payment_instructions),
  };
}
