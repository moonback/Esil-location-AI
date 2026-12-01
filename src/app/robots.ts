import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/compte", "/api", "/apercu", "/auth", "/devis/", "/panier", "/connexion", "/inscription", "/mot-de-passe-oublie", "/nouveau-mot-de-passe"],
    },
    sitemap: `${publicEnv.siteUrl}/sitemap.xml`,
  };
}
