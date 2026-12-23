"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, LineChart, X } from "lucide-react";
import {
  ACTIVITY_GROUP_BYS,
  ACTIVITY_TYPE_META,
  ACTIVITY_TYPES,
  buildActivityUrlParams,
  toUtcDateString,
  type ActivityFilterState,
  type ActivityGroupBy,
  type ActivityTimelinePoint,
} from "@/lib/crm/activity-analytics";

type ActivityTimelineChartProps = {
  data: ActivityTimelinePoint[];
  groupBy: ActivityGroupBy;
  dataGroupBy?: ActivityGroupBy;
  filters?: ActivityFilterState;
  onGroupByChange: (nextGroupBy: ActivityGroupBy) => void;
  isLoading: boolean;
  isUpdating?: boolean;
};

const GROUP_LABELS: Record<ActivityGroupBy, { title: string; noun: string; singular: string }> = {
  day: { title: "Day", noun: "days", singular: "Daily" },
  week: { title: "Week", noun: "weeks", singular: "Weekly" },
  month: { title: "Month", noun: "months", singular: "Monthly" },
};

function formatBucketLabel(value: string, groupBy: ActivityGroupBy) {
  if (/^\d{4}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}-01T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(parsed);
    }
    return value;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime())) {
      const formatted = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(parsed);
      return groupBy === "week" ? `Wk ${formatted}` : formatted;
    }
  }
  return value;
}

