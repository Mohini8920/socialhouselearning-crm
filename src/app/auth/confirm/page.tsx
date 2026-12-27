import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { confirmInvitation } from "@/app/auth/actions";

export const metadata: Metadata = {
  title: "Confirm your invitation",
  robots: { index: false, follow: false },
};
export const instant = false;

type ConfirmationPageProps = {
  searchParams: Promise<{
    token_hash?: string | string[];
    type?: string | string[];
    next?: string | string[];
  }>;
};

export default async function InvitationConfirmationPage({
  searchParams,
}: ConfirmationPageProps) {
  await connection();
  const params = await searchParams;
  const tokenHash =
    typeof params.token_hash === "string" ? params.token_hash : "";
  const type =
    params.type === "invite" || params.type === "magiclink"
      ? params.type
      : "";
  const next = params.next === "/set-password" ? "/set-password" : "/dashboard";
  const validLink = Boolean(tokenHash && type);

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
          Confirm your invitation
        </h1>
        {validLink ? (
          <>
            <p className="mt-2 text-sm leading-6 text-[#7b808d]">
              Select the button below to verify your email and continue to your
              CRM account. This extra step helps prevent email security
              scanners from using your one-time link before you do.
            </p>
            <form action={confirmInvitation} className="mt-6">
              <input name="token_hash" type="hidden" value={tokenHash} />
              <input name="type" type="hidden" value={type} />
              <input name="next" type="hidden" value={next} />
              <button
                className="h-11 w-full rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9]"
                type="submit"
              >
                Verify email and continue
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-900">
              This invitation link is invalid or incomplete. Ask your
              administrator to send a new one.
            </p>
            <Link
              className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#4845d2] px-4 text-sm font-semibold text-white transition hover:bg-[#3936b9]"
              href="/login"
            >
              Go to sign in
            </Link>
          </>
        )}
      </section>
    </main>
  );
}
