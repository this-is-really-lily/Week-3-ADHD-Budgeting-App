import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveSafeToSpendView, saveSavings } from "@/app/actions/safe-to-spend";
import SafeToSpendCard from "@/components/safe-to-spend/SafeToSpendCard";
import WorkedOut from "@/components/safe-to-spend/WorkedOut";
import type { SafeToSpend } from "@/lib/safe-to-spend/calculate";
import { loadSafeToSpend, type LoadedSafeToSpend } from "@/lib/safe-to-spend/load";
import { expectNoAxeViolations } from "./helpers/axe";

vi.mock("@/app/actions/safe-to-spend", () => ({ saveSafeToSpendView: vi.fn(), saveSavings: vi.fn() }));
vi.mock("@/lib/safe-to-spend/load", () => ({ loadSafeToSpend: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireSignedIn: async () => ({ supabase: {}, user: { id: "u1" } }) }));
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

type Ready = Extract<SafeToSpend, { status: "ready" }>;
const ready: Ready = {
  status: "ready",
  untilPaydayCents: 113_501,
  perDayCents: 12_611,
  steps: {
    balanceCents: 124_000,
    balanceAsOf: "2026-12-11",
    moneyInCents: 0,
    moneyOutCents: 0,
    availableCents: 124_000,
    charges: [
      { kind: "bill", name: "City Power & Light", amountCents: 4_500, date: "2026-12-09", isOverdue: true },
      { kind: "subscription", name: "FitLoop gym app", amountCents: 999, date: "2026-12-13", isOverdue: false },
    ],
    savingsCents: 5_000,
    payday: "2026-12-20",
    daysLeft: 9,
  },
};
function loaded(result: SafeToSpend, changes: Partial<LoadedSafeToSpend> = {}) {
  vi.mocked(loadSafeToSpend).mockResolvedValue({
    result,
    view: "per_day",
    today: "2026-12-11",
    savingsCents: 5_000,
    isSample: false,
    ...changes,
  });
}
const showCard = async () => render(await SafeToSpendCard());
const showWorkedOut = async () => render(await WorkedOut());
const theNumber = () => screen.getByTestId("safe-to-spend");

beforeEach(() => vi.clearAllMocks());

