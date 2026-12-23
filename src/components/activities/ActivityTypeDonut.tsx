"use client";

import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";
import {
  ACTIVITY_TYPE_META,
  type ActivityTypeSlice,
} from "@/lib/crm/activity-analytics";

type ActivityTypeDonutProps = {
  data: ActivityTypeSlice[];
  total: number;
  isLoading: boolean;
};

export function ActivityTypeDonut({
  data,
  total,
  isLoading,
}: ActivityTypeDonutProps) {
  const chartData = data.map((item) => {
    const meta = ACTIVITY_TYPE_META[item.type];
    return {
      ...item,
      name: meta?.pluralLabel ?? item.type,
      color: meta?.color ?? "#4845d2",
      shortCode: meta?.shortCode ?? item.type.toUpperCase(),
    };
  });

  return (
    <section
      aria-label="Activities by type chart"
      className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
            Activities by type
          </h2>
          <p className="mt-1 text-[13px] text-[#858a97]">
            Share across calls, meetings, emails, and notes
          </p>
        </div>
        {total > 0 && (
          <span className="rounded-full bg-[#f5f6fa] px-2.5 py-1 text-[11px] font-medium text-[#555b68]">
            {total.toLocaleString()} total
          </span>
        )}
      </div>

      {isLoading ? (
        <div
          aria-label="Loading activity type breakdown"
          className="mt-5 h-[280px] animate-pulse rounded-lg bg-[#f6f7fa]"
        />
      ) : chartData.length === 0 || total === 0 ? (
        <div className="mt-5 flex h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
          <PieChartIcon aria-hidden="true" className="text-[#a0a4af]" size={22} />
          <p className="mt-3 text-sm font-medium text-[#555b68]">
            No data yet – add your first activity
          </p>
          <p className="mt-1 max-w-xs text-xs text-[#898e9a]">
            Type distribution percentages will appear once activities are logged.
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="h-[220px] w-full min-w-0">
            <ResponsiveContainer height="100%" width="100%">
              <PieChart>
                <Pie
                  cx="50%"
                  cy="50%"
                  data={chartData}
                  dataKey="count"
                  innerRadius={56}
                  nameKey="name"
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {chartData.map((entry) => (
                    <Cell fill={entry.color} key={entry.type} stroke="var(--card-bg)" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card-bg)",
                    borderColor: "var(--border)",
                    borderRadius: "10px",
                    boxShadow: "0 8px 20px rgba(27,31,53,0.14)",
                    color: "var(--foreground)",
                    fontSize: "12px",
                  }}
                  formatter={(value, name, item) => {
                    const pct = (item?.payload as { percentage?: number } | undefined)?.percentage ?? 0;
                    return [`${Number(value ?? 0).toLocaleString()} (${pct}%)`, String(name ?? "")];
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "12px" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul
            aria-label="Activity type percentages"
            className="grid grid-cols-2 gap-2 border-t border-[#f0f1f4] pt-3"
          >
            {chartData.map((item) => (
              <li
                className="flex items-center justify-between rounded-lg bg-[#fafbfc] px-3 py-2 text-xs"
                key={item.type}
              >
                <span className="flex items-center gap-2 font-medium text-[#3e424e]">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="tabular-nums text-[#6d7382]">
                  {item.count} ({item.percentage}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
