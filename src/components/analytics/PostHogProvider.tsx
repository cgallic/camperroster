"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { isTrackedPath } from "@/lib/analytics";
import { campSlugFromLocation, ctaTarget, scrubEvent, siteArea } from "@/lib/posthog-privacy";

export { POSTHOG_KEY } from "@/lib/posthog-key";
import { POSTHOG_KEY } from "@/lib/posthog-key";

function onPrivatePage() {
  return !isTrackedPath(window.location.pathname);
}

/** Replay text is readable on the public site only; everywhere else every character becomes "*". */
function maskText(text: string) {
  return onPrivatePage() ? text.replace(/\S/g, "*") : text;
}

/** site_area and camp_slug for the page in view; camp_slug is cleared off camp pages. */
function registerPage(ph: Pick<typeof posthog, "register" | "unregister">, pathname: string) {
  ph.register({ site_area: siteArea(pathname) });
  const camp = campSlugFromLocation(window.location.host, pathname, window.location.search);
  if (camp) ph.register({ camp_slug: camp });
  else ph.unregister("camp_slug");
}

let started = false;

function start() {
  if (started || !POSTHOG_KEY || typeof window === "undefined") return;
  started = true;
  posthog.init(POSTHOG_KEY, {
    // Same-origin proxy (next.config.ts rewrites) so ad blockers don't drop events.
    api_host: "/ingest",
    ui_host: "https://us.posthog.com",
    defaults: "2025-05-24",
    capture_pageview: "history_change",
    capture_pageleave: true,
    person_profiles: "identified_only",
    autocapture: {
      capture_copied_text: false,
      // No form field values, ever.
      capture_value_css_selector_allowlist: [],
    },
    mask_all_text: onPrivatePage(),
    mask_all_element_attributes: onPrivatePage(),
    capture_performance: false,
    // Uncaught errors and promise rejections go to PostHog Error tracking.
    // Messages and stacks only; URLs still pass through before_send's scrub.
    capture_exceptions: true,
    enable_recording_console_log: false,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: "*",
      maskTextFn: maskText,
      // Camper photos, uploaded documents, signature pads, file pickers and
      // embedded pages are never recorded. Site images live under "/".
      blockSelector:
        'img:not([src^="/"]), picture, video, canvas, iframe, input[type="file"], [data-ph-block]',
      recordCrossOriginIframes: false,
      recordHeaders: false,
      recordBody: false,
    },
    before_send: (event) => scrubEvent(event, window.location.pathname),
    loaded: (ph) => {
      registerPage(ph, window.location.pathname);
    },
  });
}

/**
 * PostHog for camperroster.com: pageviews, autocapture, privacy-masked replay,
 * and the signup/demo CTA click event. Staff are identified by StaffIdentify.
 */
export default function PostHogProvider() {
  const pathname = usePathname();

  useEffect(() => {
    start();
  }, []);

  // Autocapture text and attributes follow the page: kept on the public site,
  // dropped on staff, family and form pages.
  useEffect(() => {
    if (!started || !pathname) return;
    const priv = !isTrackedPath(pathname);
    posthog.set_config({ mask_all_text: priv, mask_all_element_attributes: priv });
    registerPage(posthog, pathname);
  }, [pathname]);

  useEffect(() => {
    if (!POSTHOG_KEY) return;
    const onClick = (e: MouseEvent) => {
      if (!started || onPrivatePage()) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const target = ctaTarget(link.getAttribute("href"));
      if (!target) return;
      posthog.capture("cta_clicked", {
        cta_target: target,
        cta_text: (link.textContent ?? "").trim().slice(0, 60),
        cta_location: link.closest("[data-cta-section], section, header, footer, nav")?.tagName.toLowerCase() ?? null,
        page: window.location.pathname,
      });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
