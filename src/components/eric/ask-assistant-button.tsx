"use client";

import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ASK_PRODUCT_EVENT, type AskProductDetail } from "@/components/eric/visitor-chat-panel";

/** Product page: opens the floating chat (VisitorChatPanel, root layout) with this product already mentioned. */
export function AskAssistantButton({ name, slug, assistantName }: { name: string; slug: string; assistantName: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="mt-3"
      onClick={() => window.dispatchEvent(new CustomEvent<AskProductDetail>(ASK_PRODUCT_EVENT, { detail: { name, href: `/produits/${slug}` } }))}
    >
      <MessageSquareText aria-hidden /> Poser une question à {assistantName}
    </Button>
  );
}