describe("the number on Home", () => {
  it("shows exactly one number, per day by default", async () => {
    loaded(ready);
    const { container } = await showCard();

    expect(theNumber()).toHaveTextContent("$126.11");
    expect(container.textContent?.match(/\$/g)).toHaveLength(1);
    expect(screen.getByText("a day until payday, Sun, Dec 20. 9 days left.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "How is this worked out?" })).toHaveAttribute(
      "href",
      "/how-its-worked-out",
    );
    await expectNoAxeViolations(container);
  });

  it("switches to until payday with the keyboard, and saves the choice", async () => {
    loaded(ready);
    vi.mocked(saveSafeToSpendView).mockResolvedValue(true);
    const user = userEvent.setup();
    await showCard();

    await user.tab();
    expect(screen.getByRole("button", { name: "Per day" })).toHaveFocus();
    // The switch is one Tab stop; arrow keys move between its two choices.
    await user.keyboard("{ArrowRight}{Enter}");

    expect(theNumber()).toHaveTextContent("$1,135.01");
    expect(screen.getByRole("button", { name: "Until payday" })).toHaveAttribute("aria-pressed", "true");
    expect(saveSafeToSpendView).toHaveBeenCalledExactlyOnceWith("until_payday");
  });

  it("opens in the saved view", async () => {
    loaded(ready, { view: "until_payday" });
    await showCard();
    expect(theNumber()).toHaveTextContent("$1,135.01");
  });

  it("still switches when saving fails, and says so kindly", async () => {
    loaded(ready);
    vi.mocked(saveSafeToSpendView).mockRejectedValue(new Error("offline"));
    await showCard();
    await userEvent.click(screen.getByRole("button", { name: "Until payday" }));

    expect(await screen.findByText(/couldn't save that choice/)).toBeInTheDocument();
    expect(theNumber()).toHaveTextContent("$1,135.01");
  });

  it("shows $0.00 with a calm line when the real amount is below zero", async () => {
    loaded({ ...ready, untilPaydayCents: -2_000, perDayCents: -223 });
    await showCard();
    expect(theNumber()).toHaveTextContent("$0.00");
    expect(screen.getByText(/need \$20.00 more than you have right now. That happens./)).toBeInTheDocument();
  });
});

describe("not sure yet", () => {
  it.each([
    ["no_balance", "Add your balance", "/set-up/balance"],
    ["no_payday", "Add your payday", "/set-up/payday"],
  ] as const)("%s: asks for the one missing thing", async (reason, label, href) => {
    loaded({ status: "unsure", reason });
    const { container } = await showCard();
    expect(screen.getByText("Not sure yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    expect(screen.queryByTestId("safe-to-spend")).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("after a payday, asks only for the balance", async () => {
    loaded({ status: "unsure", reason: "payday_passed", payday: "2026-12-20" });
    await showCard();
    expect(screen.getByText(/Payday was Sun, Dec 20/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Update your balance" })).toHaveAttribute("href", "/update-balance");
  });

  it("points out-of-date sample data to starting fresh instead", async () => {
    loaded({ status: "unsure", reason: "payday_passed", payday: "2026-12-20" }, { isSample: true });
    await showCard();
    expect(screen.getByText(/sample is out of date/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Update your balance" })).not.toBeInTheDocument();
  });

  it("offers Try again when it couldn't load, with no number", async () => {
    vi.mocked(loadSafeToSpend).mockResolvedValue(null);
    await showCard();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.queryByTestId("safe-to-spend")).not.toBeInTheDocument();
  });
});

describe("How is this worked out?", () => {
  it("lists the person's own amounts and both answers", async () => {
    loaded(ready);
    const { container } = await showWorkedOut();

    const rows = screen.getAllByRole("row").map((row) => row.textContent);
    expect(rows).toEqual([
      "In your accountYou told us on Fri, Dec 11$1,240.00",
      "City Power & LightWas due Wed, Dec 9, not marked paid yet− $45.00",
      "FitLoop gym appSubscription, charges Sun, Dec 13− $9.99",
      "Savings set aside− $50.00",
      "Until payday$1,135.01",
    ]);
    expect(container).toHaveTextContent("$1,135.01 ÷ 9 days until payday (Sun, Dec 20) = $126.11");
    expect(screen.getByText(/It isn't financial advice/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("explains the math in words when there's no number yet", async () => {
    loaded({ status: "unsure", reason: "no_payday" });
    await showWorkedOut();
    expect(screen.getByText(/instead of guessing/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("notes that clearing sample data clears savings too, only for sample data", async () => {
    loaded(ready, { isSample: true });
    const { unmount } = await showWorkedOut();
    expect(screen.getByText(/Clearing the sample data clears this too/)).toBeInTheDocument();
    unmount();
    loaded(ready);
    await showWorkedOut();
    expect(screen.queryByText(/Clearing the sample data/)).not.toBeInTheDocument();
  });

  it("puts the cursor back in the savings box when something needs fixing", async () => {
    loaded(ready);
    vi.mocked(saveSavings).mockResolvedValue({ values: { savings: "-5" }, fieldErrors: { savings: "Type 0 or more." } });
    await showWorkedOut();
    const box = screen.getByRole("textbox", { name: /Set aside each payday/ });
    expect(box).toHaveValue("50.00");
    await userEvent.clear(box);
    await userEvent.type(box, "-5{Enter}");

    await waitFor(() => expect(box).toHaveAccessibleDescription("Type 0 or more."));
    expect(box).toHaveFocus();
    expect(box).toHaveValue("-5");
  });

  it("says when savings are saved", async () => {
    loaded(ready);
    vi.mocked(saveSavings).mockResolvedValue({ values: { savings: "75" }, savedMessage: "Saved. Your number is up to date." });
    await showWorkedOut();
    await userEvent.click(screen.getByRole("button", { name: "Save savings amount" }));
    expect(await screen.findByText("Saved. Your number is up to date.")).toBeInTheDocument();
  });
});
