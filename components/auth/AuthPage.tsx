import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

type AuthPageProps = {
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
};

/** The shared frame for sign-in screens: one heading, a short intro, one task. */
export default function AuthPage({ title, intro, children }: AuthPageProps) {
  return (
    <Container component="main" maxWidth="xs" sx={{ py: { xs: 5, sm: 8 } }}>
      <Stack spacing={3}>
        <Typography variant="h1" component="h1">
          {title}
        </Typography>
        {intro ? <Typography color="text.secondary">{intro}</Typography> : null}
        {children}
      </Stack>
    </Container>
  );
}
