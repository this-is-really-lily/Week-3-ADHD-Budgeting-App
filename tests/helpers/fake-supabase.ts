import { vi } from "vitest";

// A pretend Supabase client for tests, so they never touch real accounts.
// It records every database call (table, what it did, and its filters) and
// answers with whatever the test asks for.

export type FakeCall = {
  table: string;
  op: string;
  args: unknown[];
  filters: unknown[][];
};

type FakeResult = { data?: unknown; error?: { code: string } | null; count?: number | null };
type Responder = (call: FakeCall) => FakeResult | undefined;

const calls: FakeCall[] = [];
let responder: Responder = () => undefined;

function from(table: string) {
  const call: FakeCall = { table, op: "", args: [], filters: [] };
  calls.push(call);

  const builder: Record<string, unknown> = {};
  for (const op of ["insert", "upsert", "update", "delete", "select"]) {
    builder[op] = (...args: unknown[]) => {
      call.op = op;
      call.args = args;
      return builder;
    };
  }
  for (const filter of ["eq", "is", "gte", "order", "limit"]) {
    builder[filter] = (...args: unknown[]) => {
      call.filters.push([filter, ...args]);
      return builder;
    };
  }
  builder.maybeSingle = () => builder;
  // Lets tests "await" the chain, like the real client.
  builder.then = (resolve: (value: FakeResult) => unknown, reject: (reason: unknown) => unknown) =>
    Promise.resolve({ data: null, error: null, count: 0, ...responder(call) }).then(resolve, reject);
  return builder;
}

export const fakeSupabase = {
  client: {
    from: vi.fn(from),
    auth: {
      getUser: vi.fn(),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
    },
  },
  calls,
  /** Decide what each database call returns. Return undefined for "worked, no data". */
  respond(next: Responder) {
    responder = next;
  },
  /** Pretend this person is signed in (or nobody, with null). */
  signIn(user: { id: string; email?: string } | null) {
    fakeSupabase.client.auth.getUser.mockResolvedValue({ data: { user }, error: null });
  },
  reset() {
    calls.length = 0;
    responder = () => undefined;
    vi.clearAllMocks();
  },
};

/** Calls made to one table with one kind of action, like ("settings", "update"). */
export function callsTo(table: string, op?: string): FakeCall[] {
  return calls.filter((call) => call.table === table && (!op || call.op === op));
}
