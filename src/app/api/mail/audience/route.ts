/* eslint-disable @typescript-eslint/no-explicit-any */

import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, fromZod, requireMailAdmin } from "../_guard";
import { composeMessage, defaultScheduleTime, renderTemplate, type Recipient } from "@/lib/email";
import { applyFilters, loadExportData, parseFilters, type PersonRow } from "@/lib/exports";
import { WHO_LABELS } from "@/lib/registration-status";
import { describeFilters, parseDefinition, runReport } from "@/lib/custom-reports";
import { loadReportData } from "@/lib/custom-reports-data";
import {
  allFamilyRecipients,
  appendFormLinks,
  formLinksFor,
  isOnFileAudience,
  onFileAudienceLabel,
  pastVolunteerRecipients,
  returningFamilyRecipients,
  withoutPastVolunteers,
  type FormLink,
  type OnFileAudience,
} from "@/lib/mail-audiences";
import { loadGuardiansOnFile, loadPastVolunteerApplications, loadReturningPeople } from "@/lib/returning-data";
import { siteOrigin } from "@/lib/staff-invitations";

export const dynamic = "force-dynamic";

/**
 * Turns a filter into a real list of addresses: "all 9th grade parents", "all
 * families missing insurance", "all kitchen volunteers". The list is resolved
 * once, here, and stored on the draft, so the reviewer approves the recipients
 * they actually saw rather than a query that might return something different
 * an hour later.
 */
async function resolve(db: any, campId: string, params: URLSearchParams) {
  const filters = parseFilters(params);
  const data = await loadExportData(db, campId);
  // Filter-built lists mean this season's people; past volunteers on file are
  // only reachable through the explicit "past volunteers" audience.
  let people = applyFilters(withoutPastVolunteers(data.people), filters);

  // Two filters that only make sense for mail, so they live here rather than
  // in the export filter set.
  const missingDocument = params.get("missingDocument");
  if (missingDocument) {
    const needle = missingDocument.toLowerCase();
    people = people.filter((p) =>
      p.outstandingDocuments.some(
        (d) => (d.code ?? "").toLowerCase().includes(needle) || d.name.toLowerCase().includes(needle)
      )
    );
  }
  if (params.get("unpaidOnly")) people = people.filter((p) => p.balanceCents > 0);

  return {
    people,
    recipients: recipientsFor(people),
    audienceLabel: describe(params, people.length),
    sourceView: `/admin/exports?${params.toString()}`,
  };
}

