import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "./env";

// Refreshes the Supabase auth cookies. Never redirects, so the demo workspace stays open.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Let the app run before Supabase is configured (including a placeholder URL).
  if (!supabaseUrl || !supabaseAnonKey || !URL.canParse(supabaseUrl)) return response;

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Cache-Control headers that stop a CDN caching a response carrying a session.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Do not add code between client creation and this call: it triggers the refresh.
  await supabase.auth.getClaims();

  return response;
}
