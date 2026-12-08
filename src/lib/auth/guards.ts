import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRoleHomePath } from "@/lib/auth/redirects";
import type { AppRole, Profile, StaffRole } from "@/lib/auth/types";

/**
 * Every protected route resolves the session twice — once in the layout and
 * once in the page — and each resolution costs two Supabase round trips
 * (validate the JWT, then read the profile). `cache` scopes the result to the
 * request, so the second caller reuses the first caller's work.
 */
export type SessionUser = {
  id: string;
  email: string | null;
};

/**
 * Resolves the signed-in user without calling the Auth server.
 *
 * `getUser()` costs a network round trip on every single request. This project
 * signs JWTs with asymmetric ES256 keys, so `getClaims()` can verify the token
 * locally instead; auth-js keeps the JWKS in a module-level cache, so the keys
 * are fetched once per server process rather than once per request.
 *
 * Local verification does not notice a session revoked server-side mid-token,
 * but `requireAuthenticated` still reads the profile row on every request, so a
 * blocked or deleted account is rejected immediately regardless.
 */
async function resolveSessionUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<SessionUser | null> {
  try {
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!error && claims?.sub) {
      return {
        id: claims.sub,
        email: typeof claims.email === "string" ? claims.email : null,
      };
    }
  } catch {
    // Fall through to the Auth server below.
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user ? { id: user.id, email: user.email ?? null } : null;
}

export const getCurrentSessionWithProfile = cache(async function getCurrentSessionWithProfile() {
  const supabase = await createClient();
  const user = await resolveSessionUser(supabase);

  if (!user) {
    return { user: null, profile: null };
  }

  const { data: profileBySession } = await supabase
    .from("profiles")
    .select("id,email,display_name,role,status,is_primary_admin,created_at,updated_at")
    .eq("id", user.id)
    .maybeSingle<Profile>();

  let profile = profileBySession;

  if (!profile) {
    const adminClient = createAdminClient();
    const { data: profileByAdmin } = await adminClient
      .from("profiles")
      .select("id,email,display_name,role,status,is_primary_admin,created_at,updated_at")
      .eq("id", user.id)
      .maybeSingle<Profile>();
    profile = profileByAdmin;
  }

  return { user, profile };
});

/** Deduped per request too: `requireAuthenticated` runs in both layout and page. */
export const requireAuthenticated = cache(async function requireAuthenticated() {
  const { user, profile } = await getCurrentSessionWithProfile();

  if (!user || !profile) {
    redirect("/login");
  }

  if (profile.status === "blocked") {
    const supabase = await createClient();
    await supabase.auth.signOut();
    redirect("/login?error=Account%20is%20blocked.%20Contact%20admin.");
  }

  return { user, profile };
});

export async function requireAdmin() {
  const { user, profile } = await requireAuthenticated();

  if (profile.role !== "admin" || !profile.is_primary_admin) {
    redirect(`${getRoleHomePath(profile.role)}?error=Admin%20access%20required.`);
  }

  return { user, profile };
}

export async function requireAgent() {
  const { user, profile } = await requireAuthenticated();

  if (profile.role !== "agent") {
    redirect(`${getRoleHomePath(profile.role)}?error=Agent%20access%20required.`);
  }

  return { user, profile };
}

export async function requireActiveAgent() {
  const { user, profile } = await requireAgent();

  if (profile.status === "readonly") {
    redirect("/dashboard?error=Account%20is%20read-only.%20You%20can%20view%20data%20but%20cannot%20make%20changes.");
  }

  return { user, profile };
}

export async function requireStaffRole(role: StaffRole) {
  const { user, profile } = await requireAuthenticated();

  if (profile.role !== role) {
    redirect(`${getRoleHomePath(profile.role)}?error=Access%20denied.`);
  }

  return { user, profile };
}

export async function requireHr() {
  return requireStaffRole("hr");
}

export async function requireAccounts() {
  return requireStaffRole("accounts");
}

export async function requireAccountsUae() {
  return requireStaffRole("accounts_uae");
}

export async function requireManager() {
  return requireStaffRole("manager");
}

export async function requireActiveStaffRole(role: StaffRole) {
  const session = await requireStaffRole(role);

  if (session.profile.status === "readonly") {
    redirect(`${getRoleHomePath(role)}?error=Account%20is%20read-only.`);
  }

  return session;
}

export function isStaffRole(role: AppRole): role is StaffRole {
  return role === "hr" || role === "accounts" || role === "accounts_uae" || role === "manager";
}
