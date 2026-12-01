import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { renderQuotePdf } from "@/lib/pdf/quote-pdf";
import { loadQuoteById } from "@/lib/services/quotes";
import { createClient } from "@/lib/supabase/server";

/** Admin preview, drafts included. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getCurrentUser();
  if (session?.profile.role !== "admin") return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });
  const loaded = await loadQuoteById(await createClient(), id);
  if (!loaded) return new Response("Not found", { status: 404 });
  const bytes = await renderQuotePdf(loaded.pdf);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${loaded.quote.quote_number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
