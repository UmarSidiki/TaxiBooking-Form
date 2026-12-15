import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  clearAuth: vi.fn(),
  clearLink: vi.fn(),
  readLinked: vi.fn(),
  openSocket: vi.fn(),
  waitForOpen: vi.fn(),
  end: vi.fn(),
  pair: vi.fn(),
}));

vi.mock("@/features/settings/lib/whatsapp-mongo-auth", () => ({
  clearWhatsAppAuth: mocks.clearAuth,
  readWhatsAppLinked: mocks.readLinked,
}));
vi.mock("@/features/settings/lib/whatsapp-link-store", () => ({
  readWhatsAppLink: async () => null,
  clearWhatsAppLink: mocks.clearLink,
  writeWhatsAppLink: vi.fn(),
}));
vi.mock("@/features/settings/lib/whatsapp-socket", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/features/settings/lib/whatsapp-socket")>(),
  openWhatsAppSocket: mocks.openSocket,
  waitForOpen: mocks.waitForOpen,
}));
vi.mock("@/features/settings/lib/whatsapp-pair", () => ({ pairWhatsApp: mocks.pair }));
vi.mock("@/features/settings/lib/whatsapp-outbox", () => ({ qaWhatsAppMockEnabled: () => false }));

import {
  currentWhatsAppLink,
  startWhatsAppPairing,
  unlinkWhatsApp,
} from "@/features/settings/lib/whatsapp-session";

describe("WhatsApp session recovery", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.readLinked.mockResolvedValue(true);
    mocks.clearAuth.mockImplementation(async () => {
      mocks.readLinked.mockResolvedValue(false);
    });
    mocks.openSocket.mockResolvedValue({ sock: { end: mocks.end }, flushCreds: async () => {} });
  });

  it("offers a new QR after WhatsApp rejects saved credentials", async () => {
    mocks.waitForOpen.mockRejectedValue({ output: { statusCode: 401 } });
    expect(await currentWhatsAppLink()).toEqual({ status: "needs_scan", qrDataUrl: null });
    expect(mocks.end).toHaveBeenCalledBefore(mocks.clearAuth);

    const { view, done } = await startWhatsAppPairing();
    expect(view.status).toBe("waiting");
    await done;
    expect(mocks.pair).toHaveBeenCalledOnce();
  });

  it("supports local unlink after socket initialization fails", async () => {
    mocks.openSocket.mockRejectedValue(new Error("Invalid saved credentials"));
    await unlinkWhatsApp();
    expect(mocks.clearAuth).toHaveBeenCalledOnce();
    expect(mocks.clearLink).toHaveBeenCalledOnce();
  });

  it("preserves credentials on a transient connection failure", async () => {
    mocks.waitForOpen.mockRejectedValue(new Error("timeout"));
    expect(await currentWhatsAppLink()).toEqual({ status: "linked", qrDataUrl: null });
    expect(mocks.clearAuth).not.toHaveBeenCalled();
  });
});
