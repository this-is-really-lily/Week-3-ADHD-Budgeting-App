import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { saveBalance, savePayday } from "@/app/actions/money-setup";
import { clearSampleDataAction } from "@/app/actions/sample-data";
import ClearSampleForm from "@/components/home/ClearSampleForm";
import PrivacyContent, { NOT_FINANCIAL_ADVICE } from "@/components/privacy/PrivacyContent";
import BalanceForm from "@/components/setup/BalanceForm";
import PaydayForm from "@/components/setup/PaydayForm";
import { expectNoAxeViolations } from "./helpers/axe";

// The forms' server actions are tested on their own; here they're pretend.
vi.mock("@/app/actions/money-setup", () => ({ saveBalance: vi.fn(), savePayday: vi.fn() }));
vi.mock("@/app/actions/sample-data", () => ({ clearSampleDataAction: vi.fn() }));

describe("privacy screen", () => {
  it("has a heading for each part, in plain words", async () => {
    const { container } = render(<PrivacyContent />);

    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      "What we save",
      "Why we save it",
      "Who can see it",
      "What we don't do",
      "This is a class project",
      "Your choices",
    ]);
    await expectNoAxeViolations(container);
  });

  it("uses the approved 'Who can see it' wording", () => {
    render(<PrivacyContent />);
    expect(
      screen.getByText(
        "Other people using the app can't see your information. As this is a class project, the person running the app can see the database, which is another reason to use made-up details.",
      ),
    ).toBeInTheDocument();
  });

  it("includes the one-line 'not financial advice' note", () => {
    render(<PrivacyContent />);
    expect(screen.getByText(NOT_FINANCIAL_ADVICE)).toHaveTextContent("It isn't financial advice.");
  });
});

describe("clear sample data button", () => {
  it("shows a kind message if clearing didn't work", async () => {
    const user = userEvent.setup();
    vi.mocked(clearSampleDataAction).mockResolvedValue({ formError: "We couldn't clear all the sample data." });
    const { container } = render(<ClearSampleForm />);

    await user.click(screen.getByRole("button", { name: "Clear sample data" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't clear all the sample data.");
    await expectNoAxeViolations(container);
  });
});

describe("set up your money: balance", () => {
  it("has a labeled box, a hint, and a way to skip", async () => {
    const { container } = render(<BalanceForm />);

    const box = screen.getByLabelText(/^Amount in your account today/);
    expect(box).toHaveAccessibleDescription("A rough number is fine. Use a minus sign if it's below zero.");
    expect(screen.getByRole("button", { name: "Save and continue" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Skip for now" })).toHaveAttribute("href", "/set-up/payday");
    await expectNoAxeViolations(container);
  });

  it("keeps what was typed, explains the problem, and moves the cursor back", async () => {
    const user = userEvent.setup();
    vi.mocked(saveBalance).mockResolvedValue({
      values: { balance: "twelve" },
      fieldErrors: { balance: "Type a dollar amount, like 1240 or 1,240.50." },
    });
    const { container } = render(<BalanceForm />);

    await user.type(screen.getByLabelText(/^Amount in your account today/), "twelve");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    const box = screen.getByLabelText(/^Amount in your account today/);
    await waitFor(() => expect(box).toHaveFocus());
    expect(box).toHaveValue("twelve");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveAccessibleDescription("Type a dollar amount, like 1240 or 1,240.50.");
    await expectNoAxeViolations(container);
  });
});

describe("set up your money: payday", () => {
  it("asks one question with a date and three choices, and can be skipped", async () => {
    const { container } = render(<PaydayForm />);

    expect(screen.getByLabelText(/^Next payday/)).toHaveAttribute("type", "date");
    const group = screen.getByRole("radiogroup");
    expect(within(group).getAllByRole("radio").map((r) => r.getAttribute("value"))).toEqual([
      "weekly",
      "every_2_weeks",
      "monthly",
    ]);
    // Nothing is picked for the person ahead of time.
    expect(within(group).getAllByRole("radio").some((r) => (r as HTMLInputElement).checked)).toBe(false);
    expect(screen.getByRole("link", { name: "Skip for now" })).toHaveAttribute("href", "/");
    await expectNoAxeViolations(container);
  });

  it("explains a missing schedule and moves the cursor to it", async () => {
    const user = userEvent.setup();
    vi.mocked(savePayday).mockResolvedValue({
      values: { nextPayday: "2026-12-20", payFrequency: "" },
      fieldErrors: { payFrequency: "Pick how often payday comes." },
    });
    const { container } = render(<PaydayForm />);

    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    const firstChoice = await screen.findByRole("radio", { name: "Every week" });
    await waitFor(() => expect(firstChoice).toHaveFocus());
    expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription("Pick how often payday comes.");
    await expectNoAxeViolations(container);
  });
});
