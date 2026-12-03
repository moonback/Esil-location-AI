"use client";

import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ASK_PRODUCT_EVENT } from "@/components/eric/visitor-chat-panel";

/** CMS "assistant" block: opens the floating chat; falls back to the /assistant page (new tab, no panel, …). */
export function OpenAssistantButton({ label }: { label: string }) {
  return (
    <Button asChild size="lg">
      <Link
        href="/assistant"
        className="cms-hero__button cms-anim__cta"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          if (!window.dispatchEvent(new CustomEvent(ASK_PRODUCT_EVENT, { cancelable: true, detail: null }))) e.preventDefault();
        }}
      >
        <MessageSquareText aria-hidden /> {label}
      </Link>
    </Button>
  );
}
