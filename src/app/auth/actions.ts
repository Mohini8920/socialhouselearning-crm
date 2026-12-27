"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCrmContext } from "@/lib/crm/context";
import {
  hasResendConfiguration,
  sendCrmInvitationEmail,
} from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type AuthActionState = {
  error?: string;
  success?: string;
};

const emailSchema = z.string().trim().email().toLowerCase();
const passwordSchema = z.string().min(8, "Use a password with at least 8 characters.");

function getInvitationCallbackUrl(
  tokenHash: string,
  type: "invite" | "magiclink",
) {
  const appOrigin = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
  const callbackUrl = new URL(`${basePath}/auth/callback`, appOrigin);
  callbackUrl.searchParams.set("token_hash", tokenHash);
  callbackUrl.searchParams.set("type", type);
  callbackUrl.searchParams.set("next", "/set-password");
  return callbackUrl.toString();
}

export async function confirmInvitation(formData: FormData): Promise<void> {
  const tokenHash = z.string().trim().min(1).max(512).safeParse(
    formData.get("token_hash"),
  );
  const type = z.enum(["invite", "magiclink"]).safeParse(formData.get("type"));
  const next = z.enum(["/set-password", "/dashboard"]).safeParse(
    formData.get("next"),
  );
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

  if (!tokenHash.success || !type.success || !next.success) {
    redirect(`${basePath}/login?invite=invalid`);
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect(`${basePath}/login?invite=invalid`);
  }

  const { error } = await supabase.auth.verifyOtp({
    type: type.data,
    token_hash: tokenHash.data,
  });
  if (error) {
    console.error("Could not verify CRM invitation link:", error.message);
    redirect(`${basePath}/login?invite=invalid`);
  }

  redirect(`${basePath}${next.data}`);
}

async function deliverInvitationLink(
  adminClient: NonNullable<ReturnType<typeof createAdminClient>>,
  email: string,
  type: "invite" | "magiclink",
) {
  const { data, error } = await adminClient.auth.admin.generateLink({
    type,
    email,
  });
  if (error) {
    console.error("Could not generate CRM member email link:", error.message);
    return false;
  }

  const delivery = await sendCrmInvitationEmail(
    email,
    getInvitationCallbackUrl(data.properties.hashed_token, type),
  );
  return delivery.ok;
}

// Sign in with email/password, then reject authenticated accounts without CRM membership.
export async function signIn(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = emailSchema.safeParse(formData.get("email"));
  const password = z.string().min(1).safeParse(formData.get("password"));
  if (!email.success || !password.success) {
    return { error: "Enter a valid email address and password." };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase is not configured." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: email.data,
    password: password.data,
  });
  if (error) {
    return { error: "Email or password is incorrect, or this account has no CRM access." };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    if (authError) {
      console.error("Could not verify CRM sign-in:", authError.message);
    }
    await supabase.auth.signOut();
    return { error: "Your CRM access could not be verified. Please try again." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError || !profile?.organization_id) {
    if (profileError) {
      console.error("Could not verify CRM sign-in membership:", profileError.message);
    }
    await supabase.auth.signOut();
    return {
      error: "This account has not been granted CRM access. Ask an administrator to invite your email address.",
    };
  }

  redirect("/dashboard");
}

// End the Supabase session before returning the user to the public login page.
export async function signOut() {
  const supabase = await createClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Could not sign out CRM user:", error.message);
    }
  }
  redirect("/login");
}

// Only an accepted invitation with no recorded password can use this first-password action.
export async function setInvitedPassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = passwordSchema.safeParse(formData.get("password"));
  const confirmation = z.string().safeParse(formData.get("confirm_password"));
  if (!password.success) {
    return { error: password.error.issues[0]?.message ?? "Enter a valid password." };
  }
  if (!confirmation.success || password.data !== confirmation.data) {
    return { error: "The passwords do not match." };
  }

  const context = await getCrmContext();
  if (!context.ok) {
    return { error: "Your invitation could not be verified. Ask an administrator to invite you again." };
  }

  const { data: canSetPassword, error: inviteError } =
    await context.supabase.rpc("crm_can_set_invited_password");
  if (inviteError || !canSetPassword) {
    if (inviteError) {
      console.error("Could not verify CRM invitation password setup:", inviteError.message);
    }
    return { error: "This account does not have a pending invitation password setup." };
  }

  const { error } = await context.supabase.auth.updateUser({
    password: password.data,
  });
  if (error) {
    console.error("Could not set invited CRM user's password:", error.message);
    return { error: "Your password could not be set. Reopen the invitation link and try again." };
  }

  const { data: stillNeedsPassword, error: statusError } =
    await context.supabase.rpc("crm_can_set_invited_password");
  if (statusError || stillNeedsPassword) {
    console.error(
      "CRM invitation password setup was not recorded:",
      statusError?.message ?? "The invitation remains pending.",
    );
    return {
      error: "Your password was saved, but invitation setup could not be confirmed. Contact your administrator.",
    };
  }

  redirect("/dashboard");
}

