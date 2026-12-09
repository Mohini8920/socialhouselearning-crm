"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  crmModules,
  getModulePath,
  type ModuleKey,
} from "@/lib/crm/modules";
import { createClient } from "@/lib/supabase/server";

export type CrmActionState = {
  error?: string;
  success?: string;
};

function isModuleKey(value: string): value is ModuleKey {
  return Object.hasOwn(crmModules, value);
}

function getValidationSchema(moduleKey: ModuleKey) {
  const definition = crmModules[moduleKey];
  const shape: Record<string, z.ZodType> = {};

  for (const field of definition.fields) {
    let validator: z.ZodType;

    if (field.type === "number") {
      validator = z
        .string()
        .trim()
        .min(1, `${field.label} is required.`)
        .regex(/^\d+(\.\d{1,2})?$/, `${field.label} must be a non-negative number with up to two decimals.`)
        .transform(Number);
    } else if (field.type === "relation") {
      validator = z
        .union([z.string().uuid(), z.literal("")])
        .transform((value) => value || null);
    } else if (field.type === "email") {
      validator = z
        .union([z.string().trim().email(), z.literal("")])
        .transform((value) => value || null);
    } else if (field.type === "select" && field.options) {
      const allowedValues = field.options.map((option) => option.value);
      validator = z.string().refine(
        (value) => allowedValues.includes(value),
        `${field.label} is not valid.`,
      );
    } else if (field.required) {
      validator = z.string().trim().min(1, `${field.label} is required.`);
    } else {
      validator = z.string().trim().transform((value) => value || null);
    }

    shape[field.key] = validator;
  }

  return z.object(shape);
}

function readFormValues(moduleKey: ModuleKey, formData: FormData) {
  const values: Record<string, string> = {};
  for (const field of crmModules[moduleKey].fields) {
    const formValue = formData.get(field.key);
    values[field.key] = typeof formValue === "string" ? formValue : "";
  }
  return values;
}

async function getWorkspaceContext() {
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

  return { supabase, user, organizationId: profile.organization_id } as const;
}

export async function createCrmRecord(
  moduleKeyValue: string,
  _previousState: CrmActionState,
  formData: FormData,
): Promise<CrmActionState> {
  if (!isModuleKey(moduleKeyValue)) {
    return { error: "This CRM module is not supported." };
  }

  const moduleKey = moduleKeyValue;
  const parsed = getValidationSchema(moduleKey).safeParse(
    readFormValues(moduleKey, formData),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form fields." };
  }
  if (moduleKey === "leads" && parsed.data.status === "converted") {
    return { error: "Use the lead conversion action to convert a lead." };
  }

  const context = await getWorkspaceContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const recordValues = { ...parsed.data };
  if (moduleKey === "activities" && recordValues.occurred_at === null) {
    delete recordValues.occurred_at;
  }
  const data = {
    ...recordValues,
    organization_id: context.organizationId,
  };
  const { error } =
    moduleKey === "activities"
      ? await context.supabase
          .from("activities")
          .insert({ ...data, actor_id: context.user.id })
      : await context.supabase
          .from(moduleKey)
          .insert({ ...data, created_by: context.user.id });

  if (error) {
    console.error(`Failed to create CRM ${moduleKey} record:`, error.message);
    return { error: "The record could not be saved. Check its values and access permissions." };
  }

  revalidatePath(`/dashboard/${getModulePath(moduleKey)}`);
  revalidatePath("/dashboard");
  return { success: `${crmModules[moduleKey].singular} created.` };
}

