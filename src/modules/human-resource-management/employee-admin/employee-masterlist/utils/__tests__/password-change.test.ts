import { after, afterEach, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateEmployeePassword } from "../passwordRule";
import { saveProfileAndPassword } from "../saveProfileAndPassword";

// Edit Profile's password box: its own rule (15+ characters with upper case and a symbol) did not
// match Add Employee's or the backend's (8-64, a lower-case letter and a digit), and the password it
// collected was dropped by the profile update. These tests pin down the shared rule, the order of the
// two saves, and the call to the new change-password route.

describe("validateEmployeePassword (same rule as Add Employee and the backend)", () => {
  it("allows an empty box when the password is optional (Edit Profile: no change)", () => {
    assert.equal(validateEmployeePassword("", { optional: true }), null);
  });

  it("requires a password when it is not optional", () => {
    assert.match(String(validateEmployeePassword("")), /required/i);
  });

  it("accepts 8 characters with a lower-case letter and a digit", () => {
    assert.equal(validateEmployeePassword("abcdefg1"), null);
    assert.equal(validateEmployeePassword("Mapandan2027!"), null);
  });

  it("rejects what the backend would reject", () => {
    assert.match(String(validateEmployeePassword("abcdef1")), /at least 8/);
    assert.match(String(validateEmployeePassword("a1".repeat(33))), /64/);
    assert.match(String(validateEmployeePassword("ABCDEFG1")), /lower-case/i);
    assert.match(String(validateEmployeePassword("abcdefgh")), /digit/i);
    assert.match(String(validateEmployeePassword("abcd efg1")), /letters, digits/i);
    assert.match(String(validateEmployeePassword("abcdéfg1")), /letters, digits/i);
  });

  it("no longer demands 15 characters, an upper-case letter or a symbol", () => {
    assert.equal(validateEmployeePassword("lowercase123"), null);
  });
});

describe("saveProfileAndPassword", () => {
  it("saves the profile first, then changes the password", async () => {
    const order: string[] = [];
    const result = await saveProfileAndPassword(
      {
        updateProfile: async () => { order.push("profile"); },
        changePassword: async (pwd: string) => { order.push(`password:${pwd}`); },
      },
      "newpass123",
    );
    assert.deepEqual(order, ["profile", "password:newpass123"]);
    assert.deepEqual(result, { passwordChanged: true });
  });

  it("only saves the profile when the password box is empty", async () => {
    const order: string[] = [];
    const result = await saveProfileAndPassword(
      {
        updateProfile: async () => { order.push("profile"); },
        changePassword: async () => { order.push("password"); },
      },
      "",
    );
    assert.deepEqual(order, ["profile"]);
    assert.deepEqual(result, { passwordChanged: false });
  });

  it("does not change the password when the profile could not be saved", async () => {
    let passwordCalled = false;
    await assert.rejects(
      saveProfileAndPassword(
        {
          updateProfile: async () => { throw new Error("profile failed"); },
          changePassword: async () => { passwordCalled = true; },
        },
        "newpass123",
      ),
      /profile failed/,
    );
    assert.equal(passwordCalled, false);
  });

  it("reports a failed password change instead of pretending it worked", async () => {
    const result = await saveProfileAndPassword(
      {
        updateProfile: async () => {},
        changePassword: async () => { throw new Error("Only administrators can change another employee's password."); },
      },
      "newpass123",
    );
    assert.deepEqual(result, {
      passwordChanged: false,
      passwordError: "Only administrators can change another employee's password.",
    });
  });
});

describe("changeEmployeePasswordSpring (screen → this app's route)", () => {
  type Call = { url: string; method?: string; body: unknown };
  const calls: Call[] = [];
  let reply: { status: number; body: unknown } = { status: 200, body: { success: true } };
  const realFetch = globalThis.fetch;
  let changeEmployeePasswordSpring: (id: number, newPassword: string) => Promise<void>;

  before(async () => {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    ({ changeEmployeePasswordSpring } = await import("../../providers/springProvider"));
  });

  after(() => {
    globalThis.fetch = realFetch;
  });

  afterEach(() => {
    calls.length = 0;
    reply = { status: 200, body: { success: true } };
  });

  it("sends the new password to the change-password route for that employee", async () => {
    await changeEmployeePasswordSpring(42, "newpass123");
    assert.deepEqual(calls, [{
      url: "/api/hrm/employee-admin/employee-master-list/change-password/42",
      method: "PUT",
      body: { newPassword: "newpass123" },
    }]);
  });

  it("fails with the route's own message", async () => {
    reply = { status: 403, body: { error: "Only administrators can change another employee's password." } };
    await assert.rejects(changeEmployeePasswordSpring(42, "newpass123"), /Only administrators/);
  });
});