// Verify the current password before changing it on the signed-in Supabase account.
export async function changePassword(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const currentPassword = z.string().min(1).safeParse(formData.get("current_password"));
  const password = passwordSchema.safeParse(formData.get("password"));
  const confirmation = z.string().safeParse(formData.get("confirm_password"));
  if (!currentPassword.success) {
    return { error: "Enter your current password." };
  }
  if (!password.success) {
    return { error: password.error.issues[0]?.message ?? "Enter a valid password." };
  }
  if (!confirmation.success || password.data !== confirmation.data) {
    return { error: "The new passwords do not match." };
  }

  const context = await getCrmContext();
  if (!context.ok) {
    return { error: context.error };
  }
  if (!context.userEmail) {
    return { error: "Your account email could not be verified." };
  }

  const { error: verificationError } =
    await context.supabase.auth.signInWithPassword({
      email: context.userEmail,
      password: currentPassword.data,
    });
  if (verificationError) {
    return { error: "Your current password is incorrect." };
  }

  const { error } = await context.supabase.auth.updateUser({
    password: password.data,
  });
  if (error) {
    console.error("Could not update CRM user password:", error.message);
    return { error: "Your password could not be changed. Please try again." };
  }

  return { success: "Password changed successfully." };
}

// Grant an existing account access or email a generated Supabase link through Resend.
export async function inviteCrmMember(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsedEmail = emailSchema.safeParse(formData.get("email"));
  if (!parsedEmail.success) {
    return { error: "Enter a valid email address." };
  }

  const context = await getCrmContext();
  if (!context.ok) {
    return { error: context.error };
  }
  if (context.role !== "admin") {
    return { error: "Only CRM administrators can invite members." };
  }

  const existingAccount = await context.supabase.rpc(
    "add_crm_member_by_email",
    { target_email: parsedEmail.data },
  );
  if (!existingAccount.error) {
    const { data: pendingInvitation, error: invitationStatusError } =
      await context.supabase
        .from("crm_invitations")
        .select("password_set_at")
        .eq("organization_id", context.organizationId)
        .eq("email", parsedEmail.data)
        .maybeSingle();
    if (invitationStatusError) {
      console.error(
        "Could not check CRM invitation status:",
        invitationStatusError.message,
      );
      return { error: "The invitation status could not be checked. Try again." };
    }

    if (pendingInvitation && !pendingInvitation.password_set_at) {
      const adminClient = createAdminClient();
      if (!adminClient) {
        return {
          error: "Invitation delivery is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the server environment.",
        };
      }
      if (!hasResendConfiguration()) {
        return {
          error: "Invitation email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to the server environment.",
        };
      }
      const sent = await deliverInvitationLink(
        adminClient,
        parsedEmail.data,
        "magiclink",
      );
      if (!sent) {
        return {
          error: "The invitation email could not be sent. Check the Resend API key, verified sender address, and Resend logs.",
        };
      }
      revalidatePath("/dashboard/settings");
      return { success: `A password setup link was sent to ${parsedEmail.data}.` };
    }

    revalidatePath("/dashboard/settings");
    return { success: "The existing account now has CRM access." };
  }
  if (existingAccount.error.message !== "CRM account not found") {
    console.error("Could not grant CRM member access:", existingAccount.error.message);
    return { error: "CRM access could not be granted to this account." };
  }

  const adminClient = createAdminClient();
  if (!adminClient) {
    return {
      error: "Invitation delivery is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the server environment.",
    };
  }
  if (!hasResendConfiguration()) {
    return {
      error: "Invitation email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to the server environment.",
    };
  }

  const { error: invitationError } = await context.supabase.rpc(
    "crm_create_invitation",
    { target_email: parsedEmail.data },
  );
  if (invitationError) {
    console.error("Could not create CRM invitation:", invitationError.message);
    return { error: "The CRM invitation could not be prepared." };
  }

  const sent = await deliverInvitationLink(
    adminClient,
    parsedEmail.data,
    "invite",
  );
  if (!sent) {
    return {
      error: "The invitation email could not be sent. Check the Resend API key, verified sender address, and Resend logs.",
    };
  }

  revalidatePath("/dashboard/settings");
  return { success: `An invitation was sent to ${parsedEmail.data}.` };
}
