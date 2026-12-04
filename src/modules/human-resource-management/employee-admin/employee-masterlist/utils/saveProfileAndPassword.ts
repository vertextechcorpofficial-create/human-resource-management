export type SaveResult = { passwordChanged: boolean; passwordError?: string };

/**
 * Edit Profile's save: the profile first, then (only if a new password was typed and the profile
 * was saved) the password, through its own endpoint. The profile update cannot change a password,
 * so the two are separate calls. A failed profile save is passed on (the password is left alone);
 * a failed password change is reported in the result, because the profile is already saved by then.
 */
export async function saveProfileAndPassword(
  steps: { updateProfile: () => Promise<void>; changePassword: (newPassword: string) => Promise<void> },
  newPassword: string | undefined,
): Promise<SaveResult> {
  await steps.updateProfile();
  if (!newPassword) return { passwordChanged: false };
  try {
    await steps.changePassword(newPassword);
    return { passwordChanged: true };
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : "The password could not be changed.";
    return { passwordChanged: false, passwordError: message };
  }
}
