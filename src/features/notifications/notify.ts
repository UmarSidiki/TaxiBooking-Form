import { WhatsAppDelivery } from "@/features/settings/model";
import {
  findSendResult,
  sendWhatsAppTexts,
  type WhatsAppSendOptions,
} from "@/features/settings/lib/whatsapp-send";
import { readWhatsAppLinked } from "@/features/settings/lib/whatsapp-mongo-auth";
import { sendEmail } from "@/features/settings/lib/email";
import { notificationEvent } from "@/features/notifications/notification-events";
import {
  planNotifications,
  type PlannedEmail,
  type PlannedWhatsApp,
} from "@/features/notifications/lib/plan-notifications";
import type {
  NotificationContext,
  NotificationResult,
  NotificationSkipReason,
} from "@/features/notifications/notification-types";

export type NotificationDeps = {
  linked?: () => Promise<boolean>;
  send?: (
    messages: { jid: string; text: string; document?: { base64: string; fileName: string } }[],
    options?: WhatsAppSendOptions,
  ) => Promise<{ ok: boolean; results?: { jid: string; ok: boolean }[] }>;
  sendMail?: (mail: PlannedEmail) => Promise<boolean>;
  deadlineMs?: number;
};

function isDuplicateKey(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: number }).code === 11000
  );
}

async function claimDeliveries(eventKey: string, bookingId: string, messages: PlannedWhatsApp[]) {
  const claimed: PlannedWhatsApp[] = [];
  for (const message of messages) {
    if (message.audience !== "customer" && message.audience !== "desk") {
      claimed.push(message);
      continue;
    }
    try {
      await WhatsAppDelivery.create({
        event: eventKey,
        bookingId,
        audience: message.audience,
        to: message.to,
        status: "sending",
      });
      claimed.push(message);
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }
  return claimed;
}

async function settleDeliveries(
  bookingId: string,
  messages: PlannedWhatsApp[],
  send: { ok: boolean; results?: { jid: string; ok: boolean }[] },
) {
  await Promise.all(
    messages
      .filter((message) => message.audience === "customer" || message.audience === "desk")
      .map((message) => {
        const perMessage = findSendResult(send.results ?? [], message.jid);
        const ok = perMessage ? perMessage.ok : send.ok;
        return WhatsAppDelivery.updateOne(
          { bookingId, audience: message.audience, to: message.to },
          { $set: { status: ok ? "sent" : "failed" } },
        );
      }),
  );
}

async function dispatchWhatsApp(
  eventKey: string,
  ctx: NotificationContext,
  messages: PlannedWhatsApp[],
  deps: NotificationDeps,
) {
  if (!messages.length) return { ok: true, messages };
  const linked = deps.linked ?? readWhatsAppLinked;
  if (!(await linked())) return { ok: true, messages: [], skipped: "not_linked" as const };

  const claimed = ctx.bookingId
    ? await claimDeliveries(eventKey, ctx.bookingId, messages)
    : messages;
  if (!claimed.length) return { ok: true, messages: claimed };

  const send = deps.send ?? sendWhatsAppTexts;
  const idempotencyKeys = claimed.map((message) =>
    ctx.bookingId ? `${eventKey}:${ctx.bookingId}:${message.jid}` : undefined,
  );
  const result = await send(
    claimed.map(({ jid, text, document }) => ({ jid, text, document })),
    { deadlineMs: deps.deadlineMs, kind: "notification", idempotencyKeys },
  );
  if (ctx.bookingId) await settleDeliveries(ctx.bookingId, claimed, result);
  return { ok: result.ok, messages: claimed };
}

export async function notify(
  eventKey: string,
  ctx: NotificationContext = {},
  deps: NotificationDeps = {},
): Promise<NotificationResult> {
  const definition = notificationEvent(eventKey);
  if (!definition) {
    return { ok: true, queued: 0, skipped: "unknown_event", deliveries: [] };
  }

  try {
    const plan = await planNotifications(definition, ctx);
    const sendMail = deps.sendMail ?? sendEmail;
    const [whatsapp, emails] = await Promise.all([
      dispatchWhatsApp(eventKey, ctx, plan.whatsapp, deps).catch((error: unknown) => {
        console.error("WhatsApp notification failed:", eventKey, error);
        return { ok: false, messages: [], skipped: null };
      }),
      Promise.allSettled(plan.email.map(async (mail) => sendMail(mail))),
    ]);
    const emailResults = emails.map((result) => {
      if (result.status === "fulfilled") return result.value;
      console.error("Email notification failed:", eventKey, result.reason);
      return false;
    });
    const ok = whatsapp.ok && emailResults.every(Boolean);

    if (ok && whatsapp.messages.length === 0 && plan.email.length === 0) {
      const reason = whatsapp.skipped ??
        (plan.quietHours ? "quiet_hours" : plan.disabled ? "disabled" : "no_recipients");
      return { ok: true, queued: 0, skipped: reason, deliveries: [] };
    }

    return {
      ok,
      queued: whatsapp.messages.length + plan.email.length,
      skipped: null,
      deliveries: [
        ...whatsapp.messages.map((message) => ({ channel: "whatsapp" as const, audience: message.audience, to: message.to })),
        ...plan.email.map((mail) => ({ channel: "email" as const, audience: mail.audience, to: mail.to })),
      ],
    };
  } catch (error) {
    console.error("Notification failed:", eventKey, error);
    return { ok: false, queued: 0, skipped: null, deliveries: [] };
  }
}
