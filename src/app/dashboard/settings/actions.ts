"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCrmContext } from "@/lib/crm/context";
import { crmCurrencyCodes } from "@/lib/crm/currency";

export type SettingsActionState = {
  error?: string;
  success?: string;
};

const currencySchema = z.union([z.enum(crmCurrencyCodes), z.literal("")]);

export async function saveOrganizationSettings(
  _previousState: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const parsed = currencySchema.safeParse(formData.get("currency_code"));
  if (!parsed.success) {
    return { error: "Select a supported reporting currency." };
  }

  const context = await getCrmContext();
  if (!context.ok) {
    return { error: context.error };
  }

  const { error } = await context.supabase.rpc("crm_set_public_currency", {
    currency_code: parsed.data || null,
  });
  if (error) {
    console.error("Could not save CRM reporting currency:", error.message);
    return { error: "Reporting currency was not saved. Check the CRM public-access migration." };
  }

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/reports");
  return { success: "Reporting currency saved." };
}
