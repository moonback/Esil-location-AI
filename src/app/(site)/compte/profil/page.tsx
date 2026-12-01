import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Mon profil", robots: { index: false } };

export default async function ProfilePage() {
  const { profile } = await requireUser("/compte/profil");
  return (
    <section className="max-w-3xl rounded-lg border bg-white p-6">
      <h1 className="mb-2 text-3xl">Mon profil</h1>
      <p className="text-muted-foreground mb-8 text-sm">Email de connexion : {profile.email}</p>
      <ProfileForm
        defaults={{
          first_name: profile.first_name ?? "",
          last_name: profile.last_name ?? "",
          phone: profile.phone ?? "",
          company: profile.company ?? "",
          address: profile.address ?? "",
        }}
      />
    </section>
  );
}
