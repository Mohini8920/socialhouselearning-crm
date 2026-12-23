"use client";

import {
  Activity,
  Calendar,
  Mail,
  Minus,
  PhoneCall,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type {
  ActivityStatsComparison,
  ActivityStatsSummary,
} from "@/lib/crm/activity-analytics";

type ActivityStatsCardsProps = {
  summary?: ActivityStatsSummary;
  comparison?: ActivityStatsComparison;
  isLoading: boolean;
};

function computeDelta(current: number, previous: number): {
  label: string;
  direction: "up" | "down" | "flat";
} {
  if (previous === 0 && current === 0) {
    return { label: "0.0%", direction: "flat" };
  }
  if (previous === 0) {
    return { label: "+100%", direction: "up" };
  }
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 0.05) {
    return { label: "0.0%", direction: "flat" };
  }
  const sign = pct > 0 ? "+" : "";
  return {
    label: `${sign}${pct.toFixed(1)}%`,
    direction: pct > 0 ? "up" : "down",
  };
}

export function ActivityStatsCards({
  summary,
  comparison,
  isLoading,
}: ActivityStatsCardsProps) {
  if (isLoading || !summary) {
    return (
      <section
        aria-label="Loading activity metrics"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {Array.from({ length: 4 }, (_, index) => (
          <div
            className="h-[132px] animate-pulse rounded-xl border border-[#e8eaf0] bg-white p-5"
            key={index}
          >
            <div className="flex items-start justify-between">
              <div className="h-3 w-24 rounded bg-[#eceef2]" />
              <div className="size-9 rounded-lg bg-[#eceef2]" />
            </div>
            <div className="mt-4 h-7 w-16 rounded bg-[#eceef2]" />
            <div className="mt-4 h-3 w-36 rounded bg-[#f0f1f4]" />
          </div>
        ))}
      </section>
    );
  }

  const windowCaption = comparison
    ? comparison.isBounded
      ? `vs previous ${comparison.windowDays}d`
      : `last ${comparison.windowDays}d vs prior ${comparison.windowDays}d`
    : "Selected range";

  const cards = [
    {
      key: "total",
      label: "Total activities",
      value: summary.total,
      current: comparison?.currentTotal ?? summary.total,
      previous: comparison?.previousTotal ?? 0,
      icon: Activity,
      tone: "bg-[#f0efff] text-[#4845d2]",
    },
    {
      key: "call",
      label: "Calls",
      value: summary.call,
      current: comparison?.currentCall ?? summary.call,
      previous: comparison?.previousCall ?? 0,
      icon: PhoneCall,
      tone: "bg-[#edf5ff] text-[#0072b2]",
    },
    {
      key: "meeting",
      label: "Meetings",
      value: summary.meeting,
      current: comparison?.currentMeeting ?? summary.meeting,
      previous: comparison?.previousMeeting ?? 0,
      icon: Calendar,
      tone: "bg-[#eaf7f0] text-[#007a59]",
    },
    {
      key: "email",
      label: "Emails",
      value: summary.email,
      current: comparison?.currentEmail ?? summary.email,
      previous: comparison?.previousEmail ?? 0,
      icon: Mail,
      tone: "bg-[#fff5e7] text-[#b85000]",
    },
  ];

  return (
    <section
      aria-label="Activity KPI summary"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const delta = comparison
          ? computeDelta(card.current, card.previous)
          : null;
        const badgeStyle =
          delta?.direction === "up"
            ? "bg-[#eaf7f0] text-[#1f6e49]"
            : delta?.direction === "down"
              ? "bg-red-50 text-red-700"
              : "bg-[#f2f3f6] text-[#5c6270]";

        return (
          <article
            className="rounded-xl border border-[#e8eaf0] bg-white p-4 shadow-[0_1px_2px_rgba(27,31,53,0.02)] sm:p-5"
            key={card.key}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-medium text-[#777d8a]">
                  {card.label}
                </p>
                <p className="mt-3 text-[32px] font-bold leading-none tracking-[-0.04em] text-[#272a34] tabular-nums sm:text-[34px]">
                  {card.value.toLocaleString()}
                </p>
              </div>
              <span
                className={`flex size-9 items-center justify-center rounded-lg ${card.tone}`}
              >
                <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
              {delta ? (
                <span
                  aria-label={`${card.label} change ${delta.label} ${windowCaption}`}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${badgeStyle}`}
                >
                  {delta.direction === "up" ? (
                    <TrendingUp aria-hidden="true" size={12} />
                  ) : delta.direction === "down" ? (
                    <TrendingDown aria-hidden="true" size={12} />
                  ) : (
                    <Minus aria-hidden="true" size={12} />
                  )}
                  {delta.label}
                </span>
              ) : null}
              <span className="text-[#8b909b]">{windowCaption}</span>
            </div>
          </article>
        );
      })}
    </section>
  );
}
