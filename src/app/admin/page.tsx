/* eslint-disable @typescript-eslint/no-explicit-any */

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getMembership, requireArea, rolesForArea } from "@/lib/auth";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import { homeForRole } from "@/lib/staff-navigation";
import { createClient } from "@/lib/supabase/server";
import StaffHeader from "@/components/StaffHeader";
import RegistrationStatusPanel from "@/components/RegistrationStatusPanel";
import AdminDashboardClient from "./AdminDashboardClient";
import { Badge } from "@/components/ui";
import { pickNextStep, shareablePath } from "@/lib/next-step";
import { Fold, NeedsActionPanel, SetupChecklistPanel } from "./HomeStatusPanels";
import NextStepCard from "./NextStepCard";
import { loadActionItems, loadFormStatus, loadSetupChecklist } from "./home-status";
import {
  buildTriageItems,
  campersDisplayCount,
  volsDisplayCount,
  HEALTH_SELECT,
  REFERENCE_SELECT,
} from "./triage";

export default async function AdminDashboardPage() {
  // Sign-in lands everyone here; send nurses, counselors and staff to their own
  // workspace instead of a "no access" page.
  const membership = await getMembership();
  if (membership && !rolesForArea("admin").includes(membership.role)) redirect(homeForRole(membership.role));
  const { campId, role } = await requireArea("admin", "/admin");
  const isDirector = role === "director";

  const supabase = await createClient();

  const [{ count: regCount }, { count: volCount }, { data: healthData }, { data: refData }, { data: cabinRows }] = await Promise.all([
    supabase.from("registrations").select("*", { count: "exact", head: true }).eq("camp_id", campId),
    supabase.from("staff_applications").select("*", { count: "exact", head: true }).eq("camp_id", campId).or(CURRENT_VOLUNTEER_FILTER),
    supabase.from("health_profiles").select(HEALTH_SELECT).eq("camp_id", campId).eq("has_allergies", true).is("immunization_reviewed_at", null),
    supabase.from("staff_references").select(REFERENCE_SELECT).eq("camp_id", campId).not("director_reviewed", "is", true).limit(25),
    // Capacity is what the camp actually has: the sum of its cabin beds.
    supabase.from("cabins").select("capacity").eq("camp_id", campId),
  ]);
  // What is open, what is waiting on the director, and what setup is left:
  // the page has to say something useful before anything has come in.
  const forms = await loadFormStatus(supabase, campId);
  const [actionItems, setupItems] = await Promise.all([
    loadActionItems(supabase, campId, forms, isDirector),
    isDirector ? loadSetupChecklist(supabase, campId, forms) : Promise.resolve(null),
  ]);
  // One next step at the top; everything else folds away under it.
  const sharePath = shareablePath(forms.rows);
  const host = (await headers()).get("host");
  const shareUrl = sharePath && host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}${sharePath}` : null;
  const nextStep = pickNextStep({ actionItems, setupItems, shareUrl });
  const otherActions = actionItems.filter((item) => item.key !== nextStep.actionKey);
  const accepting = forms.rows.filter((r) => r.status.accepting).length;
  const camperCapacity = ((cabinRows ?? []) as { capacity: number | null }[]).reduce((n, c) => n + (c.capacity ?? 0), 0);

  return (
    <>
      <StaffHeader />
      <AdminDashboardClient
        campId={campId}
        initialCampersCount={campersDisplayCount(regCount)}
        camperCapacity={camperCapacity > 0 ? camperCapacity : null}
        initialVolsCount={volsDisplayCount(volCount)}
        initialTriageItems={buildTriageItems(healthData as any[] | null, refData as any[] | null)}
        nextStep={<NextStepCard step={nextStep} />}
        statusPanels={
          <>
            <NeedsActionPanel items={otherActions} />
            <div className="space-y-3">
              <Fold
                summary="Registration forms"
                badge={
                  <Badge tone={forms.campOpen && accepting > 0 ? "complete" : "neutral"}>
                    {!forms.campOpen ? "Registration off" : `${accepting} of ${forms.rows.length} open`}
                  </Badge>
                }
              >
                <RegistrationStatusPanel forms={forms} className="rounded-none border-0" />
              </Fold>
              {setupItems && <SetupChecklistPanel items={setupItems} />}
            </div>
          </>
        }
      />
    </>
  );
}
