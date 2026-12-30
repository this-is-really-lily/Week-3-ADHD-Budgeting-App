"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useActionState, useEffect, useRef } from "react";
import { undoNotABill } from "@/app/actions/bills";

export default function BillNoteMessage({ text, undoId }: { text: string; undoId?: string }) {
  const [state, undo, isPending] = useActionState(undoNotABill, {});
  const boxRef = useRef<HTMLDivElement>(null);

  // The button that was just used may be gone, which loses the keyboard's
  // place. This picks it up here, next to Undo.
  useEffect(() => {
    if (document.activeElement === document.body) boxRef.current?.focus();
  }, []);

  return (
    <Box ref={boxRef} tabIndex={-1} sx={{ outline: "none" }}>
      <Alert severity={state.formError ? "error" : "success"} role="status">
        {state.formError ?? text}
        {undoId ? (
          <form action={undo}>
            <input type="hidden" name="id" value={undoId} />
            <Button type="submit" color="inherit" disabled={isPending} sx={{ minHeight: 44, ml: -1, textDecoration: "underline" }}>
              {isPending ? "Undoing…" : "Undo"}
            </Button>
          </form>
        ) : null}
      </Alert>
    </Box>
  );
}
