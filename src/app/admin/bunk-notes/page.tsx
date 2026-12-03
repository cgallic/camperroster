import { requireArea } from "@/lib/auth";
import StaffHeader from "@/components/StaffHeader";
import FeatureOff from "@/components/FeatureOff";
import { campFeatureOn } from "@/lib/camp-features-server";
import BunkNotesClient from "./BunkNotesClient";

export default async function AdminBunkNotesRoute() {
  const { campId } = await requireArea("admin", "/admin/bunk-notes");
  if (!(await campFeatureOn(campId, "bunk_notes"))) {
    return (
      <>
        <StaffHeader />
        <FeatureOff feature="bunk_notes" />
      </>
    );
  }
  return (
    <>
      <StaffHeader />
      <BunkNotesClient />
    </>
  );
}
