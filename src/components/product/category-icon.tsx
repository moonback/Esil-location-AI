import {
  Armchair,
  ConciergeBell,
  Flower2,
  Lightbulb,
  Package,
  Sofa,
  Speaker,
  Tent,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  mobilier: Sofa,
  "tables-et-chaises": Armchair,
  sonorisation: Speaker,
  eclairage: Lightbulb,
  "chapiteaux-et-tentes": Tent,
  vaisselle: UtensilsCrossed,
  decoration: Flower2,
  "materiel-de-reception": ConciergeBell,
};

/** Icon for a category slug; admin-created categories fall back to a neutral box. */
export function CategoryIcon({ slug, className }: { slug: string; className?: string }) {
  const Icon = ICONS[slug] ?? Package;
  return <Icon aria-hidden className={className} />;
}
