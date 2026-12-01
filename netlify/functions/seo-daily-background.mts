const handler = async (request: Request) => {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expected || supplied !== expected) {
    console.error("[seo-cron] Rejected unauthorized background invocation.");
    return;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) {
    console.error("[seo-cron] NEXT_PUBLIC_SITE_URL is missing.");
    return;
  }

  const response = await fetch(new URL("/api/cron/seo", siteUrl), {
    method: "POST",
    headers: { Authorization: `Bearer ${expected}` },
    signal: AbortSignal.timeout(14 * 60 * 1000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`SEO cron endpoint returned HTTP ${response.status}.`);
  }
};

export default handler;

export const config = {
  background: true,
  path: "/.netlify/functions/seo-daily-background",
  method: "POST",
};
