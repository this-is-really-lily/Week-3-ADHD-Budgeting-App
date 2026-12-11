import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";

/**
 * Shows its contents only to a signed-in person; everyone else goes to Sign in.
 * It reads the sign-in cookie, so pages wrap it in <Suspense>.
 */
export default async function SignedInGate({ children }: { children: ReactNode }) {
  await requireUser();
  return <>{children}</>;
}
