"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { crmCurrencyCodes } from "@/lib/crm/currency";
import { crmDateFormats } from "@/lib/crm/preferences";
import { createClient } from "@/lib/supabase/server";

export type SettingsActionState = {
  error?: string;
  success?: string;
};

const organizationSchema = z.object({
  name: z.string().trim().min(1).max(160),
  currency_code: z.union([z.enum(crmCurrencyCodes), z.literal("")]),
});

const profileSchema = z.object({
  full_name: z.string().trim().max(160),
  date_format: z.enum(crmDateFormats),
});

const roleSchema = z.object({
  profile_id: z.string().uuid(),
  role: z.enum(["admin", "manager", "member"]),
});

const memberEmailSchema = z.object({
  email: z.string().trim().email().max(254),
});

async function getSettingsContext() {
  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase is not configured." } as const;
  }
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { error: "Your session has expired. Sign in again." } as const;
  }
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError || !profile?.organization_id) {
    return { error: "Your account is not assigned to a CRM organization." } as const;
  }
  return {
    supabase,
    user,
    organizationId: profile.organization_id,
  } as const;
}

export async function saveOrganizationSettings(
  _previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const parsed = organizationSchema.safeParse({
    name: formData.get("name"),
    currency_code: formData.get("currency_code"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check organization settings." };
  }
  const context = await getSettingsContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const { data: organization, error: readError } = await context.supabase
    .from("organizations")
    .select("settings")
    .eq("id", context.organizationId)
    .maybeSingle();
  if (readError || !organization) {
    console.error("Could not read organization settings:", readError?.message);
    return { error: "Organization settings could not be loaded." };
  }

  const existingSettings =
    organization.settings &&
    typeof organization.settings === "object" &&
    !Array.isArray(organization.settings)
      ? organization.settings
      : {};
  const settings = {
    ...existingSettings,
    currency_code: parsed.data.currency_code || null,
  };
  const { data, error } = await context.supabase
    .from("organizations")
    .update({ name: parsed.data.name, settings })
    .eq("id", context.organizationId)
    .select("id");

  if (error || data?.length !== 1) {
    if (error) console.error("Could not save organization settings:", error.message);
    return {
      error: "Organization settings were not saved. Admin or manager access is required.",
    };
  }
  revalidatePath("/dashboard/settings");
  return { success: "Organization settings saved." };
}

export async function saveProfileSettings(
  _previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const parsed = profileSchema.safeParse({
    full_name: formData.get("full_name"),
    date_format: formData.get("date_format"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your profile settings." };
  }
  const context = await getSettingsContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const { data: profile, error: readError } = await context.supabase
    .from("profiles")
    .select("preferences")
    .eq("id", context.user.id)
    .maybeSingle();
  if (readError || !profile) {
    console.error("Could not read profile preferences:", readError?.message);
    return { error: "Profile settings could not be loaded." };
  }
  const existingPreferences =
    profile.preferences &&
    typeof profile.preferences === "object" &&
    !Array.isArray(profile.preferences)
      ? profile.preferences
      : {};
  const { data, error } = await context.supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name || null,
      preferences: {
        ...existingPreferences,
        date_format: parsed.data.date_format,
      },
    })
    .eq("id", context.user.id)
    .select("id");

  if (error || data?.length !== 1) {
    if (error) console.error("Could not save profile settings:", error.message);
    return { error: "Profile settings were not saved. Try again." };
  }
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  return { success: "Profile settings saved." };
}

export async function assignMemberRole(
  _previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const parsed = roleSchema.safeParse({
    profile_id: formData.get("profile_id"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the role selection." };
  }
  const context = await getSettingsContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const { error } = await context.supabase.rpc("assign_crm_member_role", {
    target_profile_id: parsed.data.profile_id,
    new_role: parsed.data.role,
  });
  if (error) {
    console.error("Could not update CRM member role:", error.message);
    return {
      error: "Member role was not changed. Only organization admins can manage roles.",
    };
  }
  revalidatePath("/dashboard/settings");
  return { success: "Member role updated." };
}

export async function addCrmMember(
  _previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const parsed = memberEmailSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { error: "Enter a valid Google account email." };
  }
  const context = await getSettingsContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const { error } = await context.supabase.rpc("add_crm_member_by_email", {
    target_email: parsed.data.email,
  });
  if (error) {
    console.error("Could not add CRM member:", error.message);
    if (error.message.includes("CRM account not found")) {
      return {
        error: "Ask them to sign in with Google once, then add the same email here.",
      };
    }
    if (error.message.includes("another organization")) {
      return {
        error: "This account already belongs to another CRM organization.",
      };
    }
    if (error.message.includes("Only organization admins")) {
      return { error: "Only organization admins can add CRM members." };
    }
    return { error: "Member was not added. Check your access and try again." };
  }

  revalidatePath("/dashboard/settings");
  return { success: "Member added with the Member role." };
}
