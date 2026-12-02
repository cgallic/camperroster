"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge, DataTable, SectionHeader, buttonClass, inputClass, type Column } from "@/components/ui";
import { matchesIntakeSearch } from "@/lib/intake";
import { toCsv, type ReturningCamperRow, type ReturningVolunteerRow } from "@/lib/returning";

type Kind = "campers" | "volunteers";
type Show = "all" | "not_registered" | "registered";

function contact(email: string, phone: string) {
  return (
    <span className="space-y-0.5">
      {email && <a className="block font-semibold text-forest-900 underline underline-offset-2" href={`mailto:${email}`}>{email}</a>}
      {phone && <a className="block text-xs text-stone-500" href={`tel:${phone}`}>{phone}</a>}
      {!email && !phone && <span className="text-stone-400">No contact details</span>}
    </span>
  );
}

function registeredBadge(registered: boolean) {
  return <Badge tone={registered ? "complete" : "neutral"}>{registered ? "Registered" : "Not yet"}</Badge>;
}

function gradeLabel(grade: number | null) {
  if (grade === null) return "Unknown";
  return grade === 0 ? "K" : String(grade);
}

function download(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReturningClient({
  campers,
  volunteers,
  pastLabel,
  activeLabel,
}: {
  campers: ReturningCamperRow[];
  volunteers: ReturningVolunteerRow[];
  pastLabel: string;
  activeLabel: string;
}) {
  const [kind, setKind] = useState<Kind>("campers");
  const [show, setShow] = useState<Show>("all");
  const [query, setQuery] = useState("");
  const [withFormLink, setWithFormLink] = useState(true);

  const keep = (registered: boolean) => show === "all" || (show === "registered") === registered;

  const filteredCampers = useMemo(
    () => campers.filter((row) => keep(row.registered) && matchesIntakeSearch([
      row.name, row.householdName, row.guardianName, row.guardianEmail, row.guardianPhone,
    ], query)),
    [campers, query, show],
  );
  const filteredVolunteers = useMemo(
    () => volunteers.filter((row) => keep(row.registered) && matchesIntakeSearch([
      row.name, row.role, row.email, row.phone, row.kind,
    ], query)),
    [volunteers, query, show],
  );

  const registeredHeader = `${activeLabel} registration`;

  const camperColumns: Column<ReturningCamperRow>[] = [
    {
      key: "camper",
      header: "Camper",
      primary: true,
      cell: (row) => (
        <span>
          <b className="block text-stone-900">{row.name}</b>
          <span className="text-xs text-stone-500">{row.householdName || "No household on file"}</span>
        </span>
      ),
    },
    { key: "grade", header: `Grade completed (${pastLabel})`, cell: (row) => gradeLabel(row.gradeCompleted) },
    { key: "guardian", header: "Primary guardian", cell: (row) => row.guardianName || <span className="text-stone-400">None on file</span> },
    { key: "contact", header: "Guardian contact", cell: (row) => contact(row.guardianEmail, row.guardianPhone) },
    { key: "registered", header: registeredHeader, cell: (row) => registeredBadge(row.registered) },
  ];

  const volunteerColumns: Column<ReturningVolunteerRow>[] = [
    { key: "name", header: "Volunteer", primary: true, cell: (row) => <b className="text-stone-900">{row.name}</b> },
    { key: "kind", header: "Adult / teen", cell: (row) => (row.kind === "teen" ? "Teen" : "Adult") },
    { key: "role", header: "Role", cell: (row) => row.role || "Not specified" },
    { key: "contact", header: "Contact", cell: (row) => contact(row.email, row.phone) },
    { key: "registered", header: registeredHeader, cell: (row) => registeredBadge(row.registered) },
  ];

  const exportCsv = () => {
    const status = (registered: boolean) => (registered ? "Registered" : "Not yet");
    if (kind === "campers") {
      download(`returning-campers-${pastLabel}.csv`, toCsv([
        ["Camper", "Household", `Grade completed (${pastLabel})`, "Primary guardian", "Guardian email", "Guardian phone", registeredHeader],
        ...filteredCampers.map((row) => [row.name, row.householdName, gradeLabel(row.gradeCompleted), row.guardianName, row.guardianEmail, row.guardianPhone, status(row.registered)]),
      ]));
    } else {
      download(`returning-volunteers-${pastLabel}.csv`, toCsv([
        ["Volunteer", "Adult / teen", "Role", "Email", "Phone", registeredHeader],
        ...filteredVolunteers.map((row) => [row.name, row.kind === "teen" ? "Teen" : "Adult", row.role, row.email, row.phone, status(row.registered)]),
      ]));
    }
  };

  const tabs: Array<{ kind: Kind; label: string; count: number }> = [
    { kind: "campers", label: "Campers", count: campers.length },
    { kind: "volunteers", label: "Volunteers", count: volunteers.length },
  ];
  const filters: Array<{ show: Show; label: string }> = [
    { show: "all", label: "Everyone" },
    { show: "not_registered", label: "Not registered yet" },
    { show: "registered", label: "Registered" },
  ];
  const shown = kind === "campers" ? filteredCampers.length : filteredVolunteers.length;
  const mailHref = `/admin/mail?audience=${kind === "campers" ? "returning_families" : "past_volunteers"}${withFormLink ? "&formLink=1" : ""}`;
  const pill = (active: boolean) =>
    `rounded-full border px-3 py-2 text-xs font-bold transition ${
      active ? "border-forest-800 bg-forest-800 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
    }`;

  return (
    <section className="space-y-4">
      <SectionHeader
        title={`${pastLabel} people on file`}
        description={`Everyone who took part in ${pastLabel}, and whether they have signed up for ${activeLabel}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Opens the mail composer with this list picked; nothing is sent from here. */}
            <Link href={mailHref} className={buttonClass("primary")}>
              {kind === "campers"
                ? "Email returning families who haven't registered"
                : "Email past volunteers who haven't registered"}
            </Link>
            <label className="flex items-center gap-1.5 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={withFormLink}
                onChange={(event) => setWithFormLink(event.target.checked)}
                className="h-4 w-4 accent-forest-800"
              />
              Include the form link
            </label>
            <button type="button" onClick={exportCsv} disabled={shown === 0} className={buttonClass("secondary")}>
              Download CSV
            </button>
          </div>
        }
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Person type">
            {tabs.map((tab) => (
              <button key={tab.kind} type="button" role="tab" aria-selected={kind === tab.kind} onClick={() => setKind(tab.kind)} className={pill(kind === tab.kind)}>
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Registration filter">
            {filters.map((filter) => (
              <button key={filter.show} type="button" aria-pressed={show === filter.show} onClick={() => setShow(filter.show)} className={pill(show === filter.show)}>
                {filter.label}
              </button>
            ))}
          </div>
        </div>
        <label className="min-w-0 sm:w-80">
          <span className="sr-only">Search returning people</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, household, email, phone…"
            className={inputClass}
          />
        </label>
      </div>
      {(query || show !== "all") && <p className="text-xs text-stone-500">Showing {shown} matching record{shown === 1 ? "" : "s"}.</p>}

      {kind === "campers" ? (
        <DataTable
          columns={camperColumns}
          rows={filteredCampers}
          rowKey={(row) => row.id}
          empty={query || show !== "all" ? "No campers match." : `No ${pastLabel} campers on file.`}
        />
      ) : (
        <DataTable
          columns={volunteerColumns}
          rows={filteredVolunteers}
          rowKey={(row) => row.id}
          empty={query || show !== "all" ? "No volunteers match." : `No ${pastLabel} volunteers on file.`}
        />
      )}
    </section>
  );
}
