import "server-only";
import { departmentCode } from "@/lib/cms/france-map";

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
