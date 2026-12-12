"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { SetUpFormState } from "@/app/actions/money-setup";

type SetUpAction = (previous: SetUpFormState, formData: FormData) => Promise<SetUpFormState>;

/**
 * Shared wiring for the "Set up your money" forms. Sending the form ourselves
 * (instead of a plain form action) keeps what people typed if something needs
 * fixing.
 */
export function useSetUpForm(action: SetUpAction) {
  const [state, dispatch, isPending] = useActionState(action, {});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { state, isPending, handleSubmit };
}
