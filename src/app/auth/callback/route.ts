import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAppRedirectUrl } from "@/lib/supabase/redirect-url";

function loginRedirect(request: NextRequest, error: string) {
  const url = getAppRedirectUrl(request, "/login");
  url.searchParams.set("error", error);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return loginRedirect(request, "google");
  }

  const supabase = await createClient();
  if (!supabase) {
    return loginRedirect(request, "google");
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("Could not exchange Google sign-in code:", error.message);
    return loginRedirect(request, "google");
  }

  return NextResponse.redirect(getAppRedirectUrl(request, "/dashboard"));
}
