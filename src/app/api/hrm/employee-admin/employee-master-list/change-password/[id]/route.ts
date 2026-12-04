import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * PUT /api/hrm/employee-admin/employee-master-list/change-password/[id]
 * Edit Profile's "Change Password": hands the new password to the backend's admin password change
 * (PUT /users/{id}/change-password), which saves both the hashed password and the plain-text copy
 * older apps still read. The profile update (PUT /users/{id}) has no password field, so a password
 * sent with it is dropped. Administrators only (the backend checks the signed-in user's role).
 * Body: { newPassword }. The password is never logged or sent back.
 */
const REASON = "Changed by an administrator in Employee Admin (Edit Profile)";

function messageFrom(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  for (const key of ["error", "message"]) {
    if (typeof record[key] === "string" && record[key]) return record[key] as string;
  }
  const first = Object.values(record).find((value) => typeof value === "string" && value);
  return (first as string | undefined) ?? null;
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } | Promise<{ id: string }> }
) {
  const springUrl = process.env.SPRING_API_BASE_URL;
  if (!springUrl) {
    return NextResponse.json({ error: "Spring Boot API base not configured" }, { status: 500 });
  }

  const { id } = await Promise.resolve(params);
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid employee id." }, { status: 400 });
  }

  const token = req.cookies.get("vos_access_token")?.value;
  if (!token) {
    return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { newPassword?: unknown } | null;
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (!newPassword.trim()) {
    return NextResponse.json({ error: "Please enter the new password." }, { status: 400 });
  }

  // Keeps the password out of anything sent back, even if the backend's message quotes it.
  const scrub = (text: string) => text.split(newPassword).join("•••");

  try {
    const res = await fetch(`${springUrl.replace(/\/+$/, "")}/users/${id}/change-password`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ newPassword, reason: REASON }),
    });

    if (res.ok) return NextResponse.json({ success: true });

    const data = await res.json().catch(() => null);
    const backendMessage = messageFrom(data);
    let error: string;
    switch (res.status) {
      case 401:
        error = "Your session has expired. Please sign in again.";
        break;
      case 403:
        error = "Only administrators can change another employee's password.";
        break;
      case 404:
        error = "Employee not found.";
        break;
      case 400:
        error = backendMessage ? scrub(backendMessage) : "The new password was not accepted.";
        break;
      default:
        error = `The password could not be changed (error ${res.status}).`;
    }
    return NextResponse.json({ error }, { status: res.status >= 400 && res.status < 600 ? res.status : 502 });
  } catch {
    console.error("[change-password proxy] the backend could not be reached");
    return NextResponse.json({ error: "The password service could not be reached. Please try again." }, { status: 502 });
  }
}
