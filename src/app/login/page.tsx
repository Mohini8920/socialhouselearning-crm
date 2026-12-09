import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] text-sm text-[#757b89]">
          Loading sign-in...
        </main>
      }
    >
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginPageContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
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
  if (user) {
    redirect("/dashboard");
  }
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-[#e8eaf0] bg-white p-8 shadow-[0_12px_50px_rgba(27,31,53,0.07)] sm:p-10">
        <div className="flex size-12 items-center justify-center rounded-xl bg-[#4845d2] text-lg font-bold text-white">
          SH
        </div>
        <p className="mt-6 text-sm font-semibold tracking-wide text-[#4845d2]">
          SOCIAL HOUSE LEARNING
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#20232b]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#757b89]">
          Sign in with the Google account authorized for your SHL CRM workspace.
        </p>
        <LoginForm showGoogleError={error === "google"} />
        <p className="mt-6 text-center text-xs leading-5 text-[#8a8f9b]">
          Your organization administrator must provision your workspace access.
        </p>
      </section>
    </main>
  );
}
