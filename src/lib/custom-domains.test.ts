import { test } from "node:test";
import assert from "node:assert/strict";
import { campSlugForHost, customDomainRoute } from "./custom-domains.ts";

test("maps a camp's own address to its slug, ignoring case and port", () => {
  assert.equal(campSlugForHost("portal.camphoperegistration.com"), "camphope");
  assert.equal(campSlugForHost("Portal.CampHopeRegistration.com:443"), "camphope");
  assert.equal(campSlugForHost("camperroster.com"), null);
  assert.equal(campSlugForHost(null), null);
});

test("home page on a camp's address shows that camp's page", () => {
  assert.deepEqual(customDomainRoute("portal.camphoperegistration.com", "/", ""), { action: "redirect", path: "/c/camphope" });
  assert.equal(customDomainRoute("camperroster.com", "/", ""), null);
});

test("form pages get the camp added only when it is missing", () => {
  assert.deepEqual(
    customDomainRoute("portal.camphoperegistration.com", "/register/new_family", "?token=abc"),
    { action: "rewrite", path: "/register/new_family?token=abc&camp=camphope" }
  );
  assert.deepEqual(customDomainRoute("portal.camphoperegistration.com", "/register/new_family", "?camp=camphope"), null);
  assert.deepEqual(customDomainRoute("portal.camphoperegistration.com", "/volunteer", ""), { action: "rewrite", path: "/volunteer?camp=camphope" });
});

test("sign-in, portal and staff pages are left alone", () => {
  for (const p of ["/login", "/portal", "/admin", "/auth/callback", "/c/camphope", "/registers"]) {
    assert.deepEqual(customDomainRoute("portal.camphoperegistration.com", p, ""), null, p);
  }
});
