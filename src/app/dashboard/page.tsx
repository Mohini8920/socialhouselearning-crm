import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Banknote,
  Building2,
  CheckSquare2,
  ContactRound,
  Handshake,
  UsersRound,
} from "lucide-react";
import { connection } from "next/server";
import { ActivityAnalyticsSection } from "@/components/activities/ActivityAnalyticsSection";
import { ActivityViewToggle } from "@/components/activities/ActivityViewToggle";
import { ConfigurationNotice } from "@/components/configuration-notice";
import {
  DashboardPanels,
  type ActivityItem,
  type PipelineItem,
} from "@/components/dashboard/dashboard-panels";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { MetricCard } from "@/components/dashboard/metric-card";
import { parseActivityFilterState } from "@/lib/crm/activity-analytics";
import { formatCrmValue } from "@/lib/crm/currency";
import { readDateFormat } from "@/lib/crm/preferences";
import { getCrmContext } from "@/lib/crm/context";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import DashboardLoading from "./loading";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

type DashboardData = {
  leads: number;
  convertedLeads: number;
  contacts: number;
  companies: number;
  deals: number;
  openDeals: number;
  wonDeals: number;
  lostDeals: number;
  tasks: number;
  pendingFollowUps: number;
  revenue: number;
  currencyCode: string | null;
  dateFormat?: string;
  pipeline: PipelineItem[];
  activities: ActivityItem[];
};

async function loadDashboardData(): Promise<DashboardData | null> {
  const context = await getCrmContext();
  if (!context.ok) {
    console.error("Could not load CRM dashboard:", context.error);
    return null;
  }
  const { supabase, organizationId, currencyCode } = context;

  const [
    leads,
    convertedLeads,
    contacts,
    companies,
    deals,
    openDealsCount,
    wonDealsCount,
    lostDealsCount,
    tasks,
    followUps,
    openDeals,
    activities,
  ] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("status", "converted"),
    supabase.from("contacts").select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
    supabase.from("companies").select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "open"),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "won"),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "lost"),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
    supabase.from("follow_ups").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "pending"),
    supabase.from("deals").select("stage,value").eq("organization_id", organizationId).eq("status", "open"),
    supabase
      .from("activities")
      .select("id,subject,activity_type,created_at")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const errors = [
    leads.error,
    convertedLeads.error,
    contacts.error,
    companies.error,
    deals.error,
    openDealsCount.error,
    wonDealsCount.error,
    lostDealsCount.error,
    tasks.error,
    followUps.error,
    openDeals.error,
    activities.error,
  ].filter(Boolean);

  if (errors.length > 0) {
    console.error(
      "Failed to load dashboard data:",
      errors.map((error) => error?.message),
    );
    return null;
  }

  const { data: revenue, error: revenueError } = await supabase.rpc(
    "crm_won_revenue",
    { from_date: null, to_date: null },
  );
  if (revenueError) {
    console.error("Could not calculate won deal value:", revenueError.message);
    return null;
  }

  const pipelineMap = new Map<string, PipelineItem>();
  for (const deal of openDeals.data ?? []) {
    const stage = deal.stage || "Unassigned";
    const existing = pipelineMap.get(stage) ?? { stage, count: 0, value: 0 };
    existing.count += 1;
    existing.value += Number(deal.value ?? 0);
    pipelineMap.set(stage, existing);
  }

  return {
    leads: leads.count ?? 0,
    convertedLeads: convertedLeads.count ?? 0,
    contacts: contacts.count ?? 0,
    companies: companies.count ?? 0,
    deals: deals.count ?? 0,
    openDeals: openDealsCount.count ?? 0,
    wonDeals: wonDealsCount.count ?? 0,
    lostDeals: lostDealsCount.count ?? 0,
    tasks: tasks.count ?? 0,
    pendingFollowUps: followUps.count ?? 0,
    revenue: Number(revenue ?? 0),
    currencyCode,
    dateFormat: readDateFormat(null),
    pipeline: [...pipelineMap.values()].sort((a, b) => b.value - a.value),
    activities: (activities.data ?? []) as ActivityItem[],
  };
}

type DashboardSearchParams = {
  view?: string;
  groupBy?: string;
  range?: string;
  from?: string;
  to?: string;
  type?: string | string[];
  owner?: string;
  q?: string;
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<DashboardSearchParams>;
}) {
  await connection();

  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<DashboardSearchParams>;
}) {
  await connection();
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  const paramsData = await searchParams;
  const dashboardFilters = parseActivityFilterState(paramsData);
  const data = await loadDashboardData();

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#828795]">
            Workspace / Overview
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.035em] text-[#252833] sm:text-[34px]">
            Dashboard
          </h1>
          <p className="mt-1.5 text-[15px] text-[#7b808d]">
            A live overview of your customer relationships.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <ActivityViewToggle
            basePath="/dashboard"
            filters={dashboardFilters}
            listLabel="Overview"
          />
          <p className="rounded-lg border border-[#e8eaf0] bg-white px-3 py-2 text-xs text-[#747a87]">
            Data from your connected CRM workspace
          </p>
        </div>
      </header>

      {!data ? (
        <DashboardError />
      ) : dashboardFilters.view === "charts" ? (
        <ActivityAnalyticsSection
          basePath="/dashboard"
          filters={dashboardFilters}
        />
      ) : (
        <>
          <section aria-label="CRM metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <MetricCard
              caption="All recorded leads"
              icon={UsersRound}
              label="Total leads"
              tone="violet"
              value={data.leads.toLocaleString()}
            />
            <MetricCard
              caption="All recorded contacts"
              icon={ContactRound}
              label="Total contacts"
              tone="blue"
              value={data.contacts.toLocaleString()}
            />
            <MetricCard
              caption="All recorded companies"
              icon={Building2}
              label="Total companies"
              tone="green"
              value={data.companies.toLocaleString()}
            />
            <MetricCard
              caption="All recorded deals"
              icon={Handshake}
              label="Total deals"
              tone="amber"
              value={data.deals.toLocaleString()}
            />
            <MetricCard
              caption="Open opportunities"
              icon={Handshake}
              label="Open deals"
              tone="blue"
              value={data.openDeals.toLocaleString()}
            />
            <MetricCard
              caption="Deals marked as won"
              icon={Handshake}
              label="Won deals"
              tone="green"
              value={data.wonDeals.toLocaleString()}
            />
            <MetricCard
              caption="Deals marked as lost"
              icon={Handshake}
              label="Lost deals"
              tone="amber"
              value={data.lostDeals.toLocaleString()}
            />
            <MetricCard
              caption="Sum of values from won deals"
              icon={Banknote}
              label={data.currencyCode ? "Won revenue" : "Won deal value"}
              tone="green"
              value={formatCrmValue(data.revenue, data.currencyCode)}
            />
            <MetricCard
              caption="All recorded tasks"
              icon={CheckSquare2}
              label="Total tasks"
              tone="blue"
              value={data.tasks.toLocaleString()}
            />
            <MetricCard
              caption="Reminders awaiting completion"
              icon={CheckSquare2}
              label="Pending follow-ups"
              tone="amber"
              value={data.pendingFollowUps.toLocaleString()}
            />
          </section>

          <div className="mt-5">
            <DashboardPanels
              activities={data.activities}
              convertedLeads={data.convertedLeads}
              currencyCode={data.currencyCode}
              dateFormat={data.dateFormat}
              leadCount={data.leads}
              pipeline={data.pipeline}
            />
          </div>
        </>
      )}
    </main>
  );
}
