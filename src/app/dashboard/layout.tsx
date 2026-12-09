import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppSidebar } from "@/components/app-sidebar";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { WorkspaceAccessNotice } from "@/components/workspace-access-notice";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import DashboardLoading from "./loading";

type DashboardLayoutProps = { children: ReactNode };

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  );
}

async function AuthenticatedDashboardLayout({
  children,
}: DashboardLayoutProps) {
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return <ConfigurationNotice />;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name,organization_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("Could not load CRM profile:", profileError.message);
    return <WorkspaceAccessNotice profileUnavailable />;
  }
  if (!profile?.organization_id) {
    return <WorkspaceAccessNotice />;
  }
  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("name")
    .eq("id", profile.organization_id)
    .maybeSingle();
  if (organizationError || !organization) {
    console.error("Could not load CRM organization:", organizationError?.message);
    return (
      <main className="mx-auto max-w-[900px] px-5 py-12 sm:px-8">
        <DashboardError />
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f7f8fa] max-md:flex-col">
      <AppSidebar
        email={user.email ?? ""}
        name={profile.full_name ?? null}
        organizationName={organization.name}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
