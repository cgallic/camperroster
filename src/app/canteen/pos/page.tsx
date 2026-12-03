import { requireArea } from "@/lib/auth";
import StaffHeader from "@/components/StaffHeader";
import FeatureOff from "@/components/FeatureOff";
import { campFeatureOn } from "@/lib/camp-features-server";
import CanteenPosClient from "./CanteenPosClient";

export default async function CanteenPosRoute() {
  const { campId } = await requireArea("canteen", "/canteen/pos");
  if (!(await campFeatureOn(campId, "canteen"))) {
    return (
      <>
        <StaffHeader />
        <FeatureOff feature="canteen" />
      </>
    );
  }
  return (
    <>
      <StaffHeader />
      <CanteenPosClient />
    </>
  );
}
