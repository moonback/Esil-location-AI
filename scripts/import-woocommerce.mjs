// Imports a WooCommerce product export (CSV) into the catalogue: categories (tree), products and photos.
// Usage: npm run import:woocommerce -- <export.csv> [--dry-run] [--sans-images]
//   --dry-run      reads and maps the file, writes nothing, prints what would be imported
//   --sans-images  imports products without downloading their photos
// Running it again updates the same products (matched on external_ref "woo:<ID>") and only adds photos
// to products that have none. Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local.
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { mapRow, parseCsv, slugify } from "./lib/woocommerce.mjs";

config({ path: ".env", quiet: true });

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
const withImages = !args.includes("--sans-images");
if (!file) {
  console.error("Usage: npm run import:woocommerce -- <export.csv> [--dry-run] [--sans-images]");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required.");
  process.exit(1);
}

const products = parseCsv(await readFile(file, "utf8")).map(mapRow).filter(Boolean);
console.log(`${products.length} produits lus dans ${file} (${products.filter((p) => p.is_active).length} publiés).`);
if (dryRun) {
  const paths = [...new Set(products.map((p) => p.categoryPath.join(" › ")))].sort();
  console.log(`\n${paths.length} catégories utilisées :\n  ${paths.join("\n  ")}`);
  console.log(`\nImages à télécharger : ${products.reduce((n, p) => n + p.images.length, 0)}`);
  process.exit(0);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const must = (result, what) => {
  if (result.error) throw new Error(`${what} : ${result.error.message}`);
  return result.data;
};

// ------------------------------------------------------------------ categories
const categories = must(await db.from("categories").select("id, slug, name, parent_id, sort_order"), "lecture des catégories");
const usedSlugs = new Set(categories.map((c) => c.slug));
const idByPath = new Map();
const pathOf = (c) => {
  const names = [];
  for (let cur = c, guard = 0; cur && guard < 5; cur = categories.find((x) => x.id === cur.parent_id), guard++) names.unshift(cur.name);
  return names.join(">").toLowerCase();
};
for (const c of categories) idByPath.set(pathOf(c), c.id);
let nextOrder = Math.max(0, ...categories.map((c) => c.sort_order)) + 10;
let createdCategories = 0;

function uniqueSlug(candidates) {
  for (const s of candidates) if (s && !usedSlugs.has(s)) return s;
  for (let i = 2; ; i++) if (!usedSlugs.has(`${candidates[0]}-${i}`)) return `${candidates[0]}-${i}`;
}

async function categoryId(path) {
  let parent = null;
  for (let i = 0; i < path.length; i++) {
    const key = path.slice(0, i + 1).join(">").toLowerCase();
    // A top-level WooCommerce category reuses an existing one with the same slug (e.g. "Sonorisation").
    const existing = idByPath.get(key) ?? (i === 0 ? categories.find((c) => !c.parent_id && c.slug === slugify(path[0]))?.id : undefined);
    if (existing) {
      idByPath.set(key, existing);
      parent = existing;
      continue;
    }
    const slug = uniqueSlug([slugify(path[i]), slugify(`${path[i - 1] ?? ""} ${path[i]}`)]);
    const row = must(await db.from("categories").insert({ name: path[i].slice(0, 120), slug, parent_id: parent, sort_order: nextOrder }).select("id").single(), `catégorie ${path[i]}`);
    nextOrder += 10;
    usedSlugs.add(slug);
    idByPath.set(key, row.id);
    parent = row.id;
    createdCategories++;
  }
  return parent;
}

// ------------------------------------------------------------------ images
const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const MAX_BYTES = 5 * 1024 * 1024;
function sniff(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const ascii = (o, s) => [...s].every((ch, i) => b[o + i] === ch.charCodeAt(0));
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(4, "ftyp") && (ascii(8, "avif") || ascii(8, "avis"))) return "image/avif";
  return null;
}

const failures = [];
async function addImages(productId, name, urls) {
  let order = 0;
  for (const src of urls) {
    try {
      const res = await fetch(src, { signal: AbortSignal.timeout(30_000), headers: { "User-Agent": "ESIL-LOCATION catalogue import" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > MAX_BYTES) throw new Error(`${Math.round(bytes.length / 1024 / 1024)} Mo (5 Mo maximum)`);
      const type = sniff(bytes); // the real format, not the file extension
      if (!type) throw new Error("format non pris en charge (JPEG, PNG, WebP ou AVIF)");
      const path = `products/${productId}/${crypto.randomUUID()}.${TYPES[type]}`;
      must(await db.storage.from("catalog").upload(path, bytes, { contentType: type }), "envoi");
      const publicUrl = db.storage.from("catalog").getPublicUrl(path).data.publicUrl;
      const inserted = await db.from("product_images").insert({ product_id: productId, url: publicUrl, storage_path: path, alt: name.slice(0, 200), sort_order: order++ });
      if (inserted.error) {
        await db.storage.from("catalog").remove([path]);
        throw new Error(inserted.error.message);
      }
    } catch (e) {
      failures.push(`${name} — ${src} : ${e instanceof Error ? e.message : e}`);
    }
  }
}

// ------------------------------------------------------------------ products
const existingProducts = must(await db.from("products").select("id, name, slug, external_ref, product_images(count)"), "lecture des produits");
const productSlugs = new Set(existingProducts.map((p) => p.slug));
let created = 0;
let updated = 0;
let imagesAdded = 0;

for (const [i, p] of products.entries()) {
  const { categoryPath, images, ...fields } = p;
  const category_id = await categoryId(categoryPath);
  const current = existingProducts.find((x) => x.external_ref === p.external_ref);
  let id;
  if (current) {
    // The address follows a renamed product only if nobody customised it (it still matches the old name).
    const autoSlug = new RegExp(`^${slugify(current.name)}(-\\d+)?$`); // generated from the name, possibly numbered as a duplicate
    const followName = current.name !== p.name && autoSlug.test(current.slug);
    let slug = current.slug;
    if (followName) {
      productSlugs.delete(current.slug);
      slug = slugify(p.name) || "produit";
      for (let n = 2; productSlugs.has(slug); n++) slug = `${slugify(p.name)}-${n}`;
      productSlugs.add(slug);
    }
    must(await db.from("products").update({ ...fields, slug, category_id }).eq("id", current.id), `produit ${p.name}`);
    id = current.id;
    updated++;
  } else {
    let slug = slugify(p.name) || "produit";
    for (let n = 2; productSlugs.has(slug); n++) slug = `${slugify(p.name)}-${n}`;
    productSlugs.add(slug);
    id = must(await db.from("products").insert({ ...fields, slug, category_id }).select("id").single(), `produit ${p.name}`).id;
    created++;
  }
  const hasImages = (current?.product_images?.[0]?.count ?? 0) > 0;
  if (withImages && images.length && !hasImages) {
    const before = failures.length;
    await addImages(id, p.name, images);
    imagesAdded += images.length - (failures.length - before);
  }
  process.stdout.write(`\r${i + 1}/${products.length} produits traités…`);
}

console.log(`\n\nTerminé : ${created} produits créés, ${updated} mis à jour, ${createdCategories} catégories créées, ${imagesAdded} images ajoutées.`);
if (failures.length) console.log(`\n${failures.length} image(s) ignorée(s) :\n  ${failures.join("\n  ")}`);
