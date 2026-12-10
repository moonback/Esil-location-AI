"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarRange,
  CircleHelp,
  FileText,
  Images,
  MessageSquareQuote,
  Newspaper,
  PanelsTopLeft,
  FolderTree,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Mail,
  Menu,
  Package,
  Palette,
  PartyPopper,
  Settings,
  Users,
  SearchCheck,
  Headset,
  Sparkles,
} from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

const ADMIN_GROUPS = [
  {
    label: "Pilotage",
    links: [{ href: "/admin", label: "Tableau de bord", icon: LayoutDashboard }],
  },
  {
    label: "Activité commerciale",
    links: [
      { href: "/admin/produits", label: "Produits", icon: Package },
      { href: "/admin/categories", label: "Catégories", icon: FolderTree },
      { href: "/admin/demandes", label: "Demandes", icon: ListChecks },
      { href: "/admin/devis", label: "Devis", icon: FileText },
      { href: "/admin/locations", label: "Locations", icon: CalendarRange },
      { href: "/admin/clients", label: "Clients", icon: Users },
      { href: "/admin/messages", label: "Messages", icon: Mail },
    ],
  },
  {
    label: "Contenus & visibilité",
    links: [
      { href: "/admin/pages", label: "Pages", icon: PanelsTopLeft },
      { href: "/admin/navigation", label: "Navigation", icon: Menu },
      { href: "/admin/blog", label: "Blog", icon: Newspaper },
      { href: "/admin/seo", label: "SEO intelligent", icon: SearchCheck },
      { href: "/admin/medias", label: "Médiathèque", icon: Images },
      { href: "/admin/faq", label: "FAQ", icon: CircleHelp },
      { href: "/admin/temoignages", label: "Témoignages", icon: MessageSquareQuote },
    ],
  },
  {
    label: "Configuration",
    links: [
      { href: "/admin/assistant", label: "Eric (assistant vocal)", icon: Headset },
      { href: "/admin/ia", label: "Intelligence artificielle", icon: Sparkles },
      { href: "/admin/apparence", label: "Apparence", icon: Palette },
      { href: "/admin/themes", label: "Thèmes saisonniers", icon: PartyPopper },
      { href: "/admin/parametres", label: "Paramètres", icon: Settings },
    ],
  },
];

export const ADMIN_LINKS = ADMIN_GROUPS.flatMap((group) => group.links);

export function AdminNav({ onNavigate, assistantName = "Eric" }: { onNavigate?: () => void; assistantName?: string }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Administration" className="flex flex-1 flex-col">
      <div className="space-y-5">
        {ADMIN_GROUPS.map((group) => (
          <section key={group.label}>
            <h2 className="mb-2 px-3 text-[0.61rem] font-semibold uppercase tracking-[0.19em] text-white/35">
              {group.label}
            </h2>
            <ul className="space-y-1">
              {group.links.map(({ href, label, icon: Icon }) => {
                const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-[0.82rem] transition-all duration-200",
                        active
                          ? "bg-[#c7a45b] font-semibold text-[#17140e] shadow-[0_4px_14px_rgba(199,164,91,0.16)]"
                          : "text-white/65 hover:bg-white/[0.065] hover:text-white",
                      )}
                    >
                      <Icon className={cn("size-[1.05rem] shrink-0", active ? "text-[#17140e]" : "text-white/45 group-hover:text-[#d8bd83]")} aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{href === "/admin/assistant" ? `${assistantName} (assistant vocal)` : label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <form action={signOut} className="mt-auto pt-7">
        <button type="submit" className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 py-2 text-[0.82rem] text-white/55 transition-colors hover:bg-white/[0.065] hover:text-white">
          <LogOut className="size-[1.05rem]" aria-hidden /> Déconnexion
        </button>
      </form>
    </nav>
  );
}