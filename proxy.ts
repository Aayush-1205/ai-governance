import { NextResponse, type NextRequest } from "next/server";
import { db } from "./src/lib/db";
import { DEMO_ORG_SLUG } from "./src/lib/governance/demo";
import { updateSession } from "./src/lib/supabase/proxy";

// Lives at the project root because `app/` does.
export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  if (!(await isMissingSystem(request.nextUrl.pathname))) return response;

  // With Cache Components a page has already sent 200 before it can call
  // notFound(), so a missing system is answered here. The rewrite target has no
  // route, which renders app/not-found.tsx with a real 404.
  const missing = NextResponse.rewrite(new URL("/_missing-system", request.url), { status: 404 });
  for (const cookie of response.cookies.getAll()) missing.cookies.set(cookie);
  return missing;
}

const SYSTEM_PATH = /^\/systems\/([^/]+)(?:\/assess)?\/?$/;

async function isMissingSystem(pathname: string) {
  const id = SYSTEM_PATH.exec(pathname)?.[1];
  if (!id || id === "new") return false;
  try {
    const system = await db.aiSystem.findFirst({
      where: { id, isDeleted: false, organization: { slug: DEMO_ORG_SLUG, isDeleted: false } },
      select: { id: true },
    });
    return system === null;
  } catch {
    // Database trouble is the page's error screen to report, not a 404.
    return false;
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
