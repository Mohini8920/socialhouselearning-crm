"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = {
  error?: string;
};

export async function signInWithGoogle(
  _previousState: LoginState,
  _formData: FormData,
): Promise<LoginState> {
  void _previousState;
  void _formData;

  const supabase = await createClient();
  if (!supabase) {
    return { error: "Supabase is not configured. Contact your administrator." };
  }

  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (!origin) {
    return { error: "Could not determine the sign-in callback address." };
  }

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return { error: "Could not determine the sign-in callback address." };
  }
  if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") {
    return { error: "Could not determine the sign-in callback address." };
  }

  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
  const redirectTo = new URL(
    `${basePath}/auth/callback`,
    originUrl.origin,
  ).toString();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  if (error || !data.url) {
    console.error("Could not start Google sign-in:", error?.message);
    return {
      error: "Google sign-in could not be started. Contact your administrator.",
    };
  }

  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(`Could not sign out: ${error.message}`);
  }

  redirect("/login");
}
