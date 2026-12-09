import { readCurrencyCode } from "@/lib/crm/currency";
import { createClient } from "@/lib/supabase/server";

export async function getCrmContext() {
  const supabase = await createClient();
  if (!supabase) {
    return {
      ok: false as const,
      error: "Supabase is not configured. Set the required environment variables.",
    };
  }

  const [organizationResult, currencyResult] = await Promise.all([
    supabase.rpc("crm_public_organization_id"),
    supabase.rpc("crm_public_currency_code"),
  ]);
  if (organizationResult.error || currencyResult.error) {
    console.error(
      "Could not resolve public CRM workspace:",
      organizationResult.error?.message ?? currencyResult.error?.message,
    );
    return {
      ok: false as const,
      error: "CRM database setup is incomplete. Apply the public CRM migration and ensure exactly one Social House Learning organization exists.",
    };
  }
  if (typeof organizationResult.data !== "string") {
    return {
      ok: false as const,
      error: "The public CRM organization could not be resolved.",
    };
  }

  return {
    ok: true as const,
    supabase,
    organizationId: organizationResult.data,
    organizationName: "Social House Learning",
    currencyCode: readCurrencyCode({ currency_code: currencyResult.data }),
  };
}

export type CrmContext = Awaited<ReturnType<typeof getCrmContext>>;
