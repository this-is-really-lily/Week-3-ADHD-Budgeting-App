import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { confirmFoundBill, dismissFoundBill, saveBill, undoNotABill } from "@/app/actions/bills";
import BillEditor from "@/components/bills/BillEditor";
import BillForm from "@/components/bills/BillForm";
import BillNoteAlert from "@/components/bills/BillNoteAlert";
import BillsSection from "@/components/bills/BillsSection";
import FoundBillsNote from "@/components/bills/FoundBillsNote";
import RemoveBill from "@/components/bills/RemoveBill";
import type { FoundBill } from "@/lib/bills/find";
import { getBill, loadBillsAndFound, type SavedBill } from "@/lib/bills/store";
import { addDays, todayIn } from "@/lib/dates";
import { expectNoAxeViolations } from "./helpers/axe";

vi.mock("@/app/actions/bills", () => ({
  saveBill: vi.fn(),
  confirmFoundBill: vi.fn(),
  dismissFoundBill: vi.fn(),
  removeBill: vi.fn(),
  undoNotABill: vi.fn(),
}));
vi.mock("@/lib/bills/store", () => ({ loadBillsAndFound: vi.fn(), getBill: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireSignedIn: async () => ({ supabase: {}, user: { id: "u1" } }) }));
vi.mock("@/lib/auth/settings", () => ({ getTimeZone: async () => "UTC" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const TODAY = todayIn("UTC");
const bill = (id: string, changes: Partial<SavedBill> = {}): SavedBill => ({
  id, name: "Hello Mobile", amountCents: 4_500, dueOn: addDays(TODAY, 2), repeats: "monthly", dueDay: null, foundName: null,
  isPaid: false, lastPaidOn: null, isConfirmed: true, isAddedByHand: true, isDismissed: false, isSample: false, ...changes,
});
const water: FoundBill = {
  from: "t1", name: "City Water", amountCents: 3_000, repeats: "monthly", dueOn: addDays(TODAY, 5), dueDay: 4,
  lastPaidOn: addDays(TODAY, -25), timesSeen: 2, isSample: false,
};
const load = (bills: SavedBill[], found: FoundBill[] = []) => vi.mocked(loadBillsAndFound).mockResolvedValue({ bills, found });

beforeEach(() => {
  vi.clearAllMocks();
  for (const action of [saveBill, confirmFoundBill, dismissFoundBill, undoNotABill]) vi.mocked(action).mockResolvedValue({});
});

describe("the Bills list", () => {
  it("shows bills soonest first, with links to edit", async () => {
    load([bill("later", { name: "Rent", dueOn: addDays(TODAY, 9) }), bill("soon", { isSample: true })]);
    const { container } = render(await BillsSection());
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Hello Mobile", "Rent"]);
    expect(screen.getByRole("link", { name: "Rent" })).toHaveAttribute("href", "/bills/later");
    expect(screen.getByText(/Monthly · Sample/)).toBeInTheDocument();
    expect(screen.queryByText(/We found/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("explains an empty list, and a failed one", async () => {
    load([]);
    const { unmount } = render(await BillsSection());
    expect(screen.getByText(/No bills here yet/)).toBeInTheDocument();
    unmount();
    vi.mocked(loadBillsAndFound).mockResolvedValue(null);
    render(await BillsSection());
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("asks about each found bill, and says which one each button is for", async () => {
    load([], [water, { ...water, from: "t2", name: "Rent" }]);
    const { container } = render(await BillsSection());
    expect(screen.getByRole("heading", { name: "We found 2 bills" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit : City Water" })).toHaveAttribute("href", "/bills/add?from=t1");
    await expectNoAxeViolations(container);

    await userEvent.click(screen.getByRole("button", { name: /Yes, it's a bill.*Rent/ }));
    expect(vi.mocked(confirmFoundBill).mock.calls[0][1].get("from")).toBe("t2");
    await userEvent.click(screen.getByRole("button", { name: /Not a bill.*City Water/ }));
    expect(vi.mocked(dismissFoundBill).mock.calls[0][1].get("from")).toBe("t1");
  });

  it("shows a kind message on the card if an answer can't be saved", async () => {
    vi.mocked(confirmFoundBill).mockResolvedValue({ formError: "That didn't work just now." });
    load([], [water]);
    render(await BillsSection());
    await userEvent.click(screen.getByRole("button", { name: /Yes, it's a bill/ }));
    expect(await within(screen.getAllByRole("listitem")[0]).findByRole("alert")).toHaveTextContent("didn't work");
  });
});

describe("the note on Home", () => {
  it("shows one calm line only when something was found", async () => {
    load([], [water]);
    const { rerender, container } = render(await FoundBillsNote());
    expect(screen.getByRole("link", { name: "We found 1 bill. Is it right?" })).toHaveAttribute("href", "/bills");
    load([bill("a")]);
    rerender(<>{await FoundBillsNote()}</>);
    expect(container).toBeEmptyDOMElement();
    vi.mocked(loadBillsAndFound).mockResolvedValue(null);
    expect(await FoundBillsNote()).toBeNull();
  });
});

describe("the bill form", () => {
  const sent = () => Object.fromEntries(vi.mocked(saveBill).mock.calls[0][1]);

  it("adds a bill, monthly unless changed", async () => {
    const { container } = render(<BillForm today={TODAY} />);
    await userEvent.type(screen.getByLabelText(/^Bill name/), "Rent");
    await userEvent.type(screen.getByLabelText(/^Amount/), "900");
    await userEvent.type(screen.getByLabelText(/^Next due date/), addDays(TODAY, 3));
    await userEvent.click(screen.getByRole("button", { name: "Add bill" }));
    await waitFor(() => expect(saveBill).toHaveBeenCalled());
    expect(sent()).toEqual({ name: "Rent", amount: "900", repeats: "monthly", dueOn: addDays(TODAY, 3) });
    await expectNoAxeViolations(container);
  });

  it("shows what to fix and moves there", async () => {
    vi.mocked(saveBill).mockResolvedValue({ fieldErrors: { amount: "Type an amount, like 45.00." } });
    render(<BillForm today={TODAY} />);
    await userEvent.type(screen.getByLabelText(/^Bill name/), "Rent{Enter}");
    expect(await screen.findByText("Type an amount, like 45.00.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Amount/)).toHaveFocus();
    expect(screen.getByLabelText(/^Bill name/)).toHaveValue("Rent");
  });

  it("explains a date that has passed", () => {
    render(<BillForm today={TODAY} values={{ name: "Rent", amount: "9", repeats: "monthly", dueOn: addDays(TODAY, -1) }} />);
    expect(screen.getByText(/count the bill as not paid yet/)).toBeInTheDocument();
  });

  it("forgets cancelled typing when the page is left", async () => {
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <BillForm today={TODAY} />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    await userEvent.type(screen.getByLabelText(/^Bill name/), "Oops");
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(screen.getByLabelText(/^Bill name/)).toHaveValue("");
  });

  it("opens a found bill filled in, and sends where it came from", async () => {
    load([], [water]);
    render(await BillEditor({ from: "t1" }));
    expect(screen.getByLabelText(/^Amount/)).toHaveValue("30.00");
    await userEvent.click(screen.getByRole("button", { name: "Save this bill" }));
    await waitFor(() => expect(saveBill).toHaveBeenCalled());
    expect(sent()).toMatchObject({ from: "t1", name: "City Water", dueOn: water.dueOn });
  });

  it("offers Delete for theirs and 'not a bill' for found ones", async () => {
    load([bill("a"), bill("b", { isAddedByHand: false, isPaid: true, isSample: true })]);
    const { unmount } = render(await BillEditor({ id: "a" }));
    expect(screen.getByRole("link", { name: "Delete this bill" })).toHaveAttribute("href", "/bills/a/remove");
    unmount();
    render(await BillEditor({ id: "b" }));
    expect(screen.getByRole("link", { name: "This isn't a bill" })).toBeInTheDocument();
    expect(screen.getByText(/The latest one is paid/)).toBeInTheDocument();
    expect(screen.getByText(/This is a sample bill/)).toBeInTheDocument();
  });

  it("is kind when the bill is gone", async () => {
    load([]);
    render(await BillEditor({ id: "gone" }));
    expect(screen.getByRole("link", { name: "Back to Bills" })).toBeInTheDocument();
  });
});

describe("removing and undoing", () => {
  it("says what will happen for each kind", async () => {
    vi.mocked(getBill).mockResolvedValue(bill("a"));
    const { unmount, container } = render(await RemoveBill({ id: "a" }));
    expect(screen.getByRole("button", { name: "Delete bill" })).toBeInTheDocument();
    expect(screen.getByText("You can't undo this.")).toBeInTheDocument();
    await expectNoAxeViolations(container);
    unmount();
    vi.mocked(getBill).mockResolvedValue(bill("a", { isAddedByHand: false }));
    render(await RemoveBill({ id: "a" }));
    expect(screen.getByRole("button", { name: "It's not a bill" })).toBeInTheDocument();
  });

  it("shows Undo after 'Not a bill', and takes the keyboard's place there", async () => {
    const searchParams = Promise.resolve({ note: "not-a-bill", bill: "b1" });
    const { container } = render(await BillNoteAlert({ searchParams }));
    expect(screen.getByRole("status").parentElement).toHaveFocus();
    await expectNoAxeViolations(container);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(vi.mocked(undoNotABill).mock.calls[0][1].get("id")).toBe("b1");
  });

  it("shows only known notes, and no Undo on others", async () => {
    render(<>{await BillNoteAlert({ searchParams: Promise.resolve({ note: "added", bill: "b1" }) })}</>);
    expect(screen.getByRole("status")).toHaveTextContent("Added.");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(await BillNoteAlert({ searchParams: Promise.resolve({ note: "<b>hi</b>" }) })).toBeNull();
  });
});
