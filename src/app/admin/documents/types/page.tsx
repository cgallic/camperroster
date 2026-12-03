/* eslint-disable @typescript-eslint/no-explicit-any */

import Link from "next/link";
import { requireArea } from "@/lib/auth";
import StaffHeader from "@/components/StaffHeader";
import { PageHeader, PageShell, buttonClass } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { normalizeRequiredWhen } from "@/lib/document-carry-over";
import { FLAGGABLE_TYPES } from "@/lib/form-flags";
import { isFamilyAudience } from "@/lib/form-family-intake";
import { normalizeOptions, type FormAudience } from "@/lib/forms";
import DocumentTypesClient, { type ConditionQuestion, type TypeRow } from "./DocumentTypesClient";

export const dynamic = "force-dynamic";

/** The questions on this season's family forms that a condition can read. */
async function familyQuestions(supabase: any, campId: string): Promise<ConditionQuestion[]> {
  const { data: season } = await supabase.from("seasons").select("id").eq("camp_id", campId).eq("is_active", true).limit(1).maybeSingle();
  if (!season?.id) return [];
  const { data: periods } = await supabase.from("registration_periods").select("id, audience").eq("camp_id", campId).eq("season_id", season.id);
  const periodIds = ((periods ?? []) as any[]).filter((p) => isFamilyAudience(p.audience as FormAudience)).map((p) => p.id);
  if (!periodIds.length) return [];
  const { data: forms } = await supabase.from("form_definitions").select("id").eq("camp_id", campId).in("period_id", periodIds);
  const formIds = ((forms ?? []) as any[]).map((f) => f.id);
  if (!formIds.length) return [];
  const { data: fields } = await supabase
    .from("form_fields")
    .select("field_key, label, field_type, options, display_order")
    .eq("camp_id", campId)
    .in("form_id", formIds)
    .order("display_order");
  const byKey = new Map<string, ConditionQuestion>();
  for (const f of (fields ?? []) as any[]) {
    if (byKey.has(f.field_key) || !FLAGGABLE_TYPES.includes(f.field_type)) continue;
    byKey.set(f.field_key, {
      key: f.field_key,
      label: f.label || f.field_key,
      type: f.field_type,
      options: normalizeOptions(f.options),
    });
  }
  return [...byKey.values()];
}

export default async function DocumentTypesPage() {
  const membership = await requireArea("admin", "/admin/documents/types");
  const supabase = await createClient();
  const [{ data: types }, questions] = await Promise.all([
    supabase.from("document_types").select("*").eq("camp_id", membership.campId).eq("applies_to", "camper").order("display_order"),
    familyQuestions(supabase, membership.campId),
  ]);
  const list = (types ?? []) as any[];
  // Before the migration the column is not there at all; show, but do not edit.
  const ready = list.length === 0 || list.some((t) => "required_when" in t);
  const rows: TypeRow[] = list.map((t) => ({
    id: t.id,
    name: t.name,
    required: Boolean(t.is_required),
    rule: normalizeRequiredWhen(t.required_when),
  }));

  return (
    <>
      <StaffHeader />
      <PageShell>
        <PageHeader
          eyebrow="Paperwork"
          title="Camper document types"
          description="Choose which documents every camper owes, and which only some campers owe because of an answer on the family form."
          actions={
            <Link href="/admin/documents" className={buttonClass("secondary", "md")}>
              Back to documents
            </Link>
          }
        />
        <DocumentTypesClient rows={rows} questions={questions} ready={ready} />
      </PageShell>
    </>
  );
}