export async function updateCrmRecord(
  moduleKeyValue: string,
  recordId: string,
  _previousState: CrmActionState,
  formData: FormData,
): Promise<CrmActionState> {
  if (!isModuleKey(moduleKeyValue) || !z.string().uuid().safeParse(recordId).success) {
    return { error: "This CRM record could not be identified." };
  }

  const moduleKey = moduleKeyValue;
  const parsed = getValidationSchema(moduleKey).safeParse(
    readFormValues(moduleKey, formData),
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form fields." };
  }

  const context = await getWorkspaceContext();
  if ("error" in context) {
    return { error: context.error };
  }

  if (moduleKey === "leads") {
    const { data: currentLead, error: leadError } = await context.supabase
      .from("leads")
      .select("status")
      .eq("id", recordId)
      .maybeSingle();
    if (leadError || !currentLead) {
      return { error: "This lead could not be loaded. Refresh and try again." };
    }
    if (
      parsed.data.status === "converted" &&
      currentLead.status !== "converted"
    ) {
      return { error: "Use the lead conversion action to convert a lead." };
    }
    if (
      currentLead.status === "converted" &&
      parsed.data.status !== "converted"
    ) {
      return { error: "A converted lead cannot be changed back to another status." };
    }
  }

  const recordValues = { ...parsed.data };
  if (moduleKey === "activities" && recordValues.occurred_at === null) {
    delete recordValues.occurred_at;
  }
  const { data, error } = await context.supabase
    .from(moduleKey)
    .update(recordValues)
    .eq("id", recordId)
    .select("id");

  if (error || data?.length !== 1) {
    if (error) {
      console.error(`Failed to update CRM ${moduleKey} record:`, error.message);
    }
    return { error: "The record could not be updated. Check access and try again." };
  }

  revalidatePath(`/dashboard/${getModulePath(moduleKey)}`);
  revalidatePath("/dashboard");
  return { success: `${crmModules[moduleKey].singular} updated.` };
}

export async function deleteCrmRecord(
  moduleKeyValue: string,
  _previousState: CrmActionState,
  formData: FormData,
): Promise<CrmActionState> {
  const recordId = formData.get("id");
  if (
    !isModuleKey(moduleKeyValue) ||
    typeof recordId !== "string" ||
    !z.string().uuid().safeParse(recordId).success
  ) {
    return { error: "This CRM record could not be identified." };
  }

  const moduleKey = moduleKeyValue;
  const context = await getWorkspaceContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const { data, error } = await context.supabase
    .from(moduleKey)
    .delete()
    .eq("id", recordId)
    .select("id");

  if (error || data?.length !== 1) {
    if (error) {
      console.error(`Failed to delete CRM ${moduleKey} record:`, error.message);
    }
    return {
      error: "The record could not be deleted. You may not have permission to delete it.",
    };
  }

  revalidatePath(`/dashboard/${getModulePath(moduleKey)}`);
  revalidatePath("/dashboard");
  return { success: `${crmModules[moduleKey].singular} deleted.` };
}

export async function convertLead(
  leadId: string,
  _previousState: CrmActionState,
  formData: FormData,
): Promise<CrmActionState> {
  if (!z.string().uuid().safeParse(leadId).success) {
    return { error: "This lead could not be identified." };
  }

  const createDeal = formData.get("create_deal") === "on";
  const dealValueText = formData.get("deal_value");
  const parsedValue = z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Deal value must be a non-negative number.")
    .safeParse(typeof dealValueText === "string" ? dealValueText : "");
  if (createDeal && !parsedValue.success) {
    return { error: parsedValue.error.issues[0]?.message ?? "Enter a valid deal value." };
  }

  const context = await getWorkspaceContext();
  if ("error" in context) {
    return { error: context.error };
  }

  const { error } = await context.supabase.rpc("convert_crm_lead", {
    target_lead_id: leadId,
    create_deal: createDeal,
    deal_value: createDeal ? Number(parsedValue.data) : 0,
  });

  if (error) {
    console.error("Failed to convert CRM lead:", error.message);
    return {
      error: error.message.includes("already been converted")
        ? "This lead has already been converted."
        : "The lead could not be converted. Check access and try again.",
    };
  }

  revalidatePath("/dashboard/leads");
  revalidatePath("/dashboard/contacts");
  revalidatePath("/dashboard/companies");
  revalidatePath("/dashboard/deals");
  revalidatePath("/dashboard/activities");
  revalidatePath("/dashboard");
  return {
    success: createDeal
      ? "Lead converted to a contact, company (when provided), and deal."
      : "Lead converted to a contact and company (when provided).",
  };
}
