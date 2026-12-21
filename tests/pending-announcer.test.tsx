import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PendingAnnouncer from "@/components/auth/PendingAnnouncer";

describe("PendingAnnouncer", () => {
  it("says the message while the form is being sent, and nothing otherwise", () => {
    const { rerender } = render(<PendingAnnouncer pending={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("");
    rerender(<PendingAnnouncer pending message="Saving…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saving…");
  });

  // Bug found on a 320px phone screen: a size of plain 1 meant "100%" in MUI,
  // so this hidden box was as wide as the page and caused sideways scrolling.
  it("stays 1 pixel big so it never makes the page scroll sideways", () => {
    render(<PendingAnnouncer pending={false} />);
    const style = getComputedStyle(screen.getByRole("status"));
    expect(style.width).toBe("1px");
    expect(style.height).toBe("1px");
    expect(style.overflow).toBe("hidden");
  });
});
