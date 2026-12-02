import type { ReactNode } from "react";

export function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_5px_22px_rgba(27,24,18,0.035)] transition-[transform,border-color,box-shadow] duration-200 ease-out motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:-translate-y-0.5 hover:border-[#d8c69f] hover:shadow-[0_12px_30px_rgba(27,24,18,0.07)] sm:p-6">
      <span aria-hidden className="absolute -right-7 -top-8 size-24 rounded-full border border-[#c7a45b]/10 transition-transform duration-500 motion-reduce:transition-none group-hover:scale-125" />
      <div className="mb-5 grid size-10 place-items-center rounded-xl border border-[#e8dfcd] bg-[#f7f3e9] text-[#806126] [&_svg]:size-[1.15rem]">{icon}</div>
      <p className="font-heading text-[2rem] font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#211f1a] sm:text-[2.25rem]">{value}</p>
      <p className="mt-2 text-[0.78rem] font-medium leading-5 text-[#777166]">{label}</p>
    </article>
  );
}