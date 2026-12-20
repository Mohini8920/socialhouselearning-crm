import { readCurrencyCode } from "@/lib/crm/currency";
import { createClient } from "@/lib/supabase/server";

// Resolve the signed-in user's workspace; callers must not use anonymous org discovery.
export async function getCrmContext() {
  const supabase = await createClient();
  if (!supabase) {
    return {
      ok: false as const,
      code: "configuration" as const,
      error: "Supabase is not configured. Set the required environment variables.",
    };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    if (authError) {
      console.error("Could not verify CRM session:", authError.message);
    }
    return {
      ok: false as const,
      code: "unauthenticated" as const,
      error: "Sign in to access the CRM.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id,role")
    .eq("id", authData.user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      "Could not load CRM membership:",
      profileError.message,
    );
    return {
      ok: false as const,
      code: "database" as const,
      error: "CRM membership could not be verified. Check the authentication migration.",
    };
  }

  if (!profile?.organization_id) {
    return {
      ok: false as const,
      code: "forbidden" as const,
      error: "Your account has not been granted CRM access. Ask an administrator to invite your email address.",
    };
  }

  const { data: organization, error: organizationError } = await supabase
    .from("organizations")
    .select("id,name,settings")
    .eq("id", profile.organization_id)
    .maybeSingle();

  if (organizationError || !organization) {
    console.error(
      "Could not load CRM organization:",
      organizationError?.message ?? "No organization matched the user profile.",
    );
    return {
      ok: false as const,
      code: "database" as const,
      error: "CRM workspace could not be loaded. Check the authentication migration and organization membership.",
    };
  }

  return {
    ok: true as const,
    supabase,
    organizationId: organization.id,
    organizationName: organization.name,
    currencyCode: readCurrencyCode(organization.settings),
    userId: authData.user.id,
    userEmail: authData.user.email ?? "",
    role: profile.role,
  };
}

export type CrmContext = Awaited<ReturnType<typeof getCrmContext>>;
