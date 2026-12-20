import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "@/lib/supabase/config";

// Build a request-scoped client so Supabase Auth sessions travel in secure cookies.
export async function createClient() {
  const config = getSupabaseConfig();
  if (!config) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch (error) {
          // Server Components cannot write cookies; src/proxy.ts refreshes them before rendering.
          console.error(
            "Could not persist a refreshed Supabase session from this render context:",
            error,
          );
        }
      },
    },
  });
}
