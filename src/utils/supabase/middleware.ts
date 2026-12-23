import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const hasSupabaseConfig = () => Boolean(supabaseUrl && supabaseKey);

/**
 * Refreshes the Supabase auth session for a proxy (middleware) request and
 * returns the response (carrying refreshed Set-Cookie headers) plus the
 * validated user (or null).
 *
 * `getUser()` validates the JWT with the Supabase Auth server — this is the
 * recommended check; never trust `getSession()` alone in server code.
 *
 * IMPORTANT: return `response` as-is. Rebuilding it drops the refreshed cookies
 * and can silently log users out.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { response, user, supabase };
}
