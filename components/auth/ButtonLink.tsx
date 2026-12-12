"use client";

// A link that looks like a button, for "go to the next screen" actions.
// A client component for the same reason as TextLink.
import Button from "@mui/material/Button";
import NextLink from "next/link";
import type { ReactNode } from "react";

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  /** "contained" for the main action, "outlined" or "text" for others. */
  variant?: "contained" | "outlined" | "text";
};

export default function ButtonLink({ href, children, variant = "contained" }: ButtonLinkProps) {
  return (
    <Button component={NextLink} href={href} variant={variant} size="large" fullWidth>
      {children}
    </Button>
  );
}
