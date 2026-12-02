/**
 * Server-side PostHog capture for events only the server sees (Stripe
 * webhooks). Plain fetch to the capture endpoint; never throws and gives up
 * after 2 seconds so a slow PostHog can't fail a webhook.
 */
import { POSTHOG_KEY } from "./posthog-key";

const HOST = "https://us.i.posthog.com";

export async function captureServerEvent(
  event: string,
  distinctId: string,
  properties: Record<string, string | number | boolean | null> = {},
) {
  const key = POSTHOG_KEY;
  if (!key) return;
  try {
    await fetch(`${HOST}/i/v0/e/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event,
        distinct_id: distinctId,
        // Server events describe a camp, not a person.
        properties: { ...properties, $process_person_profile: false, $lib: "camperroster-server" },
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(2000),
    });
  } catch {}
}
