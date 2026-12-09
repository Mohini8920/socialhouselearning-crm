import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { AppSidebar } from "@/components/app-sidebar";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { DashboardError } from "@/components/dashboard/dashboard-error";
import { getCrmContext } from "@/lib/crm/context";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import DashboardLoading from "./loading";

type DashboardLayoutProps = { children: ReactNode };

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <CrmWorkspaceLayout>{children}</CrmWorkspaceLayout>
    </Suspense>
  );
}

async function CrmWorkspaceLayout({
  children,
}: DashboardLayoutProps) {
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  await connection();
  const context = await getCrmContext();
  if (!context.ok) {
    console.error("CRM workspace unavailable:", context.error);
    return (
      <main className="mx-auto max-w-[900px] px-5 py-12 sm:px-8">
        <DashboardError message={context.error} />
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f7f8fa] max-md:flex-col">
      <AppSidebar organizationName={context.organizationName} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
