import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Suspense } from "react";
import SignedInAs from "@/components/auth/SignedInAs";
import SampleDataNotice from "@/components/home/SampleDataNotice";

// Kept simple for now; the safe-to-spend number is the next feature.
export default function HomePage() {
  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 6, sm: 10 } }}>
      <Stack spacing={3}>
        <Typography variant="h1" component="h1">
          Safe to Spend — coming together
        </Typography>
        {/* These check who is signed in; signed-out visitors go to Sign in. */}
        <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
          <SignedInAs />
          <SampleDataNotice />
        </Suspense>
      </Stack>
    </Container>
  );
}
