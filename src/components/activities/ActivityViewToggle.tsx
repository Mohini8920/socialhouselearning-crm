"use client";

import Link from "next/link";
import { BarChart3, LayoutDashboard, List } from "lucide-react";
import {
  buildActivityUrlParams,
  type ActivityFilterState,
  type ActivityViewMode,
} from "@/lib/crm/activity-analytics";

type ActivityViewToggleProps = {
  filters: ActivityFilterState;
  basePath?: string;
  listLabel?: string;
};

export function ActivityViewToggle({
  filters,
  basePath = "/dashboard/activities",
  listLabel = "List",
}: ActivityViewToggleProps) {
  const buildHref = (mode: ActivityViewMode) => {
    const params = buildActivityUrlParams(
      { ...filters, view: mode },
      { includeView: mode === "charts" },
    );
    const query = params.toString();
    return `${basePath}${query ? `?${query}` : ""}`;
  };

  const PrimaryIcon = listLabel === "Overview" ? LayoutDashboard : List;

  return (
    <div
      aria-label="Display mode"
      className="inline-flex h-10 items-center rounded-lg border border-[#e4e6ec] bg-white p-1"
      role="group"
    >
      <Link
        aria-current={filters.view === "list" ? "page" : undefined}
        className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
          filters.view === "list"
            ? "bg-[#f0efff] text-[#4845d2]"
            : "text-[#636876] hover:text-[#252833]"
        }`}
        href={buildHref("list")}
      >
        <PrimaryIcon aria-hidden="true" size={14} />
        {listLabel}
      </Link>
      <Link
        aria-current={filters.view === "charts" ? "page" : undefined}
        className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition ${
          filters.view === "charts"
            ? "bg-[#f0efff] text-[#4845d2]"
            : "text-[#636876] hover:text-[#252833]"
        }`}
        href={buildHref("charts")}
      >
        <BarChart3 aria-hidden="true" size={14} />
        Charts
      </Link>
    </div>
  );
}
