import { createHash } from "node:crypto";

/**
 * Short stable key for the saved logo, used to bust browsers' favicon cache
 * when the operator changes it. Never empty so the URL is always valid.
 */
export function logoVersion(logoUrl?: string | null): string {
  const value = logoUrl?.trim();
  if (!value) return "0";
  return createHash("sha256").update(value).digest("hex").slice(0, 10);
}
