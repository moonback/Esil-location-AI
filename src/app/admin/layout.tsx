import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { MobileAdminNav } from "@/components/admin/mobile-admin-nav";
import { NotificationsMenu } from "@/components/admin/notifications";
import { AdminNav } from "@/components/admin/sidebar";
import { Logo } from "@/components/site/logo";
import { EricButton } from "@/components/eric/eric-button";
import { requireAdmin } from "@/lib/auth";
import { getEricSettings } from "@/lib/eric/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "Administration", template: "%s | Admin ESIL-LOCATION" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  // Every admin page is behind this check; each Server Action re-checks the role too, and RLS backs both.
  const { profile } = await requireAdmin();
  const db = await createClient();
  const [pending, accepted, messages, eric] = await Promise.all([
    db.from("quote_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("quotes").select("id, rentals(id)", { count: "exact" }).eq("status", "accepted"),
    db.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
    getEricSettings(db),
  ]);
  const toConfirm = (accepted.data ?? []).filter((q) => !q.rentals).length; // rentals.quote_id is unique: one-to-one
  const initials = ((profile.first_name?.[0] ?? "") + (profile.last_name?.[0] ?? "")).toUpperCase() || "A";

  return (
    <div className="bg-background flex min-h-screen flex-col">
      <header className="bg-ink text-paper sticky top-0 z-40 border-b border-white/10">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <MobileAdminNav />
          <Logo />
          <div className="ml-auto flex items-center gap-2">
            <Link href="/" className="text-paper/75 hover:text-brass hidden items-center gap-1.5 text-sm sm:flex">
              Voir le site <ExternalLink className="size-3.5" aria-hidden />
            </Link>
            <NotificationsMenu
              items={[
                { href: "/admin/demandes?statut=pending", label: "Nouvelles demandes", count: pending.count ?? 0 },
                { href: "/admin/devis?statut=accepted", label: "Devis acceptés à confirmer", count: toConfirm },
                { href: "/admin/messages", label: "Messages non lus", count: messages.count ?? 0 },
              ]}
            />
            <span className="bg-brass text-ink grid size-8 place-items-center rounded-full text-xs font-bold" title={profile.email} aria-hidden>{initials}</span>
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <aside className="bg-ink sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col overflow-y-auto p-4 lg:flex">
          <AdminNav />
        </aside>
        <main id="contenu" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
      {eric?.enabled ? <EricButton placement="admin" /> : null}
    </div>
  );
}
