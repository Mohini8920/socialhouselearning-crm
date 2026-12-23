"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { AlertCircle, RefreshCw } from "lucide-react";
import {
  buildActivityStatsUrl,
  buildActivityUrlParams,
  type ActivityFilterState,
  type ActivityGroupBy,
  type ActivityStatsResponse,
} from "@/lib/crm/activity-analytics";
import { ActivityStatsCards } from "./ActivityStatsCards";
import { ActivityTimelineChart } from "./ActivityTimelineChart";
import { ActivityTypeDonut } from "./ActivityTypeDonut";
import { ActivityOwnerBar } from "./ActivityOwnerBar";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { ActivityStageBar } from "./ActivityStageBar";

type ActivityAnalyticsSectionProps = {
  filters: ActivityFilterState;
  basePath?: string;
};

async function fetchStats(url: string): Promise<ActivityStatsResponse> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    let message = "Could not load activity analytics.";
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }
  return (await response.json()) as ActivityStatsResponse;
}

export function ActivityAnalyticsSection({
  filters,
  basePath = "/dashboard/activities",
}: ActivityAnalyticsSectionProps) {
  const [groupBy, setGroupBy] = useState<ActivityGroupBy>(filters.groupBy);

  useEffect(() => {
    setGroupBy(filters.groupBy);
  }, [filters.groupBy]);

  const statsUrl = buildActivityStatsUrl({
    from: filters.from,
    to: filters.to,
    types: filters.types,
    owner: filters.owner,
    groupBy,
    q: filters.q,
  });

  const { data, error, isLoading, isValidating, mutate } =
    useSWR<ActivityStatsResponse>(statsUrl, fetchStats, {
      revalidateOnFocus: false,
      keepPreviousData: true,
    });

  const handleGroupByChange = (nextGroupBy: ActivityGroupBy) => {
    setGroupBy(nextGroupBy);
    const params = buildActivityUrlParams({
      ...filters,
      groupBy: nextGroupBy,
    });
    const query = params.toString();
    const nextUrl = `${basePath}${query ? `?${query}` : ""}`;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", nextUrl);
    }
  };

  if (error) {
    return (
      <section
        aria-label="Activity analytics error"
        className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5"
        role="alert"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={18} />
            <div>
              <h2 className="text-sm font-semibold text-red-900">
                Could not load activity analytics
              </h2>
              <p className="mt-1 text-xs leading-5 text-red-800">
                {error instanceof Error
                  ? error.message
                  : "Something went wrong while aggregating activity metrics."}
              </p>
            </div>
          </div>
          <button
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-800 transition hover:bg-red-100"
            onClick={() => void mutate()}
            type="button"
          >
            <RefreshCw size={13} />
            Retry
          </button>
        </div>
      </section>
    );
  }

  const loading = isLoading && !data;

  return (
    <div
      aria-busy={isLoading || isValidating}
      aria-label="Activity analytics"
      className="mt-6 space-y-5"
    >
      <ActivityStatsCards
        comparison={data?.comparison}
        isLoading={loading}
        summary={data?.summary}
      />

      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <ActivityTimelineChart
          data={data?.timeline ?? []}
          dataGroupBy={data?.meta.groupBy ?? groupBy}
          filters={filters}
          groupBy={groupBy}
          isLoading={loading}
          isUpdating={isValidating && !loading}
          onGroupByChange={handleGroupByChange}
        />
        <ActivityTypeDonut
          data={data?.byType ?? []}
          isLoading={loading}
          total={data?.summary.total ?? 0}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <ActivityOwnerBar data={data?.byOwner ?? []} isLoading={loading} />
        <ActivityStageBar data={data?.byStage ?? []} isLoading={loading} />
      </div>

      <ActivityHeatmap data={data?.byWeekdayHour ?? []} isLoading={loading} />
    </div>
  );
}
