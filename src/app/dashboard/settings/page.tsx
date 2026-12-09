import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Database, Building2, ShieldCheck, UserRound } from "lucide-react";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { WorkspaceAccessNotice } from "@/components/workspace-access-notice";
import {
  AddCrmMemberForm,
  MemberRoleForm,
  OrganizationSettingsForm,
  ProfileSettingsForm,
} from "./settings-forms";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

function readSetting(
  value: unknown,
  key: string,
): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "";
  }
  const setting = (value as Record<string, unknown>)[key];
  return typeof setting === "string" ? setting : "";
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsLoading />}>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsLoading() {
  return (
    <main
      aria-label="Loading CRM settings"
      className="mx-auto max-w-[1440px] animate-pulse px-5 py-9 sm:px-8"
    >
      <div className="h-3 w-32 rounded bg-[#e6e8ed]" />
      <div className="mt-4 h-8 w-48 rounded bg-[#e6e8ed]" />
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="h-56 rounded-xl border border-[#e8eaf0] bg-white" />
        <div className="h-56 rounded-xl border border-[#e8eaf0] bg-white" />
      </div>
    </main>
  );
}

async function SettingsContent() {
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
    .select("id,full_name,role,organization_id,preferences")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Could not load CRM settings profile:", profileError.message);
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <DashboardError />
      </main>
    );
  }

  if (!profile?.organization_id) {
    return <WorkspaceAccessNotice />;
  }

  const [organizationResult, membersResult] = await Promise.all([
    supabase
      .from("organizations")
      .select("id,name,settings")
      .eq("id", profile.organization_id)
      .maybeSingle(),
    profile.role === "admin"
      ? supabase
          .from("profiles")
          .select("id,full_name,role")
          .eq("organization_id", profile.organization_id)
          .order("full_name")
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (organizationResult.error || membersResult.error || !organizationResult.data) {
    const error = organizationResult.error ?? membersResult.error;
    console.error("Could not load CRM settings:", error?.message);
    return (
      <main className="mx-auto max-w-[1440px] px-5 py-9 sm:px-8">
        <DashboardError />
      </main>
    );
  }

  const organization = organizationResult.data;
  const isManager = profile.role === "admin" || profile.role === "manager";
  const dateFormat = readSetting(profile.preferences, "date_format");
  const supportedDateFormat = ["en-US", "en-GB", "en-IN", "en-CA"].includes(
    dateFormat,
  )
    ? dateFormat
    : "en-US";

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9">
      <p className="text-xs font-medium text-[#828795]">Workspace / Settings</p>
      <header className="mt-2">
        <h1 className="text-[26px] font-semibold tracking-[-0.04em] text-[#252833]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#7b808d]">
          Manage your CRM workspace, profile, and access.
        </p>
      </header>

      <section
        aria-label="Database configuration"
        className="mt-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
      >
        <Database className="mt-0.5 shrink-0 text-emerald-700" size={18} />
        <div>
          <h2 className="text-sm font-semibold text-emerald-900">
            Supabase connected
          </h2>
          <p className="mt-1 text-xs leading-5 text-emerald-800">
            CRM data is loaded through your authenticated, row-level-secured
            Supabase session. Service-role credentials are not used in the app.
          </p>
        </div>
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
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
                Workspace name and reporting preferences
              </p>
            </div>
          </div>
          {isManager ? (
            <OrganizationSettingsForm
              currency={readSetting(organization.settings, "currency_code")}
              name={organization.name}
            />
          ) : (
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="text-[#858a97]">Organization</dt>
                <dd className="mt-1 font-medium text-[#343844]">
                  {organization.name}
                </dd>
              </div>
              <div>
                <dt className="text-[#858a97]">Reporting currency</dt>
                <dd className="mt-1 font-medium text-[#343844]">
                  {readSetting(organization.settings, "currency_code") || "Not configured"}
                </dd>
              </div>
              <p className="text-[#858a97]">
                Ask an organization manager to change workspace preferences.
              </p>
            </dl>
          )}
        </section>

        <section className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#edf5ff] text-[#3976c5]">
              <UserRound size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#30333e]">
                Your profile
              </h2>
              <p className="mt-1 text-xs text-[#858a97]">
                Authenticated with {user.email ?? "your Supabase account"}
              </p>
            </div>
          </div>
          <ProfileSettingsForm
            dateFormat={supportedDateFormat}
            fullName={profile.full_name ?? ""}
          />
        </section>
      </div>

      <section className="mt-5 rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#fff5e7] text-[#bd761e]">
            <ShieldCheck size={16} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[#30333e]">
              Roles & permissions
            </h2>
            <p className="mt-1 text-xs leading-5 text-[#858a97]">
              Your role is{" "}
              <span className="font-medium capitalize text-[#454a56]">
                {profile.role}
              </span>
              . Members can manage CRM records; deletion is restricted to
              managers and admins. Only admins can assign roles.
            </p>
          </div>
        </div>
        {profile.role === "admin" ? (
          <>
            <p className="mt-4 text-xs leading-5 text-[#858a97]">
              Have interns sign in with Google once, then add their matching
              email here. They will receive Member access, not admin access.
            </p>
            <AddCrmMemberForm />
            <div className="mt-5 overflow-x-auto">
              {(membersResult.data ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#e4e6ec] p-5 text-center text-xs text-[#858a97]">
                  No organization profiles are available to manage.
                </p>
              ) : (
                <table className="w-full min-w-[560px] text-left">
                <thead>
                  <tr className="border-b border-[#eceef2]">
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-[#858a97]">
                      Member
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-[#858a97]">
                      Current role
                    </th>
                    <th className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-[#858a97]">
                      Change role
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f1f4]">
                  {membersResult.data?.map((member) => (
                    <tr key={member.id}>
                      <td className="px-3 py-3 text-xs font-medium text-[#454a56]">
                        {member.full_name || "Unnamed profile"}
                        {member.id === user.id && (
                          <span className="ml-2 text-[10px] text-[#858a97]">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs capitalize text-[#666c79]">
                        {member.role}
                      </td>
                      <td className="px-3 py-3">
                        {member.id === user.id ? (
                          <span className="text-xs text-[#858a97]">
                            Self-assignment is disabled
                          </span>
                        ) : (
                          <MemberRoleForm
                            profileId={member.id}
                            role={member.role}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                </table>
              )}
            </div>
          </>
        ) : (
          <p className="mt-4 rounded-lg bg-[#fafbfc] px-4 py-3 text-xs text-[#858a97]">
            Role assignments are managed by organization admins.
          </p>
        )}
      </section>
    </main>
  );
}
