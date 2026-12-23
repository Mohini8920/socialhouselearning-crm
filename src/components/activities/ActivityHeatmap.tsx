"use client";

import { Clock3 } from "lucide-react";
import type { ActivityWeekdayHourCell } from "@/lib/crm/activity-analytics";

type ActivityHeatmapProps = {
  data: ActivityWeekdayHourCell[];
  isLoading: boolean;
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

function formatHour(hour: number) {
  if (hour === 0) return "12a";
  if (hour < 12) return `${hour}a`;
  if (hour === 12) return "12p";
  return `${hour - 12}p`;
}

function getBucketStyle(count: number, maxCount: number) {
  if (count === 0 || maxCount === 0) {
    return {
      bg: "bg-[#f5f6fa] text-[#b4b9c5]",
      tier: "0",
    };
  }
  const ratio = count / maxCount;
  if (ratio <= 0.25) {
    return {
      bg: "bg-[#e3e2fc] text-[#35329e] dark:bg-[#2a2961] dark:text-[#d7d5ff]",
      tier: "Low",
    };
  }
  if (ratio <= 0.5) {
    return {
      bg: "bg-[#b9b6f7] text-[#24207a]",
      tier: "Moderate",
    };
  }
  if (ratio <= 0.75) {
    return {
      bg: "bg-[#7f7be8] text-white",
      tier: "High",
    };
  }
  return {
    bg: "bg-[#4845d2] text-white",
    tier: "Peak",
  };
}

export function ActivityHeatmap({ data, isLoading }: ActivityHeatmapProps) {
  const counts = new Map<string, number>();
  let maxCount = 0;
  let peakCell: ActivityWeekdayHourCell | null = null;

  for (const item of data) {
    const key = `${item.weekday}-${item.hour}`;
    counts.set(key, item.count);
    if (item.count > maxCount) {
      maxCount = item.count;
      peakCell = item;
    }
  }

  return (
    <section
      aria-label="Activity heatmap by weekday and hour"
      className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
            Busiest times (UTC)
          </h2>
          <p className="mt-1 text-[13px] text-[#858a97]">
            Activity volume by weekday and hour of day
          </p>
        </div>
        {peakCell && peakCell.count > 0 && (
          <span className="rounded-full bg-[#f0efff] px-2.5 py-1 text-[11px] font-medium text-[#4845d2]">
            Peak: {WEEKDAYS[peakCell.weekday]} {formatHour(peakCell.hour)} ({peakCell.count})
          </span>
        )}
      </div>

      {isLoading ? (
        <div
          aria-label="Loading activity heatmap"
          className="mt-5 h-[240px] animate-pulse rounded-lg bg-[#f6f7fa]"
        />
      ) : data.length === 0 ? (
        <div className="mt-5 flex h-[240px] flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
          <Clock3 aria-hidden="true" className="text-[#a0a4af]" size={22} />
          <p className="mt-3 text-sm font-medium text-[#555b68]">
            No data yet – add your first activity
          </p>
          <p className="mt-1 max-w-xs text-xs text-[#898e9a]">
            Busiest weekdays and hours will appear once activities are logged.
          </p>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <div className="min-w-[620px]">
            <div className="mb-1.5 grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-[#858a97]">
              <span />
              {HOURS.map((hour) => (
                <span className="text-center" key={hour}>
                  {hour % 3 === 0 ? formatHour(hour) : ""}
                </span>
              ))}
            </div>

            <div className="space-y-1">
              {WEEKDAYS.map((day, weekdayIndex) => (
                <div
                  className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] items-center gap-1"
                  key={day}
                >
                  <span className="text-[11px] font-medium text-[#5a606e]">
                    {day}
                  </span>
                  {HOURS.map((hour) => {
                    const count = counts.get(`${weekdayIndex}-${hour}`) ?? 0;
                    const { bg } = getBucketStyle(count, maxCount);
                    return (
                      <div
                        aria-label={`${day} ${formatHour(hour)}: ${count} ${count === 1 ? "activity" : "activities"}`}
                        className={`flex h-6 items-center justify-center rounded-[4px] text-[10px] font-medium tabular-nums transition ${bg}`}
                        key={hour}
                        role="img"
                        title={`${day} ${String(hour).padStart(2, "0")}:00 UTC — ${count} ${count === 1 ? "activity" : "activities"}`}
                      >
                        {count > 0 ? count : ""}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-end gap-2 text-[10px] text-[#7b808d]">
              <span>Less</span>
              <span aria-hidden="true" className="size-3 rounded-xs bg-[#f5f6fa] ring-1 ring-[#e8eaf0]" />
              <span aria-hidden="true" className="size-3 rounded-xs bg-[#e3e2fc]" />
              <span aria-hidden="true" className="size-3 rounded-xs bg-[#b9b6f7]" />
              <span aria-hidden="true" className="size-3 rounded-xs bg-[#7f7be8]" />
              <span aria-hidden="true" className="size-3 rounded-xs bg-[#4845d2]" />
              <span>More</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
