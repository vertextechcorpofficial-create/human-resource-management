// Run: npm test  (or: node --import ./scripts/node-test-hooks.mjs --test src/lib/__tests__/lgu-leave-key-setting.test.ts)
// The LGU leave approval services talk to Directus with the server's key setting (DIRECTUS_STATIC_TOKEN) only. While
// the setting is missing they send no request at all, instead of falling back to a key written into the code; once it
// is set, every request carries exactly that key. Directus is faked; keys are never printed, only labelled.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";

process.env.NEXT_PUBLIC_API_BASE_URL = "http://directus.test";
delete process.env.DIRECTUS_STATIC_TOKEN; // the services are loaded while the setting is missing

// SHA-256 fingerprint of the Directus key that was once written into these services (not repeated here).
const WRITTEN_IN_KEY = "217dfd0087a5bde1aa9369fc1e0416404466cccd6ed57281a382f8f81da61f80";
const SETTING = "the-site-own-key";

let calls: (string | null)[] = []; // the Authorization header of every request
const originalFetch = globalThis.fetch;
type Services = {
  approval: { fetchApproverAssignments(approverId: number): Promise<unknown> };
  hierarchy: { fetchDepartments(): Promise<unknown> };
};
const services = {} as Services;

/** What a request carried: the setting, the written-in key, nothing, or something else. */
const label = (auth: string | null) =>
  auth === `Bearer ${SETTING}`
    ? "setting"
    : auth?.startsWith("Bearer ") && createHash("sha256").update(auth.slice(7)).digest("hex") === WRITTEN_IN_KEY
      ? "WRITTEN-IN KEY"
      : auth
        ? "other"
        : "none";

before(async () => {
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(new Headers(init?.headers).get("authorization"));
    return Response.json({ data: [] });
  }) as typeof fetch;
  services.approval = (await import("@/modules/human-resource-management/employee-admin/approval/lgu-leave-approval/services/lguLeaveApprovalService")).LguLeaveApprovalService;
  services.hierarchy = (await import("@/modules/human-resource-management/employee-admin/approval/lgu-leave-approval-hierarchy/services/lguLeaveHierarchyService")).LguLeaveHierarchyService;
});

after(() => {
  globalThis.fetch = originalFetch;
});

beforeEach(() => {
  calls = [];
  delete process.env.DIRECTUS_STATIC_TOKEN;
});

const asks = {
  approval: () => services.approval.fetchApproverAssignments(7),
  hierarchy: () => services.hierarchy.fetchDepartments(),
};

for (const [name, ask] of Object.entries(asks)) {
  test(`${name} service: without the key setting no request is sent`, async () => {
    await ask();
    assert.deepEqual(calls.map(label), [], "requests were sent without a key setting");
  });

  test(`${name} service: with the key setting every request carries exactly that key`, async () => {
    process.env.DIRECTUS_STATIC_TOKEN = SETTING;
    await ask();
    assert.ok(calls.length > 0, "no request was sent");
    assert.deepEqual([...new Set(calls.map(label))], ["setting"]);
  });
}
