import type { Metadata } from "next";
import { connection } from "next/server";
import { Building2, KeyRound, UsersRound } from "lucide-react";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { ChangePasswordForm, InviteMemberForm } from "@/app/auth/auth-forms";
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

  const isManager = context.role === "admin" || context.role === "manager";
  // Invitation addresses are selected only for admins; RLS independently enforces the same rule.
  const invitationsResult =
    context.role === "admin"
      ? await context.supabase
          .from("crm_invitations")
          .select("email,invited_at,accepted_at")
          .eq("organization_id", context.organizationId)
          .order("invited_at", { ascending: false })
          .limit(50)
      : null;

  if (invitationsResult?.error) {
    console.error("Could not load CRM invitations:", invitationsResult.error.message);
    return (
      <main className="mx-auto max-w-[900px] px-5 py-12 sm:px-8">
        <DashboardError />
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
          Manage your account and CRM workspace.
        </p>
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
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
          {isManager ? (
            <OrganizationSettingsForm currency={context.currencyCode ?? ""} />
          ) : (
            <p className="text-xs leading-5 text-[#747a87]">
              Only workspace managers and administrators can change
              organization settings.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#edf5ff] text-[#3976c5]">
              <KeyRound size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#30333e]">
                Change password
              </h2>
              <p className="mt-1 text-xs text-[#858a97]">
                Confirm your current password before choosing a new one.
              </p>
            </div>
          </div>
          <ChangePasswordForm />
        </section>
      </div>

      {context.role === "admin" && (
        <section className="mt-5 rounded-xl border border-[#e8eaf0] bg-white p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-[#eef8f3] text-[#27875f]">
              <UsersRound size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[#30333e]">
                Invite a CRM member
              </h2>
              <p className="mt-1 text-xs text-[#858a97]">
                The invited person will receive an email link to set their
                password.
              </p>
            </div>
          </div>
          <div className="mt-5 max-w-lg">
            <InviteMemberForm />
          </div>

          <div className="mt-7 border-t border-[#eceef2] pt-5">
            <h3 className="text-xs font-semibold text-[#454a56]">
              Recent invitations
            </h3>
            {(invitationsResult?.data ?? []).length === 0 ? (
              <p className="mt-3 text-xs text-[#858a97]">
                No invitations have been sent yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#f0f1f4]">
                {(invitationsResult?.data ?? []).map((invitation) => (
                  <li
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                    key={invitation.email}
                  >
                    <span className="text-xs font-medium text-[#454a56]">
                      {invitation.email}
                    </span>
                    <span className="text-[11px] text-[#858a97]">
                      {invitation.accepted_at ? "Accepted" : "Invitation pending"}
                      {" · "}
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                      }).format(new Date(invitation.invited_at))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
