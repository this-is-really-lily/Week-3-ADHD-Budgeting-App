"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
} from "react";
import type { AuthFormState } from "@/app/actions/auth";
import PasswordField from "./PasswordField";

type AuthAction = (previous: AuthFormState, formData: FormData) => Promise<AuthFormState>;

type AuthFormProps = {
  action: AuthAction;
  submitLabel: string;
  /** Show an email box. */
  withEmail?: boolean;
  /** Show a password box: "current" to sign in, "new" to create one. */
  password?: "current" | "new";
  passwordLabel?: string;
};

// Hidden from the screen but read out by screen readers.
const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
}

/**
 * One form used by Sign up, Sign in, Forgot password, and Make a new password,
 * so they all behave the same way: kind errors next to the field, focus moves
 * to the first problem, and a "Working on it…" state while waiting.
 */
export default function AuthForm({
  action,
  submitLabel,
  withEmail = false,
  password,
  passwordLabel = "Password",
}: AuthFormProps) {
  const [state, dispatch, isPending] = useActionState(action, {});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // After a failed try, put the cursor on the first box that needs fixing.
  useEffect(() => {
    if (state.fieldErrors?.email) emailRef.current?.focus();
    else if (state.fieldErrors?.password) passwordRef.current?.focus();
  }, [state]);

  // Sending it ourselves (instead of a plain form action) keeps what people
  // typed in the boxes if something needs fixing.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("timeZone", browserTimeZone());
    startTransition(() => dispatch(formData));
  }

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={2.5}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}

        {withEmail ? (
          <TextField
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            fullWidth
            inputRef={emailRef}
            defaultValue={state.email}
            error={Boolean(state.fieldErrors?.email)}
            helperText={state.fieldErrors?.email}
          />
        ) : null}

        {password ? (
          <PasswordField
            name="password"
            label={passwordLabel}
            autoComplete={password === "new" ? "new-password" : "current-password"}
            helperText={password === "new" ? "At least 8 characters." : undefined}
            error={state.fieldErrors?.password}
            inputRef={passwordRef}
          />
        ) : null}

        <Button type="submit" variant="contained" size="large" fullWidth disabled={isPending}>
          {isPending ? "Working on it…" : submitLabel}
        </Button>

        <Box role="status" sx={visuallyHidden}>
          {isPending ? "Working on it…" : ""}
        </Box>
      </Stack>
    </Box>
  );
}
