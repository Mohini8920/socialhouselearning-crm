"use client";

import { AlertCircle } from "lucide-react";

export default function DashboardRouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-[900px] px-5 py-12 sm:px-8">
      <section
        className="rounded-xl border border-red-200 bg-red-50 p-6"
        role="alert"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 shrink-0 text-red-600" size={19} />
          <div>
            <h1 className="text-sm font-semibold text-red-900">
              This CRM page could not be loaded
            </h1>
            <p className="mt-1 text-sm leading-6 text-red-800">
              Refresh the page to retry. If the problem continues, check the
              Supabase connection and application logs.
            </p>
            <button
              className="mt-4 h-9 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-800 hover:bg-red-100"
              onClick={reset}
              type="button"
            >
              Try again
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
