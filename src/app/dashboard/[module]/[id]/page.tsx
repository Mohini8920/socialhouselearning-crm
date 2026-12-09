import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, Clock3 } from "lucide-react";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { WorkspaceAccessNotice } from "@/components/workspace-access-notice";
import {
  crmModules,
  getModulePath,
  resolveModulePath,
} from "@/lib/crm/modules";
import { readDateFormat } from "@/lib/crm/preferences";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

type RouteParams = { module: string; id: string };
type DetailValue = { label: string; href?: string };

export const metadata: Metadata = { title: "Record details" };

function isValidId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function formatValue(value: unknown, key: string, dateFormat?: string) {
  if (value === null || value === undefined || value === "") {
    return "Not set";
  }
  const text = String(value);
  if (key.endsWith("_at") || key.endsWith("_date")) {
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat(dateFormat, {
        dateStyle: "medium",
        ...(key.endsWith("_at") ? { timeStyle: "short" as const } : {}),
      }).format(date);
    }
  }
  return text.replaceAll("_", " ");
}

async function loadRelated(
  supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>,
  relation: string,
  id: string,
): Promise<DetailValue | null> {
  switch (relation) {
    case "companies": {
      const { data } = await supabase
        .from("companies")
        .select("id,name")
        .eq("id", id)
        .maybeSingle();
      return data
        ? { label: data.name, href: `/dashboard/companies/${data.id}` }
        : null;
    }
    case "contacts": {
      const { data } = await supabase
        .from("contacts")
        .select("id,full_name")
        .eq("id", id)
        .maybeSingle();
      return data
        ? { label: data.full_name, href: `/dashboard/contacts/${data.id}` }
        : null;
    }
    case "leads": {
      const { data } = await supabase
        .from("leads")
        .select("id,full_name")
        .eq("id", id)
        .maybeSingle();
      return data
        ? { label: data.full_name, href: `/dashboard/leads/${data.id}` }
        : null;
    }
    case "deals": {
      const { data } = await supabase
        .from("deals")
        .select("id,title")
        .eq("id", id)
        .maybeSingle();
      return data
        ? { label: data.title, href: `/dashboard/deals/${data.id}` }
        : null;
    }
    case "profiles": {
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", id)
        .maybeSingle();
      return data ? { label: data.full_name || "Unnamed profile" } : null;
    }
    default:
      return null;
  }
}

export default function CrmRecordDetailPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  return (
    <Suspense fallback={<RecordDetailLoading />}>
      <CrmRecordDetailContent params={params} />
    </Suspense>
  );
}

