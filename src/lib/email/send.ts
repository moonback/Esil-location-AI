import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";

export type OutgoingEmail = {
  /** Event name; together with entityId and recipient it makes the send unique. */
  event: string;
  entityId: string;
  to: string;
  subject: string;
  html: string;
  attachments?: { filename: string; content: Buffer }[];
};

export type SendOutcome = "sent" | "skipped" | "duplicate" | "failed";

/**
 * Sends once per (event, entity, recipient): the log row is claimed before the API call,
 * so a double click or a retried action cannot send twice. Failed sends may be retried.
 */
export async function sendEmail(email: OutgoingEmail): Promise<SendOutcome> {
  const log = createAdminClient();
  const recipient = email.to.trim().toLowerCase();
  let logId: string | null = null;

  if (log) {
    const { data, error } = await log
      .from("notification_log")
      .insert({ event: email.event, entity_id: email.entityId, recipient, attempts: 1 })
      .select("id")
      .single();
    if (data) logId = data.id;
    else if (error?.code === "23505") {
      const { data: existing } = await log
        .from("notification_log")
        .select("id, status, attempts")
        .match({ event: email.event, entity_id: email.entityId, recipient })
        .single();
      if (!existing || existing.status === "sent" || existing.status === "pending") return "duplicate";
      logId = existing.id;
      await log.from("notification_log").update({ status: "pending", attempts: existing.attempts + 1, error: null }).eq("id", logId);
    } else {
      console.error("[email] cannot write notification log", error);
    }
  }

  const finish = async (status: "sent" | "skipped" | "failed", extra: { provider_id?: string; error?: string } = {}) => {
    if (log && logId) await log.from("notification_log").update({ status, ...extra }).eq("id", logId);
    return status;
  };

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return finish("skipped", { error: "RESEND_API_KEY ou EMAIL_FROM non configuré" });
  }

  try {
    const { data, error } = await new Resend(apiKey).emails.send(
      { from, to: recipient, subject: email.subject, html: email.html, attachments: email.attachments },
      { idempotencyKey: `${email.event}/${email.entityId}/${recipient}`.slice(0, 256) },
    );
    if (error) return finish("failed", { error: error.message });
    return finish("sent", { provider_id: data?.id });
  } catch (err) {
    return finish("failed", { error: err instanceof Error ? err.message : String(err) });
  }
}
