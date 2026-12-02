import { requireArea } from "@/lib/auth";
import StaffHeader from "@/components/StaffHeader";
import CabinBoardClient from "./CabinBoardClient";
import { loadCabinBoard, loadSeatableVolunteers, loadWaitlist } from "./data";

export const dynamic = "force-dynamic";

export default async function CabinBoardPage() {
  const { campId } = await requireArea("admin", "/admin/cabins");

  const [cabins, waitlist, volunteers] = await Promise.all([
    loadCabinBoard(campId),
    loadWaitlist(campId),
    loadSeatableVolunteers(campId),
  ]);

  return (
    <>
      <StaffHeader />
      <CabinBoardClient initialCabins={cabins} initialWaitlist={waitlist} volunteers={volunteers} />
    </>
  );
}
