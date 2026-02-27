/**
 * Deterministic normalization for hash generation ONLY.
 *
 * This function is NOT used for LLM input. Its sole purpose is to produce a
 * stable, canonical representation of a transcript so that two uploads of the
 * same recording always produce the same SHA-256 hash regardless of minor
 * formatting differences (e.g. different SRT timestamp headers, extra blank
 * lines, varying whitespace).
 *
 * Rules applied (in order):
 *  1. Lowercase everything.
 *  2. Strip SRT/VTT range lines:  "00:00:00.000 --> 00:00:05.000"
 *  3. Strip bracketed timestamps: [00:00:00], (00:00:00), [00:00], (00:00) …
 *  4. Strip standalone timestamps that appear at the start of a line or after
 *     whitespace: 0:00, 00:00, 0:00:00, 00:00:00, with optional fractional
 *     seconds using a dot or comma separator.
 *  5. Strip bare SRT sequence numbers (lines that are only digits).
 *  6. Collapse all whitespace (spaces, tabs, newlines) into a single space.
 *  7. Trim leading / trailing whitespace.
 *
 * Filler words ("um", "uh", "like", …) are intentionally preserved so that
 * transcripts from different sources with different filler-word stripping
 * settings still hash consistently when the underlying audio is the same.
 */
export function normalizeTranscript(raw: string): string {
  let text = raw.toLowerCase();

  // 1. Strip SRT/VTT range timestamp lines:
  //    "00:00:00.000 --> 00:00:05.000"  or  "0:00:00,000 --> 0:00:05,000"
  text = text.replace(
    /\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}/g,
    ""
  );

  // 2. Strip bracketed / parenthesised timestamps:
  //    [HH:MM:SS], [MM:SS], (HH:MM:SS), (MM:SS) — with optional fractional seconds
  text = text.replace(
    /[\[\(]\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?[\]\)]/g,
    ""
  );

  // 3. Strip standalone timestamps that appear at the start of a line or
  //    after a whitespace character:
  //    H:MM, HH:MM, H:MM:SS, HH:MM:SS — with optional fractional seconds
  //    The lookahead ensures the timestamp is followed by whitespace or
  //    end-of-string, so we do not accidentally strip things like "3:00pm".
  text = text.replace(
    /(?:^|\s)\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?(?=\s|$)/gm,
    " "
  );

  // 4. Strip bare SRT sequence numbers: lines that consist solely of digits
  //    (sequence index lines such as "1", "42", "100").
  text = text.replace(/^\d+$/gm, "");

  // 5. Collapse all whitespace (including newlines and tabs) into a single space.
  text = text.replace(/\s+/g, " ");

  return text.trim();
}
