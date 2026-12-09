import { z } from "zod";
import { PASSWORD_PATTERN, newPasswordSchema } from "@/lib/password-rule";

/**
 * The password rule is the backend's own, shared by every screen that sets a password
 * (see @/lib/password-rule). passwordRegex is kept for code that imports it.
 */
export const passwordRegex = PASSWORD_PATTERN;

export const ChangePasswordSchema = z.object({
    oldPassword: z.string().min(1, "Old password is required"),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
});

export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export interface ChangePasswordRequest {
    oldPassword: string;
    newPassword: string;
}

export interface ChangePasswordResponse {
    success: boolean;
    message?: string;
    token?: string;
}
