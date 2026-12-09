import { Building2, ShieldAlert } from "lucide-react";

export function WorkspaceAccessNotice({
  profileUnavailable = false,
}: {
  profileUnavailable?: boolean;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-5 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-[#e8eaf0] bg-white p-8 shadow-[0_12px_50px_rgba(27,31,53,0.07)] sm:p-10">
        <div className="mb-7 flex size-12 items-center justify-center rounded-xl bg-[#fff4e5] text-[#b36a12]">
          {profileUnavailable ? (
            <ShieldAlert size={23} strokeWidth={1.8} />
          ) : (
            <Building2 size={23} strokeWidth={1.8} />
          )}
        </div>
        <p className="text-sm font-semibold tracking-wide text-[#4845d2]">
          SOCIAL HOUSE LEARNING
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#20232b]">
          {profileUnavailable
            ? "CRM profile unavailable"
            : "Organization access required"}
        </h1>
        <p className="mt-3 leading-7 text-[#757b89]">
          {profileUnavailable
            ? "Your CRM profile could not be loaded. Ask an administrator to verify the Supabase profile and row-level security configuration."
            : "Your account is authenticated but is not assigned to a CRM organization yet. Ask an administrator to provision your organization membership before accessing CRM records."}
        </p>
      </section>
    </main>
  );
}
