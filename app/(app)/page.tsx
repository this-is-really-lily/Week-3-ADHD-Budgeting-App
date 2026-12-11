import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { Suspense } from "react";
import SignedInAs from "@/components/auth/SignedInAs";

export default function HomePage() {
  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 6, sm: 10 } }}>
      <Typography variant="h1" component="h1" gutterBottom>
        Safe to Spend — coming together
      </Typography>
      {/* Checks who is signed in; signed-out visitors go to Sign in. */}
      <Suspense fallback={<Typography color="text.secondary">Loading…</Typography>}>
        <SignedInAs />
      </Suspense>
    </Container>
  );
}
