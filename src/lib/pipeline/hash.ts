import { createHash } from "crypto";

/**
 * Produce a deterministic SHA-256 hex digest of a normalised transcript
 * string. Always call normalizeTranscript() on raw content before passing it
 * here so that hashes are stable across minor formatting variations.
 */
export function hashContent(normalizedText: string): string {
  return createHash("sha256").update(normalizedText, "utf8").digest("hex");
}
