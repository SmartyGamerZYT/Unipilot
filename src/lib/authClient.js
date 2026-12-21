import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

const NEON_AUTH_URL =
  import.meta.env.VITE_NEON_AUTH_URL ||
  "https://ep-crimson-surf-billfdrq.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth";

export const ADMIN_EMAIL = "kshitijpawar33@gmail.com";

export const authClient = createAuthClient(NEON_AUTH_URL, {
  adapter: BetterAuthReactAdapter(),
});

/**
 * Retrieve a fresh EdDSA JWT from Neon Auth for authenticating FastAPI requests.
 */
export async function getNeonAuthToken() {
  try {
    const res = await authClient.token();
    const token = res?.data?.token;
    if (token) {
      localStorage.setItem("unipilot_token", token);
      return token;
    }
  } catch (err) {
    console.warn("[UniPilot Auth] Could not fetch Neon Auth JWT:", err?.message || err);
  }
  return null;
}

/**
 * Check whether the currently authenticated Neon Auth session belongs to the
 * single designated admin account signed in with Google OAuth.
 */
export async function isGoogleAdminSession(sessionUser) {
  if (!sessionUser?.email) return false;
  if (sessionUser.email.toLowerCase() !== ADMIN_EMAIL) return false;
  try {
    const accountsRes = await authClient.listAccounts();
    const accounts = Array.isArray(accountsRes?.data) ? accountsRes.data : [];
    return accounts.some((acc) => String(acc?.providerId || "").toLowerCase() === "google");
  } catch {
    return false;
  }
}
