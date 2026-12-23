"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Layers } from "lucide-react";
import {
  ACTIVITY_TYPE_META,
  ACTIVITY_TYPES,
  type ActivityStageItem,
} from "@/lib/crm/activity-analytics";

type ActivityStageBarProps = {
  data: ActivityStageItem[];
  isLoading: boolean;
};

function formatStageLabel(stage: string) {
  return stage.replaceAll("_", " ");
}

export function ActivityStageBar({ data, isLoading }: ActivityStageBarProps) {
  const formatted = data.map((row) => ({
    ...row,
    stageLabel: formatStageLabel(row.stage),
  }));

  return (
    <section
      aria-label="Activities by lead or deal stage chart"
      className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
          Activities by lead / deal stage
        </h2>
        <p className="mt-1 text-[13px] text-[#858a97]">
          Stacked breakdown across linked deal stages and lead statuses
        </p>
      </div>

      {isLoading ? (
        <div
          aria-label="Loading stage breakdown chart"
          className="mt-5 h-[240px] animate-pulse rounded-lg bg-[#f6f7fa]"
        />
      ) : formatted.length === 0 ? (
        <div className="mt-5 flex h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
          <Layers aria-hidden="true" className="text-[#a0a4af]" size={22} />
          <p className="mt-3 text-sm font-medium text-[#555b68]">
            No data yet – add your first activity
          </p>
          <p className="mt-1 max-w-xs text-xs text-[#898e9a]">
            Stage breakdowns will appear when activities are linked to leads or deals.
          </p>
        </div>
      ) : (
        <div className="mt-5 h-[240px] w-full min-w-0">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              data={formatted}
              margin={{ top: 6, right: 12, left: -14, bottom: 0 }}
            >
              <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="stageLabel"
                stroke="var(--chart-tick)"
                tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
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
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "6px" }} />
              {ACTIVITY_TYPES.map((type) => (
                <Bar
                  dataKey={type}
                  fill={ACTIVITY_TYPE_META[type].color}
                  key={type}
                  name={ACTIVITY_TYPE_META[type].pluralLabel}
                  radius={type === "note" ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                  stackId="stage"
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
