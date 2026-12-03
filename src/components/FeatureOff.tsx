import Link from "next/link";
import { Panel, PageShell } from "@/components/ui";
import { CAMP_FEATURE_LABELS, type CampFeature } from "@/lib/camp-features";

/** Shown in place of a page whose feature the camp switched off in Camp settings. */
export default function FeatureOff({ feature }: { feature: CampFeature }) {
  const { label } = CAMP_FEATURE_LABELS[feature];
  return (
    <PageShell width="narrow">
      <Panel title={`${label} is turned off`}>
        <p className="text-sm text-stone-700">
          This camp is not using {label.toLowerCase()}. A director can turn it on in{" "}
          <Link href="/admin/settings" className="font-bold text-forest-900 underline underline-offset-2">Camp settings</Link>.
        </p>
      </Panel>
    </PageShell>
  );
}
