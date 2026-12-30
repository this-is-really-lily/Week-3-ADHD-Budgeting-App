"use client";

import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import Paper from "@mui/material/Paper";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

// Only the screens that exist so far. Subscriptions is added when it's
// built (docs/architecture.md, "Getting around").
const MENU_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Transactions", href: "/transactions" },
  { label: "Bills", href: "/bills" },
  { label: "More", href: "/more" },
] as const;

/** The menu at the bottom of every signed-in screen. */
export default function BottomNav() {
  const pathname = usePathname();
  // "More" stays highlighted on pages inside it, like More → Your data.
  const current =
    MENU_ITEMS.find((item) =>
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
    )?.href ?? false;

  return (
    <Paper
      component="nav"
      aria-label="Main menu"
      elevation={3}
      sx={{ position: "fixed", bottom: 0, left: 0, right: 0 }}
    >
      <BottomNavigation value={current} showLabels>
        {MENU_ITEMS.map((item) => (
          <BottomNavigationAction
            key={item.href}
            label={item.label}
            value={item.href}
            component={NextLink}
            href={item.href}
            aria-current={current === item.href ? "page" : undefined}
          />
        ))}
      </BottomNavigation>
    </Paper>
  );
}
