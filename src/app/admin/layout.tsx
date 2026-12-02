import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { MobileAdminNav } from "@/components/admin/mobile-admin-nav";
import { NotificationsMenu } from "@/components/admin/notifications";
import { AdminNav } from "@/components/admin/sidebar";
import { Logo } from "@/components/site/logo";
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
    <div className="min-h-screen bg-[#f7f6f2]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#11100e] text-[#fffefa] shadow-[0_5px_24px_rgba(17,16,14,0.16)]">
        <div className="flex h-[4.25rem] items-center gap-3 px-4 sm:px-6 lg:px-7">
          <MobileAdminNav assistantName={eric?.assistant_name} />
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <span className="hidden h-6 w-px bg-white/15 sm:block" />
            <span className="hidden text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-white/45 sm:block">Administration</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/" className="hidden items-center gap-2 rounded-full border border-white/15 px-3.5 py-2 text-xs font-medium text-white/70 hover:border-white/30 hover:bg-white/5 hover:text-white sm:flex">
              Voir le site <ExternalLink className="size-3.5" aria-hidden />
            </Link>
            {/* Portal target for the voice assistant launcher (EricButton, root layout). */}
            <span id="eric-header-slot" className="contents" />
            <NotificationsMenu
              items={[
                { href: "/admin/demandes?statut=pending", label: "Nouvelles demandes", count: pending.count ?? 0 },
                { href: "/admin/devis?statut=accepted", label: "Devis acceptés à confirmer", count: toConfirm },
                { href: "/admin/messages", label: "Messages non lus", count: messages.count ?? 0 },
              ]}
            />
            <span className="grid size-9 place-items-center rounded-full border border-[#d6bd83]/50 bg-[#c7a45b] text-xs font-bold text-[#17140e] shadow-[0_2px_12px_rgba(199,164,91,0.18)]" title={profile.email} aria-hidden>{initials}</span>
          </div>
        </div>
      </header>
      <div className="mx-auto flex min-h-[calc(100vh-4.25rem)] max-w-[1920px]">
        <aside className="sticky top-[4.25rem] hidden h-[calc(100vh-4.25rem)] w-[16.25rem] shrink-0 flex-col overflow-y-auto border-r border-white/8 bg-[#151411] px-3.5 py-5 lg:flex">
          <AdminNav assistantName={eric?.assistant_name} />
          <div className="mt-6 border-t border-white/10 px-3 pt-4">
            <p className="text-[0.62rem] font-medium uppercase tracking-[0.18em] text-white/35">ESIL-LOCATION</p>
            <p className="mt-1 text-[0.68rem] text-white/45">Espace de gestion</p>
          </div>
        </aside>
        <main id="contenu" className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-7 lg:px-9 lg:py-9 xl:px-10">
          <div className="mx-auto w-full max-w-[1560px]">{children}</div>
        </main>
      </div>
    </div>
  );
}