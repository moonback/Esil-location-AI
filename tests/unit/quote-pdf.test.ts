import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { renderQuotePdf, type QuotePdfData } from "@/lib/pdf/quote-pdf";

const base: QuotePdfData = {
  quote: {
    quote_number: "DEV-2026-000001",
    issue_date: "2026-11-30",
    valid_until: "2026-12-30",
    start_date: "2026-12-12",
    end_date: "2026-12-14",
    delivery_fee_cents: 15000,
    discount_cents: 5000,
    extra_fees_cents: 2500,
    extra_fees_label: "Installation",
    subtotal_cents: 123456,
    total_cents: 135956,
    conditions: "Acompte de 30 % à la commande.\nCaution restituée au retour du matériel.",
    notes: "Livraison le matin 🎉",
  },
  items: [{ label: "Table ronde 180 cm — 10 pers.", quantity: 12, days: 3, unit_price_cents: 1200, line_total_cents: 43200 }],
  client: {
    request_number: "DEM-2026-000001",
    first_name: "Camille",
    last_name: "Martin",
    email: "camille@example.com",
    phone: "06 00 00 00 00",
    event_type: "Mariage",
    event_address: "1 rue de l'Exemple, 75000 Paris",
    delivery_address: null,
  },
  company: {
    company_name: "ESIL-LOCATION",
    logo_url: null,
    address: null,
    postal_code: null,
    city: null,
    phone: null,
    email: null,
    siret: null,
    vat_number: null,
    quote_footer: null,
  },
};

describe("renderQuotePdf", () => {
  it("renders French amounts, unsupported characters and blank company details", async () => {
    const bytes = await renderQuotePdf(base);
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Devis DEV-2026-000001");
  });

  it("breaks long quotes across pages", async () => {
    const items = Array.from({ length: 80 }, (_, i) => ({ ...base.items[0], label: `Article ${i + 1}` }));
    const doc = await PDFDocument.load(await renderQuotePdf({ ...base, items }));
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });
});
