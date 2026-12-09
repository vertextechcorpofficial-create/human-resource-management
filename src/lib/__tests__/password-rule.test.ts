import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { passwordChecklist, validatePassword, newPasswordSchema, PASSWORD_PATTERN } from "../password-rule";

// Every screen that sets a password should apply the backend's own rule (the one it enforces when it
// saves a password): 8 to 64 characters, at least one lower-case letter and one digit, and only letters,
// digits and the backend's listed symbols. Before this change the screens asked for three other rules
// (8+ with upper case and a symbol; 15+ with upper case and a symbol), so a password the backend accepts
// could be refused on one screen and accepted on another.

const ACCEPTED = ["abcdefg1", "lowercase123", "Mapandan2027!", "a1".repeat(32)];
const REFUSED: Array<[string, RegExp]> = [
  ["abcdef1", /at least 8/i],
  ["a1".repeat(32) + "x", /64/],
  ["ABCDEFG1", /lower-case/i],
  ["abcdefgh", /digit/i],
  ["abcd efg1", /letters, digits/i],
  ["abcdéfg1", /letters, digits/i],
];

describe("validatePassword (the backend's rule)", () => {
  it("accepts what the backend accepts", () => {
    for (const pwd of ACCEPTED) assert.equal(validatePassword(pwd), null, pwd);
  });

  it("refuses what the backend refuses, with a reason", () => {
    for (const [pwd, reason] of REFUSED) assert.match(String(validatePassword(pwd)), reason, pwd);
  });

  it("treats an empty password as missing unless it is optional", () => {
    assert.match(String(validatePassword("")), /required/i);
    assert.equal(validatePassword("", { optional: true }), null);
  });

  it("PASSWORD_PATTERN agrees with validatePassword", () => {
    for (const pwd of ACCEPTED) assert.ok(PASSWORD_PATTERN.test(pwd), pwd);
    for (const [pwd] of REFUSED) assert.ok(!PASSWORD_PATTERN.test(pwd), pwd);
  });
});

describe("passwordChecklist (what the screens show while typing)", () => {
  it("lists only the backend's requirements, not upper case or symbols", () => {
    const labels = passwordChecklist("").map((item) => item.label).join(" | ");
    assert.match(labels, /8 to 64 characters/);
    assert.match(labels, /lower-case/i);
    assert.match(labels, /digit/i);
    assert.doesNotMatch(labels, /upper-?case|special|15/i);
  });

  it("is all met exactly when validatePassword accepts", () => {
    for (const pwd of ACCEPTED) assert.ok(passwordChecklist(pwd).every((item) => item.met), pwd);
    for (const [pwd] of REFUSED) assert.ok(!passwordChecklist(pwd).every((item) => item.met), pwd);
  });
});

describe("newPasswordSchema", () => {
  it("newPasswordSchema reports the reason", () => {
    const result = newPasswordSchema.safeParse("abcdefgh");
    assert.ok(!result.success);
    assert.match(result.error.issues[0].message, /digit/i);
  });
});
