"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormHelperText from "@mui/material/FormHelperText";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useEffect, useId, useRef } from "react";
import { savePayday } from "@/app/actions/money-setup";
import { HOME_PATH } from "@/lib/auth/routes";
import { PAY_FREQUENCIES } from "@/lib/money/setup-validation";
import SetUpButtons from "./SetUpButtons";
import { useSetUpForm } from "./useSetUpForm";

/** Set up your money, screen 2: "When is your next payday, and how often?" */
export default function PaydayForm() {
  const { state, isPending, handleSubmit } = useSetUpForm(savePayday);
  const dateRef = useRef<HTMLInputElement>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);
  const frequencyHelpId = useId();
  const dateError = state.fieldErrors?.nextPayday;
  const frequencyError = state.fieldErrors?.payFrequency;

  // After a failed try, put the cursor on the first thing to fix.
  useEffect(() => {
    if (state.fieldErrors?.nextPayday) dateRef.current?.focus();
    else if (state.fieldErrors?.payFrequency) firstRadioRef.current?.focus();
  }, [state]);

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={3}>
        {state.formError ? <Alert severity="error">{state.formError}</Alert> : null}
        <TextField
          name="nextPayday"
          label="Next payday"
          type="date"
          required
          fullWidth
          inputRef={dateRef}
          defaultValue={state.values?.nextPayday}
          error={Boolean(dateError)}
          helperText={dateError}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <FormControl component="fieldset" required error={Boolean(frequencyError)}>
          <FormLabel component="legend">How often does it come?</FormLabel>
          <RadioGroup
            name="payFrequency"
            defaultValue={state.values?.payFrequency ?? ""}
            aria-describedby={frequencyError ? frequencyHelpId : undefined}
          >
            {PAY_FREQUENCIES.map((option, index) => (
              <FormControlLabel
                key={option.value}
                value={option.value}
                label={option.label}
                control={
                  <Radio slotProps={{ input: { ref: index === 0 ? firstRadioRef : undefined } }} />
                }
              />
            ))}
          </RadioGroup>
          {frequencyError ? (
            <FormHelperText id={frequencyHelpId}>{frequencyError}</FormHelperText>
          ) : null}
        </FormControl>
        <SetUpButtons isPending={isPending} skipHref={HOME_PATH} />
      </Stack>
    </Box>
  );
}
