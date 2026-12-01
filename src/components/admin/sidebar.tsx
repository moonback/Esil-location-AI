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
  Settings,
  Users,
  SearchCheck,
  Headset,
} from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

export const ADMIN_LINKS = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/produits", label: "Produits", icon: Package },
  { href: "/admin/categories", label: "Catégories", icon: FolderTree },
  { href: "/admin/demandes", label: "Demandes", icon: ListChecks },
  { href: "/admin/devis", label: "Devis", icon: FileText },
  { href: "/admin/locations", label: "Locations", icon: CalendarRange },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/messages", label: "Messages", icon: Mail },
  { href: "/admin/pages", label: "Pages", icon: PanelsTopLeft },
  { href: "/admin/navigation", label: "Navigation", icon: Menu },
  { href: "/admin/blog", label: "Blog", icon: Newspaper },
  { href: "/admin/seo", label: "SEO intelligent", icon: SearchCheck },
  { href: "/admin/eric", label: "Eric (assistant vocal)", icon: Headset },
  { href: "/admin/medias", label: "Médiathèque", icon: Images },
  { href: "/admin/faq", label: "FAQ", icon: CircleHelp },
  { href: "/admin/temoignages", label: "Témoignages", icon: MessageSquareQuote },
  { href: "/admin/apparence", label: "Apparence", icon: Palette },
  { href: "/admin/parametres", label: "Paramètres", icon: Settings },
];

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="flex flex-1 flex-col">
      <ul className="space-y-1 text-sm">
        {ADMIN_LINKS.map(({ href, label, icon: Icon }) => {
          const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2.5",
                  active ? "bg-brass text-ink font-semibold" : "text-paper/75 hover:bg-paper/10 hover:text-paper",
                )}
              >
                <Icon className="size-4" aria-hidden /> {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <form action={signOut} className="mt-auto pt-6">
        <button type="submit" className="text-paper/75 hover:bg-paper/10 hover:text-paper flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm">
          <LogOut className="size-4" aria-hidden /> Déconnexion
        </button>
      </form>
    </nav>
  );
}