async function CrmRecordDetailContent({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { module: modulePath, id } = await params;
  const moduleKey = resolveModulePath(modulePath);
  if (!moduleKey || !isValidId(id)) {
    notFound();
  }

  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  const supabase = await createClient();
  if (!supabase) {
    return <ConfigurationNotice />;
  }
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    redirect("/login");
  }
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id,preferences")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Could not verify CRM record access:", profileError.message);
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <DashboardError />
      </main>
    );
  }
  if (!profile?.organization_id) {
    return <WorkspaceAccessNotice />;
  }
  const dateFormat = readDateFormat(profile.preferences);

  const { data: record, error } = await supabase
    .from(moduleKey)
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error(`Could not load CRM ${moduleKey} details:`, error.message);
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <DashboardError />
      </main>
    );
  }
  if (!record) {
    notFound();
  }

  const definition = crmModules[moduleKey];
  const relatedValues: Record<string, DetailValue | null> = {};
  const relationFields = definition.fields.filter(
    (field) =>
      field.type === "relation" &&
      field.relation &&
      typeof record[field.key] === "string",
  );
  const relationResults = await Promise.all(
    relationFields.map((field) =>
      loadRelated(supabase, field.relation!, String(record[field.key])),
    ),
  );
  relationFields.forEach((field, index) => {
    relatedValues[field.key] = relationResults[index];
  });

  let activityHistory: Array<{
    id: string;
    subject: string;
    activity_type: string;
    body: string | null;
    occurred_at: string;
  }> = [];
  if (moduleKey === "leads" || moduleKey === "contacts" || moduleKey === "deals") {
    const relationColumn = {
      leads: "lead_id",
      contacts: "contact_id",
      deals: "deal_id",
    }[moduleKey];
    const activityResult = await supabase
      .from("activities")
      .select("id,subject,activity_type,body,occurred_at")
      .eq(relationColumn, id)
      .order("occurred_at", { ascending: false })
      .limit(50);
    if (activityResult.error) {
      console.error("Could not load CRM activity history:", activityResult.error.message);
      return (
        <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
          <DashboardError />
        </main>
      );
    }
    activityHistory = activityResult.data ?? [];
  }

  const title = String(record[definition.nameField] ?? definition.singular);
  const leadConversion =
    moduleKey === "leads" && record.status === "converted"
      ? {
          contactId: record.converted_contact_id as string | null,
          dealId: record.converted_deal_id as string | null,
        }
      : null;
  let convertedContact: DetailValue | null = null;
  let convertedDeal: DetailValue | null = null;
  if (leadConversion?.contactId) {
    convertedContact = await loadRelated(
      supabase,
      "contacts",
      leadConversion.contactId,
    );
  }
  if (leadConversion?.dealId) {
    convertedDeal = await loadRelated(supabase, "deals", leadConversion.dealId);
  }

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
      <Link
        className="inline-flex items-center gap-2 text-xs font-medium text-[#7b808d] transition hover:text-[#4845d2]"
        href={`/dashboard/${getModulePath(moduleKey)}`}
      >
        <ArrowLeft size={14} /> Back to {definition.title}
      </Link>
      <header className="mt-4">
        <p className="text-xs font-medium text-[#828795]">
          CRM / {definition.title} / Record details
        </p>
        <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.04em] text-[#252833]">
          {title}
        </h1>
      </header>

      <section className="mt-6 rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-7">
        <h2 className="text-sm font-semibold text-[#30333e]">Record details</h2>
        <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {definition.fields.map((field) => {
            const related = relatedValues[field.key];
            const value =
              related?.label ??
              formatValue(record[field.key], field.key, dateFormat);
            return (
              <div className={field.type === "textarea" ? "sm:col-span-2" : ""} key={field.key}>
                <dt className="text-[11px] font-medium text-[#858a97]">{field.label}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-[#3d414c]">
                  {related?.href ? (
                    <Link className="font-medium text-[#4845d2] hover:underline" href={related.href}>
                      {value}
                    </Link>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            );
          })}
          <div>
            <dt className="text-[11px] font-medium text-[#858a97]">Created</dt>
            <dd className="mt-1 text-sm text-[#3d414c]">
              {formatValue(record.created_at, "created_at", dateFormat)}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] font-medium text-[#858a97]">Last updated</dt>
            <dd className="mt-1 text-sm text-[#3d414c]">
              {formatValue(record.updated_at, "updated_at", dateFormat)}
            </dd>
          </div>
        </dl>
        {leadConversion && (
          <div className="mt-6 border-t border-[#eceef2] pt-5">
            <h3 className="text-xs font-semibold text-[#454a56]">
              Conversion records
            </h3>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs">
              {convertedContact?.href && (
                <Link
                  className="text-[#4845d2] hover:underline"
                  href={convertedContact.href}
                >
                  View converted contact: {convertedContact.label}
                </Link>
              )}
              {convertedDeal?.href && (
                <Link
                  className="text-[#4845d2] hover:underline"
                  href={convertedDeal.href}
                >
                  View converted deal: {convertedDeal.label}
                </Link>
              )}
              {!convertedContact && !convertedDeal && (
                <span className="text-[#858a97]">
                  The lead conversion did not create linked records.
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {moduleKey === "companies" && (
        <CompanyRelationships companyId={id} />
      )}

      {(moduleKey === "leads" ||
        moduleKey === "contacts" ||
        moduleKey === "deals") && (
        <section className="mt-5 rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <Clock3 size={16} className="text-[#514ed5]" />
            <h2 className="text-sm font-semibold text-[#30333e]">
              Activity history
            </h2>
          </div>
          {activityHistory.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#e4e6ec] p-5 text-center text-xs text-[#858a97]">
              No activity recorded for this {definition.singular}.
            </p>
          ) : (
            <ol className="mt-4 divide-y divide-[#f0f1f4]">
              {activityHistory.map((activity) => (
                <li className="py-4" key={activity.id}>
                  <p className="text-sm font-medium text-[#454a56]">
                    {activity.subject}
                  </p>
                  <p className="mt-1 text-xs capitalize text-[#858a97]">
                    {activity.activity_type} ·{" "}
                    {formatValue(activity.occurred_at, "occurred_at", dateFormat)}
                  </p>
                  {activity.body && (
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[#666c79]">
                      {activity.body}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </main>
  );
}

async function CompanyRelationships({ companyId }: { companyId: string }) {
  const supabase = await createClient();
  if (!supabase) {
    return null;
  }
  const [contacts, deals] = await Promise.all([
    supabase
      .from("contacts")
      .select("id,full_name,job_title")
      .eq("company_id", companyId)
      .order("full_name"),
    supabase
      .from("deals")
      .select("id,title,status,value")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false }),
  ]);
  if (contacts.error || deals.error) {
    console.error(
      "Could not load company relationships:",
      contacts.error?.message ?? deals.error?.message,
    );
    return (
      <div className="mt-5">
        <DashboardError />
      </div>
    );
  }
  return (
    <section className="mt-5 grid gap-5 lg:grid-cols-2">
      <RelationshipList
        emptyMessage="No contacts are associated with this company."
        items={(contacts.data ?? []).map((contact) => ({
          id: contact.id,
          label: contact.full_name,
          detail: contact.job_title,
          href: `/dashboard/contacts/${contact.id}`,
        }))}
        title="Associated contacts"
      />
      <RelationshipList
        emptyMessage="No deals are associated with this company."
        items={(deals.data ?? []).map((deal) => ({
          id: deal.id,
          label: deal.title,
          detail: `${deal.status} · ${String(deal.value)}`,
          href: `/dashboard/deals/${deal.id}`,
        }))}
        title="Associated deals"
      />
    </section>
  );
}

function RelationshipList({
  title,
  emptyMessage,
  items,
}: {
  title: string;
  emptyMessage: string;
  items: Array<{ id: string; label: string; detail: string | null; href: string }>;
}) {
  return (
    <section className="rounded-xl border border-[#e8eaf0] bg-white p-5">
      <h2 className="text-sm font-semibold text-[#30333e]">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-[#858a97]">{emptyMessage}</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#f0f1f4]">
          {items.map((item) => (
            <li className="flex items-center justify-between gap-4 py-3" key={item.id}>
              <Link
                className="truncate text-xs font-medium text-[#4845d2] hover:underline"
                href={item.href}
              >
                {item.label}
              </Link>
              {item.detail && (
                <span className="shrink-0 text-[10px] capitalize text-[#858a97]">
                  {item.detail}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecordDetailLoading() {
  return (
    <main
      aria-label="Loading record details"
      className="mx-auto max-w-[1440px] animate-pulse px-5 py-9 sm:px-8"
    >
      <div className="h-3 w-24 rounded bg-[#e6e8ed]" />
      <div className="mt-4 h-8 w-52 rounded bg-[#e6e8ed]" />
      <div className="mt-6 h-56 rounded-xl border border-[#e8eaf0] bg-white" />
    </main>
  );
}
