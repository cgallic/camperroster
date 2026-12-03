import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_BRAND_COLOR, campBrand, contrastRatio, readableTextOn, safeBrandColor, safeLogoUrl } from "./camp-brand.ts";

test("contrast ratio matches WCAG endpoints", () => {
  assert.equal(Math.round(contrastRatio("#000000", "#ffffff")), 21);
  assert.equal(contrastRatio("#777777", "#777777"), 1);
});

test("a dark brand colour is kept and gets white text", () => {
  assert.equal(safeBrandColor("#1C3B2F"), "#1c3b2f");
  assert.equal(readableTextOn("#1c3b2f"), "#ffffff");
});

test("a mid colour that still shows on white gets the better text colour", () => {
  // Orange shows on white (>= 3:1) but black text reads better on it.
  assert.equal(safeBrandColor("#cf6b17"), "#cf6b17");
  assert.equal(readableTextOn("#e98024"), "#000000");
});

test("missing, malformed or too-pale colours fall back to forest", () => {
  assert.equal(safeBrandColor(null), DEFAULT_BRAND_COLOR);
  assert.equal(safeBrandColor(""), DEFAULT_BRAND_COLOR);
  assert.equal(safeBrandColor("green"), DEFAULT_BRAND_COLOR);
  assert.equal(safeBrandColor("#fff"), DEFAULT_BRAND_COLOR);
  assert.equal(safeBrandColor("#ffff00"), DEFAULT_BRAND_COLOR);
  assert.equal(safeBrandColor("#f8faf9"), DEFAULT_BRAND_COLOR);
});

test("logo must be https", () => {
  assert.equal(safeLogoUrl("https://camp.org/logo.png"), "https://camp.org/logo.png");
  assert.equal(safeLogoUrl("http://camp.org/logo.png"), null);
  assert.equal(safeLogoUrl("javascript:alert(1)"), null);
  assert.equal(safeLogoUrl(null), null);
});

test("campBrand fills safe defaults", () => {
  assert.deepEqual(campBrand({ name: "  ", logo_url: null, primary_color: null }), {
    name: "Camp",
    logoUrl: null,
    color: DEFAULT_BRAND_COLOR,
    onColor: "#ffffff",
  });
  const hope = campBrand({ name: "Camp Hope", logo_url: "https://x.org/l.png", primary_color: "#1d4ed8" });
  assert.equal(hope.color, "#1d4ed8");
  assert.equal(hope.onColor, "#ffffff");
  assert.equal(hope.logoUrl, "https://x.org/l.png");
});
