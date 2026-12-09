import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownToLine, BarChart3 } from "lucide-react";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { WorkspaceAccessNotice } from "@/components/workspace-access-notice";
import { formatCrmValue, readCurrencyCode } from "@/lib/crm/currency";
import { readDateFormat } from "@/lib/crm/preferences";
import { getModulePath, type ModuleKey } from "@/lib/crm/modules";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reports" };

type ReportKey = "leads" | "deals" | "tasks";
type SearchParams = {
  type?: string;
  from?: string;
  to?: string;
};

const reportOptions: Record<
  ReportKey,
  { title: string; statuses: Array<{ label: string; value: string }> }
> = {
  leads: {
    title: "Lead report",
    statuses: [
      { label: "New", value: "new" },
      { label: "Contacted", value: "contacted" },
      { label: "Qualified", value: "qualified" },
      { label: "Converted", value: "converted" },
      { label: "Disqualified", value: "disqualified" },
    ],
  },
  deals: {
    title: "Deal report",
    statuses: [
      { label: "Open", value: "open" },
      { label: "Won", value: "won" },
      { label: "Lost", value: "lost" },
    ],
  },
  tasks: {
    title: "Task report",
    statuses: [
      { label: "Open", value: "open" },
      { label: "In progress", value: "in_progress" },
      { label: "Completed", value: "completed" },
      { label: "Cancelled", value: "cancelled" },
    ],
  },
};

function isReportKey(value: string): value is ReportKey {
  return Object.hasOwn(reportOptions, value);
}

function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
    new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
}

function formatReportCell(value: unknown, dateFormat?: string) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(text)) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat(dateFormat, {
        dateStyle: "medium",
        ...(text.includes("T") ? { timeStyle: "short" as const } : {}),
      }).format(date);
    }
  }
  return text.replaceAll("_", " ");
}

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<ReportsLoading />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}

function ReportsLoading() {
  return (
    <main
      aria-label="Loading CRM reports"
      className="mx-auto max-w-[1440px] animate-pulse px-5 py-9 sm:px-8"
    >
      <div className="h-3 w-32 rounded bg-[#e6e8ed]" />
      <div className="mt-4 h-8 w-64 rounded bg-[#e6e8ed]" />
      <div className="mt-6 h-24 rounded-xl border border-[#e8eaf0] bg-white" />
      <div className="mt-5 h-64 rounded-xl border border-[#e8eaf0] bg-white" />
    </main>
  );
}

