import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/auth/types";

export function formatProfileDisplayName(
  profile: Pick<Profile, "display_name" | "email">,
) {
  const name = profile.display_name?.trim();
  return name || profile.email;
}

export async function buildProfileDisplayMap(ids: string[]) {
  const uniqueIds = [...new Set(ids.filter(Boolean))];
  if (uniqueIds.length === 0) {
    return {} as Record<string, string>;
  }

  const adminClient = createAdminClient();
  const { data } = await adminClient
    .from("profiles")
    .select("id,email,display_name")
    .in("id", uniqueIds)
    .returns<Pick<Profile, "id" | "email" | "display_name">[]>();

  return Object.fromEntries(
    (data ?? []).map((profile) => [profile.id, formatProfileDisplayName(profile)]),
  );
}

/** @deprecated Use buildProfileDisplayMap */
export const buildProfileEmailMap = buildProfileDisplayMap;

export function profileDisplayLabel(
  profileLabels: Record<string, string>,
  profileId: string | null | undefined,
) {
  if (!profileId) return "—";
  return profileLabels[profileId] ?? "Unknown user";
}

/** @deprecated Use profileDisplayLabel */
export const profileEmailLabel = profileDisplayLabel;

export async function getProfileDisplayName(profileId: string | null | undefined) {
  if (!profileId) {
    return "—";
  }
  const labels = await buildProfileDisplayMap([profileId]);
  return labels[profileId] ?? "Unknown user";
}
