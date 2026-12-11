"use client";

// A client component because it hands Next.js's link to Material UI, which
// server components aren't allowed to do.
import Link from "@mui/material/Link";
import NextLink from "next/link";
import type { ReactNode } from "react";

/** A plain text link to another page in the app. */
export default function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link component={NextLink} href={href} underline="always">
      {children}
    </Link>
  );
}
