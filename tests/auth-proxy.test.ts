import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { updateSession } from "@/lib/supabase/proxy";

// Pretend Supabase: each test decides whether someone is signed in.
const fake = vi.hoisted(() => ({ user: null as null | { id: string } }));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: fake.user }, error: null }) },
  }),
}));

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key-not-real");
});

afterEach(() => {
  vi.unstubAllEnvs();
  fake.user = null;
});

function visit(path: string) {
  return updateSession(new NextRequest(new URL(path, "http://localhost:3000")));
}

describe("the gatekeeper (proxy)", () => {
  it("sends signed-out visitors from Home to Sign in", async () => {
    const response = await visit("/");
    expect(response.headers.get("location")).toBe("http://localhost:3000/sign-in");
  });

  it("lets signed-out visitors open Sign in", async () => {
    const response = await visit("/sign-in");
    expect(response.headers.get("location")).toBeNull();
  });

  it("sends signed-in people from Sign in to Home", async () => {
    fake.user = { id: "11111111-1111-1111-1111-111111111111" };
    const response = await visit("/sign-in");
    expect(response.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("lets signed-in people open More", async () => {
    fake.user = { id: "11111111-1111-1111-1111-111111111111" };
    const response = await visit("/more");
    expect(response.headers.get("location")).toBeNull();
  });

  it("says clearly which setting is missing, without showing any values", async () => {
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    await expect(visit("/")).rejects.toThrow(
      "Missing SUPABASE_PUBLISHABLE_KEY. Add it to .env.local",
    );
  });
});
