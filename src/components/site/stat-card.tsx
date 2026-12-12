import type { ReactNode } from "react";

export function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-border bg-paper p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] transition-[transform,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:-translate-y-0.5 hover:border-brass/60 hover:shadow-[0_12px_30px_rgba(27,24,18,0.07)] sm:p-6">
      <span aria-hidden className="absolute -right-7 -top-8 size-24 rounded-full border border-brass/10 transition-transform duration-500 motion-reduce:transition-none group-hover:scale-125" />
      <div className="mb-5 grid size-10 place-items-center rounded-xl border border-sand bg-linen text-brass-deep [&_svg]:size-[1.15rem]">{icon}</div>
      <p className="font-heading text-[2rem] font-semibold leading-none tracking-[-0.04em] tabular-nums text-ink-soft sm:text-[2.25rem]">{value}</p>
      <p className="mt-2 text-[0.78rem] font-medium leading-5 text-taupe">{label}</p>
    </article>
  );
}