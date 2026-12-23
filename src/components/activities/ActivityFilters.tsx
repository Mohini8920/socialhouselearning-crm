"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, Search } from "lucide-react";
import {
  ACTIVITY_TYPE_META,
  ACTIVITY_TYPES,
  buildActivityUrlParams,
  resolvePresetDates,
  type ActivityDatePreset,
  type ActivityFilterState,
  type ActivityOwnerOption,
  type ActivityType,
} from "@/lib/crm/activity-analytics";

type ActivityFiltersProps = {
  initialFilters: ActivityFilterState;
  owners: ActivityOwnerOption[];
  totalCount: number;
};

const DATE_PRESET_OPTIONS: Array<{ value: ActivityDatePreset; label: string }> = [
  { value: "all", label: "All time" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "custom", label: "Custom" },
];

export function ActivityFilters({
  initialFilters,
  owners,
  totalCount,
}: ActivityFiltersProps) {
  const router = useRouter();
  const [q, setQ] = useState(initialFilters.q);
  const [range, setRange] = useState<ActivityDatePreset>(initialFilters.range);
  const [from, setFrom] = useState(initialFilters.from);
  const [to, setTo] = useState(initialFilters.to);
  const [selectedTypes, setSelectedTypes] = useState<ActivityType[]>(
    initialFilters.types,
  );
  const [owner, setOwner] = useState(initialFilters.owner);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const typeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQ(initialFilters.q);
    setRange(initialFilters.range);
    setFrom(initialFilters.from);
    setTo(initialFilters.to);
    setSelectedTypes(initialFilters.types);
    setOwner(initialFilters.owner);
  }, [initialFilters]);

  useEffect(() => {
    if (!typeMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        typeMenuRef.current &&
        !typeMenuRef.current.contains(event.target as Node)
      ) {
        setTypeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setTypeMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [typeMenuOpen]);

  const handleRangeChange = (nextRange: ActivityDatePreset) => {
    setRange(nextRange);
    if (nextRange === "all") {
      setFrom("");
      setTo("");
    } else if (nextRange !== "custom") {
      const resolved = resolvePresetDates(nextRange);
      setFrom(resolved.from);
      setTo(resolved.to);
    }
  };

  const toggleType = (type: ActivityType) => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTypeMenuOpen(false);
    const liveGroupBy =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("groupBy")
        : null;
    const groupBy =
      liveGroupBy === "day" || liveGroupBy === "week" || liveGroupBy === "month"
        ? liveGroupBy
        : initialFilters.groupBy;
    const params = buildActivityUrlParams({
      q: q.trim(),
      range,
      from,
      to,
      types: selectedTypes,
      owner,
      groupBy,
      view: initialFilters.view,
    });
    const query = params.toString();
    router.push(`/dashboard/activities${query ? `?${query}` : ""}`);
  };

  const hasActiveFilters = Boolean(
    initialFilters.q ||
      initialFilters.range !== "all" ||
      initialFilters.from ||
      initialFilters.to ||
      initialFilters.types.length > 0 ||
      initialFilters.owner,
  );

  const clearHref =
    initialFilters.view === "charts"
      ? "/dashboard/activities?view=charts"
      : "/dashboard/activities";

  const typeSummaryLabel =
    selectedTypes.length === 0
      ? "All types"
      : selectedTypes.length === 1
        ? ACTIVITY_TYPE_META[selectedTypes[0]].pluralLabel
        : `${selectedTypes.length} types selected`;

  return (
    <form
      aria-label="Filter activities"
      className="flex flex-wrap items-center gap-2 border-b border-[#eceef2] p-4"
      onSubmit={handleSubmit}
    >
      <label className="relative min-w-[200px] flex-1">
        <Search
          aria-hidden="true"
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9297a3]"
          size={16}
        />
        <span className="sr-only">Search activities</span>
        <input
          className="h-9 w-full rounded-lg border border-[#e4e6ec] pl-9 pr-3 text-sm outline-none transition focus:border-[#7774e5] focus:ring-4 focus:ring-[#4845d2]/10"
          maxLength={120}
          name="q"
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search activities..."
          type="search"
          value={q}
        />
      </label>

      <label>
        <span className="sr-only">Date range</span>
        <select
          aria-label="Date range"
          className="h-9 min-w-[136px] rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#535967] outline-none focus:border-[#7774e5]"
          name="range"
          onChange={(event) =>
            handleRangeChange(event.target.value as ActivityDatePreset)
          }
          value={range}
        >
          {DATE_PRESET_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {range === "custom" && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-[#6e7482]">
            <span>From</span>
            <input
              aria-label="From date"
              className="h-9 rounded-lg border border-[#e4e6ec] bg-white px-2.5 text-xs text-[#30333e] outline-none focus:border-[#7774e5]"
              name="from"
              onChange={(event) => setFrom(event.target.value)}
              type="date"
              value={from}
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-[#6e7482]">
            <span>To</span>
            <input
              aria-label="To date"
              className="h-9 rounded-lg border border-[#e4e6ec] bg-white px-2.5 text-xs text-[#30333e] outline-none focus:border-[#7774e5]"
              name="to"
              onChange={(event) => setTo(event.target.value)}
              type="date"
              value={to}
            />
          </label>
        </div>
      )}

      <div className="relative" ref={typeMenuRef}>
        <button
          aria-controls="activity-type-multiselect"
          aria-expanded={typeMenuOpen}
          aria-haspopup="listbox"
          className="flex h-9 min-w-[140px] items-center justify-between gap-2 rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#535967] transition hover:bg-[#fafbfc] focus:border-[#7774e5] focus:outline-none"
          onClick={() => setTypeMenuOpen((open) => !open)}
          type="button"
        >
          <span className="truncate">{typeSummaryLabel}</span>
          <ChevronDown
            aria-hidden="true"
            className={`shrink-0 text-[#8b909b] transition ${
              typeMenuOpen ? "rotate-180" : ""
            }`}
            size={15}
          />
        </button>

        {typeMenuOpen && (
          <div
            aria-label="Activity types"
            className="absolute left-0 z-20 mt-1.5 w-52 rounded-xl border border-[#e8eaf0] bg-white p-2 shadow-lg"
            id="activity-type-multiselect"
            role="group"
          >
            <div className="mb-1 flex items-center justify-between px-2 py-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#858a97]">
                Activity types
              </span>
              {selectedTypes.length > 0 && (
                <button
                  className="text-[11px] font-medium text-[#4845d2] hover:underline"
                  onClick={() => setSelectedTypes([])}
                  type="button"
                >
                  Reset
                </button>
              )}
            </div>
            {ACTIVITY_TYPES.map((type) => {
              const checked = selectedTypes.includes(type);
              const meta = ACTIVITY_TYPE_META[type];
              return (
                <label
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-[#373b47] hover:bg-[#f7f8fa]"
                  key={type}
                >
                  <input
                    checked={checked}
                    className="size-3.5 rounded border-[#cfd3dc] accent-[#4845d2]"
                    onChange={() => toggleType(type)}
                    type="checkbox"
                  />
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="flex-1">{meta.pluralLabel}</span>
                  <span className="text-[10px] font-medium text-[#8a8f9b]">
                    {meta.shortCode}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <label>
        <span className="sr-only">Owner or team member</span>
        <select
          aria-label="Team member"
          className="h-9 min-w-[156px] rounded-lg border border-[#e4e6ec] bg-white px-3 text-sm text-[#535967] outline-none focus:border-[#7774e5]"
          name="owner"
          onChange={(event) => setOwner(event.target.value)}
          value={owner}
        >
          <option value="">All team members</option>
          {owners.map((member) => (
            <option key={member.id} value={member.id}>
              {member.full_name}
            </option>
          ))}
          <option value="unassigned">Unassigned</option>
        </select>
      </label>

      <button
        className="h-9 rounded-lg border border-[#e4e6ec] px-3 text-sm font-medium text-[#555b68] transition hover:bg-[#f7f8fa]"
        type="submit"
      >
        Apply
      </button>

      {hasActiveFilters && (
        <Link
          className="px-2 py-2 text-xs font-medium text-[#777d8a] hover:text-[#4845d2]"
          href={clearHref}
        >
          Clear
        </Link>
      )}

      <p className="ml-auto text-xs text-[#858a97]">
        {totalCount.toLocaleString()} {totalCount === 1 ? "record" : "records"}
      </p>
    </form>
  );
}
