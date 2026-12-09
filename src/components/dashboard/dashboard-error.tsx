import { AlertCircle } from "lucide-react";

export function DashboardError({ message }: { message?: string } = {}) {
  return (
    <section
      className="rounded-xl border border-red-200 bg-red-50 p-5"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={19} />
        <div>
          <h2 className="text-sm font-semibold text-red-900">
            Dashboard data could not be loaded
          </h2>
          <p className="mt-1 text-sm leading-6 text-red-800">
            {message ??
              "Check the Supabase connection, confirm the CRM schema and public-access migrations are applied, and try refreshing this page. No statistics are shown until the database can be read."}
          </p>
        </div>
      </div>
    </section>
  );
}
