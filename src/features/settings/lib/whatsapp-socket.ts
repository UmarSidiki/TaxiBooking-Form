import type { ConnectionState, WASocket } from "@whiskeysockets/baileys";
import pino from "pino";

import { loadMongoAuthState, whatsAppCredsLinked } from "@/features/settings/lib/whatsapp-mongo-auth";

const logger = pino({ level: "silent" });

export const WHATSAPP_CONNECT_TIMEOUT_MS = 10_000;
export const WHATSAPP_OPEN_TIMEOUT_MS = 10_000;

type Baileys = typeof import("@whiskeysockets/baileys");
type WebVersion = Awaited<ReturnType<Baileys["fetchLatestWaWebVersion"]>>["version"];

const WEB_VERSION_TTL_MS = 15 * 60_000;
const WEB_VERSION_RETRY_MS = 30_000;
let cachedVersion: { expiresAt: number; version: WebVersion | undefined } | undefined;
let versionLookup: Promise<WebVersion | undefined> | undefined;

function resolveWebVersion(baileys: Baileys) {
  if (cachedVersion && cachedVersion.expiresAt > Date.now()) {
    return Promise.resolve(cachedVersion.version);
  }
  versionLookup ??= baileys.fetchLatestWaWebVersion({ signal: AbortSignal.timeout(2500) })
    .then((result) => {
      const version = result.isLatest ? result.version : undefined;
      cachedVersion = {
        version,
        expiresAt: Date.now() + (version ? WEB_VERSION_TTL_MS : WEB_VERSION_RETRY_MS),
      };
      return version;
    })
    .finally(() => {
      versionLookup = undefined;
    });
  return versionLookup;
}

export async function openWhatsAppSocket() {
  const baileys = await import("@whiskeysockets/baileys");
  const [{ state, saveCreds }, version] = await Promise.all([
    loadMongoAuthState(),
    resolveWebVersion(baileys),
  ]);
  const sock = baileys.makeWASocket({
    ...(version ? { version } : {}),
    auth: {
      creds: state.creds,
      keys: baileys.makeCacheableSignalKeyStore(state.keys, logger),
    },
    logger,
    connectTimeoutMs: WHATSAPP_CONNECT_TIMEOUT_MS,
    syncFullHistory: false,
    markOnlineOnConnect: false,
    shouldSyncHistoryMessage: () => false,
    fireInitQueries: false,
    generateHighQualityLinkPreview: false,
  });
  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "close" && disconnectCode(lastDisconnect?.error) === 405 &&
        cachedVersion?.version === version) {
      cachedVersion = undefined;
    }
  });
  let pending = Promise.resolve();
  sock.ev.on("creds.update", () => {
    pending = pending.then(() => saveCreds()).catch((error: unknown) => {
      console.error("WhatsApp creds save failed:", error);
    });
  });
  return {
    sock,
    linked: whatsAppCredsLinked(state.creds),
    flushCreds: () => pending,
  };
}

export function waitForOpen(sock: WASocket, timeoutMs = WHATSAPP_OPEN_TIMEOUT_MS) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("timeout"));
    }, timeoutMs);

    const onUpdate = (update: Partial<ConnectionState>) => {
      if (update.connection === "open") {
        cleanup();
        resolve();
      } else if (update.connection === "close") {
        cleanup();
        reject(update.lastDisconnect?.error ?? new Error("closed"));
      }
    };

    const cleanup = () => {
      clearTimeout(timer);
      sock.ev.off("connection.update", onUpdate);
    };

    sock.ev.on("connection.update", onUpdate);
  });
}

export function disconnectCode(error: unknown) {
  if (!error || typeof error !== "object" || !("output" in error)) return null;
  const code = (error as { output?: { statusCode?: number } }).output?.statusCode;
  return typeof code === "number" ? code : null;
}

export function isLoggedOut(error: unknown) {
  return disconnectCode(error) === 401;
}
