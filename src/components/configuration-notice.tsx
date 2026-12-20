import { Database, ExternalLink, ShieldCheck } from "lucide-react";

export function ConfigurationNotice() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-5 py-12">
      <section className="w-full max-w-xl rounded-2xl border border-[#e8eaf0] bg-white p-8 shadow-[0_12px_50px_rgba(27,31,53,0.07)] sm:p-10">
        <div className="mb-7 flex size-12 items-center justify-center rounded-xl bg-[#eeedff] text-[#4845d2]">
          <Database size={23} strokeWidth={1.8} />
        </div>
        <p className="text-sm font-semibold tracking-wide text-[#4845d2]">
          SOCIAL HOUSE LEARNING
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#20232b]">
          Connect your CRM database
        </h1>
        <p className="mt-3 leading-7 text-[#757b89]">
          SHL CRM needs a Supabase project before it can load or save customer
          data. No sample records or placeholder statistics are shown.
        </p>
        <div className="mt-7 rounded-xl border border-[#e8eaf0] bg-[#fafbfc] p-5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 shrink-0 text-[#4845d2]" size={19} />
            <div>
              <p className="font-medium text-[#282c36]">Required configuration</p>
              <ol className="mt-3 list-inside list-decimal space-y-2 text-sm text-[#757b89]">
                <li>Copy .env.example to .env.local.</li>
                <li>
                  Set NEXT_PUBLIC_SUPABASE_URL and
                  NEXT_PUBLIC_SUPABASE_ANON_KEY.
                </li>
                <li>
                  Set SUPABASE_SERVICE_ROLE_KEY on the server to send member
                  invitations.
                </li>
                <li>
                  Set RESEND_API_KEY and RESEND_FROM_EMAIL on the server to
                  deliver invitation emails.
                </li>
                <li>
                  Apply the CRM schema, membership, public access, and
                  authentication migrations.
                </li>
              </ol>
            </div>
          </div>
        </div>
        <a
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#4845d2] hover:text-[#3734b3]"
          href="https://supabase.com/dashboard"
          target="_blank"
          rel="noreferrer"
        >
          Open Supabase dashboard <ExternalLink size={15} />
        </a>
      </section>
    </main>
  );
}
