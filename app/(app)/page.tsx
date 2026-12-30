import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Suspense } from "react";
import SignedInAs from "@/components/auth/SignedInAs";
import FoundBillsNote from "@/components/bills/FoundBillsNote";
import SampleDataNotice from "@/components/home/SampleDataNotice";
import SafeToSpendCard from "@/components/safe-to-spend/SafeToSpendCard";

export default function HomePage() {
  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 5, sm: 8 } }}>
      <Stack spacing={3}>
        <Typography variant="h1" component="h1">
          Safe to spend
        </Typography>
        {/* These check who is signed in; signed-out visitors go to Sign in. */}
        <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
          <SafeToSpendCard />
          <FoundBillsNote />
          <SampleDataNotice />
          <SignedInAs />
        </Suspense>
      </Stack>
    </Container>
  );
}
