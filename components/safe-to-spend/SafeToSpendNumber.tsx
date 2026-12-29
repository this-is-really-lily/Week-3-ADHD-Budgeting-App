"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { startTransition, useState } from "react";
import { saveSafeToSpendView } from "@/app/actions/safe-to-spend";
import { SAFE_TO_SPEND_VIEWS, type SafeToSpendView } from "@/lib/safe-to-spend/display";

type SafeToSpendNumberProps = {
  initialView: SafeToSpendView;
  /** Ready-to-show amounts, like "$126.11". */
  perDay: string;
  untilPayday: string;
  payday: string;
  daysLeft: string;
  /** A calm line for when the real amount is below zero. */
  shortfall: string | null;
};

/** The one big number, with the "Per day / Until payday" switch under it. */
export default function SafeToSpendNumber(props: SafeToSpendNumberProps) {
  const [view, setView] = useState(props.initialView);
  const [saveFailed, setSaveFailed] = useState(false);

  // Switch right away, and save the choice behind the scenes.
  function changeView(next: SafeToSpendView | null) {
    if (!next) return; // Tapping the one that's already on changes nothing.
    setView(next);
    startTransition(async () => {
      const saved = await saveSafeToSpendView(next).catch(() => false);
      setSaveFailed(!saved);
    });
  }

  const isPerDay = view === "per_day";
  const amount = isPerDay ? props.perDay : props.untilPayday;
  return (
    <Stack spacing={2}>
      {/* "polite": screen readers say the new number after a switch. */}
      <Box aria-live="polite" aria-atomic="true">
        <Typography
          data-testid="safe-to-spend"
          sx={{
            // Long amounts get smaller, so they stay on one line on small phones.
            fontSize: amount.length > 9 ? "clamp(2rem, 10vw, 4.5rem)" : "clamp(2.5rem, 14vw, 4.5rem)",
            fontWeight: 700,
            lineHeight: 1.1,
            overflowWrap: "anywhere",
          }}
        >
          {amount}
        </Typography>
        <Typography color="text.secondary">
          {isPerDay ? "a day" : "in total"} until payday, {props.payday}. {props.daysLeft}.
        </Typography>
      </Box>
      <ToggleButtonGroup
        exclusive
        fullWidth
        color="primary"
        value={view}
        onChange={(_event, next: SafeToSpendView | null) => changeView(next)}
        aria-label="How to show your number"
      >
        {SAFE_TO_SPEND_VIEWS.map((option) => (
          <ToggleButton
            key={option.value}
            value={option.value}
            // The built-in focus highlight fades the label too much to read, so
            // keyboard users get a clear outline instead.
            disableFocusRipple
            sx={{
              "&.Mui-focusVisible": {
                outline: "3px solid",
                outlineColor: "text.primary",
                outlineOffset: "2px",
                zIndex: 1,
              },
              minHeight: 44,
              textTransform: "none",
              color: "text.primary",
              // A solid fill, so which one is on is easy to see.
              "&.Mui-selected, &.Mui-selected:hover": {
                bgcolor: "primary.main",
                color: "primary.contrastText",
              },
            }}
          >
            {option.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Typography role="status" color="text.secondary" sx={{ "&:empty": { display: "none" } }}>
        {saveFailed ? "We couldn't save that choice, so it may switch back next time." : ""}
      </Typography>
      {props.shortfall ? <Typography>{props.shortfall}</Typography> : null}
    </Stack>
  );
}
