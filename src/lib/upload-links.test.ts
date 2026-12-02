import assert from "node:assert/strict";
import test from "node:test";
import {
  familyCanUpload,
  hashUploadToken,
  isUploadLinkLive,
  isWellFormedUploadToken,
  newUploadToken,
  resolveUploadLink,
  uploadLinkPath,
  uploadLinkUrl,
} from "./upload-links.ts";

test("tokens are 32 random bytes in base64url and never repeat", () => {
  const a = newUploadToken();
  const b = newUploadToken();
  assert.equal(a.length, 43);
  assert.ok(isWellFormedUploadToken(a));
  assert.notEqual(a, b);
  assert.equal(hashUploadToken(a).length, 64);
  assert.notEqual(hashUploadToken(a), a);
});

test("malformed tokens are refused before any lookup", () => {
  assert.equal(isWellFormedUploadToken(""), false);
  assert.equal(isWellFormedUploadToken("short"), false);
  assert.equal(isWellFormedUploadToken("a".repeat(42) + "/"), false);
  assert.equal(isWellFormedUploadToken("a".repeat(44)), false);
  assert.equal(isWellFormedUploadToken(undefined), false);
});

test("link paths and URLs", () => {
  assert.equal(uploadLinkPath("abc_-1"), "/docs/abc_-1");
  assert.equal(uploadLinkUrl("https://camperroster.com/", "abc"), "https://camperroster.com/docs/abc");
});

test("a link is live only while unrevoked and unexpired", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  assert.equal(isUploadLinkLive({ revoked_at: null, expires_at: "2027-06-01T00:00:00Z" }, now), true);
  assert.equal(isUploadLinkLive({ revoked_at: "2026-12-31T00:00:00Z", expires_at: "2027-06-01T00:00:00Z" }, now), false);
  assert.equal(isUploadLinkLive({ revoked_at: null, expires_at: "2026-12-31T00:00:00Z" }, now), false);
  assert.equal(isUploadLinkLive({ revoked_at: null, expires_at: "garbage" }, now), false);
});

test("families may upload anything that takes a file except an approved one", () => {
  assert.equal(familyCanUpload({ requires_upload: true }, "missing"), true);
  assert.equal(familyCanUpload({ requires_upload: true }, "rejected"), true);
  assert.equal(familyCanUpload({ requires_upload: true }, "submitted"), true);
  assert.equal(familyCanUpload({ requires_upload: true }, "approved"), false);
  assert.equal(familyCanUpload({ requires_upload: false }, "missing"), false);
});

/** A tiny stand-in for the Supabase query builder: eq() filters, maybeSingle() returns the first match. */
function fakeDb(tables: Record<string, Record<string, unknown>[]>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      const builder: any = {
        select: () => builder,
        eq: (col: string, value: unknown) => { rows = rows.filter((r) => r[col] === value); return builder; },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      };
      return builder;
    },
  } as any;
}

const token = newUploadToken();
const link = {
  id: "link-1", camp_id: "camp-a", registration_id: "reg-1", camper_id: "camper-1",
  token_sha256: hashUploadToken(token), revoked_at: null, expires_at: "2099-01-01T00:00:00Z",
};
const registration = { id: "reg-1", camp_id: "camp-a", camper_id: "camper-1", status: "submitted" };

test("resolveUploadLink returns the one camper the token names", async () => {
  const claims = await resolveUploadLink(fakeDb({ registration_upload_links: [link], registrations: [registration] }), token);
  assert.deepEqual(claims, { linkId: "link-1", campId: "camp-a", registrationId: "reg-1", camperId: "camper-1" });
});

test("resolveUploadLink refuses unknown, revoked, expired or orphaned links", async () => {
  const other = newUploadToken();
  assert.equal(await resolveUploadLink(fakeDb({ registration_upload_links: [link], registrations: [registration] }), other), null);
  assert.equal(await resolveUploadLink(fakeDb({ registration_upload_links: [{ ...link, revoked_at: "2026-01-01T00:00:00Z" }], registrations: [registration] }), token), null);
  assert.equal(await resolveUploadLink(fakeDb({ registration_upload_links: [{ ...link, expires_at: "2020-01-01T00:00:00Z" }], registrations: [registration] }), token), null);
  assert.equal(await resolveUploadLink(fakeDb({ registration_upload_links: [link], registrations: [] }), token), null);
  // A registration moved to another camp no longer matches the link's camp.
  assert.equal(await resolveUploadLink(fakeDb({ registration_upload_links: [link], registrations: [{ ...registration, camp_id: "camp-b" }] }), token), null);
  assert.equal(await resolveUploadLink(fakeDb({ registration_upload_links: [link], registrations: [{ ...registration, status: "cancelled" }] }), token), null);
});
