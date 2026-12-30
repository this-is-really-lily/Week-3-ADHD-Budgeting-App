import Box from "@mui/material/Box";

// Hidden from the screen but read out by screen readers. Sizes are written as
// "1px" on purpose: in MUI's sx, a plain 1 means 100%, which made this
// "invisible" box as wide as the page and caused sideways scrolling.
export const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: 0,
  margin: "-1px",
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/** Tells screen readers "Working on it…" while a form is being sent. */
export default function PendingAnnouncer({ pending, message = "Working on it…" }: { pending: boolean; message?: string }) {
  return (
    <Box role="status" sx={visuallyHidden}>
      {pending ? message : ""}
    </Box>
  );
}
