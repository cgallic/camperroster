/**
 * PostHog project "Camper Roster" (id 785388, US cloud). A project key is a
 * write-only ingestion key and is public by design, like the GA measurement id,
 * so it ships as the default. NEXT_PUBLIC_POSTHOG_KEY overrides it; set it to
 * "off" to disable PostHog.
 */
const fromEnv = process.env.NEXT_PUBLIC_POSTHOG_KEY;
export const POSTHOG_KEY = fromEnv === "off" ? "" : fromEnv || "phc_C5z6DaE7Pt7AWaTUDbQrKifm8gdbf8tvwfdrJALKFkwC";