async function ReportsContent({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }
  const supabase = await createClient();
  if (!supabase) {
    return <ConfigurationNotice />;
  }
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return <WorkspaceAccessNotice profileUnavailable />;
  }
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id,preferences")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Could not verify report workspace:", profileError.message);
    return <DashboardError />;
  }
  if (!profile?.organization_id) {
    return <WorkspaceAccessNotice />;
  }
  const dateFormat = readDateFormat(profile.preferences);
  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", profile.organization_id)
    .maybeSingle();
  if (organizationError || !organization) {
    console.error("Could not load report currency settings:", organizationError?.message);
    return <DashboardError />;
  }
  const currencyCode = readCurrencyCode(organization.settings);

  const search = await searchParams;
  const requestedReport = search.type ?? "";
  const reportKey = isReportKey(requestedReport) ? requestedReport : "leads";
  const report = reportOptions[reportKey];
  const from = search.from && isValidDate(search.from) ? search.from : "";
  const to = search.to && isValidDate(search.to) ? search.to : "";
  const datesInvalid =
    (search.from && !from) ||
    (search.to && !to) ||
    (from && to && from > to);
  if (datesInvalid) {
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <section className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          Enter valid dates and ensure the start date is on or before the end date.
        </section>
      </main>
    );
  }

  const table = reportKey as Extract<ModuleKey, "leads" | "deals" | "tasks">;
  const countForStatus = async (status: string) => {
    let query = supabase
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("status", status);
    if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
    if (to) {
      const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
      exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
      query = query.lt("created_at", exclusiveEnd.toISOString());
    }
    return query;
  };
  const statusResults = await Promise.all(
    report.statuses.map(({ value }) => countForStatus(value)),
  );
  let previewQuery = supabase
    .from(table)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);
  if (from) {
    previewQuery = previewQuery.gte("created_at", `${from}T00:00:00.000Z`);
  }
  if (to) {
    const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
    exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
    previewQuery = previewQuery.lt("created_at", exclusiveEnd.toISOString());
  }
  const totalQueryPromise = (async () => {
      let query = supabase
        .from(table)
        .select("id", { count: "exact", head: true });
      if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
      if (to) {
        const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
        exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
        query = query.lt("created_at", exclusiveEnd.toISOString());
      }
      return query;
    })();
  let wonValuesPromise;
  if (reportKey === "deals") {
    let toExclusive: string | null = null;
    if (to) {
      const exclusiveEnd = new Date(`${to}T00:00:00.000Z`);
      exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
      toExclusive = exclusiveEnd.toISOString();
    }
    wonValuesPromise = supabase.rpc("crm_won_revenue", {
      from_date: from ? `${from}T00:00:00.000Z` : null,
      to_date: toExclusive,
    });
  } else {
    wonValuesPromise = Promise.resolve({ data: null, error: null });
  }
  const [totalQuery, previewResult, wonValuesResult] = await Promise.all([
    totalQueryPromise,
    previewQuery,
    wonValuesPromise,
  ]);
  const reportErrors = [
    totalQuery.error,
    previewResult.error,
    wonValuesResult.error,
    ...statusResults.map((item) => item.error),
  ].filter(Boolean);

  if (reportErrors.length > 0) {
    console.error(
      "Could not load CRM report:",
      reportErrors.map((error) => error?.message),
    );
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <DashboardError />
      </main>
    );
  }

  const statusCounts = report.statuses.map((item, index) => ({
    ...item,
    count: statusResults[index]?.count ?? 0,
  }));
  const maxCount = Math.max(0, ...statusCounts.map((item) => item.count));
  const previewColumns =
    reportKey === "leads"
      ? ["full_name", "company_name", "status", "created_at"]
      : reportKey === "deals"
        ? ["title", "value", "status", "created_at"]
        : ["title", "priority", "status", "due_at"];
  const csvParams = new URLSearchParams({ type: getModulePath(reportKey) });
  if (from) csvParams.set("from", from);
  if (to) csvParams.set("to", to);

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
      <p className="text-xs font-medium text-[#828795]">Insights / Reports</p>
      <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.04em] text-[#252833]">
            Reports & analytics
          </h1>
          <p className="mt-1 text-sm text-[#7b808d]">
            Filter live CRM records and export the selected report to CSV.
          </p>
        </div>
        <Link
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9]"
          download
          href={`/api/reports?${csvParams.toString()}`}
          prefetch={false}
        >
          <ArrowDownToLine size={16} /> Export filtered CSV
        </Link>
      </header>

      <form className="mt-6 flex flex-wrap items-end gap-3 rounded-xl border border-[#e8eaf0] bg-white p-4" method="get">
        <label className="text-xs font-medium text-[#555b68]">
          Report
          <select
            className="mt-1.5 block h-9 min-w-[180px] rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm"
            defaultValue={reportKey}
            name="type"
          >
            {Object.entries(reportOptions).map(([key, option]) => (
              <option key={key} value={key}>
                {option.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-[#555b68]">
          From
          <input
            className="mt-1.5 block h-9 rounded-lg border border-[#e4e6ec] px-3 text-sm"
            defaultValue={from}
            name="from"
            type="date"
          />
        </label>
        <label className="text-xs font-medium text-[#555b68]">
          To
          <input
            className="mt-1.5 block h-9 rounded-lg border border-[#e4e6ec] px-3 text-sm"
            defaultValue={to}
            name="to"
            type="date"
          />
        </label>
        <button
          className="h-9 rounded-lg border border-[#e4e6ec] px-4 text-sm font-medium text-[#555b68] hover:bg-[#f7f8fa]"
          type="submit"
        >
          Apply filters
        </button>
      </form>

      <section className="mt-5 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
        <article className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#f0efff] text-[#514ed5]">
              <BarChart3 size={16} />
            </span>
            <h2 className="text-sm font-semibold text-[#30333e]">
              {report.title}
            </h2>
          </div>
          <p className="mt-2 text-xs text-[#858a97]">
            {totalQuery.count ?? 0} matching records
            {from || to ? " in selected date range" : " across all dates"}
          </p>
          <div className="mt-6 space-y-5">
            {statusCounts.map((item) => (
              <div key={item.value}>
                <div className="mb-2 flex justify-between text-xs">
                  <span className="text-[#555b68]">{item.label}</span>
                  <span className="font-medium text-[#343844]">
                    {item.count.toLocaleString()}
                  </span>
                </div>
                <div
                  aria-label={`${item.label}: ${item.count} records`}
                  className="h-2 overflow-hidden rounded-full bg-[#f0f1f4]"
                  role="img"
                >
                  <div
                    className="h-full rounded-full bg-[#6966dc]"
                    style={{
                      width: maxCount ? `${(item.count / maxCount) * 100}%` : "0%",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          {reportKey === "leads" && (
            <p className="mt-5 border-t border-[#eceef2] pt-4 text-xs text-[#747a87]">
              Conversion rate:{" "}
              <strong className="text-[#343844]">
                {totalQuery.count
                  ? `${(
                      ((statusCounts.find((item) => item.value === "converted")
                        ?.count ?? 0) /
                        totalQuery.count) *
                      100
                    ).toFixed(1)}%`
                  : "0.0%"}
              </strong>
            </p>
          )}
          {reportKey === "deals" && (
            <p className="mt-5 border-t border-[#eceef2] pt-4 text-xs text-[#747a87]">
              Won deal value:{" "}
              <strong className="text-[#343844]">
                {formatCrmValue(
                  Number(wonValuesResult.data ?? 0),
                  currencyCode,
                )}
              </strong>{" "}
              across won deals
            </p>
          )}
        </article>

        <article className="overflow-hidden rounded-xl border border-[#e8eaf0] bg-white">
          <div className="border-b border-[#eceef2] px-5 py-4">
            <h2 className="text-sm font-semibold text-[#30333e]">Record preview</h2>
            <p className="mt-1 text-xs text-[#858a97]">
              Showing the latest {previewResult.data?.length ?? 0} matching records.
            </p>
          </div>
          {(previewResult.data?.length ?? 0) === 0 ? (
            <div className="flex min-h-48 items-center justify-center px-5 text-center text-sm text-[#858a97]">
              No records found for this report and date range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left">
                <thead className="bg-[#fafbfc]">
                  <tr>
                    {previewColumns.map((column) => (
                      <th
                        className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wide text-[#858a97]"
                        key={column}
                      >
                        {column.replaceAll("_", " ")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f1f4]">
                  {previewResult.data?.map((row) => (
                    <tr key={row.id}>
                      {previewColumns.map((column) => (
                        <td
                          className="max-w-[200px] truncate px-4 py-3 text-xs text-[#535967]"
                          key={column}
                          title={String(row[column] ?? "")}
                        >
                          {row[column] === null || row[column] === undefined
                            ? "—"
                            : formatReportCell(row[column], dateFormat)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>
    </main>
  );
}
