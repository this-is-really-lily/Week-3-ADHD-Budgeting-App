import Typography from "@mui/material/Typography";
import { requireUser } from "@/lib/auth/session";

/** "You're signed in as …". Reads the sign-in cookie, so wrap it in <Suspense>. */
export default async function SignedInAs() {
  const user = await requireUser();
  return <Typography color="text.secondary">You&apos;re signed in as {user.email}.</Typography>;
}
