import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Current user and profile, verified against the Auth server (never trusts the cookie alone). */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) return null;
  return { user, profile };
});

export async function requireUser(next = "/compte") {
  const session = await getCurrentUser();
  if (!session) redirect(`/connexion?next=${encodeURIComponent(next)}`);
  return session;
}

export async function requireAdmin() {
  const session = await getCurrentUser();
  if (!session) redirect("/connexion?next=/admin");
  if (session.profile.role !== "admin") redirect("/");
  return session;
}
