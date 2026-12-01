import Link from "next/link";
import { CompareBar } from "@/components/product/compare";
import { FloatingContact } from "@/components/site/floating-contact";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { activeAnnouncement } from "@/lib/data/cms";
import { getSettings } from "@/lib/data/settings";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const announcement = activeAnnouncement(await getSettings());
  return (
    <>
      <a href="#contenu" className="bg-ink text-paper sr-only z-50 px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Aller au contenu
      </a>
      {announcement && (
        <aside aria-label="Annonce" className="bg-brass text-ink px-4 py-2 text-center text-sm font-medium">
          {announcement.link ? <Link href={announcement.link} className="underline-offset-2 hover:underline">{announcement.text}</Link> : announcement.text}
        </aside>
      )}
      <SiteHeader />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <CompareBar />
      <FloatingContact />
    </>
  );
}
