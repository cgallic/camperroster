/**
 * The staff "Feedback" button: what someone typed, cleaned up for storage and
 * for the alert Camper Roster receives. Pure functions only.
 */

export const FEEDBACK_MAX_LENGTH = 5000;

export type FeedbackInput = { message: string; pageUrl: string | null; userAgent: string | null };

/** Trimmed input, or a plain reason it cannot be sent. */
export function parseFeedback(raw: unknown): { ok: true; data: FeedbackInput } | { ok: false; error: string } {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return { ok: false, error: "Type what happened or what you want changed." };
  if (message.length > FEEDBACK_MAX_LENGTH) {
    return { ok: false, error: `Please keep it under ${FEEDBACK_MAX_LENGTH} characters.` };
  }
  return {
    ok: true,
    data: {
      message,
      pageUrl: pagePath(body.pageUrl),
      userAgent: typeof body.userAgent === "string" ? body.userAgent.slice(0, 500) : null,
    },
  };
}

/**
 * The page path only. A query string can carry tokens or names, so it is
 * dropped; the path is enough to find the screen.
 */
export function pagePath(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value, "https://camperroster.com");
    return url.pathname.slice(0, 500);
  } catch {
    return null;
  }
}

/** One line for the internal alert. */
export function feedbackSummary(input: { campName: string; email: string | null; role: string; pageUrl: string | null; message: string }): string {
  const who = input.email ? `${input.email} (${input.role})` : input.role;
  const where = input.pageUrl ? ` on ${input.pageUrl}` : "";
  const text = input.message.length > 300 ? `${input.message.slice(0, 300)}...` : input.message;
  return `Feedback from ${who} at ${input.campName}${where}: ${text}`;
}
