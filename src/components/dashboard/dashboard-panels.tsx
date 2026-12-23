import { ArrowRight, BarChart3, BriefcaseBusiness, Clock3 } from "lucide-react";
import Link from "next/link";
import { formatCrmValue } from "@/lib/crm/currency";

export type PipelineItem = {
  stage: string;
  count: number;
  value: number;
};

export type ActivityItem = {
  id: string;
  subject: string;
  activity_type: string;
  created_at: string;
};

function formatActivityDate(value: string, dateFormat?: string) {
  return new Intl.DateTimeFormat(dateFormat, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function DashboardPanels({
  pipeline,
  activities,
  leadCount,
  convertedLeads,
  currencyCode,
  dateFormat,
}: {
  pipeline: PipelineItem[];
  activities: ActivityItem[];
  leadCount: number;
  convertedLeads: number;
  currencyCode: string | null;
  dateFormat?: string;
}) {
  const conversionRate =
    leadCount === 0 ? 0 : (convertedLeads / leadCount) * 100;
  const maxPipelineValue = Math.max(0, ...pipeline.map((item) => item.count));

  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
      <section className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#f0efff] text-[#514ed5]">
                <BriefcaseBusiness size={16} />
              </span>
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
                Deal pipeline
              </h2>
            </div>
            <p className="mt-2 text-[13px] text-[#858a97]">
              Open opportunities by stage
            </p>
          </div>
          <Link
            className="inline-flex items-center gap-1 text-xs font-medium text-[#514ed5] hover:text-[#3936b9]"
            href="/dashboard/deals"
          >
            View deals <ArrowRight size={14} />
          </Link>
        </div>
        {pipeline.length === 0 ? (
          <div className="mt-7 flex min-h-44 flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
            <BarChart3 size={22} className="text-[#a0a4af]" />
            <p className="mt-3 text-sm font-medium text-[#555b68]">
              No open deals yet
            </p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-[#898e9a]">
              Create a deal to see your pipeline grouped by stage.
            </p>
          </div>
        ) : (
          <div className="mt-7 space-y-5">
            {pipeline.map((item) => (
              <div key={item.stage}>
                <div className="mb-2 flex items-center justify-between gap-4 text-xs">
                  <span className="truncate font-medium text-[#505562]">
                    {item.stage}
                  </span>
                  <span className="shrink-0 text-[#858a97]">
                    {item.count} {item.count === 1 ? "deal" : "deals"} ·{" "}
                    {formatCrmValue(item.value, currencyCode)}
                  </span>
                </div>
                <div
                  aria-label={`${item.stage}: ${item.count} open deals`}
                  className="h-2 overflow-hidden rounded-full bg-[#f0f1f4]"
                  role="img"
                >
                  <div
                    className="h-full rounded-full bg-[#6a66de]"
                    style={{
                      width: `${(item.count / maxPipelineValue) * 100}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#edf5ff] text-[#3976c5]">
                <Clock3 size={16} />
              </span>
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
                Recent activity
              </h2>
            </div>
            <p className="mt-2 text-[13px] text-[#858a97]">
              Latest CRM updates
            </p>
          </div>
          <Link
            className="inline-flex items-center gap-1 text-xs font-medium text-[#514ed5] hover:text-[#3936b9]"
            href="/dashboard/activities"
          >
            View all <ArrowRight size={14} />
          </Link>
        </div>
        {activities.length === 0 ? (
          <div className="mt-7 flex min-h-44 flex-col items-center justify-center rounded-lg border border-dashed border-[#e6e8ed] px-5 text-center">
            <Clock3 size={22} className="text-[#a0a4af]" />
            <p className="mt-3 text-sm font-medium text-[#555b68]">
              No activity recorded
            </p>
            <p className="mt-1 max-w-xs text-xs leading-5 text-[#898e9a]">
              Calls, meetings, emails, and notes will appear here.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[#f0f1f4]">
            {activities.map((activity) => (
              <li className="flex items-start gap-3 py-3.5" key={activity.id}>
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f2f1ff] text-[10px] font-semibold uppercase text-[#514ed5]">
                  {activity.activity_type.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium capitalize text-[#424652]">
                    {activity.subject || activity.activity_type}
                  </p>
                  <p className="mt-1 text-[11px] capitalize text-[#8a8f9b]">
                    {activity.activity_type}
                  </p>
                </div>
                <time
                  className="shrink-0 pt-0.5 text-[11px] text-[#8a8f9b]"
                  dateTime={activity.created_at}
                >
                  {formatActivityDate(activity.created_at, dateFormat)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6 xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold tracking-[-0.015em] text-[#30333e]">
              Lead conversion
            </h2>
            <p className="mt-1 text-[13px] text-[#858a97]">
              Converted leads compared with all leads in your CRM
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold tracking-[-0.03em] text-[#272a34] tabular-nums">
              {conversionRate.toFixed(1)}%
            </p>
            <p className="mt-1 text-xs text-[#858a97]">
              {convertedLeads} of {leadCount} leads converted
            </p>
          </div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#f0f1f4]">
          <div
            aria-label={`Lead conversion rate ${conversionRate.toFixed(1)} percent`}
            className="h-full rounded-full bg-[#39a877] transition-[width]"
            role="img"
            style={{ width: `${conversionRate}%` }}
          />
        </div>
        {leadCount === 0 && (
          <p className="mt-3 text-xs text-[#898e9a]">
            Conversion analytics will appear after leads are added.
          </p>
        )}
      </section>
    </div>
  );
}
