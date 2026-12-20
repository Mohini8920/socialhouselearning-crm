import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/app/auth/auth-forms";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { getCrmContext } from "@/lib/crm/context";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Sign in" };
export const instant = false;

// Keep this page public, but redirect users who already have CRM membership.
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  await connection();
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  const { invite } = await searchParams;
  const context = await getCrmContext();
  if (context.ok) {
    redirect("/dashboard");
  }

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#082f49] via-[#0f766e] to-[#123b72] px-5 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-40 size-[28rem] rounded-full bg-sky-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-44 -right-32 size-[32rem] rounded-full bg-emerald-300/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[12%] top-[8%] size-[20rem] rounded-full bg-blue-400/20 blur-3xl"
      />
      <section className="relative z-10 w-full max-w-[420px] rounded-2xl border border-white/60 bg-white/95 p-6 shadow-[0_28px_100px_rgba(2,18,35,0.35)] backdrop-blur-xl sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-blue-600 to-emerald-500 text-sm font-bold text-white shadow-md shadow-teal-900/20">
            SH
          </span>
          <div>
            <p className="text-sm font-semibold text-[#252833]">
              Social House Learning
            </p>
            <p className="mt-0.5 text-xs text-[#858a97]">CRM workspace</p>
          </div>
        </div>
        <h1 className="mt-8 text-2xl font-semibold tracking-[-0.04em] text-[#252833]">
          Sign in
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#7b808d]">
          Use the email address and password associated with your CRM account.
          Access is available by administrator invitation only.
        </p>
        {!context.ok && context.code === "forbidden" && (
          <p
            aria-live="polite"
            className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900"
            role="status"
          >
            This account does not have CRM access. Ask an administrator to invite
            your email address.
          </p>
        )}
        {invite === "invalid" && (
          <p
            aria-live="polite"
            className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900"
            role="status"
          >
            This invitation link is invalid or expired. Ask an administrator to
            send a new one.
          </p>
        )}
        <div className="mt-6">
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
