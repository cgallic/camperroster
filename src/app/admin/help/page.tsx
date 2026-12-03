import StaffHeader from "@/components/StaffHeader";
import { PageHeader, PageShell } from "@/components/ui";
import { ROLES, requireRole } from "@/lib/auth";
import HelpTopics from "./HelpTopics";

export const dynamic = "force-dynamic";

/**
 * Plain how-tos for the camp's leadership team. The wording lives in
 * src/lib/help-topics.ts; add a video by setting a topic's videoUrl there.
 * Any signed-in team member can read it.
 */
export default async function HelpPage() {
  await requireRole([...ROLES], "/admin/help");

  return (
    <>
      <StaffHeader />
      <PageShell width="narrow">
        <PageHeader
          eyebrow="Help"
          title="How to use Camper Roster"
          description="Short steps for each screen. Read a topic once, then press the link to go do it."
        />
        <HelpTopics />
      </PageShell>
    </>
  );
}
