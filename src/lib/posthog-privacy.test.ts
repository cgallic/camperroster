import assert from "node:assert/strict";
import test from "node:test";

import { campSlugFromLocation, ctaTarget, scrubEvent, scrubUrl, siteArea } from "./posthog-privacy.ts";

test("urls keep campaign tags and drop every other query value", () => {
  assert.equal(
    scrubUrl("https://camperroster.com/c/camphope/register?token=AbC123xyzAbC123xyz&utm_source=fb&email=a@b.com#x"),
    "https://camperroster.com/c/camphope/register?utm_source=fb",
  );
  assert.equal(scrubUrl("$direct"), "$direct");
});

test("token-like path segments become :id, readable slugs stay", () => {
  const hex = "a".repeat(64);
  assert.equal(scrubUrl(`https://camperroster.com/pay/${hex}`), "https://camperroster.com/pay/:id");
  assert.equal(
    scrubUrl("https://camperroster.com/upload/Xk3fP9qLm2ZtR8vW1yB4"),
    "https://camperroster.com/upload/:id",
  );
  assert.equal(
    scrubUrl("https://camperroster.com/camp-registration-software-vs-google-forms"),
    "https://camperroster.com/camp-registration-software-vs-google-forms",
  );
  assert.equal(
    scrubUrl("https://camperroster.com/admin/campers/3f2b8c1e-1d2a-4b5c-9e8f-0a1b2c3d4e5f"),
    "https://camperroster.com/admin/campers/:id",
  );
});

test("private pages lose clicked text and attributes; public pages keep them", () => {
  const make = () => ({
    event: "$autocapture",
    properties: {
      $current_url: "https://camperroster.com/admin/campers?q=Emma",
      $el_text: "Emma Smith",
      $elements_chain: 'a.name:text="Emma Smith"href="/admin/campers/x"nth-child="1"attr__href="/admin/campers/x"attr__class="name"',
      $input_value: "secret",
    },
  });
  const priv = scrubEvent(make(), "/admin/campers");
  assert.equal(priv.properties.$current_url, "https://camperroster.com/admin/campers");
  assert.equal(priv.properties.$el_text, undefined);
  assert.equal(priv.properties.$input_value, undefined);
  assert.doesNotMatch(priv.properties.$elements_chain, /Emma/);
  assert.match(priv.properties.$elements_chain, /attr__class="name"/);

  const pub = scrubEvent(make(), "/pricing");
  assert.equal(pub.properties.$el_text, "Emma Smith");
  assert.equal(pub.properties.$input_value, undefined);
});

test("site areas and CTA targets", () => {
  assert.equal(siteArea("/"), "marketing");
  assert.equal(siteArea("/register/new_family"), "family");
  assert.equal(siteArea("/pay/abc"), "family");
  assert.equal(siteArea("/nurse/emar"), "staff");
  assert.equal(ctaTarget("/signup?plan=pro"), "/signup");
  assert.equal(ctaTarget("https://camperroster.com/demo"), "/demo");
  assert.equal(ctaTarget("/blog/x"), null);
  assert.equal(ctaTarget("mailto:director@camperroster.com"), "email");
});

test("camp slug comes from the camp's own address, /c/<slug>, or ?camp=", () => {
  assert.equal(campSlugFromLocation("portal.camphoperegistration.com", "/c/camphope", ""), "camphope");
  assert.equal(campSlugFromLocation("portal.camphoperegistration.com", "/register/family", ""), "camphope");
  assert.equal(campSlugFromLocation("camperroster.com", "/c/camphope", ""), "camphope");
  assert.equal(campSlugFromLocation("camperroster.com", "/register/family", "?camp=CampHope&token=x"), "camphope");
  assert.equal(campSlugFromLocation("camperroster.com", "/pricing", ""), null);
  assert.equal(campSlugFromLocation("camperroster.com", "/register/family", "?camp=a%20b@c.com"), null);
});
