import { AnimatedBrand } from "@/components/site/animated-brand";

export default function Loading() {
  return (
    <main className="bg-ink text-paper grid min-h-[60vh] flex-1 place-items-center px-6">
      <div className="flex flex-col items-center gap-6 text-center" role="status" aria-live="polite">
        <AnimatedBrand size="large" stacked />
        <span className="esil-loading-track" aria-hidden="true" />
        <p className="text-paper/65 text-xs tracking-[0.18em] uppercase">Préparation de votre expérience</p>
        <span className="sr-only">Chargement en cours</span>
      </div>
    </main>
  );
}
