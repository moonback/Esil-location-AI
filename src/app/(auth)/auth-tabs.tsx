"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/connexion", label: "Connexion" },
  { href: "/inscription", label: "Inscription" },
];

export function AuthTabs() {
  const pathname = usePathname();
  if (!TABS.some((t) => t.href === pathname)) return null;
  return (
    <nav aria-label="Connexion ou inscription" className="grid grid-cols-2 border-b">
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={pathname === tab.href ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 py-3 text-center text-sm font-semibold",
            pathname === tab.href ? "border-brass text-foreground" : "text-muted-foreground border-transparent hover:text-foreground",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
