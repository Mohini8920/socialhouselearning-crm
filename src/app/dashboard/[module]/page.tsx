import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Plus, Search } from "lucide-react";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { DeleteRecordButton, RecordForm } from "@/app/dashboard/records/record-form";
import { LeadConversionControl } from "@/app/dashboard/records/lead-conversion-control";
import { FollowUpStatus } from "@/app/dashboard/records/follow-up-status";
import {
  createCrmRecord,
  deleteCrmRecord,
  updateCrmRecord,
} from "@/app/dashboard/records/actions";
import { ActivityAnalyticsSection } from "@/components/activities/ActivityAnalyticsSection";
import { ActivityFilters } from "@/components/activities/ActivityFilters";
import { ActivityViewToggle } from "@/components/activities/ActivityViewToggle";
import {
  buildActivityUrlParams,
  parseActivityFilterState,
  type ActivityFilterState,
  type ActivityOwnerOption,
} from "@/lib/crm/activity-analytics";
import {
  crmModules,
  getModulePath,
  resolveModulePath,
  type ModuleKey,
} from "@/lib/crm/modules";
import { getCrmContext } from "@/lib/crm/context";
import { readDateFormat } from "@/lib/crm/preferences";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type Choice = { id: string; label: string };
type ChoiceMap = Record<string, Choice[]>;
type SearchParams = {
  q?: string;
  status?: string;
  page?: string;
  sort?: string;
  industry?: string;
  range?: string;
  from?: string;
  to?: string;
  type?: string | string[];
  owner?: string;
  groupBy?: string;
  view?: string;
};

const pageSize = 20;

export const metadata: Metadata = { title: "CRM records" };

function isModuleKey(value: string): value is ModuleKey {
  return resolveModulePath(value) !== null;
}

async function loadChoices(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  moduleKey: ModuleKey,
  organizationId: string,
): Promise<{ choices: ChoiceMap; error: boolean }> {
  const fields = crmModules[moduleKey].fields.filter(
    (field) => field.type === "relation" && field.relation,
  );
  const choices: ChoiceMap = {};
  let hasError = false;

  for (const field of fields) {
    let rows: Array<{ id: string; label: string }> = [];
    switch (field.relation) {
      case "companies": {
        const result = await supabase
          .from("companies")
          .select("id,name")
          .eq("organization_id", organizationId)
          .order("name")
          .limit(200);
        hasError ||= Boolean(result.error);
        rows = (result.data ?? []).map((row) => ({ id: row.id, label: row.name }));
        break;
      }
      case "contacts": {
        const result = await supabase
          .from("contacts")
          .select("id,full_name")
          .eq("organization_id", organizationId)
          .order("full_name")
          .limit(200);
        hasError ||= Boolean(result.error);
        rows = (result.data ?? []).map((row) => ({
          id: row.id,
          label: row.full_name,
        }));
        break;
      }
      case "leads": {
        const result = await supabase
          .from("leads")
          .select("id,full_name")
          .eq("organization_id", organizationId)
          .order("full_name")
          .limit(200);
        hasError ||= Boolean(result.error);
        rows = (result.data ?? []).map((row) => ({
          id: row.id,
          label: row.full_name,
        }));
        break;
      }
      case "deals": {
        const result = await supabase
          .from("deals")
          .select("id,title")
          .eq("organization_id", organizationId)
          .order("title")
          .limit(200);
        hasError ||= Boolean(result.error);
        rows = (result.data ?? []).map((row) => ({ id: row.id, label: row.title }));
        break;
      }
    }

    choices[field.key] = rows;
  }

  return { choices, error: hasError };
}

function formatCell(value: unknown, key: string, dateFormat?: string) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  const text = String(value);
  if (key.endsWith("_at") || key.endsWith("_date")) {
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) {
      return text;
    }
    return new Intl.DateTimeFormat(dateFormat, {
      dateStyle: "medium",
      ...(key.endsWith("_at") ? { timeStyle: "short" as const } : {}),
    }).format(date);
  }
  return text.replaceAll("_", " ");
}

