import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16 runs this before each page (it used to be called "middleware").
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Skip Next.js's own files and images, which don't need a sign-in check.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
