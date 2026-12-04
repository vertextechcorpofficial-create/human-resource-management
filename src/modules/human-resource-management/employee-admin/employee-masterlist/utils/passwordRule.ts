/**
 * The employee password rule, shared by Add Employee and Edit Profile. It matches the backend's own
 * rule for creating users and changing passwords: 8 to 64 characters, at least one lower-case letter
 * and one digit, using only letters, digits and the symbols listed below.
 */
const ALLOWED = /^[A-Za-z\d!@#$%^&*()_+\-=[\]{};':"\\|,.<>?`~]*$/;

export function validateEmployeePassword(pwd: string, options: { optional?: boolean } = {}): string | null {
  if (!pwd) return options.optional ? null : "Password is required.";
  if (pwd.length < 8) return "Password must be at least 8 characters long.";
  if (pwd.length > 64) return "Password must not exceed 64 characters.";
  if (!/[a-z]/.test(pwd)) return "Password must contain at least one lower-case letter.";
  if (!/\d/.test(pwd)) return "Password must contain at least one digit.";
  if (!ALLOWED.test(pwd)) {
    return "Password may only use letters, digits and these symbols: ! @ # $ % ^ & * ( ) _ + - = [ ] { } ; ' : \" \\ | , . < > ? ` ~";
  }
  return null;
}
