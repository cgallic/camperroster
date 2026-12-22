import { RETURNING_LINK_TTL_SECONDS } from "./returning-prefill.ts";

/** outgoing_messages.source_view for these emails; also what the rate limit counts. */
export const RETURNING_LINK_SOURCE = "returning_family_link";

export function returningLinkOpenPath(token: string, campSlug: string, invite: string | null): string {
  const params = new URLSearchParams({ t: token, camp: campSlug });
  if (invite) params.set("invite", invite);
  return `/api/register/returning-link/open?${params.toString()}`;
}

/** The family's email. storedBody is the outbox copy, with the link left out. */
export function returningLinkEmail(input: { campName: string; firstName: string | null; url: string }) {
  const minutes = Math.round(RETURNING_LINK_TTL_SECONDS / 60);
  const hello = input.firstName?.trim() ? `Hi ${input.firstName.trim()},` : "Hello,";
  const lines = (link: string) =>
    [
      hello,
      `Open this link to register for ${input.campName} with your family's answers from last year already filled in. Check them, change anything that's new, and submit.`,
      link,
      `The link works for ${minutes} minutes. If you did not ask for it, you can ignore this email.`,
      input.campName,
    ].join("\n\n");
  return {
    subject: `Your ${input.campName} registration link`,
    body: lines(input.url),
    storedBody: lines("[Private sign-in link, not kept here]"),
  };
}
