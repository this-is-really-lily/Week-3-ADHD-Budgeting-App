import { acknowledgePrivacy } from "@/app/actions/privacy";
import ButtonLink from "@/components/auth/ButtonLink";
import SubmitButton from "@/components/auth/SubmitButton";
import { requireSignedIn } from "@/lib/auth/session";
import { getBasicSettings } from "@/lib/auth/settings";
import { YOUR_DATA_PATH } from "@/lib/auth/routes";

/**
 * The one button at the bottom of the privacy screen.
 * First time: "Got it, take me Home" (saves that it was seen).
 * Opened again from More → Your data: a way back there instead.
 * Reads the sign-in cookie, so the page wraps it in <Suspense>.
 */
export default async function PrivacyActions() {
  const { supabase, user } = await requireSignedIn();
  const settings = await getBasicSettings(supabase, user.id);

  if (settings?.privacySeenAt) {
    return (
      <ButtonLink href={YOUR_DATA_PATH} variant="outlined">
        Back to Your data
      </ButtonLink>
    );
  }

  return (
    <form action={acknowledgePrivacy}>
      <SubmitButton label="Got it, take me Home" pendingLabel="Taking you Home…" />
    </form>
  );
}
