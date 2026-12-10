import "server-only";
import { cache } from "react";
import type { Metadata } from "next";
import { readContent, type PageContent } from "@/lib/cms/schema";
import { siteOpenGraph } from "@/lib/seo/metadata";
import { createClient } from "@/lib/supabase/server";
import type { CompanySettings } from "./settings";

export type PageKind = "page" | "post";

/** Live version of a page or post, or null (never a draft: the view only exposes published snapshots). */
export const getPublishedPage = cache(async (kind: PageKind, slug: string) => {
  const db = await createClient();
  const { data, error } = await db.from("published_pages").select("*").eq("kind", kind).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data && { ...data, content: readContent(data.content) };
});

export async function listPublishedPosts(categorySlug?: string) {
  const db = await createClient();
  let request = db.from("published_pages").select("*").eq("kind", "post").order("published_at", { ascending: false }).limit(60);
  if (categorySlug) request = request.eq("category_slug", categorySlug);
  const { data, error } = await request;
  if (error) throw error;
  return data.map((p) => ({ ...p, content: readContent(p.content) }));
}

export const getBlogCategories = cache(async () => {
  const db = await createClient();
  const { data, error } = await db.from("blog_categories").select("*").order("sort_order").order("name");
  if (error) throw error;
  return data;
});

export const getFaq = cache(async (theme?: string) => {
  const db = await createClient();
  let request = db.from("faq_items").select("*").eq("is_active", true).order("theme").order("sort_order").order("question");
  if (theme) request = request.eq("theme", theme);
  const { data, error } = await request;
  if (error) throw error;
  return data;
});

export async function getTestimonials(limit: number) {
  const db = await createClient();
  const { data, error } = await db.from("testimonials").select("*").eq("is_published", true).order("sort_order").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return data;
}

/** SEO title, description and share image of a published page (roadmap n° 2). */
export function cmsMetadata(content: PageContent, path: string, type: "website" | "article" = "website"): Metadata {
  const description = content.description || content.excerpt || undefined;
  const seoTitle = content.seo_title?.trim();
  return {
    // A custom SEO title is complete on its own (no " | ESIL-LOCATION" suffix), like product SEO titles.
    title: seoTitle ? { absolute: seoTitle } : content.title,
    description,
    alternates: { canonical: path },
    openGraph: { ...siteOpenGraph, type, title: seoTitle || content.title, description, url: path, images: content.image ? [{ url: content.image.url, alt: content.image.alt }] : undefined },
  };
}

export const frDay = (iso: string | null) => (iso ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" }).format(new Date(iso)) : "");

/** Banner text if today (Paris time) is inside its date range. */
export function activeAnnouncement(s: CompanySettings) {
  if (!s.announcement_text) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date()); // YYYY-MM-DD
  if (s.announcement_starts_on && today < s.announcement_starts_on) return null;
  if (s.announcement_ends_on && today > s.announcement_ends_on) return null;
  return { text: s.announcement_text, link: s.announcement_link, variant: s.announcement_variant ?? "classic" };
}
