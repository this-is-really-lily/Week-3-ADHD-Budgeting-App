"use client";

import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import { useId, useState, type Ref } from "react";

type PasswordFieldProps = {
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  helperText?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
};

/**
 * A password box with a Show/Hide button, so people can check what they typed.
 * Works with password managers and paste (WCAG 3.3.8).
 */
export default function PasswordField({
  name,
  label,
  autoComplete,
  helperText,
  error,
  inputRef,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const id = useId();

  return (
    <TextField
      id={id}
      name={name}
      label={label}
      type={isVisible ? "text" : "password"}
      autoComplete={autoComplete}
      required
      fullWidth
      inputRef={inputRef}
      error={Boolean(error)}
      helperText={error ?? helperText}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <Button
                type="button"
                size="small"
                onClick={() => setIsVisible((visible) => !visible)}
                aria-controls={id}
                aria-label={isVisible ? "Hide password" : "Show password"}
              >
                {isVisible ? "Hide" : "Show"}
              </Button>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
