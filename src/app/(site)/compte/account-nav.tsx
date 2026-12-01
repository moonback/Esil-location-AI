"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutDashboard, ListChecks, LogOut, UserRound } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/compte", label: "Mon tableau de bord", icon: LayoutDashboard },
  { href: "/compte/demandes", label: "Mes demandes", icon: ListChecks },
  { href: "/compte/devis", label: "Mes devis", icon: FileText },
  { href: "/compte/profil", label: "Mon profil", icon: UserRound },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Espace client">
      <ul className="flex gap-1 overflow-x-auto text-sm lg:flex-col">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = href === "/compte" ? pathname === href : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-md px-3 py-2 whitespace-nowrap", active ? "bg-linen font-medium" : "hover:bg-muted")}
              >
                <Icon className={cn("size-4", active ? "text-brass-deep" : "text-muted-foreground")} aria-hidden /> {label}
              </Link>
            </li>
          );
        })}
        <li>
          <form action={signOut}>
            <button type="submit" className="text-destructive hover:bg-muted flex w-full items-center gap-3 rounded-md px-3 py-2 whitespace-nowrap">
              <LogOut className="size-4" aria-hidden /> Se déconnecter
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );
}
