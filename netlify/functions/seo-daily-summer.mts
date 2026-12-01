const handler = async () => {
  const parisHour = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  if (parisHour !== "08") return;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.CRON_SECRET;
  if (!siteUrl || !secret) throw new Error("NEXT_PUBLIC_SITE_URL and CRON_SECRET must be configured in Netlify.");

  const response = await fetch(new URL("/.netlify/functions/seo-daily-background", siteUrl), {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Could not start SEO background job: HTTP ${response.status}.`);
};

export default handler;

export const config = { schedule: "0 6 * * *" };
