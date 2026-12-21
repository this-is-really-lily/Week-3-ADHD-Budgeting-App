import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/(app)/page";

// "Signed in as …" reads the sign-in cookie on the server; it has its own checks.
vi.mock("@/components/auth/SignedInAs", () => ({ default: () => null }));
vi.mock("@/components/home/SampleDataNotice", () => ({ default: () => null }));

describe("Home page", () => {
  it("shows exactly one main heading with the app's welcome text", () => {
    render(<HomePage />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Safe to Spend — coming together");
  });

  it("puts the content inside a main landmark for screen readers", () => {
    render(<HomePage />);

    const main = screen.getByRole("main");
    expect(main).toContainElement(screen.getByRole("heading", { level: 1 }));
  });
});
