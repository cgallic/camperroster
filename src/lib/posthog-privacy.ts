import { isTrackedPath } from "./analytics.ts";
import { campSlugForHost } from "./custom-domains.ts";

/**
 * What PostHog is allowed to keep. Camper Roster holds minors' medical and
 * personal data, so every event passes through `scrubEvent` before it leaves
 * the browser:
 *
 * - URLs lose their query string and hash (invite tokens, session ids, emails
 *   in links) except campaign tags, and long token-like path segments become
 *   ":id" (pay links, upload links).
 * - On private pages (anything `isTrackedPath` rejects: staff app, family and
 *   volunteer forms, auth) clicked-element text and attributes are dropped, so
 *   a click on a camper's name never records the name.
 * - Form field values are never captured (see the client config).
 */

const KEPT_PARAMS = /^(utm_[a-z]+|gclid|fbclid|msclkid|ref)$/i;
// UUIDs, long hex, and random base64url tokens (mixed case plus digits).
// Lowercase slugs such as "camp-registration-software-vs-google-forms" stay.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^[0-9a-f]{24,}$/i;
function isTokenSegment(seg: string) {
  if (UUID.test(seg) || HEX.test(seg)) return true;
  return seg.length >= 16 && /^[A-Za-z0-9_\-]+$/.test(seg) && /[A-Z]/.test(seg) && /[a-z]/.test(seg) && /[0-9]/.test(seg);
}

export function scrubPath(pathname: string): string {
  return pathname
    .split("/")
    .map((seg) => (isTokenSegment(seg) ? ":id" : seg))
    .join("/");
}

export function scrubUrl(value: unknown): unknown {
  if (typeof value !== "string" || !value) return value;
  // "$direct" and other non-URL markers pass through.
  if (!/^https?:\/\//i.test(value) && !value.startsWith("/")) return value;
  try {
    const url = new URL(value, "https://camperroster.com");
    const kept = new URLSearchParams();
    url.searchParams.forEach((v, k) => {
      if (KEPT_PARAMS.test(k)) kept.set(k, v);
    });
    const query = kept.toString();
    const path = scrubPath(url.pathname);
    return value.startsWith("/") ? `${path}${query ? `?${query}` : ""}` : `${url.origin}${path}${query ? `?${query}` : ""}`;
  } catch {
    return null;
  }
}

const URL_KEYS = [
  "$current_url",
  "$referrer",
  "$initial_referrer",
  "$initial_current_url",
  "$session_entry_url",
  "$session_entry_referrer",
  "$prev_pageview_url",
];
const PATH_KEYS = ["$pathname", "$initial_pathname", "$prev_pageview_pathname", "$session_entry_pathname"];

function scrubProps(props: Record<string, any> | undefined) {
  if (!props) return;
  for (const key of URL_KEYS) if (key in props) props[key] = scrubUrl(props[key]);
  for (const key of PATH_KEYS) if (typeof props[key] === "string") props[key] = scrubPath(String(scrubUrl(props[key])));
  // Never captured on purpose; dropped in case a future SDK default turns it on.
  delete props.$input_value;
  delete props.$copied_text;
  // Heatmap data is keyed by URL.
  if (props.$heatmap_data && typeof props.$heatmap_data === "object") {
    const next: Record<string, unknown> = {};
    for (const [url, points] of Object.entries(props.$heatmap_data)) next[String(scrubUrl(url))] = points;
    props.$heatmap_data = next;
  }
}

/** Drops element text and attribute values from an autocapture chain. */
export function scrubElementsChain(chain: string): string {
  return chain
    .replace(/text="(?:[^"\\]|\\.)*"/g, "")
    .replace(/(attr__[\w-]+)="(?:[^"\\]|\\.)*"/g, (_m, name) => (name === "attr__class" || name === "attr__data-attr" ? _m : ""))
    .replace(/href="(?:[^"\\]|\\.)*"/g, "");
}

type Event = { event?: string; properties?: Record<string, any>; $set?: Record<string, any>; $set_once?: Record<string, any> } | null;

export function scrubEvent<T extends Event>(event: T, pathname: string): T {
  if (!event) return event;
  scrubProps(event.properties);
  scrubProps(event.$set);
  scrubProps(event.$set_once);
  if (event.properties && !isTrackedPath(pathname)) {
    delete event.properties.$el_text;
    delete event.properties.$elements;
    if (typeof event.properties.$elements_chain === "string") {
      event.properties.$elements_chain = scrubElementsChain(event.properties.$elements_chain);
    }
  }
  return event;
}

/** Super property on every event, so funnels can split marketing from app use. */
export function siteArea(pathname: string): "marketing" | "family" | "staff" | "auth" {
  if (isTrackedPath(pathname)) return "marketing";
  if (/^\/(portal|register|c|volunteer|pay)(\/|$)/.test(pathname)) return "family";
  if (/^\/(auth|reset-password|no-access|setup-incomplete)(\/|$)/.test(pathname)) return "auth";
  return "staff";
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;

/**
 * Which camp a page belongs to, for the camp_slug super property, so a camp's
 * own funnel (camp page -> form started -> steps -> submitted) can be filtered
 * in PostHog. The scrubber drops ?camp= from URLs, so this is the only place
 * the camp survives. Order: the camp's own web address, /c/<slug>, ?camp=<slug>.
 * A slug is a public camp handle, not personal data.
 */
export function campSlugFromLocation(host: string, pathname: string, search: string): string | null {
  const fromHost = campSlugForHost(host);
  if (fromHost) return fromHost;
  const page = /^\/c\/([^/?#]+)/.exec(pathname)?.[1]?.toLowerCase();
  if (page && SLUG.test(page)) return page;
  const param = new URLSearchParams(search).get("camp")?.trim().toLowerCase();
  return param && SLUG.test(param) ? param : null;
}

/** Links that count as a signup or demo call to action. */
const CTA_PATHS = ["/signup", "/start", "/demo", "/demo-preview", "/pricing", "/login"];

export function ctaTarget(href: string | null | undefined): string | null {
  if (!href) return null;
  if (href.startsWith("mailto:")) return "email";
  if (href.startsWith("tel:")) return "phone";
  try {
    const url = new URL(href, "https://camperroster.com");
    if (url.hostname !== "camperroster.com" && url.hostname !== "localhost") {
      return /calendly|cal\.com|savvycal/i.test(url.hostname) ? "booking" : null;
    }
    const hit = CTA_PATHS.find((p) => url.pathname === p || url.pathname.startsWith(p + "/"));
    return hit ?? null;
  } catch {
    return null;
  }
}
