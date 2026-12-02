"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AdminNav } from "./sidebar";

export function MobileAdminNav({ assistantName }: { assistantName?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="hover:bg-paper/10 hover:text-paper lg:hidden" aria-label="Ouvrir le menu d'administration">
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="bg-ink text-paper flex w-72 flex-col border-white/10 p-4">
        <SheetHeader className="px-0">
          <SheetTitle className="text-paper font-heading">Administration</SheetTitle>
        </SheetHeader>
        <AdminNav onNavigate={() => setOpen(false)} assistantName={assistantName} />
      </SheetContent>
    </Sheet>
  );
}
