/**
 * A camp's own look on the pages families and volunteers see: its name, logo
 * and brand colour from Camp settings (camps.name, logo_url, primary_color).
 *
 * Pure on purpose (no database import) so it can be unit tested. The colour a
 * director picks is never trusted to be readable: text on it is black or white,
 * whichever contrasts more, and a colour too pale to show up against the white
 * page falls back to Camper Roster forest.
 */

export type CampBrand = {
  name: string;
  logoUrl: string | null;
  /** Always a valid #rrggbb, never null. */
  color: string;
  /** Text colour that reads on `color`. */
  onColor: string;
};

/** forest-900 in tailwind.config.ts, the colour family pages used before. */
export const DEFAULT_BRAND_COLOR = "#123328";

const HEX = /^#[0-9a-f]{6}$/i;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on the background. */
export function readableTextOn(background: string): string {
  return contrastRatio(background, "#ffffff") >= contrastRatio(background, "#000000") ? "#ffffff" : "#000000";
}

/**
 * The colour for the camp's header band and accents. A missing or malformed
 * value, or one that barely shows against a white page (under 3:1, the WCAG
 * minimum for large text and UI parts), uses the default instead.
 */
export function safeBrandColor(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!HEX.test(value)) return DEFAULT_BRAND_COLOR;
  if (contrastRatio(value, "#ffffff") < 3) return DEFAULT_BRAND_COLOR;
  return value.toLowerCase();
}

/** Only https images, the same rule Camp settings saves with. */
export function safeLogoUrl(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  return /^https:\/\/\S+$/i.test(value) ? value : null;
}

export function campBrand(row: { name?: string | null; logo_url?: string | null; primary_color?: string | null }): CampBrand {
  const color = safeBrandColor(row.primary_color);
  return {
    name: (row.name ?? "").trim() || "Camp",
    logoUrl: safeLogoUrl(row.logo_url),
    color,
    onColor: readableTextOn(color),
  };
}
