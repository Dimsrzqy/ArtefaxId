import { createClient } from "./server";
import { getSupabaseConfig } from "./config";

export type UserRole = "admin" | "karyawan";
export type AccountStatus = "menunggu" | "aktif" | "nonaktif";

export interface UserProfile {
  id: string;
  full_name: string;
  whatsapp_number: string;
  role: UserRole;
  status: AccountStatus;
}

export async function getCurrentSession() {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return { isConfigured: false, user: null, profile: null as UserProfile | null };
  }

  const supabase = await createClient();
  if (!supabase) {
    return { isConfigured: false, user: null, profile: null as UserProfile | null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { isConfigured: true, user: null, profile: null as UserProfile | null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, whatsapp_number, role, status")
    .eq("id", user.id)
    .single<UserProfile>();

  if (process.env.DEV_FORCE_ADMIN === "true") {
    return {
      isConfigured: true,
      user,
      profile: {
        id: user.id,
        full_name:
          profile?.full_name ??
          (user.user_metadata?.full_name as string | undefined) ??
          user.email ??
          "Admin Sementara",
        whatsapp_number: profile?.whatsapp_number ?? "62",
        role: "admin",
        status: "aktif",
      } satisfies UserProfile,
    };
  }

  return {
    isConfigured: true,
    user,
    profile: profile ?? null,
  };
}
