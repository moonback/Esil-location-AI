import Link from "next/link";
import { CalendarClock, MessageCircle, Phone, X } from "lucide-react";
import { DAY_LABELS, isOpenNow, whatsappDigits } from "@/lib/cms/menu";
import { getFloatingContact } from "@/lib/data/navigation";

/** Contact button set up in Admin › Navigation. Phone and WhatsApp only show during opening hours (Paris time). */
export async function FloatingContact() {
  const c = await getFloatingContact();
  if (!c) return null;
  const open = isOpenNow(c);
  const wa = c.whatsapp ? whatsappDigits(c.whatsapp) : null;
  const channels = [
    open && c.phone ? { href: `tel:${c.phone.replace(/[^+\d]/g, "")}`, label: `Appeler le ${c.phone}`, icon: Phone } : null,
    open && wa ? { href: `https://wa.me/${wa}`, label: "Écrire sur WhatsApp", icon: MessageCircle } : null,
    c.booking_url ? { href: c.booking_url, label: c.booking_label || "Prendre rendez-vous", icon: CalendarClock } : null,
  ].filter((x) => x !== null);
  if (!channels.length) return null;
  const days = c.days.length === 7 ? "Tous les jours" : c.days.map((d) => DAY_LABELS[d - 1].slice(0, 3).toLowerCase() + ".").join(" ");

  return (
    // z-30: under the header (z-40), dialogs and the mobile menu sheet.
    <details className="group fixed right-4 bottom-4 z-30">
      <summary className="bg-brass text-ink flex cursor-pointer list-none items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-lg">
        <MessageCircle className="size-5 group-open:hidden" aria-hidden />
        <X className="hidden size-5 group-open:block" aria-hidden />
        Nous contacter
      </summary>
      <div className="absolute right-0 bottom-full mb-2 w-72 rounded-lg border bg-white p-3 text-sm shadow-xl">
        <ul className="space-y-1">
          {channels.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="hover:bg-linen flex items-center gap-3 rounded-md px-3 py-2" {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                <Icon className="text-brass size-4" aria-hidden /> {label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-2 border-t px-3 pt-2 text-xs">
          {open ? "Nous sommes joignables" : "Nous sommes actuellement fermés"} · {days} de {c.start} à {c.end}
        </p>
      </div>
    </details>
  );
}
