import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, Panel, StatusDot, buttonClass } from "@/components/ui";
import type { FormStatus } from "@/app/admin/home-status";
import { formatDateTime, formatShortDate } from "@/lib/setup-status";

/**
 * Which registration forms are live right now, and why the others are not.
 * Shared by Director Home and Current Intake so a camp with nothing submitted
 * yet still sees that its forms are open.
 */
export default function RegistrationStatusPanel({
  forms,
  title = "Registration status",
  className,
}: {
  forms: FormStatus;
  title?: string;
  className?: string;
}) {
  const accepting = forms.rows.filter((r) => r.status.accepting).length;
  const description = !forms.season
    ? "No season is active yet."
    : forms.rows.length === 0
      ? `${forms.season.name}: no registration forms yet.`
      : `${forms.season.name}: ${accepting} of ${forms.rows.length} forms taking registrations.`;

  return (
    <Panel
      className={className}
      title={title}
      description={description}
      actions={
        <>
          <Badge tone={forms.campOpen ? "complete" : "overdue"}>
            {forms.campOpen ? "Registration on" : "Registration off"}
          </Badge>
          <Link href="/admin/forms" className={buttonClass("secondary", "sm")}>
            Manage forms
          </Link>
        </>
      }
      bodyClassName="p-0"
    >
      {forms.rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-stone-500">
          {forms.season ? "Add a registration form so families and volunteers can sign up." : "Set an active season in Camp settings, then add its forms."}
        </p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {forms.rows.map((row) => (
            <li key={row.periodId} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-stone-900">{row.name}</span>
                  <StatusDot tone={row.status.accepting ? "complete" : "neutral"} label={row.status.label} />
                </div>
                {row.status.detail && <p className="text-xs text-stone-600">{row.status.detail}</p>}
                <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-stone-500">
                  <span>{row.liveVersion !== null ? `Live: version ${row.liveVersion}` : "Not published"}</span>
                  {row.draftVersion !== null && <span className="text-sun-600">Unpublished draft: version {row.draftVersion}</span>}
                  {row.closesAt && <span>Closes {formatShortDate(row.closesAt)}</span>}
                  <span>
                    {row.submissions === 1 ? "1 submission" : `${row.submissions} submissions`}
                    {row.lastSubmittedAt ? `, last ${formatDateTime(row.lastSubmittedAt)}` : ""}
                  </span>
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {row.publicPath && row.liveVersion !== null && (
                  <a href={row.publicPath} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
                    Public form <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
                <Link href={row.builderPath} className={buttonClass("quiet", "sm")}>
                  Edit form
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
