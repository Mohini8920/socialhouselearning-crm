import type { NextRequest } from "next/server";

export function getAppRedirectUrl(request: NextRequest, path: string) {
  const configuredOrigin = process.env.NEXT_PUBLIC_APP_ORIGIN;
  const url = new URL(request.url);

  if (configuredOrigin) {
    const origin = new URL(configuredOrigin);
    const isLocalHttp =
      process.env.NODE_ENV !== "production" &&
      origin.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(origin.hostname);

    if (
      (origin.protocol !== "https:" && !isLocalHttp) ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash
    ) {
      throw new Error("NEXT_PUBLIC_APP_ORIGIN must be an HTTPS origin without a path.");
    }

    url.protocol = origin.protocol;
    url.host = origin.host;
  }

  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
  url.pathname = `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
  url.search = "";
  url.hash = "";
  return url;
}
