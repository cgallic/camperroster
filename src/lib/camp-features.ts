/**
 * Per-camp feature switches, stored in camps.features (jsonb). A key that is
 * missing means the feature is on, so camps that never touched Camp settings
 * keep everything they have today.
 */

export const CAMP_FEATURES = ["bunk_notes", "canteen", "camper_photos", "hold_flagged_campers"] as const;
export type CampFeature = (typeof CAMP_FEATURES)[number];
export type CampFeatures = Record<CampFeature, boolean>;

export const CAMP_FEATURE_LABELS: Record<CampFeature, { label: string; description: string }> = {
  bunk_notes: { label: "Bunk notes", description: "Parents write notes to their camper during the week." },
  canteen: { label: "Canteen", description: "The camp store register and camper spending accounts." },
  camper_photos: { label: "Camper photos", description: "Families upload a photo of their camper." },
  hold_flagged_campers: {
    label: "Review flagged campers",
    description: "A camper with a flagged answer waits in Current Intake for Accept before getting a cabin.",
  },
};

export const ALL_FEATURES_ON: CampFeatures = { bunk_notes: true, canteen: true, camper_photos: true, hold_flagged_campers: true };

/** Reads the stored jsonb. Anything that is not an explicit `false` is on. */
export function readCampFeatures(raw: unknown): CampFeatures {
  const stored = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out = { ...ALL_FEATURES_ON };
  for (const key of CAMP_FEATURES) out[key] = stored[key] !== false;
  return out;
}

/** Validates what Camp settings sends: exactly the known keys, each a boolean. */
export function parseCampFeatures(input: unknown): { ok: true; data: CampFeatures } | { ok: false; message: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, message: "Choose which features to use." };
  const record = input as Record<string, unknown>;
  const data = { ...ALL_FEATURES_ON };
  for (const key of CAMP_FEATURES) {
    if (typeof record[key] !== "boolean") return { ok: false, message: "Choose on or off for each feature." };
    data[key] = record[key] as boolean;
  }
  return { ok: true, data };
}
