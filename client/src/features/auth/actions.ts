"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { backend } from "@/lib/backend";
import { COOKIE_NAME } from "@/lib/config";

export type LoginState = { error?: string; username?: string };

/** Runs on the Next.js server: the password goes from the form to the API and is never kept or returned. */
export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password)
    return { error: "Enter your username and your password.", username };

  let res: Response;
  try {
    res = await backend("/auth/login", {
      method: "POST",
      body: { username, password },
    });
  } catch {
    return {
      error:
        "We can't reach the service right now. Please try again in a moment.",
      username,
    };
  }

  if (res.status === 401)
    return { error: "That username or password isn't right.", username };
  if (res.status === 429)
    return {
      error: "Too many attempts. Wait a few minutes, then try again.",
      username,
    };
  if (!res.ok)
    return {
      error: "Something went wrong on our side. Please try again.",
      username,
    };

  // backend() has already handed the encrypted _ras cookie to the browser.
  redirect("/dashboard");
}

export async function logout() {
  try {
    await backend("/auth/logout", { method: "POST" });
  } finally {
    (await cookies()).delete(COOKIE_NAME);
  }
  redirect("/login");
}
