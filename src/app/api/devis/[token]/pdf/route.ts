import { z } from "zod";
import { renderQuotePdf } from "@/lib/pdf/quote-pdf";
import { loadQuoteByToken } from "@/lib/services/quotes";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!z.uuid().safeParse(token).success) return new Response("Not found", { status: 404 });
  const data = await loadQuoteByToken(await createClient(), token);
  if (!data) return new Response("Not found", { status: 404 });
  const bytes = await renderQuotePdf(data);
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${data.quote.quote_number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
