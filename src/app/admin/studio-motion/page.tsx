import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AdminHeader } from "@/components/admin/ui";
import { StudioMotionWorkspace } from "@/components/admin/studio-motion-workspace";
import type { MotionComposition } from "@/app/actions/admin-motion";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Studio Motion" };

export default async function AdminStudioMotionPage() {
  const db = await createClient() as unknown as SupabaseClient;
  const [{ data: projects, error: projectsError }, { data: catalog, error: catalogError }] = await Promise.all([
    db.from("motion_projects")
      .select("id, title, status, aspect_ratio, duration_seconds, prompt, composition, updated_at")
      .order("updated_at", { ascending: false })
      .limit(30),
    db.from("products")
      .select("id, name, short_description, daily_price_cents, product_images(url, alt, sort_order)")
      .eq("is_active", true)
      .order("name")
      .limit(200),
  ]);

  const initialProjects = (projects ?? []).map((project) => ({
    ...project,
    composition: Array.isArray((project.composition as { scenes?: unknown[] } | null)?.scenes)
      ? project.composition as MotionComposition
      : null,
  }));
  const products = (catalog ?? []).map((product) => ({
    id: product.id,
    name: product.name,
    short_description: product.short_description,
    daily_price_cents: product.daily_price_cents,
    image_url: [...(product.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ?? null,
  }));

  return (
    <>
      <AdminHeader
        title="Studio Motion"
        description="Créez des storyboards publicitaires animés à partir d'un brief et de votre catalogue produits."
      />
      {projectsError || catalogError ? (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Impossible de charger toutes les données du Studio. Vérifiez que la migration Motion Studio est appliquée.
        </div>
      ) : null}
      <StudioMotionWorkspace initialProjects={initialProjects} products={products} />
    </>
  );
}
