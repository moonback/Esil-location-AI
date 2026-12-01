"use client";

import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type AdminNotification = { href: string; label: string; count: number };

export function NotificationsMenu({ items }: { items: AdminNotification[] }) {
  const total = items.reduce((n, i) => n + i.count, 0);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="hover:bg-paper/10 hover:text-paper relative" aria-label={total ? `${total} notification(s)` : "Aucune notification"}>
          <Bell />
          {total > 0 && (
            <span aria-hidden className="bg-brass text-ink absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full px-1 text-[10px] leading-4 font-semibold">
              {total > 99 ? "99+" : total}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>À traiter</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {total === 0 && <p className="text-muted-foreground px-2 py-3 text-sm">Rien en attente.</p>}
        {items.filter((i) => i.count > 0).map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href} className="flex justify-between gap-3">
              {item.label}
              <span className="bg-linen rounded px-1.5 text-xs font-semibold">{item.count}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
