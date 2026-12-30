import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { changeCategory, saveTransaction } from "@/app/actions/transactions";
import BillQuestionStep from "@/components/transactions/BillQuestionStep";
import TransactionForm from "@/components/transactions/TransactionForm";
import TransactionList from "@/components/transactions/TransactionList";
import TransactionNoteAlert from "@/components/transactions/TransactionNoteAlert";
import DeleteTransaction from "@/components/transactions/DeleteTransaction";
import TransactionsSection from "@/components/transactions/TransactionsSection";
import {
  findBillPaidBy,
  getTransaction,
  listTransactions,
  loadBills,
  type SavedTransaction,
} from "@/lib/transactions/store";
import { expectNoAxeViolations } from "./helpers/axe";

vi.mock("@/app/actions/transactions", () => ({
  saveTransaction: vi.fn(),
  changeCategory: vi.fn(),
  deleteTransactionAction: vi.fn(),
}));
vi.mock("@/lib/transactions/store", () => ({
  MAX_LISTED: 1000,
  listTransactions: vi.fn(),
  getTransaction: vi.fn(),
  loadBills: vi.fn(),
  findBillPaidBy: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ requireSignedIn: async () => ({ supabase: {}, user: { id: "u1" } }) }));
vi.mock("@/lib/auth/settings", () => ({ getTimeZone: async () => "UTC" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const TODAY = "2026-12-28";
const entry = (id: string, changes: Partial<SavedTransaction> = {}): SavedTransaction => ({
  id,
  happenedOn: TODAY,
  amountCents: 2_350,
  description: "Pizza Palace",
  category: "Eating out",
  direction: "out",
  isSample: false,
  ...changes,
});
const entries = [
  entry("a"),
  entry("b", { happenedOn: "2026-12-27", description: "Metro card", category: "Transport", isSample: true }),
  entry("c", { happenedOn: "2025-12-29", description: "Paycheck", category: "Income", direction: "in", amountCents: 185_000 }),
];
const showForm = (props: Partial<Parameters<typeof TransactionForm>[0]> = {}) =>
  render(<TransactionForm today={TODAY} balanceAsOf="2026-12-20" memory={{}} {...props} />);
const sent = (call = 0) => Object.fromEntries(vi.mocked(saveTransaction).mock.calls[call][1]);
const headings = () => screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(saveTransaction).mockResolvedValue({});
});

describe("adding a transaction", () => {
  it("needs only an amount and a name; the rest is filled in", async () => {
    const { container } = showForm();
    await userEvent.type(screen.getByLabelText(/^Amount/), "12.50");
    await userEvent.type(screen.getByLabelText(/What was it for/), "Pizza Palace{Enter}");

    await waitFor(() => expect(saveTransaction).toHaveBeenCalled());
    expect(sent()).toEqual({
      direction: "out",
      amount: "12.50",
      description: "Pizza Palace",
      category: "Eating out",
      happenedOn: TODAY,
    });
    await expectNoAxeViolations(container);
  });

  it("changes the category with one tap, and keeps it while typing goes on", async () => {
    showForm();
    const name = screen.getByLabelText(/What was it for/);
    await userEvent.type(name, "Pizza");
    expect(screen.getByRole("radio", { name: "Eating out" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Fun" }));
    await userEvent.type(name, " Palace");
    expect(screen.getByRole("radio", { name: "Fun" })).toBeChecked();
    expect(screen.getByText("We'll use this for this name from now on.")).toBeInTheDocument();
  });

  it("suggests the person's earlier fix, and Income for money in", async () => {
    showForm({ memory: { "pizza palace": "Fun" } });
    await userEvent.click(screen.getByRole("radio", { name: "Money in" }));
    expect(screen.getByRole("radio", { name: "Income" })).toBeChecked();
    await userEvent.type(screen.getByLabelText(/What was it for/), "PIZZA palace");
    expect(screen.getByRole("radio", { name: "Fun" })).toBeChecked();
  });

  it("explains when an entry is from before the last balance", async () => {
    showForm({ balanceAsOf: TODAY });
    expect(screen.queryByText(/already includes it/)).not.toBeInTheDocument();
    const date = screen.getByLabelText(/^Date/);
    await userEvent.clear(date);
    await userEvent.type(date, "2026-12-27");
    expect(screen.getByText(/from before Mon, Dec 28.*already includes it/)).toBeInTheDocument();
  });

  it("shows what to fix, next to the box, and moves there", async () => {
    vi.mocked(saveTransaction).mockResolvedValue({ fieldErrors: { amount: "Type an amount, like 12.50." } });
    const { container } = showForm();
    await userEvent.type(screen.getByLabelText(/What was it for/), "Tacos{Enter}");

    const amount = await screen.findByRole("textbox", { name: /^Amount/, description: /Type an amount/ });
    expect(amount).toHaveFocus();
    expect(amount).toBeInvalid();
    expect(screen.getByLabelText(/What was it for/)).toHaveValue("Tacos");
    await expectNoAxeViolations(container);
  });

  it("keeps everything typed when saving fails", async () => {
    vi.mocked(saveTransaction).mockResolvedValue({ formError: "Please try again." });
    showForm();
    await userEvent.type(screen.getByLabelText(/What was it for/), "Tacos{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again.");
    expect(screen.getByLabelText(/What was it for/)).toHaveValue("Tacos");
  });
});

it("starts over after the page is left, so cancelled changes don't come back", async () => {
  // Next.js hides pages this way instead of removing them.
  const page = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <TransactionForm today={TODAY} balanceAsOf={null} memory={{}} />
    </Activity>
  );
  const { rerender } = render(page("visible"));
  await userEvent.type(screen.getByLabelText(/^Amount/), "99");
  rerender(page("hidden"));
  rerender(page("visible"));
  expect(screen.getByLabelText(/^Amount/)).toHaveValue("");
});

describe("the bill question", () => {
  const question = { key: "pays:b1", kind: "pays" as const, billName: "Hello Mobile", billAmountCents: 4_500, dueOn: "2026-12-30" };
  const askAbout = async (kind: "pays" | "already_paid") => {
    vi.mocked(saveTransaction).mockResolvedValue({ question: { ...question, kind } });
    const view = showForm();
    await userEvent.type(screen.getByLabelText(/What was it for/), "Hello Mobile{Enter}");
    await screen.findByRole("heading", { level: 2 });
    return view;
  };

  it("shows only the question, and sends the answer with the same entry", async () => {
    const { container } = await askAbout("pays");
    expect(screen.getByRole("heading", { name: "Is this your Hello Mobile bill?" })).toHaveFocus();
    expect(screen.getByText(/\$45\.00, due Wed, Dec 30/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Amount/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await userEvent.click(screen.getByRole("button", { name: "Yes, mark it paid" }));
    await waitFor(() => expect(saveTransaction).toHaveBeenCalledTimes(2));
    expect(sent(1)).toMatchObject({ description: "Hello Mobile", answerFor: "pays:b1", answer: "yes" });
  });

  it("uses the decided words when the bill is already paid", async () => {
    await askAbout("already_paid");
    expect(
      screen.getByRole("heading", {
        name: "Looks like your Hello Mobile is already marked paid. Is this the same payment?",
      }),
    ).toBeInTheDocument();
  });

  it("can go back to the form without losing anything", async () => {
    await askAbout("pays");
    await userEvent.click(screen.getByRole("button", { name: "Go back and edit" }));
    expect(screen.getByLabelText(/What was it for/)).toHaveValue("Hello Mobile");
    expect(saveTransaction).toHaveBeenCalledTimes(1);
  });
});

describe("the list", () => {
  it("groups by day, with clear plus and minus amounts", async () => {
    const { container } = render(<TransactionList entries={entries} today={TODAY} />);
    expect(headings()).toEqual(["Today", "Yesterday", "Mon, Dec 29, 2025"]);
    expect(screen.getByText("−$23.50", { selector: "li:has(a[href='/transactions/a']) *" })).toBeInTheDocument();
    expect(screen.getByText("+$1,850.00")).toBeInTheDocument();
    expect(screen.getAllByText("Sample")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Pizza Palace" })).toHaveAttribute("href", "/transactions/a");
    await expectNoAxeViolations(container);
  });

  it("switches to categories, in the decided order", async () => {
    render(<TransactionList entries={entries} today={TODAY} />);
    await userEvent.click(screen.getByRole("radio", { name: "By category" }));
    expect(headings()).toEqual(["Eating out", "Transport", "Income"]);
    expect(screen.getByText("Yesterday")).toBeInTheDocument();
  });

  it("fixes a category with the keyboard, and says it will remember", async () => {
    vi.mocked(changeCategory).mockResolvedValue("saved");
    render(<TransactionList entries={entries} today={TODAY} />);
    screen.getByRole("button", { name: "Eating out, change category for Pizza Palace" }).focus();
    await userEvent.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(within(menu).getAllByRole("menuitem")).toHaveLength(12);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Fun" }));

    expect(changeCategory).toHaveBeenCalledWith("a", "Fun");
    const message = "Changed to Fun. We'll use that for Pizza Palace from now on.";
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(message));
    // Also right under the entry, so it's visible after scrolling down.
    const item = screen.getByRole("link", { name: "Pizza Palace" }).closest("li");
    expect(item).toHaveTextContent(message);
  });

  it("shows the new category right away, before saving finishes", async () => {
    let finish = () => {};
    vi.mocked(changeCategory).mockReturnValue(new Promise((resolve) => (finish = () => resolve("saved"))));
    render(<TransactionList entries={entries} today={TODAY} />);
    await userEvent.click(screen.getByRole("button", { name: /^Eating out, change/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Fun" }));
    expect(await screen.findByRole("button", { name: /^Fun, change/ })).toBeInTheDocument();
    finish();
    expect(await screen.findAllByText(/Changed to Fun/)).not.toHaveLength(0);
  });

  it("puts the old category back if saving fails", async () => {
    vi.mocked(changeCategory).mockRejectedValue(new Error("offline"));
    render(<TransactionList entries={entries} today={TODAY} />);
    await userEvent.click(screen.getByRole("button", { name: /^Eating out, change/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Fun" }));
    expect(await screen.findAllByText(/couldn't change that/)).not.toHaveLength(0);
    expect(await screen.findByRole("button", { name: /^Eating out, change/ })).toBeInTheDocument();
  });

  it("shows 50 at a time", async () => {
    render(<TransactionList entries={Array.from({ length: 60 }, (_, i) => entry(`e${i}`))} today={TODAY} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(50);
    await userEvent.click(screen.getByRole("button", { name: "Show 10 more" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(60);
    expect(screen.queryByRole("button", { name: /more/ })).not.toBeInTheDocument();
  });

  it("explains an empty list, and offers a retry when loading fails", async () => {
    vi.mocked(listTransactions).mockResolvedValueOnce([]);
    render(await TransactionsSection());
    expect(screen.getByText(/Nothing here yet/)).toBeInTheDocument();
    vi.mocked(listTransactions).mockResolvedValueOnce(null);
    render(await TransactionsSection());
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows a note after a change, and ignores made-up ones", async () => {
    const show = async (note: string) =>
      render(<>{await TransactionNoteAlert({ searchParams: Promise.resolve({ note }) })}</>);
    await show("<b>hello</b>");
    await show("toString");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await show("added");
    expect(screen.getByRole("status")).toHaveTextContent("Added to your list.");
  });
});

describe("the bill question's words", () => {
  it.each([
    ["Rent", "Is this your Rent bill?"],
    ["Water bill", "Is this your Water bill?"],
  ])("asks naturally about %s", (billName, title) => {
    const question = { key: "k", kind: "pays" as const, billName, billAmountCents: 3_200, dueOn: TODAY };
    render(<BillQuestionStep question={question} isPending={false} onAnswer={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
  });
});

describe("deleting", () => {
  it("asks first, and says if a bill goes back to not paid", async () => {
    vi.mocked(getTransaction).mockResolvedValue(entry("a", { description: "Hello Mobile" }));
    vi.mocked(loadBills).mockResolvedValue([]);
    vi.mocked(findBillPaidBy).mockResolvedValue({
      id: "b1", name: "Hello Mobile", amountCents: 4_500, dueOn: "2026-12-30", repeats: "monthly", dueDay: null,
      foundName: null, isPaid: true, lastPaidOn: TODAY,
    });
    const { container } = render(await DeleteTransaction({ id: "a" }));
    expect(screen.getByText(/This also marks Hello Mobile as not paid/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete entry" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep it" })).toHaveAttribute("href", "/transactions/a");
    await expectNoAxeViolations(container);
  });

  it("is kind when the entry is already gone", async () => {
    vi.mocked(getTransaction).mockResolvedValue("missing");
    render(await DeleteTransaction({ id: "a" }));
    expect(screen.getByText(/couldn't find that entry/)).toBeInTheDocument();
  });
});
