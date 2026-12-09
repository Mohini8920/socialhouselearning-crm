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
import { ConfigurationNotice } from "@/components/configuration-notice";
import {
  DashboardPanels,
  type ActivityItem,
  type PipelineItem,
} from "@/components/dashboard/dashboard-panels";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { MetricCard } from "@/components/dashboard/metric-card";
import { formatCrmValue, readCurrencyCode } from "@/lib/crm/currency";
import { readDateFormat } from "@/lib/crm/preferences";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();
  if (!supabase) {
    return null;
  }

  const { data: userResult, error: userError } = await supabase.auth.getUser();
  if (userError || !userResult.user) {
    console.error("Could not verify dashboard user:", userError?.message);
    return null;
  }
  const { data: userProfile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id,preferences")
    .eq("id", userResult.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Could not load dashboard organization:", profileError.message);
    return null;
  }
  if (!userProfile?.organization_id) {
    return null;
  }

  const [
    organization,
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
    supabase
      .from("organizations")
      .select("settings")
      .eq("id", userProfile.organization_id)
      .maybeSingle(),
    supabase.from("leads").select("id", { count: "exact", head: true }),
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("status", "converted"),
    supabase.from("contacts").select("id", { count: "exact", head: true }),
    supabase.from("companies").select("id", { count: "exact", head: true }),
    supabase.from("deals").select("id", { count: "exact", head: true }),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("status", "won"),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("status", "lost"),
    supabase.from("tasks").select("id", { count: "exact", head: true }),
    supabase.from("follow_ups").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("deals").select("stage,value").eq("status", "open"),
    supabase
      .from("activities")
      .select("id,subject,activity_type,created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const errors = [
    organization.error,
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
    currencyCode: readCurrencyCode(organization.data?.settings),
    dateFormat: readDateFormat(userProfile.preferences),
    pipeline: [...pipelineMap.values()].sort((a, b) => b.value - a.value),
    activities: (activities.data ?? []) as ActivityItem[],
  };
}

export default async function DashboardPage() {
  await connection();

  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  const data = await loadDashboardData();

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#828795]">Workspace / Overview</p>
          <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.04em] text-[#252833]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#7b808d]">
            A live overview of your customer relationships.
          </p>
        </div>
        <p className="rounded-lg border border-[#e8eaf0] bg-white px-3 py-2 text-xs text-[#747a87]">
          Data from your connected CRM workspace
        </p>
      </header>

      {!data ? (
        <DashboardError />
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
