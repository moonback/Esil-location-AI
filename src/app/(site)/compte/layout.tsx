import { requireUser } from "@/lib/auth";
import { AccountNav } from "./account-nav";

export default async function AccountLayout({ children }: LayoutProps<"/compte">) {
  const { profile } = await requireUser();
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ") || profile.email;
  const initials = ((profile.first_name?.[0] ?? "") + (profile.last_name?.[0] ?? "")).toUpperCase() || profile.email[0].toUpperCase();

  return (
    <div className="mx-auto grid max-w-[1320px] gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[16rem_1fr] lg:gap-8 lg:py-10">
      <aside className="h-fit rounded-2xl border border-[#e9e4da] bg-[#fffefa] p-5 shadow-[0_6px_24px_rgba(27,24,18,0.035)] lg:sticky lg:top-24">
        <div className="mb-5 flex items-center gap-3 border-b pb-5 lg:flex-col lg:text-center">
          <span className="grid size-14 shrink-0 place-items-center rounded-full border border-[#d8c69f] bg-[#c7a45b] text-lg font-semibold text-[#17140e] shadow-[0_4px_14px_rgba(199,164,91,0.18)]" aria-hidden>{initials}</span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{name}</p>
            <p className="text-muted-foreground truncate text-xs">{profile.email}</p>
          </div>
        </div>
        <AccountNav />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
