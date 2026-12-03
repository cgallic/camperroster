import { createClient } from "@/lib/supabase/server";
import { readCampFeatures, type CampFeature } from "@/lib/camp-features";

/**
 * Whether a feature is switched on for this camp. Before the features column
 * exists, or on any read error, everything stays on, as it always was.
 */
export async function campFeatureOn(campId: string, feature: CampFeature): Promise<boolean> {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).from("camps").select("features").eq("id", campId).maybeSingle();
  if (error) return true;
  return readCampFeatures(data?.features)[feature];
}