function buildPageHref(
  moduleKey: ModuleKey,
  page: number,
  q: string,
  status: string,
  activityFilters?: ActivityFilterState,
  sort = "newest",
  industry = "",
) {
  const params =
    moduleKey === "activities" && activityFilters
      ? buildActivityUrlParams(activityFilters, { page })
      : new URLSearchParams();

  if (moduleKey !== "activities") {
    if (q) params.set("q", q);
    if (status) params.set("status", status);

    if (moduleKey === "companies" && industry) {
      params.set("industry", industry);
    }

    if (moduleKey === "companies" && sort !== "newest") {
      params.set("sort", sort);
    }

    if (page > 1) params.set("page", String(page));
  }

  const query = params.toString();
  return `/dashboard/${getModulePath(moduleKey)}${query ? `?${query}` : ""}`;
}

export default function CrmModulePage(props: {
  params: Promise<{ module: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<ModuleLoading />}>
      <CrmModuleContent {...props} />
    </Suspense>
  );
}

async function CrmModuleContent({
  params,
  searchParams,
}: {
  params: Promise<{ module: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { module: moduleParam } = await params;
  if (!isModuleKey(moduleParam)) {
    notFound();
  }
  const moduleKey = resolveModulePath(moduleParam);
  if (!moduleKey) {
    notFound();
  }
  const definition = crmModules[moduleKey];
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  await connection();
  const context = await getCrmContext();
  if (!context.ok) {
    return <DashboardError message={context.error} />;
  }
  const { supabase, organizationId } = context;
  const dateFormat = readDateFormat(null);

  const paramsData = await searchParams;
  const isActivities = moduleKey === "activities";
  const activityFilters = isActivities
    ? parseActivityFilterState(paramsData)
    : null;
  const search = activityFilters
    ? activityFilters.q
    : (paramsData.q ?? "")
        .trim()
        .slice(0, 120)
        .replace(/[,%_*()]/g, "");
  const requestedStatus = paramsData.status ?? "";
  const status =
    definition.filterOptions?.some((option) => option.value === requestedStatus)
      ? requestedStatus
      : "";
    const requestedSort = paramsData.sort ?? "newest";
  const sortOptions = ["newest", "oldest", "name_asc", "name_desc"];

  const sort =
    moduleKey === "companies" && sortOptions.includes(requestedSort)
      ? requestedSort
      : "newest";

  const requestedIndustry = (paramsData.industry ?? "").trim().slice(0, 100);
  const industry = moduleKey === "companies" ? requestedIndustry : "";
  const requestedPage = Number.parseInt(paramsData.page ?? "1", 10);
  const currentPage =
    Number.isSafeInteger(requestedPage) &&
    requestedPage > 0 &&
    requestedPage <= 10000
      ? requestedPage
      : 1;
  const queryStart = (currentPage - 1) * pageSize;

   let query = supabase
    .from(moduleKey)
    .select("*", { count: "exact" })
    .eq("organization_id", organizationId);

  if (moduleKey === "companies") {
    switch (sort) {
      case "oldest":
        query = query.order("created_at", { ascending: true });
        break;
      case "name_asc":
        query = query.order("name", { ascending: true });
        break;
      case "name_desc":
        query = query.order("name", { ascending: false });
        break;
      default:
        query = query.order("created_at", { ascending: false });
    }
  } else {
    query = query.order(
      isActivities ? "occurred_at" : "created_at",
      { ascending: false },
    );
  }
  if (search) {
    query = query.or(
      definition.searchColumns
        .map((column) => `${column}.ilike.%${search}%`)
        .join(","),
    );
  }
  if (status && definition.filterField) {
    query = query.eq(definition.filterField, status);
  }
  if (industry) {
    query = query.eq("industry", industry);
  }
  if (activityFilters) {
    if (activityFilters.from) {
      query = query.gte("occurred_at", `${activityFilters.from}T00:00:00.000Z`);
    }
    if (activityFilters.to) {
      const exclusiveEnd = new Date(`${activityFilters.to}T00:00:00.000Z`);
      exclusiveEnd.setUTCDate(exclusiveEnd.getUTCDate() + 1);
      query = query.lt("occurred_at", exclusiveEnd.toISOString());
    }
    if (activityFilters.types.length > 0) {
      query = query.in("activity_type", activityFilters.types);
    }
    if (activityFilters.owner === "unassigned") {
      query = query.is("actor_id", null);
    } else if (activityFilters.owner) {
      query = query.eq("actor_id", activityFilters.owner);
    }
  }
    const [
    { data, error, count },
    { choices, error: choicesError },
    ownersResult,
    { data: industryRows, error: industryError },
  ] = await Promise.all([
    query.range(queryStart, queryStart + pageSize - 1),
    loadChoices(supabase, moduleKey, organizationId),
    isActivities
      ? supabase.rpc("crm_activity_owners")
      : Promise.resolve({ data: [], error: null }),
    moduleKey === "companies"
      ? supabase
          .from("companies")
          .select("industry")
          .eq("organization_id", organizationId)
          .not("industry", "is", null)
          .order("industry")
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (error || choicesError || ownersResult.error) {
    if (error) console.error(`Could not load CRM ${moduleKey}:`, error.message);
    if (choicesError) console.error(`Could not load CRM ${moduleKey} options.`);
    if (ownersResult.error) {
      console.error("Could not load CRM activity owners:", ownersResult.error.message);
    }
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <DashboardError />
      </main>
    );
  }

  const owners = (ownersResult.data ?? []) as ActivityOwnerOption[];
  const ownerNameMap = new Map(owners.map((item) => [item.id, item.full_name]));
  const records = data ?? [];

  if (industryError) {
    console.error("Could not load company industries:", industryError.message);
  }

  const industryOptions = [
    ...new Set(
      (industryRows ?? [])
        .map((row) => row.industry)
        .filter(
          (value): value is string =>
            typeof value === "string" && value.trim() !== "",
        )
        .map((value) => value.trim()),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (currentPage > totalPages) {
    redirect(
      buildPageHref(
        moduleKey,
        totalPages,
        search,
        status,
        activityFilters ?? undefined,
        sort,
        industry,
      ),
    );
  }
  const createAction = createCrmRecord.bind(null, moduleKey);
  const deleteAction = deleteCrmRecord.bind(null, moduleKey);
  const hasActivityFilters = Boolean(
    activityFilters &&
      (activityFilters.q ||
        activityFilters.range !== "all" ||
        activityFilters.from ||
        activityFilters.to ||
        activityFilters.types.length > 0 ||
        activityFilters.owner),
  );
  const hasAnyFilter = isActivities
  ? hasActivityFilters
  : Boolean(
      search ||
        status ||
        (moduleKey === "companies" && (industry || sort !== "newest")),
    );

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
      <Link
        className="inline-flex items-center gap-2 text-xs font-medium text-[#7b808d] transition hover:text-[#4845d2]"
        href="/dashboard"
      >
        <ArrowLeft size={14} /> Dashboard
      </Link>
      <header className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#828795]">
            CRM / {definition.title}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.035em] text-[#252833] sm:text-[34px]">
            {definition.title}
          </h1>
          <p className="mt-1.5 text-[15px] text-[#7b808d]">{definition.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {activityFilters && <ActivityViewToggle filters={activityFilters} />}
          <details className="group relative">
            <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9] [&::-webkit-details-marker]:hidden">
              <Plus size={16} /> Add {definition.singular}
            </summary>
            <div className="absolute right-0 z-10 mt-2 max-h-[75vh] w-[min(580px,calc(100vw-2.5rem))] overflow-auto rounded-xl border border-[#e8eaf0] bg-white p-5 shadow-xl sm:p-6">
              <h2 className="mb-4 text-base font-semibold text-[#30333e]">
                Create {definition.singular}
              </h2>
              <RecordForm
                action={createAction}
                choices={choices}
                definition={definition}
                submitLabel={`Create ${definition.singular}`}
              />
            </div>
          </details>
        </div>
      </header>

      {activityFilters?.view === "charts" && (
        <ActivityAnalyticsSection filters={activityFilters} />
      )}

      <section className="mt-6 overflow-hidden rounded-xl border border-[#e8eaf0] bg-white">
        {activityFilters ? (
          <ActivityFilters
            initialFilters={activityFilters}
            owners={owners}
            totalCount={totalCount}
          />
        ) : (
          <form className="flex flex-wrap items-center gap-2 border-b border-[#eceef2] p-4" method="get">
            <label className="relative min-w-[220px] flex-1">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9297a3]"
                size={16}
              />
              <span className="sr-only">Search {definition.title.toLowerCase()}</span>
              <input
                className="h-9 w-full rounded-lg border border-[#e4e6ec] pl-9 pr-3 text-sm outline-none transition focus:border-[#7774e5] focus:ring-4 focus:ring-[#4845d2]/10"
                defaultValue={search}
                maxLength={120}
                name="q"
                placeholder={`Search ${definition.title.toLowerCase()}...`}
                type="search"
              />
            </label>
            {definition.filterOptions && (
              <label>
                <span className="sr-only">Filter by status</span>
                <select
                  className="h-9 min-w-[140px] rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#535967] outline-none focus:border-[#7774e5]"
                  defaultValue={status}
                  name="status"
                >
                  <option value="">All statuses</option>
                  {definition.filterOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {moduleKey === "companies" && (
              <>
                <label>
                  <span className="sr-only">Filter by industry</span>
                  <select
                    className="h-9 min-w-[140px] rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#535967] outline-none focus:border-[#7774e5]"
                    defaultValue={industry}
                    name="industry"
                  >
                    <option value="">All industries</option>
                    {industryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span className="sr-only">Sort companies</span>
                  <select
                    className="h-9 min-w-[150px] rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#535967] outline-none focus:border-[#7774e5]"
                    defaultValue={sort}
                    name="sort"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="name_asc">Name A–Z</option>
                    <option value="name_desc">Name Z–A</option>
                  </select>
                </label>
              </>
            )}
            <button
              className="h-9 rounded-lg border border-[#e4e6ec] px-3 text-sm font-medium text-[#555b68] transition hover:bg-[#f7f8fa]"
              type="submit"
            >
              Apply
            </button>
            {(search ||
              status ||
              industry ||
              (moduleKey === "companies" && sort !== "newest")) && (
              <Link
                className="px-2 py-2 text-xs font-medium text-[#777d8a] hover:text-[#4845d2]"
                href={`/dashboard/${getModulePath(moduleKey)}`}
              >
                Clear
              </Link>
            )}
            <p className="ml-auto text-xs text-[#858a97]">
              {totalCount.toLocaleString()} {totalCount === 1 ? "record" : "records"}
            </p>
          </form>
        )}

        {records.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-[#f0efff] text-[#514ed5]">
              <Search size={19} />
            </span>
            <h2 className="mt-4 text-sm font-semibold text-[#3d414c]">
              {hasAnyFilter
                ? `No ${definition.title.toLowerCase()} match those filters`
                : `No ${definition.title.toLowerCase()} found`}
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-5 text-[#858a97]">
              {hasAnyFilter
                ? "Try changing the search, status, industry, or sort options."
                : `Create your first ${definition.singular} to get started.`}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[#eceef2] bg-[#fafbfc]">
                  {definition.columns.map((column) => (
                    <th
                      className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#858a97]"
                      key={column.key}
                      scope="col"
                    >
                      {column.label}
                    </th>
                  ))}
                  {isActivities && (
                    <th
                      className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#858a97]"
                      scope="col"
                    >
                      Owner
                    </th>
                  )}
                  <th
                    className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.09em] text-[#858a97]"
                    scope="col"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f0f1f4]">
                {records.map((record) => (
                  <tr className="align-top transition hover:bg-[#fcfcfe]" key={record.id}>
                    {definition.columns.map((column) => {
                      return (
                      <td className="max-w-[260px] px-4 py-3.5 text-[13.5px] text-[#535967]" key={column.key}>
                        {column.key === "status" ? (
                          moduleKey === "follow_ups" ? (
                            <FollowUpStatus
                              date={typeof record.follow_up_at === "string" ? record.follow_up_at : null}
                              label={formatCell(record[column.key], column.key, dateFormat)}
                              status={String(record.status ?? "")}
                            />
                          ) : (
                            <span className="inline-flex rounded-full bg-[#f1f2f5] px-2.5 py-1 text-[10px] font-medium capitalize text-[#59606e]">
                              {formatCell(record[column.key], column.key, dateFormat)}
                            </span>
                          )
                        ) : (
                          column.key === definition.nameField ? (
                            <Link
                              className="font-semibold text-[#4845d2] hover:underline"
                              href={`/dashboard/${getModulePath(moduleKey)}/${record.id}`}
                            >
                              {formatCell(record[column.key], column.key, dateFormat)}
                            </Link>
                          ) : (
                            <span title={String(record[column.key] ?? "")}>
                              {formatCell(record[column.key], column.key)}
                            </span>
                          )
                        )}
                      </td>
                    );
                    })}
                    {isActivities && (
                      <td className="max-w-[180px] px-4 py-3.5 text-[13.5px] text-[#535967]">
                        {typeof record.actor_id === "string" &&
                        ownerNameMap.has(record.actor_id)
                          ? ownerNameMap.get(record.actor_id)
                          : "Unassigned"}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {moduleKey === "leads" && (
                          <LeadConversionControl
                            converted={record.status === "converted"}
                            leadId={record.id}
                          />
                        )}
                        <details className="relative text-left">
                          <summary className="cursor-pointer rounded-md border border-[#e4e6ec] px-2.5 py-1.5 text-xs font-medium text-[#555b68] transition hover:bg-[#f7f8fa] [&::-webkit-details-marker]:hidden">
                            Edit
                          </summary>
                          <div className="absolute right-0 z-10 mt-2 max-h-[75vh] w-[min(580px,calc(100vw-2.5rem))] overflow-auto rounded-xl border border-[#e8eaf0] bg-white p-5 text-left shadow-xl sm:p-6">
                            <h2 className="mb-4 text-base font-semibold text-[#30333e]">
                              Edit {definition.singular}
                            </h2>
                            <RecordForm
                              action={updateCrmRecord.bind(null, moduleKey, record.id)}
                              choices={choices}
                              definition={definition}
                              initialValues={record}
                              submitLabel="Save changes"
                            />
                          </div>
                        </details>
                        <DeleteRecordButton
                          action={deleteAction}
                          moduleKey={moduleKey}
                          recordId={record.id}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between border-t border-[#eceef2] px-4 py-3"
          >
            <p className="text-xs text-[#858a97]">
              Page {currentPage} of {totalPages}
            </p>
            <div className="flex gap-2">
              <Link
                aria-disabled={currentPage <= 1}
                className={`flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs ${
                  currentPage <= 1
                    ? "pointer-events-none border-[#eceef2] text-[#b4b8c1]"
                    : "border-[#e4e6ec] text-[#555b68] hover:bg-[#f7f8fa]"
                }`}
                href={buildPageHref(
                  moduleKey,
                  currentPage - 1,
                  search,
                  status,
                  activityFilters ?? undefined,
                  sort,
                  industry,
                )}
              >
                <ArrowLeft size={13} /> Previous
              </Link>
              <Link
                aria-disabled={currentPage >= totalPages}
                className={`flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs ${
                  currentPage >= totalPages
                    ? "pointer-events-none border-[#eceef2] text-[#b4b8c1]"
                    : "border-[#e4e6ec] text-[#555b68] hover:bg-[#f7f8fa]"
                }`}
                href={buildPageHref(
                  moduleKey,
                  currentPage + 1,
                  search,
                  status,
                  activityFilters ?? undefined,
                  sort,
                  industry,
                )}
              >
                Next <ArrowRight size={13} />
              </Link>
            </div>
          </nav>
        )}
      </section>
    </main>
  );
}

function ModuleLoading() {
  return (
    <main
      aria-label="Loading CRM records"
      className="mx-auto max-w-[1440px] animate-pulse px-5 py-9 sm:px-8"
    >
      <div className="h-3 w-24 rounded bg-[#e6e8ed]" />
      <div className="mt-4 h-8 w-40 rounded bg-[#e6e8ed]" />
      <div className="mt-6 h-64 rounded-xl border border-[#e8eaf0] bg-white" />
    </main>
  );
}
