import { createHmac, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { webVitalRating } from "@/lib/seo/web-vitals-core";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import type { WebVitalsDatabase } from "@/types/web-vitals";
import type { SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const payloadSchema = z.object({
  name: z.enum(["LCP", "INP", "CLS", "FCP", "TTFB"]),
  id: z.string().min(1).max(120).regex(/^[a-zA-Z0-9._-]+$/),
  value: z.number().finite().min(0).max(120_000),
  delta: z.number().finite().min(0).max(120_000),
  navigationType: z.string().max(30).optional(),
  pathname: z.string().min(1).max(300).startsWith("/").refine((path) => !path.includes("?") && !path.includes("#")),
  device: z.enum(["mobile", "tablet", "desktop"]),
});

const requests = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;
const rateLimitSecret = process.env.SUPABASE_SECRET_KEY || randomBytes(32);

function rateLimitKey(request: NextRequest): string {
  const address = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return createHmac("sha256", rateLimitSecret).update(address).digest("hex");
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  if (requests.size > 2_000) {
    for (const [entry, value] of requests) if (value.resetAt <= now) requests.delete(entry);
  }
  const current = requests.get(key);
  if (!current || current.resetAt <= now) {
    requests.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_REQUESTS;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(publicEnv.siteUrl).origin) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 2_048) return NextResponse.json({ ok: false }, { status: 413 });

  if (isRateLimited(rateLimitKey(request))) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  let raw: unknown;
  try {
    const body = await request.text();
    if (body.length > 2_048) return NextResponse.json({ ok: false }, { status: 413 });
    raw = JSON.parse(body);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const metric = parsed.data;
  if (metric.name === "CLS" && metric.value > 10) return NextResponse.json({ ok: false }, { status: 400 });
  if (metric.pathname.startsWith("/admin") || metric.pathname.startsWith("/api") || metric.pathname.startsWith("/auth")) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const db = createAdminClient() as unknown as SupabaseClient<WebVitalsDatabase> | null;
  if (!db) return NextResponse.json({ ok: false }, { status: 503 });

  const { error } = await db.from("seo_web_vitals").upsert({
    metric_id: metric.id,
    metric_name: metric.name,
    metric_value: metric.value,
    metric_delta: metric.delta,
    rating: webVitalRating(metric.name, metric.value),
    pathname: metric.pathname,
    device: metric.device,
    navigation_type: metric.navigationType ?? "unknown",
  }, { onConflict: "metric_id", ignoreDuplicates: true });

  if (error) {
    console.error("[web-vitals] Unable to persist metric.", error.message);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  return new Response(null, { status: 204 });
}