/** One recipient per address: a camper's guardian, or the volunteer themselves. */
function recipientsFor(people: PersonRow[]): Recipient[] {
  const recipients: Recipient[] = [];
  const seen = new Set<string>();
  for (const p of people) {
    // A camper's mail goes to the guardian; a volunteer's goes to them.
    const address = p.population === "camper" ? p.guardianEmail ?? p.email : p.email;
    if (!address) continue;
    const key = address.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push({
      email: address,
      name: p.population === "camper" ? p.guardianName || p.householdName : p.fullName,
      context: contextFor(p),
    });
  }
  return recipients;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A custom report from /admin/exports: `report` carries its definition as
 * JSON. The list is the guardians of the campers it shows, or the volunteers
 * it shows, resolved now and stored on the draft like any other filter.
 */
async function resolveReport(db: any, campId: string, params: URLSearchParams) {
  let raw: unknown = null;
  try {
    raw = JSON.parse(params.get("report") ?? "null");
  } catch {
    raw = null;
  }
  const definition = parseDefinition(raw);
  const data = await loadReportData(db, campId);
  const fields = data.catalog[definition.population];
  const ids = runReport(data.rows[definition.population], definition).map((r) => r.id);
  const people = ids.map((id) => data.people.get(id)).filter((p): p is PersonRow => Boolean(p));
  const recipients = recipientsFor(people);

  const name = (params.get("reportName") ?? "").trim().slice(0, 120) || "Custom report";
  const filters = describeFilters(definition.filters, fields);
  const who = definition.population === "campers" ? "guardians of" : "";
  const reportId = params.get("reportId");
  return {
    people,
    recipients,
    audienceLabel: `${name}${filters ? `: ${filters}` : ""}, ${who ? `${who} ` : ""}${people.length} ${
      definition.population === "campers" ? "camper" : "volunteer"
    }${people.length === 1 ? "" : "s"} (${recipients.length} recipient${recipients.length === 1 ? "" : "s"})`,
    sourceView: reportId && UUID_RE.test(reportId) ? `/admin/exports?reportId=${reportId}` : "/admin/exports",
  };
}

/**
 * The on-file audiences: people from a past season or the family records,
 * rather than this season's registrations. "Registered" is decided by the same
 * loader /admin/returning uses.
 */
async function resolveOnFile(db: any, campId: string, audience: OnFileAudience) {
  const returning = await loadReturningPeople(db, campId);
  const pastLabel = returning.past ? String(returning.past.year) : "last season";
  const activeLabel = returning.active ? String(returning.active.year) : "this season";

  let recipients: Recipient[];
  if (audience === "returning_families") {
    recipients = returningFamilyRecipients(returning.campers);
  } else if (audience === "all_families") {
    recipients = allFamilyRecipients(await loadGuardiansOnFile(db, campId));
  } else {
    const onFile = await loadPastVolunteerApplications(db, campId, returning.registeredVolunteerEmails);
    recipients = pastVolunteerRecipients([...returning.volunteers, ...onFile]);
  }

  const label = onFileAudienceLabel(audience, pastLabel, activeLabel);
  return {
    people: recipients,
    recipients,
    audienceLabel: `${label} (${recipients.length} recipient${recipients.length === 1 ? "" : "s"})`,
    sourceView: audience === "all_families" ? `/admin/mail?audience=${audience}` : "/admin/returning",
  };
}

async function resolveAny(db: any, campId: string, params: URLSearchParams) {
  const audience = params.get("audience");
  if (isOnFileAudience(audience)) return resolveOnFile(db, campId, audience);
  if (params.get("report")) return resolveReport(db, campId, params);
  return resolve(db, campId, params);
}

/** Absolute public form links for an on-file audience, when the sender asked for them. */
async function formLinks(db: any, campId: string, params: URLSearchParams, req: Request): Promise<FormLink[]> {
  const audience = params.get("audience");
  if (!isOnFileAudience(audience) || params.get("formLink") !== "1") return [];
  const { data: camp } = await db.from("camps").select("slug").eq("id", campId).maybeSingle();
  if (!camp?.slug) return [];
  return formLinksFor(audience, siteOrigin(req), camp.slug);
}

function contextFor(p: PersonRow): string {
  const parts = [p.fullName, WHO_LABELS[p.who], p.statusLabel];
  if (p.grade !== null) parts.push(`grade ${p.grade}`);
  if (p.cabinName) parts.push(p.cabinName);
  return parts.filter(Boolean).join(" · ");
}

/** A label a human can read on the queue, built from the filter that made it. */
function describe(params: URLSearchParams, count: number): string {
  const bits: string[] = [];
  const say = (key: string, prefix = "") => {
    const values = params.getAll(key).flatMap((v) => v.split(",")).filter(Boolean);
    if (values.length) bits.push(`${prefix}${values.join(", ").replace(/_/g, " ")}`);
  };
  say("who");
  say("population");
  say("status");
  say("grade", "grade ");
  say("gender");
  say("serviceArea", "service area ");
  say("timing");
  if (params.get("missingDocument")) bits.push(`missing ${params.get("missingDocument")}`);
  if (params.get("unpaidOnly")) bits.push("with a balance");

  const what = bits.length ? bits.join(", ") : "everyone on file";
  return `${what} (${count} recipient${count === 1 ? "" : "s"})`;
}

export async function GET(req: Request) {
  const guard = await requireMailAdmin();
  if (!guard.ok) return guard.response;

  const params = new URL(req.url).searchParams;
  const db = guard.supabase as never;
  const { recipients, audienceLabel, people, sourceView } = await resolveAny(db, guard.membership.campId, params);

  return NextResponse.json({
    audienceLabel,
    matched: people.length,
    recipients,
    sourceView,
    formLinks: await formLinks(db, guard.membership.campId, params, req),
  });
}

const DraftSchema = z.object({
  /** The filter query string this list came from, e.g. "grade=9&population=camper". */
  query: z.string().default(""),
  templateId: z.string().uuid().nullish(),
  templateCode: z.string().nullish(),
  subject: z.string().min(1).optional(),
  body: z.string().min(1).optional(),
  audienceLabel: z.string().min(1).optional(),
  scheduledFor: z.string().datetime().nullish(),
  mergeValues: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});

/** Resolves the filter and drops the result into the review queue as a draft. */
export async function POST(req: Request) {
  const guard = await requireMailAdmin();
  if (!guard.ok) return guard.response;

  const parsed = DraftSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fromZod(parsed.error);
  const input = parsed.data;

  const params = new URLSearchParams(input.query);
  const db = guard.supabase as never;
  const { recipients, audienceLabel, sourceView } = await resolveAny(db, guard.membership.campId, params);
  if (recipients.length === 0) return badRequest("That filter matches nobody with an email address");
  const links = await formLinks(db, guard.membership.campId, params, req);
  const mergeValues = { ...(input.mergeValues ?? {}), ...(links[0] ? { form_link: links[0].url } : {}) };

  let subject = input.subject ?? "";
  let body = input.body ?? "";
  let templateId = input.templateId ?? null;

  if (!subject || !body) {
    const lookup = guard.supabase
      .from("email_templates")
      .select("id, subject, body")
      .eq("camp_id", guard.membership.campId);
    const { data: template } = templateId
      ? await lookup.eq("id", templateId).maybeSingle()
      : await lookup.eq("code", input.templateCode ?? "").maybeSingle();
    if (!template) return badRequest("Give a subject and body, or pick a template");
    templateId = template.id;
    const composed = composeMessage(template, mergeValues);
    subject = subject || composed.subject;
    body = body || composed.body;
  }
  if (links.length) body = appendFormLinks(renderTemplate(body, { form_link: links[0].url }), links);

  const { data, error } = await guard.supabase
    .from("outgoing_messages")
    .insert({
      camp_id: guard.membership.campId,
      template_id: templateId,
      subject,
      body,
      audience_label: input.audienceLabel ?? audienceLabel,
      recipients,
      // The link the reviewer follows to check the list against the data.
      source_view: sourceView,
      scheduled_for: input.scheduledFor ?? defaultScheduleTime().toISOString(),
      status: "awaiting_review",
    })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ message: data }, { status: 201 });
}
