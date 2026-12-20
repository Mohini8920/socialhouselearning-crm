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
  const supabase = await createClient();
  if ((!code && !(tokenHash && tokenType)) || !supabase) {
    return NextResponse.redirect(
      new URL(`${basePath}/login?invite=invalid`, request.url),
    );
  }

  const verification =
    tokenHash && tokenType
      ? await supabase.auth.verifyOtp({
          type: tokenType,
          token_hash: tokenHash,
        })
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : null;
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
