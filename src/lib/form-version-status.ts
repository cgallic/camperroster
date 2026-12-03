/**
 * The plain-words banner at the top of the form builder: which version
 * families see, and whether what is on screen is live. Justin (Camp Hope)
 * read "Live v2 / Editing v3 draft" as "my changes are live"; this says it
 * outright.
 */

export type FormVersionStatus = {
  tone: "live" | "draft" | "none";
  headline: string;
  detail: string;
};

export function formVersionStatus(
  live: { version: number } | null,
  working: { version: number; isDraft: boolean } | null,
  dirty = false,
): FormVersionStatus {
  const unsaved = dirty ? " You have unsaved changes." : "";

  if (!live) {
    const editing = working ? `You are editing draft ${working.version}.` : "Nothing is saved yet.";
    return {
      tone: "none",
      headline: "Families can't see this form yet.",
      detail: `${editing} It is not live until you Publish.${unsaved}`,
    };
  }

  if (working && working.isDraft && working.version > live.version) {
    return {
      tone: "draft",
      headline: `Families see version ${live.version}. You are editing draft ${working.version}, not live until you Publish.`,
      detail: `Your changes stay hidden from families until you press Publish.${unsaved}`,
    };
  }

  return {
    tone: "live",
    headline: `Families see version ${live.version}. You are looking at the live version.`,
    detail: dirty
      ? `Saving makes draft ${live.version + 1}. It is not live until you Publish. You have unsaved changes.`
      : `Any change you save becomes draft ${live.version + 1}, not live until you Publish.`,
  };
}
