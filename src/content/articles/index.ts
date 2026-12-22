import type { Article } from "./types";
import referenceChecks from "./camp-counselor-reference-check-questions";
import medicationRecord from "./camp-medication-administration-record";
import offSeasonFees from "./camp-software-off-season-fees";
import softwarePricing from "./camp-management-software-pricing";
import healthFormChecklist from "./camp-health-form-checklist";

export const articles: Article[] = [
  referenceChecks,
  medicationRecord,
  offSeasonFees,
  softwarePricing,
  healthFormChecklist
];

export function getArticle(slug: string): Article | undefined {
  return articles.find((a) => a.slug === slug);
}

export type { Article };