function resolveBucketDateRange(
  bucketDate: string,
  groupBy: ActivityGroupBy,
): { from: string; to: string } | null {
  if (/^\d{4}-\d{2}$/.test(bucketDate)) {
    const start = new Date(`${bucketDate}-01T00:00:00.000Z`);
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
    );
    return {
      from: toUtcDateString(start),
      to: toUtcDateString(end),
    };
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(bucketDate)) {
    const start = new Date(`${bucketDate}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime())) return null;
    if (groupBy === "week") {
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 6);
      return {
        from: toUtcDateString(start),
        to: toUtcDateString(end),
      };
    }
    return { from: bucketDate, to: bucketDate };
  }
  return null;
}

export function ActivityTimelineChart({
  data,
  groupBy,
  dataGroupBy = groupBy,
  filters,
  onGroupByChange,
  isLoading,
  isUpdating = false,
}: ActivityTimelineChartProps) {
  const [selectedBucket, setSelectedBucket] = useState<string | null>(null);
  const meta = GROUP_LABELS[groupBy];
  const activePoint = selectedBucket
    ? data.find((item) => item.date === selectedBucket) ?? null
    : null;

  const handleGroupSelect = (nextGroupBy: ActivityGroupBy) => {
    setSelectedBucket(null);
    onGroupByChange(nextGroupBy);
  };

  const handleChartClick = (chartState: unknown) => {
    if (!chartState || typeof chartState !== "object") return;
    const state = chartState as { activeLabel?: string | number };
    if (state.activeLabel) {
      const clicked = String(state.activeLabel);
      setSelectedBucket((prev) => (prev === clicked ? null : clicked));
    }
  };

  const selectedRange = activePoint
    ? resolveBucketDateRange(activePoint.date, dataGroupBy)
    : null;
  const viewListHref = selectedRange
    ? (() => {
        const params = buildActivityUrlParams(
          {
            ...(filters ?? {
              q: "",
              range: "custom",
              from: selectedRange.from,
              to: selectedRange.to,
              types: [],
              owner: "",
              groupBy,
              view: "list",
            }),
            range: "custom",
            from: selectedRange.from,
            to: selectedRange.to,
            groupBy,
            view: "list",
          },
          { includeView: false },
        );
        return `/dashboard/activities?${params.toString()}`;
      })()
    : null;

  const useBars = dataGroupBy === "month" || data.length <= 2;

  return (
    <section
      aria-label="Activities over time chart"
      className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
              Activities over time
            </h2>
            {isUpdating && (
              <span className="rounded-full bg-[#f0efff] px-2 py-0.5 text-[11px] font-medium text-[#4845d2]">
                Updating…
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] text-[#858a97]">
            {meta.singular} activity · {data.length}{" "}
            {data.length === 1 ? meta.title.toLowerCase() : meta.noun} (click a
            point to inspect)
          </p>
        </div>

        <div
          aria-label="Group timeline by"
          className="inline-flex rounded-lg border border-[#e4e6ec] bg-[#fafbfc] p-0.5"
          role="group"
        >
          {ACTIVITY_GROUP_BYS.map((option) => {
            const active = groupBy === option;
            return (
              <button
                aria-pressed={active}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#f0efff] text-[#4845d2] shadow-xs"
                    : "text-[#6a707e] hover:text-[#30333e]"
                }`}
                key={option}
                onClick={() => handleGroupSelect(option)}
                type="button"
              >
                {GROUP_LABELS[option].title}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div
          aria-label="Loading timeline chart"
          className="mt-5 h-[280px] animate-pulse rounded-lg bg-[#f6f7fa]"
        />
      ) : data.length === 0 ? (
        <div className="mt-5 flex h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
          <LineChart aria-hidden="true" className="text-[#a0a4af]" size={22} />
          <p className="mt-3 text-sm font-medium text-[#555b68]">
            No data yet – add your first activity
          </p>
          <p className="mt-1 max-w-xs text-xs text-[#898e9a]">
            Activity trends across calls, meetings, emails, and notes will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 h-[280px] w-full min-w-0">
            <ResponsiveContainer height="100%" width="100%">
              {useBars ? (
                <BarChart
                  data={data}
                  margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
                  onClick={handleChartClick}
                >
                  <CartesianGrid
                    stroke="var(--chart-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    stroke="var(--chart-tick)"
                    tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                    tickFormatter={(value: string) =>
                      formatBucketLabel(value, dataGroupBy)
                    }
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="var(--chart-tick)"
                    tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card-bg)",
                      borderColor: "var(--border)",
                      borderRadius: "10px",
                      boxShadow: "0 8px 20px rgba(27,31,53,0.14)",
                      color: "var(--foreground)",
                      fontSize: "12px",
                    }}
                    labelFormatter={(label) =>
                      formatBucketLabel(String(label ?? ""), dataGroupBy)
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  {ACTIVITY_TYPES.map((type) => (
                    <Bar
                      className="cursor-pointer"
                      dataKey={type}
                      fill={ACTIVITY_TYPE_META[type].color}
                      key={type}
                      name={ACTIVITY_TYPE_META[type].pluralLabel}
                      radius={type === "note" ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                      stackId="timeline"
                    />
                  ))}
                </BarChart>
              ) : (
                <AreaChart
                  data={data}
                  margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
                  onClick={handleChartClick}
                >
                  <defs>
                    {ACTIVITY_TYPES.map((type) => (
                      <linearGradient
                        id={`activity-grad-${type}`}
                        key={type}
                        x1="0"
                        x2="0"
                        y1="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor={ACTIVITY_TYPE_META[type].color}
                          stopOpacity={0.22}
                        />
                        <stop
                          offset="95%"
                          stopColor={ACTIVITY_TYPE_META[type].color}
                          stopOpacity={0.01}
                        />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid
                    stroke="var(--chart-grid)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    stroke="var(--chart-tick)"
                    tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                    tickFormatter={(value: string) =>
                      formatBucketLabel(value, dataGroupBy)
                    }
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="var(--chart-tick)"
                    tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--card-bg)",
                      borderColor: "var(--border)",
                      borderRadius: "10px",
                      boxShadow: "0 8px 20px rgba(27,31,53,0.14)",
                      color: "var(--foreground)",
                      fontSize: "12px",
                    }}
                    labelFormatter={(label) =>
                      formatBucketLabel(String(label ?? ""), dataGroupBy)
                    }
                  />
                  <Legend
                    iconType="plainline"
                    wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                  />
                  {ACTIVITY_TYPES.map((type) => {
                    const typeMeta = ACTIVITY_TYPE_META[type];
                    return (
                      <Area
                        activeDot={{ r: 5, strokeWidth: 2 }}
                        dataKey={type}
                        dot={{ r: 2.5, strokeWidth: 1.5 }}
                        fill={`url(#activity-grad-${type})`}
                        key={type}
                        name={typeMeta.pluralLabel}
                        stroke={typeMeta.color}
                        strokeDasharray={typeMeta.dashArray}
                        strokeWidth={2}
                        type="monotone"
                      />
                    );
                  })}
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>

          {activePoint && (
            <div
              aria-label="Selected period activity breakdown"
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e8eaf0] bg-[#fafbfc] px-3.5 py-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-[#252833]">
                  {formatBucketLabel(activePoint.date, dataGroupBy)}
                </span>
                <span className="rounded-full bg-[#f0efff] px-2 py-0.5 font-semibold text-[#4845d2] tabular-nums">
                  {activePoint.total} total
                </span>
                <span className="text-[#535967] tabular-nums">
                  Calls: {activePoint.call} · Meetings: {activePoint.meeting} ·
                  Emails: {activePoint.email} · Notes: {activePoint.note}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {viewListHref && (
                  <Link
                    className="inline-flex items-center gap-1 font-semibold text-[#4845d2] hover:underline"
                    href={viewListHref}
                  >
                    View activities <ArrowRight aria-hidden="true" size={13} />
                  </Link>
                )}
                <button
                  aria-label="Clear selected period"
                  className="rounded p-1 text-[#777d8a] hover:bg-[#eceef2] hover:text-[#252833]"
                  onClick={() => setSelectedBucket(null)}
                  type="button"
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
