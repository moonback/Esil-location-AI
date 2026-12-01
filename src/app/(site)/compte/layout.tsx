import { requireUser } from "@/lib/auth";
import { AccountNav } from "./account-nav";

export default async function AccountLayout({ children }: LayoutProps<"/compte">) {
  const { profile } = await requireUser();
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(" ") || profile.email;
  const initials = ((profile.first_name?.[0] ?? "") + (profile.last_name?.[0] ?? "")).toUpperCase() || profile.email[0].toUpperCase();

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[16rem_1fr]">
      <aside className="h-fit rounded-lg border bg-white p-5">
        <div className="mb-5 flex items-center gap-3 border-b pb-5 lg:flex-col lg:text-center">
          <span className="bg-ink text-brass grid size-14 shrink-0 place-items-center rounded-full text-lg font-semibold" aria-hidden>{initials}</span>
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
