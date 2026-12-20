import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SetInvitedPasswordForm } from "@/app/auth/auth-forms";
import { signOut } from "@/app/auth/actions";
import { ConfigurationNotice } from "@/components/configuration-notice";
import { getCrmContext } from "@/lib/crm/context";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Set your password" };
export const instant = false;

// Only invitation sessions with a pending initial password are shown the setup form.
export default async function SetPasswordPage() {
  await connection();
  if (!hasSupabaseConfig()) {
    return <ConfigurationNotice />;
  }

  const context = await getCrmContext();
  if (!context.ok && context.code === "unauthenticated") {
    redirect("/login");
  }

  const passwordStatus = context.ok
    ? await context.supabase.rpc("crm_can_set_invited_password")
    : null;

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
      <section className="relative w-full max-w-[460px] rounded-2xl border border-white/60 bg-white/95 p-6 shadow-[0_28px_100px_rgba(2,18,35,0.35)] backdrop-blur-xl sm:p-8">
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
          Set your password
        </h1>
        {context.ok &&
        passwordStatus &&
        !passwordStatus.error &&
        passwordStatus.data ? (
          <>
            <p className="mt-2 text-sm leading-6 text-[#7b808d]">
              Choose a password for your CRM account. You can change it later
              from Settings.
            </p>
            <div className="mt-6">
              <SetInvitedPasswordForm />
            </div>
          </>
        ) : context.ok && passwordStatus && !passwordStatus.error ? (
          <>
            <p
              aria-live="polite"
              className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900"
              role="status"
            >
              There is no pending password setup for this account. If you
              haven’t chosen a password yet, ask your administrator to resend
              the invitation link.
            </p>
            <Link
              className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9]"
              href="/dashboard"
            >
              Go to dashboard
            </Link>
          </>
        ) : context.ok ? (
          <>
            <p className="mt-3 text-sm leading-6 text-red-700">
              Your invitation status could not be verified. Refresh the page or
              ask an administrator for help.
            </p>
            <form action={signOut} className="mt-6">
              <button
                className="h-10 rounded-lg border border-[#e4e6ec] px-4 text-sm font-medium text-[#555b68] hover:bg-[#f7f8fa]"
                type="submit"
              >
                Sign out
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-red-700">
              {context.error}
            </p>
            <form action={signOut} className="mt-6">
              <button
                className="h-10 rounded-lg border border-[#e4e6ec] px-4 text-sm font-medium text-[#555b68] hover:bg-[#f7f8fa]"
                type="submit"
              >
                Sign out
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
