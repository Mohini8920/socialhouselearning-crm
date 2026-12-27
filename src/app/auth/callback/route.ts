import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Complete either Supabase's PKCE callback or its invite token-hash verification.
export async function GET(request: NextRequest) {
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const emailType = request.nextUrl.searchParams.get("type");
  const tokenType =
    emailType === "invite" || emailType === "magiclink" ? emailType : null;

  // Email security scanners follow GET links. Keep one-time invite tokens unused
  // until the recipient explicitly confirms them on the interstitial page.
  if (tokenHash && tokenType) {
    const confirmationUrl = new URL(`${basePath}/auth/confirm`, request.url);
    confirmationUrl.searchParams.set("token_hash", tokenHash);
    confirmationUrl.searchParams.set("type", tokenType);
    confirmationUrl.searchParams.set(
      "next",
      request.nextUrl.searchParams.get("next") === "/set-password"
        ? "/set-password"
        : "/dashboard",
    );
    return NextResponse.redirect(confirmationUrl);
  }

  const supabase = await createClient();
  if (!code || !supabase) {
    return NextResponse.redirect(
      new URL(`${basePath}/login?invite=invalid`, request.url),
    );
  }

  const verification = await supabase.auth.exchangeCodeForSession(code);
  if (!verification) {
    return NextResponse.redirect(
      new URL(`${basePath}/login?invite=invalid`, request.url),
    );
  }
  if (verification.error) {
    console.error("Could not verify CRM invitation link:", verification.error.message);
    return NextResponse.redirect(
      new URL(`${basePath}/login?invite=invalid`, request.url),
    );
  }

  const nextPath =
    request.nextUrl.searchParams.get("next") === "/set-password"
      ? `${basePath}/set-password`
      : `${basePath}/dashboard`;
  return NextResponse.redirect(new URL(nextPath, request.url));
}
