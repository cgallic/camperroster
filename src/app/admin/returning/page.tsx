import StaffHeader from "@/components/StaffHeader";
import { PageHeader, PageShell, StatCard, StatStrip } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { loadReturningPeople } from "@/lib/returning-data";
import { createClient } from "@/lib/supabase/server";
import ReturningClient from "./ReturningClient";

export const dynamic = "force-dynamic";

export default async function ReturningPeoplePage() {
  const membership = await requireArea("admin", "/admin/returning");
  const supabase = await createClient();
  const { active, past, campers: camperRows, volunteers: volunteerRows } = await loadReturningPeople(
    supabase as never,
    membership.campId,
  );

  const pastLabel = past ? String(past.year) : "Last season";
  const activeLabel = active ? String(active.year) : "this season";
  const familyCount = new Set(camperRows.map((row) => row.familyId).filter(Boolean)).size;
  const registeredCamperCount = camperRows.filter((row) => row.registered).length;
  const registeredVolunteers = volunteerRows.filter((row) => row.registered).length;

  return (
    <>
      <StaffHeader />
      <PageShell>
        <PageHeader
          eyebrow="Director & registrar"
          title="Returning People"
          description={
            past
              ? `${pastLabel} on file: ${camperRows.length} campers in ${familyCount} families, ${volunteerRows.length} volunteers. Registered for ${activeLabel} so far: ${registeredCamperCount} campers, ${registeredVolunteers} volunteers.`
              : "No past season with participation history yet. Import a prior year's roster to see who might come back."
          }
        />
        <StatStrip>
          <StatCard label={`${pastLabel} campers`} value={camperRows.length} tone="neutral" hint={`In ${familyCount} families.`} />
          <StatCard
            label={`Campers registered for ${activeLabel}`}
            value={registeredCamperCount}
            of={camperRows.length}
            tone={registeredCamperCount ? "complete" : "neutral"}
            progress={camperRows.length ? (registeredCamperCount / camperRows.length) * 100 : undefined}
          />
          <StatCard label={`${pastLabel} volunteers`} value={volunteerRows.length} tone="neutral" hint="Teen and adult." />
          <StatCard
            label={`Volunteers applied for ${activeLabel}`}
            value={registeredVolunteers}
            of={volunteerRows.length}
            tone={registeredVolunteers ? "complete" : "neutral"}
            progress={volunteerRows.length ? (registeredVolunteers / volunteerRows.length) * 100 : undefined}
          />
        </StatStrip>
        <ReturningClient campers={camperRows} volunteers={volunteerRows} pastLabel={pastLabel} activeLabel={activeLabel} />
      </PageShell>
    </>
  );
}
