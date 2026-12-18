/**
 * Where "Open the demo camp" may send the visitor once signed in. Only staff
 * screens inside the app, never another site, so the button cannot be turned
 * into an open redirect.
 */
const DEMO_AREAS = ["/admin", "/nurse", "/counselor", "/canteen"];

export function safeDemoNext(value: unknown): string {
  const path = typeof value === "string" ? value.trim() : "";
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/admin";
  const pathname = path.split(/[?#]/)[0];
  return DEMO_AREAS.some((a) => pathname === a || pathname.startsWith(a + "/")) ? path : "/admin";
}
