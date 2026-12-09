import { after, before, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

// Edit Profile's "Change Password" box used to send the new password with the profile update
// (PUT /users/{id}), which has no password field, so the password was silently dropped. This route
// hands it to the backend's admin password change instead (PUT /users/{id}/change-password, which
// saves both password columns). The backend is replaced by a stand-in fetch.

const SPRING = "http://spring.test";
type Call = { url: string; method?: string; headers: Record<string, string>; body: unknown };
const calls: Call[] = [];
let reply: { status: number; body: unknown } = { status: 200, body: { message: "Password changed" } };

const realFetch = globalThis.fetch;
const savedBase = process.env.SPRING_API_BASE_URL;
let PUT: (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;

before(async () => {
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method,
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    return new Response(JSON.stringify(reply.body), {
      status: reply.status,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
  ({ PUT } = await import("../route"));
});

after(() => {
  globalThis.fetch = realFetch;
  if (savedBase === undefined) delete process.env.SPRING_API_BASE_URL;
  else process.env.SPRING_API_BASE_URL = savedBase;
  mock.restoreAll();
});

beforeEach(() => {
  calls.length = 0;
  reply = { status: 200, body: { message: "Password changed" } };
  process.env.SPRING_API_BASE_URL = SPRING;
});

function call(id: string, body: unknown, token: string | null = "admin-token") {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.cookie = `vos_access_token=${token}`;
  const req = new NextRequest(`http://hrm.test/api/hrm/employee-admin/employee-master-list/change-password/${id}`, {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
  return PUT(req, { params: Promise.resolve({ id }) });
}

describe("PUT /api/hrm/employee-admin/employee-master-list/change-password/[id]", () => {
  it("hands the new password to the backend's admin password change, signed in as the current user", async () => {
    const res = await call("42", { newPassword: "newpass123" });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { success: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `${SPRING}/users/42/change-password`);
    assert.equal(calls[0].method, "PUT");
    assert.equal(calls[0].headers.authorization, "Bearer admin-token");
    assert.equal((calls[0].body as { newPassword: string }).newPassword, "newpass123");
    assert.match(String((calls[0].body as { reason?: string }).reason), /Edit Profile/);
  });

  it("refuses without a signed-in session and does not call the backend", async () => {
    const res = await call("42", { newPassword: "newpass123" }, null);
    assert.equal(res.status, 401);
    assert.equal(calls.length, 0);
  });

  it("refuses a missing or blank password and does not call the backend", async () => {
    assert.equal((await call("42", {})).status, 400);
    assert.equal((await call("42", { newPassword: "   " })).status, 400);
    assert.equal(calls.length, 0);
  });

  it("refuses an employee id that is not a number", async () => {
    assert.equal((await call("42abc", { newPassword: "newpass123" })).status, 400);
    assert.equal(calls.length, 0);
  });

  it("explains a refusal by the backend for users who are not administrators", async () => {
    reply = { status: 403, body: { error: "Forbidden" } };
    const res = await call("42", { newPassword: "newpass123" });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error, "Only administrators can change another employee's password.");
  });

  it("passes on the backend's reason when it rejects the password itself", async () => {
    reply = { status: 400, body: { newPassword: "Password must be between 8 to 64 Characters long." } };
    const res = await call("42", { newPassword: "short1" });
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /between 8 to 64/);
  });

  it("says so when the employee does not exist", async () => {
    reply = { status: 404, body: { message: "User not found" } };
    const res = await call("42", { newPassword: "newpass123" });
    assert.equal(res.status, 404);
    assert.match((await res.json()).error, /not found/i);
  });

  it("answers 500 without calling anything when the backend address is not configured", async () => {
    delete process.env.SPRING_API_BASE_URL;
    const res = await call("42", { newPassword: "newpass123" });
    assert.equal(res.status, 500);
    assert.equal(calls.length, 0);
  });

  it("never sends the password back in its answer", async () => {
    reply = { status: 400, body: { newPassword: "bad: secretpass9" } };
    const res = await call("42", { newPassword: "secretpass9" });
    assert.doesNotMatch(await res.text(), /secretpass9/);
  });
});
