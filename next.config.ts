import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL)
  : null;

const nextConfig: NextConfig = {
  // Pages are mostly per-request (auth, cart, admin): classic dynamic rendering is simpler than Cache Components here.
  cacheComponents: false,
  // Ensure Markdown prompt assets are present in deployed server functions.
  outputFileTracingIncludes: { "/*": ["./prompts/eric/*.md"] },
  // Image uploads go through Server Actions one file at a time (5 MB max + multipart overhead); MP4s upload directly to Storage.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // The assistant page used to live at /admin/eric; keep old bookmarks working.
  redirects: async () => [{ source: "/admin/eric", destination: "/admin/assistant", permanent: true }],
  images: {
    // Only true when Supabase itself runs locally (dev); production Supabase URLs are public hosts.
    dangerouslyAllowLocalIP: ["127.0.0.1", "localhost"].includes(supabaseUrl?.hostname ?? ""),
    remotePatterns: [
      ...(supabaseUrl
        ? [
            {
              protocol: supabaseUrl.protocol.replace(":", "") as "http" | "https",
              hostname: supabaseUrl.hostname,
              port: supabaseUrl.port,
              pathname: "/storage/v1/object/public/**",
            },
          ]
        : []),
      // Keep the deployed Supabase project host allowed even when the public env var
      // is unavailable during Next.js config evaluation.
      {
        protocol: "https",
        hostname: "ewnjuzjuaeiwtphnbmjl.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
