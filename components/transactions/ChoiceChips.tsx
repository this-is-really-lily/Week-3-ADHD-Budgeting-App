"use client";

import Box from "@mui/material/Box";
import { useId } from "react";

type ChoiceChipsProps<T extends string> = {
  /** The question, shown above the choices. */
  label: string;
  /** Hide the question on screen; screen readers still hear it. */
  hideLabel?: boolean;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** A short line under the question. */
  hint?: string;
  error?: string;
};

const hiddenButReadable = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/**
 * Pick one of a few choices, all visible, with one tap. These are real radio
 * buttons underneath, so arrow keys and screen readers work as usual.
 */
export default function ChoiceChips<T extends string>(props: ChoiceChipsProps<T>) {
  const name = useId();
  const helpId = useId();
  const help = props.error ?? props.hint;

  return (
    <Box
      component="fieldset"
      aria-describedby={help ? helpId : undefined}
      sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
    >
      <Box
        component="legend"
        sx={props.hideLabel ? hiddenButReadable : { p: 0, mb: 1, color: "text.secondary" }}
      >
        {props.label}
      </Box>
      {help ? (
        <Box
          id={helpId}
          sx={{ mb: 1, fontSize: "0.875rem", color: props.error ? "error.main" : "text.secondary" }}
        >
          {help}
        </Box>
      ) : null}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        {props.options.map((option) => (
          <Box
            key={option.value}
            component="label"
            sx={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              minHeight: 44,
              px: 2,
              border: "1px solid",
              borderColor: "text.secondary",
              borderRadius: 6,
              bgcolor: "background.paper",
              color: "text.primary",
              cursor: "pointer",
              "&:has(:checked)": {
                bgcolor: "primary.main",
                borderColor: "primary.main",
                color: "primary.contrastText",
              },
              "&:has(:focus-visible)": {
                outline: "3px solid",
                outlineColor: "text.primary",
                outlineOffset: "2px",
              },
            }}
          >
            <Box
              component="input"
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === props.value}
              onChange={() => props.onChange(option.value)}
              sx={{ position: "absolute", inset: 0, m: 0, opacity: 0, cursor: "pointer" }}
            />
            {option.label}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
