import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(app)/page";

// These parts read the sign-in cookie on the server; they have their own checks.
vi.mock("@/components/auth/SignedInAs", () => ({ default: () => null }));
vi.mock("@/components/safe-to-spend/SafeToSpendCard", () => ({ default: () => null }));
vi.mock("@/components/bills/FoundBillsNote", () => ({ default: () => null }));
vi.mock("@/components/home/SampleDataNotice", () => ({ default: () => null }));

describe("Home page", () => {
  it("shows exactly one main heading with the app's welcome text", () => {
    render(<HomePage />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Safe to spend");
  });

  it("puts the content inside a main landmark for screen readers", () => {
    render(<HomePage />);

    const main = screen.getByRole("main");
    expect(main).toContainElement(screen.getByRole("heading", { level: 1 }));
  });
});
