import type { Metadata } from "next";
import { connection } from "next/server";
import { Building2, Database, ShieldAlert } from "lucide-react";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { getCrmContext } from "@/lib/crm/context";
import { OrganizationSettingsForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await connection();
  const context = await getCrmContext();
  if (!context.ok) {
    return (
      <main className="mx-auto max-w-[900px] px-5 py-12 sm:px-8">
        <DashboardError message={context.error} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1080px] px-5 py-7 sm:px-8 sm:py-9">
      <p className="text-xs font-medium text-[#828795]">Workspace / Settings</p>
      <header className="mt-2">
        <h1 className="text-[26px] font-semibold tracking-[-0.04em] text-[#252833]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#7b808d]">
          Public CRM workspace configuration.
        </p>
      </header>

      <section className="mt-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
        <ShieldAlert className="mt-0.5 shrink-0 text-red-700" size={18} />
        <div>
          <h2 className="text-sm font-semibold text-red-900">
            Anonymous CRM access is enabled
          </h2>
          <p className="mt-1 text-xs leading-5 text-red-800">
            Anyone who can reach the CRM can read, create, update, and delete
            customer records. Shared profiles, roles, and organization
            membership remain protected.
          </p>
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#f0efff] text-[#514ed5]">
              <Building2 size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#30333e]">
                Organization
              </h2>
              <p className="mt-1 text-xs text-[#858a97]">
                {context.organizationName}
              </p>
            </div>
          </div>
          <OrganizationSettingsForm currency={context.currencyCode ?? ""} />
        </section>

        <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 shrink-0 text-emerald-700" size={18} />
            <div>
              <h2 className="text-sm font-semibold text-emerald-900">
                Supabase connected
              </h2>
              <p className="mt-1 text-xs leading-5 text-emerald-800">
                CRM data is accessed with the public anon key and organization-scoped
                row-level security. No service-role key is used by the app.
              </p>
            </div>
          </div>
        </section>
      </div>

      <p className="mt-5 rounded-xl border border-[#e8eaf0] bg-white p-5 text-xs leading-5 text-[#747a87]">
        Profile preferences and role management require authenticated users and
        are unavailable while CRM sign-in is disabled.
      </p>
    </main>
  );
}
