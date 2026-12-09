import { z } from "zod";

/**
 * The one password rule for every screen that sets a password. It is the backend's own rule, the one it
 * enforces whenever it saves a password (creating a user, changing or resetting a password): 8 to 64
 * characters, at least one lower-case letter and one digit, and only letters, digits and the symbols
 * below. Screens check it first so the user sees the reason before anything is sent.
 * Keep this file identical in vos-web-v2 and human-resource-management.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 64;
export const PASSWORD_SYMBOLS = "! @ # $ % ^ & * ( ) _ + - = [ ] { } ; ' : \" \\ | , . < > ? ` ~";

const ALLOWED_CHARACTERS = /^[A-Za-z\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>?`~]*$/;

/** The whole rule as one pattern (for code that needs a RegExp). */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>?`~]{8,64}$/;

/** The first reason a password breaks the rule, or null when it is fine (or empty and optional). */
export function validatePassword(password: string, options: { optional?: boolean } = {}): string | null {
  if (!password) return options.optional ? null : "Password is required.";
  if (password.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  if (password.length > PASSWORD_MAX_LENGTH) return `Password must not exceed ${PASSWORD_MAX_LENGTH} characters.`;
  if (!/[a-z]/.test(password)) return "Password must contain at least one lower-case letter.";
  if (!/\d/.test(password)) return "Password must contain at least one digit.";
  if (!ALLOWED_CHARACTERS.test(password)) {
    return `Password may only use letters, digits and these symbols: ${PASSWORD_SYMBOLS}`;
  }
  return null;
}

export type PasswordChecklistItem = { id: "length" | "lower" | "digit" | "characters"; label: string; met: boolean };

/** The requirements as a checklist, for screens that tick them off while the user types. */
export function passwordChecklist(password: string): PasswordChecklistItem[] {
  return [
    {
      id: "length",
      label: `${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
      met: password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH,
    },
    { id: "lower", label: "One lower-case letter", met: /[a-z]/.test(password) },
    { id: "digit", label: "One digit (0-9)", met: /\d/.test(password) },
    {
      id: "characters",
      label: "Only letters, digits and common symbols (no spaces or accents)",
      met: password.length > 0 && ALLOWED_CHARACTERS.test(password),
    },
  ];
}

/** The rule as a form field (zod), for forms that validate with a schema. */
export const newPasswordSchema = z.string().superRefine((value, ctx) => {
  const problem = validatePassword(value);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});
