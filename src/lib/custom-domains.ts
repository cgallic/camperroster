/**
 * A camp's own web address (e.g. portal.camphoperegistration.com) pointing at
 * Camper Roster. The camp's website team adds one CNAME record; the domain is
 * added to the Vercel project; this map says which camp that address belongs to.
 *
 * Kept in code, not the database, because middleware runs on every request and
 * should not do a lookup to decide where "/" goes. Adding a camp is one line.
 */
export const CAMP_CUSTOM_DOMAINS: Readonly<Record<string, string>> = {
  "portal.camphoperegistration.com": "camphope",
};

/** The camp slug for a request's Host header, or null on camperroster.com and everything else. */
export function campSlugForHost(host: string | null | undefined): string | null {
  if (!host) return null;
  const bare = host.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  return CAMP_CUSTOM_DOMAINS[bare] ?? null;
}

/** Paths whose page reads the camp from ?camp=<slug>. */
const CAMP_SCOPED_PREFIXES = ["/register", "/volunteer"];

/**
 * Where a request on a camp's own address should be served from, or null to
 * serve it unchanged. Only the home page and the camp-scoped form pages move;
 * sign-in, the parent portal and staff pages work the same on any address.
 *   "/"                      -> /c/<slug> (the camp's branded page)
 *   "/register/..." no camp  -> same path with ?camp=<slug>
 */
export function customDomainRewrite(host: string | null | undefined, pathname: string, search: string): string | null {
  const slug = campSlugForHost(host);
  if (!slug) return null;
  if (pathname === "/" || pathname === "") return `/c/${slug}${search}`;
  const scoped = CAMP_SCOPED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (!scoped) return null;
  const params = new URLSearchParams(search);
  if (params.get("camp")) return null;
  params.set("camp", slug);
  return `${pathname}?${params.toString()}`;
}
