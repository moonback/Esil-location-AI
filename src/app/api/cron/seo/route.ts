import { timingSafeEqual } from "node:crypto";
import { runSeoAuditSystem } from "@/lib/seo/run-audit";

export const runtime = "nodejs";
export const maxDuration = 900;

function authorized(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!expected || !supplied) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return expectedBuffer.length === suppliedBuffer.length && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

export async function POST(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const result = await runSeoAuditSystem();
  return Response.json(result, { status: result.ok ? 200 : 500 });
}
