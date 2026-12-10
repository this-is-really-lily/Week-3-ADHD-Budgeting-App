import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AuthFormState } from "@/app/actions/auth";
import AuthForm from "@/components/auth/AuthForm";
import PasswordField from "@/components/auth/PasswordField";
import { expectNoAxeViolations } from "./helpers/axe";

type Action = (previous: AuthFormState, formData: FormData) => Promise<AuthFormState>;

function renderSignInForm(action: Action = async () => ({})) {
  return render(<AuthForm action={action} submitLabel="Sign in" withEmail password="current" />);
}

describe("password box", () => {
  it("hides the password at first, and Show/Hide switches it", async () => {
    const user = userEvent.setup();
    render(<PasswordField name="password" label="Password" autoComplete="current-password" />);

    const box = screen.getByLabelText(/^Password/);
    expect(box).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(box).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(box).toHaveAttribute("type", "password");
  });

  it("works with password managers", () => {
    render(<PasswordField name="password" label="New password" autoComplete="new-password" />);
    expect(screen.getByLabelText(/^New password/)).toHaveAttribute("autocomplete", "new-password");
  });
});

describe("sign-in form", () => {
  it("has labeled boxes and one clear button", () => {
    renderSignInForm();

    expect(screen.getByLabelText(/^Email/)).toHaveAttribute("type", "email");
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("sends the email, password, and the browser's time zone", async () => {
    const user = userEvent.setup();
    const action = vi.fn<Action>(async () => ({}));
    renderSignInForm(action);

    await user.type(screen.getByLabelText(/^Email/), "alex.test@example.com");
    await user.type(screen.getByLabelText(/^Password/), "12345678");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(action).toHaveBeenCalled());
    const sent = action.mock.calls[0][1];
    expect(sent.get("email")).toBe("alex.test@example.com");
    expect(sent.get("password")).toBe("12345678");
    expect(sent.get("timeZone")).toBeTruthy();
  });

  it("shows a kind message, keeps the email, and moves focus to the box to fix", async () => {
    const user = userEvent.setup();
    renderSignInForm(async () => ({
      email: "alex.test@example.com",
      fieldErrors: { password: "Please type your password." },
    }));

    await user.type(screen.getByLabelText(/^Email/), "alex.test@example.com");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const password = await screen.findByLabelText(/^Password/);
    await waitFor(() => expect(password).toHaveFocus());
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAccessibleDescription("Please type your password.");
    expect(screen.getByLabelText(/^Email/)).toHaveValue("alex.test@example.com");
  });

  it("announces whole-form problems to screen readers", async () => {
    const user = userEvent.setup();
    renderSignInForm(async () => ({ formError: "Too many tries." }));

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many tries.");
  });

  it("passes the axe accessibility check, including with an error showing", async () => {
    const user = userEvent.setup();
    const { container } = renderSignInForm(async () => ({
      fieldErrors: { email: "Please type your email." },
      formError: "Something went wrong on our side.",
    }));
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("alert");
    await expectNoAxeViolations(container);
  });
});

describe("other forms", () => {
  it("sign-up asks for a new password of at least 8 characters", async () => {
    const { container } = render(
      <AuthForm action={async () => ({})} submitLabel="Create account" withEmail password="new" />,
    );
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("autocomplete", "new-password");
    expect(screen.getByText("At least 8 characters.")).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("forgot password only asks for an email", async () => {
    const { container } = render(
      <AuthForm action={async () => ({})} submitLabel="Send me a link" withEmail />,
    );
    expect(screen.getByLabelText(/^Email/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Password/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("make a new password only asks for the new password", async () => {
    const { container } = render(
      <AuthForm
        action={async () => ({})}
        submitLabel="Save new password"
        password="new"
        passwordLabel="New password"
      />,
    );
    expect(screen.getByLabelText(/^New password/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Email/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
