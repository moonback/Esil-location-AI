export type ImageType = "image/jpeg" | "image/png" | "image/webp" | "image/avif";

/** Rejects obvious internal targets before a server-side fetch. Defence in depth, not a full SSRF filter (no DNS check). */
export function isPublicHttpsUrl(raw: string) {
  try {
    const url = new URL(raw);
    const host = url.hostname;
    return url.protocol === "https:" && host.includes(".") && !/^[\d.]+$/.test(host) && !host.startsWith("[") && !/(^|\.)(localhost|local|internal)$/.test(host);
  } catch {
    return false;
  }
}

const EXT: Record<ImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

/** Detects the real format from the file's first bytes (the browser-declared type is not trusted). */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
  const at = (offset: number, sig: number[]) => sig.every((b, i) => bytes[offset + i] === b);
  const ascii = (offset: number, text: string) => at(offset, Array.from(text, (c) => c.charCodeAt(0)));
  if (at(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  if (ascii(4, "ftyp") && (ascii(8, "avif") || ascii(8, "avis"))) return "image/avif";
  return null;
}

export type ValidatedImage = { bytes: Uint8Array; type: ImageType; ext: string };

export async function validateImage(
  file: unknown,
  allowed: ImageType[],
  maxBytes: number,
): Promise<{ ok: true; image: ValidatedImage } | { ok: false; error: string }> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Aucun fichier reçu." };
  if (file.size > maxBytes) {
    return { ok: false, error: `${file.name} dépasse ${Math.round(maxBytes / 1024 / 1024)} Mo.` };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type || !allowed.includes(type)) {
    return { ok: false, error: `${file.name} : format non accepté (${allowed.map((t) => EXT[t].toUpperCase()).join(", ")}).` };
  }
  return { ok: true, image: { bytes, type, ext: EXT[type] } };
}

export type VideoType = "video/mp4";

export function sniffVideoType(bytes: Uint8Array): VideoType | null {
  const ascii = (offset: number, text: string) => text.split("").every((c, i) => bytes[offset + i] === c.charCodeAt(0));
  if (bytes.length >= 12 && ascii(4, "ftyp")) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (["isom", "iso2", "mp41", "mp42", "avc1", "M4V ", "MSNV", "dash"].includes(brand)) return "video/mp4";
  }
  return null;
}

export type ValidatedVideo = { type: VideoType; ext: "mp4" };

export async function validateVideo(file: unknown, maxBytes: number): Promise<{ ok: true; video: ValidatedVideo } | { ok: false; error: string }> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Aucun fichier reçu." };
  if (file.size > maxBytes) return { ok: false, error: file.name + " dépasse " + Math.round(maxBytes / 1024 / 1024) + " Mo." };
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const type = sniffVideoType(signature);
  if (!type) return { ok: false, error: file.name + " : fichier MP4 invalide." };
  return { ok: true, video: { type, ext: "mp4" } };
}