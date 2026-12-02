import { track as vercelTrack } from "@vercel/analytics";
import posthog from "posthog-js";
import { useRef } from "react";

type Props = Record<string, string | number | boolean | null | undefined>;

/**
 * One call for a named funnel event: Vercel Analytics (where it was already
 * wired) and PostHog. Never pass names, emails, answers or anything a family
 * typed; ids, counts and form types only.
 */
export function track(event: string, props: Props = {}) {
  try {
    vercelTrack(event, props as Record<string, string | number | boolean | null>);
  } catch {}
  try {
    if (posthog.__loaded) posthog.capture(event, props);
  } catch {}
}

/**
 * Returns an onInputCapture handler for a <form>: the first time anyone types
 * or picks an answer, "registration_form_started" fires once for that form type.
 */
export function useFormStarted(formType: string) {
  const fired = useRef(false);
  return () => {
    if (fired.current) return;
    fired.current = true;
    track("registration_form_started", { form_type: formType });
  };
}
