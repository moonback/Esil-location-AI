import "server-only";
import { departmentCode } from "@/lib/cms/france-map";

/**
 * Position and town of a French street address, from the State's address API (Géoplateforme, no key).
 * Cached 30 days; null when the address is not found or the API does not answer.
 */
export async function geocodeAddress(address: string): Promise<{ lon: number; lat: number; city: string } | null> {
  const params = new URLSearchParams({ q: address.replace(/\s+/g, " ").trim(), limit: "1" });
  try {
    const res = await fetch(`https://data.geopf.fr/geocodage/search?${params}`, { next: { revalidate: 60 * 60 * 24 * 30 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const { features } = (await res.json()) as { features?: { geometry?: { coordinates?: [number, number] }; properties?: { city?: string; score?: number } }[] };
    const hit = features?.[0];
    const coords = hit?.geometry?.coordinates;
    // Low scores are guesses (a typo, a foreign address): better no marker than a wrong one.
    return coords && (hit.properties?.score ?? 0) >= 0.4 ? { lon: coords[0], lat: coords[1], city: hit.properties?.city ?? "" } : null;
  } catch {
    return null;
  }
}

/**
 * Longitude and latitude of a French town, from the State's free communes API (geo.api.gouv.fr, no key).
 * Cached 30 days; null when the town is unknown or the API does not answer, so the map simply omits it.
 */
export async function geocodeTown(city: string, department: string): Promise<{ lon: number; lat: number } | null> {
  const params = new URLSearchParams({ nom: city, fields: "centre", boost: "population", limit: "1" });
  const code = departmentCode(department);
  if (code) params.set("codeDepartement", code);
  try {
    const res = await fetch(`https://geo.api.gouv.fr/communes?${params}`, { next: { revalidate: 60 * 60 * 24 * 30 }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const [town] = (await res.json()) as { centre?: { coordinates?: [number, number] } }[];
    const coords = town?.centre?.coordinates;
    return coords ? { lon: coords[0], lat: coords[1] } : null;
  } catch {
    return null;
  }
}
