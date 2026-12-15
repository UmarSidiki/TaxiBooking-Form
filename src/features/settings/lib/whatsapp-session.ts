import {
  isFreshLink,
  readWhatsAppLink,
  writeWhatsAppLink,
  clearWhatsAppLink,
} from "@/features/settings/lib/whatsapp-link-store";
import { withWhatsAppLock } from "@/features/settings/lib/whatsapp-lock";
import { clearWhatsAppAuth, readWhatsAppLinked } from "@/features/settings/lib/whatsapp-mongo-auth";
import { pairWhatsApp } from "@/features/settings/lib/whatsapp-pair";
import { qaWhatsAppMockEnabled } from "@/features/settings/lib/whatsapp-outbox";
import { isLoggedOut, openWhatsAppSocket, waitForOpen } from "@/features/settings/lib/whatsapp-socket";

export type WhatsAppLinkView = {
  status: "needs_scan" | "waiting" | "linked" | "failed";
  qrDataUrl: string | null;
};

let linkView: WhatsAppLinkView = { status: "needs_scan", qrDataUrl: null };
let pairing: Promise<void> | null = null;

async function publish(next: WhatsAppLinkView) {
  linkView = next;
  await writeWhatsAppLink(next.status, next.qrDataUrl);
}

export async function currentWhatsAppLink(): Promise<WhatsAppLinkView> {
  if (pairing) return linkView;
  const stored = await readWhatsAppLink();
  if (stored?.status === "waiting" && isFreshLink(stored)) {
    return { status: "waiting", qrDataUrl: stored.qrDataUrl };
  }
  if (await readWhatsAppLinked()) {
    const linked = await withWhatsAppLock(async () => {
      if (!(await readWhatsAppLinked())) return false;
      if (qaWhatsAppMockEnabled()) return true;
      try {
        await visitWhatsAppSession(false);
        return true;
      } catch (error) {
        if (!isLoggedOut(error)) {
          console.error("WhatsApp session check failed:", error);
          return true;
        }
        await clearWhatsAppAuth();
        await clearWhatsAppLink();
        return false;
      }
    });
    if (linked) return { status: "linked", qrDataUrl: null };
    return { status: "needs_scan", qrDataUrl: null };
  }
  const failed = stored?.status === "failed" && isFreshLink(stored);
  return { status: failed ? "failed" : "needs_scan", qrDataUrl: null };
}

export async function startWhatsAppPairing() {
  if (await readWhatsAppLinked()) {
    await publish({ status: "linked", qrDataUrl: null });
    return { view: linkView, done: Promise.resolve() };
  }
  if (pairing) {
    return { view: linkView, done: pairing };
  }
  const stored = await readWhatsAppLink();
  if (stored?.status === "waiting" && stored.qrDataUrl && isFreshLink(stored)) {
    linkView = { status: "waiting", qrDataUrl: stored.qrDataUrl };
    return { view: linkView, done: Promise.resolve() };
  }

  if (pairing) return { view: linkView, done: pairing };

  linkView = { status: "waiting", qrDataUrl: null };
  pairing = withWhatsAppLock(async () => {
    if (await readWhatsAppLinked()) {
      await publish({ status: "linked", qrDataUrl: null });
      return;
    }
    try {
      await clearWhatsAppAuth();
      await publish({ status: "waiting", qrDataUrl: null });
      await pairWhatsApp(publish);
    } catch (error) {
      console.error("WhatsApp pairing failed:", error);
      await clearWhatsAppAuth();
      await publish({ status: "failed", qrDataUrl: null });
    }
  })
    .finally(() => {
      pairing = null;
    });
  return { view: linkView, done: pairing };
}

async function visitWhatsAppSession(logout: boolean) {
  const { sock, flushCreds } = await openWhatsAppSocket();
  try {
    await waitForOpen(sock);
    if (logout) await sock.logout();
  } finally {
    try {
      await sock.end(undefined);
    } finally {
      await flushCreds();
    }
  }
}

export function unlinkWhatsApp() {
  return withWhatsAppLock(async () => {
    try {
      if (!qaWhatsAppMockEnabled() && await readWhatsAppLinked()) {
        await visitWhatsAppSession(true);
      }
    } catch (error) {
      console.error("WhatsApp remote unlink failed:", error);
    }
    await clearWhatsAppAuth();
    await clearWhatsAppLink();
    linkView = { status: "needs_scan", qrDataUrl: null };
  });
}
