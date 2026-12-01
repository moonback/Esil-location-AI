import type { Enums } from "@/types/database";

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const requestStatus: Record<Enums<"quote_request_status">, { label: string; tone: Tone }> = {
  pending: { label: "Reçue", tone: "info" },
  in_review: { label: "En cours d'étude", tone: "warning" },
  quoted: { label: "Devis envoyé", tone: "info" },
  accepted: { label: "Devis accepté", tone: "success" },
  declined: { label: "Devis refusé", tone: "danger" },
  rejected: { label: "Refusée", tone: "danger" },
  confirmed: { label: "Location confirmée", tone: "success" },
  cancelled: { label: "Annulée", tone: "neutral" },
};

export const quoteStatus: Record<Enums<"quote_status">, { label: string; tone: Tone }> = {
  draft: { label: "Brouillon", tone: "neutral" },
  sent: { label: "Envoyé", tone: "info" },
  accepted: { label: "Accepté", tone: "success" },
  refused: { label: "Refusé", tone: "danger" },
  cancelled: { label: "Annulé", tone: "neutral" },
};

export const rentalStatus: Record<Enums<"rental_status">, { label: string; tone: Tone }> = {
  confirmed: { label: "Confirmée", tone: "info" },
  preparing: { label: "En préparation", tone: "warning" },
  delivered: { label: "Livrée / en cours", tone: "success" },
  returned: { label: "Retournée", tone: "neutral" },
  closed: { label: "Clôturée", tone: "neutral" },
  cancelled: { label: "Annulée", tone: "danger" },
};

/** Next statuses an admin may pick; mirrors the `rental_before_update` trigger. */
export const rentalNextStatuses: Record<Enums<"rental_status">, Enums<"rental_status">[]> = {
  confirmed: ["preparing", "delivered", "cancelled"],
  preparing: ["confirmed", "delivered", "cancelled"],
  delivered: ["returned"],
  returned: ["closed"],
  closed: [],
  cancelled: [],
};

export const toneClasses: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  info: "bg-[#eef1f4] text-[#2f4256] border-[#d5dde6]",
  success: "bg-[#ecf2ea] text-[#2f5130] border-[#d2e0cf]",
  warning: "bg-[#f7f0e1] text-[#6b5220] border-[#e8d9b6]",
  danger: "bg-[#f6e9e6] text-[#7c2d20] border-[#ebd0ca]",
};
