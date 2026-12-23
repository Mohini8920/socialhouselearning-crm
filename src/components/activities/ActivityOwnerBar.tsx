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
import { Users } from "lucide-react";
import {
  ACTIVITY_TYPE_META,
  ACTIVITY_TYPES,
  type ActivityOwnerItem,
} from "@/lib/crm/activity-analytics";

type ActivityOwnerBarProps = {
  data: ActivityOwnerItem[];
  isLoading: boolean;
};

export function ActivityOwnerBar({
  data,
  isLoading,
}: ActivityOwnerBarProps) {
  return (
    <section
      aria-label="Activities by team member chart"
      className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6"
    >
      <div>
        <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
          Activities by team member
        </h2>
        <p className="mt-1 text-[13px] text-[#858a97]">
          Top 10 team members by logged activity count
        </p>
      </div>

      {isLoading ? (
        <div
          aria-label="Loading team member chart"
          className="mt-5 h-[280px] animate-pulse rounded-lg bg-[#f6f7fa]"
        />
      ) : data.length === 0 ? (
        <div className="mt-5 flex h-[280px] flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
          <Users aria-hidden="true" className="text-[#a0a4af]" size={22} />
          <p className="mt-3 text-sm font-medium text-[#555b68]">
            No data yet – add your first activity
          </p>
          <p className="mt-1 max-w-xs text-xs text-[#898e9a]">
            Team member activity totals will appear here once logged.
          </p>
        </div>
      ) : (
        <div className="mt-5 h-[280px] w-full min-w-0">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
            >
              <CartesianGrid horizontal={false} stroke="var(--chart-grid)" strokeDasharray="3 3" />
              <XAxis
                allowDecimals={false}
                stroke="var(--chart-tick)"
                tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                tickLine={false}
                type="number"
              />
              <YAxis
                dataKey="owner_name"
                stroke="var(--chart-tick)"
                tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                tickLine={false}
                type="category"
                width={118}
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
                  radius={type === "note" ? [0, 4, 4, 0] : [0, 0, 0, 0]}
                  stackId="owner"
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
