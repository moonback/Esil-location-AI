import { MediaLibrary } from "@/components/admin/cms/media-library";
import { AdminHeader } from "@/components/admin/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Médiathèque" };

export default async function AdminMediaPage() {
  const db = await createClient();
  const { data } = await db.from("media").select("id, url, alt, focus, folder").order("created_at", { ascending: false }).limit(500);
  return (
    <>
      <AdminHeader title="Médiathèque" description="Les images à réutiliser dans les pages et le blog. JPEG, PNG, WebP ou AVIF, 5 Mo maximum." />
      <MediaLibrary media={data ?? []} />
    </>
  );
}
