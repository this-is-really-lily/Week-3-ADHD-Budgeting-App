"use client";

// A link that looks like the main button, for "go to the next screen" actions.
// A client component for the same reason as TextLink.
import Button from "@mui/material/Button";
import NextLink from "next/link";
import type { ReactNode } from "react";

export default function ButtonLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button component={NextLink} href={href} variant="contained" size="large" fullWidth>
      {children}
    </Button>
  );
}
