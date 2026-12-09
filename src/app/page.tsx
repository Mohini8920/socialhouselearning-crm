import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] text-sm text-[#757b89]">
          Loading SHL CRM...
        </main>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  const supabase = await createClient();
  if (!supabase) {
    return <ConfigurationNotice />;
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(user ? "/dashboard" : "/login");
}
