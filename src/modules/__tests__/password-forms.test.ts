import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ChangePasswordSchema as SharedSchema } from "@/modules/shared/change-password/types/change-password.schema";

// Every form that sets a password should accept exactly what the backend accepts when it saves one:
// 8 to 64 characters, at least one lower-case letter and one digit, only letters, digits and the
// backend's listed symbols. Before this change these forms asked for 8+ or 15+ characters with an
// upper-case letter and a symbol as well.

const ACCEPTED = ["abcdefg1", "lowercase123", "Mapandan2027!", "a1".repeat(32)];
const REFUSED = ["abcdef1", "a1".repeat(32) + "x", "ABCDEFG1", "abcdefgh", "abcd efg1", "abcdéfg1"];

describe("every change-password form uses the same rule", () => {
  const forms = {
    "user menu (shared)": SharedSchema,
  };

  for (const [name, schema] of Object.entries(forms)) {
    it(`${name}: accepts the backend's passwords and refuses the rest`, () => {
      for (const pwd of ACCEPTED) {
        const result = schema.safeParse({ oldPassword: "old", newPassword: pwd, confirmPassword: pwd });
        assert.ok(result.success, `${name} refused ${pwd}`);
      }
      for (const pwd of REFUSED) {
        const result = schema.safeParse({ oldPassword: "old", newPassword: pwd, confirmPassword: pwd });
        assert.ok(!result.success, `${name} accepted ${pwd}`);
      }
    });
  }

});
