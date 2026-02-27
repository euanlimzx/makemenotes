/**
 * Smart transcript slicer for boundary detection.
 *
 * Decision tree:
 *   - Total size ≤ MAX_CHARS_PER_SLICE  →  return the full transcript as one slice.
 *   - Total size > MAX_CHARS_PER_SLICE  →
 *       - Timestamps detected  →  time-based slicing (25-min windows, 5-min overlap,
 *                                  advance by 20 min each step).
 *       - No timestamps        →  character-based slicing (90 k chars per chunk,
 *                                  overlap = min(25% × 90 k, 20 k) = 20 k chars,
 *                                  break at paragraph/line boundaries where possible).
 */

import {
  MAX_CHARS_PER_SLICE,
  SLICE_WINDOW_SEC,
  SLICE_OVERLAP_SEC,
  CHAR_OVERLAP_RATIO,
  CHAR_OVERLAP_MAX,
} from "@/lib/constants";

// ---------------------------------------------------------------------------
// Public entry point
// ---------------------------------------------------------------------------

/**
 * Slice a raw transcript into chunks suitable for the boundary-detection LLM
 * call.  Returns an array of one or more strings; each element is a
 * self-contained window of the transcript.
 */
export function sliceTranscript(rawContent: string): string[] {
  // Guard against empty / whitespace-only input.
  if (!rawContent || rawContent.trim().length === 0) {
    return [];
  }

  // Short enough to send in a single request — no slicing needed.
  if (rawContent.length <= MAX_CHARS_PER_SLICE) {
    return [rawContent];
  }

  // Choose slicing strategy based on whether the transcript carries timestamps.
  if (detectTimestamps(rawContent)) {
    return sliceByTimestamp(rawContent, SLICE_WINDOW_SEC, SLICE_OVERLAP_SEC);
  }

  const overlap = Math.min(
    Math.floor(MAX_CHARS_PER_SLICE * CHAR_OVERLAP_RATIO),
    CHAR_OVERLAP_MAX
  );
  return sliceByChars(rawContent, MAX_CHARS_PER_SLICE, overlap);
}

// ---------------------------------------------------------------------------
// Timestamp detection
// ---------------------------------------------------------------------------

/**
 * Return true if the text appears to contain time-coded lines.
 *
 * We look for at least two timestamp occurrences to reduce false positives
 * (e.g. a single duration figure in a title would not trigger time-based
 * slicing).
 *
 * Recognised patterns:
 *   - Standalone:   0:00  00:00  0:00:00  00:00:00  (with optional .mmm / ,mmm)
 *   - Bracketed:    [00:00]  (00:00:00)  [00:00:00.000]  etc.
 *   - SRT/VTT:      00:00:00.000 --> 00:00:05.000
 */
export function detectTimestamps(text: string): boolean {
  const tsPattern =
    /(?:\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{1,3})|(?:[\[\(]\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?[\]\)])|(?:(?:^|\s)\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?(?=\s|$))/gm;

  const matches = text.match(tsPattern);
  return matches !== null && matches.length >= 2;
}

// ---------------------------------------------------------------------------
// Timestamp parsing
// ---------------------------------------------------------------------------

/**
 * Convert a timestamp string to a total number of seconds.
 *
 * Supported formats (after trimming surrounding whitespace/brackets):
 *   - M:SS           →  m*60 + s
 *   - MM:SS          →  m*60 + s
 *   - H:MM:SS        →  h*3600 + m*60 + s
 *   - HH:MM:SS       →  h*3600 + m*60 + s
 *   - Any of the above followed by .mmm or ,mmm (fractional seconds ignored)
 *
 * Returns -1 if the string cannot be parsed.
 */
export function parseTimestamp(ts: string): number {
  // Strip surrounding brackets/parentheses and whitespace.
  const cleaned = ts.replace(/[\[\]\(\)\s]/g, "");

  // Match H:MM:SS[.mmm] or MM:SS[.mmm]
  const match = cleaned.match(
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:[.,]\d{1,3})?$/
  );
  if (!match) return -1;

  const a = parseInt(match[1], 10);
  const b = parseInt(match[2], 10);
  const c = match[3] !== undefined ? parseInt(match[3], 10) : undefined;

  if (c !== undefined) {
    // HH:MM:SS
    return a * 3600 + b * 60 + c;
  }
  // MM:SS
  return a * 60 + b;
}

// ---------------------------------------------------------------------------
// Time-based slicing
// ---------------------------------------------------------------------------

/**
 * Extract all (seconds, lineText) pairs from a transcript.  A line is
 * considered "time-coded" if it contains at least one recognisable timestamp.
 * Lines without timestamps inherit the timestamp of the most recent preceding
 * time-coded line (carry-forward), which keeps dialogue associated with the
 * correct window without dropping any text.
 *
 * Lines that appear before the very first timestamp are grouped at t = 0 so
 * they are always included in the first window.
 */
function parseTimedLines(text: string): Array<{ seconds: number; line: string }> {
  // Patterns that can appear on a line — ordered from most to least specific.
  const SRT_VTT_RE =
    /\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}/;
  const BRACKETED_RE = /[\[\(]\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?[\]\)]/;
  const STANDALONE_RE = /(?:^|\s)(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)(?=\s|$)/m;

  const lines = text.split("\n");
  const result: Array<{ seconds: number; line: string }> = [];
  let currentSeconds = 0;

  for (const line of lines) {
    let parsedSeconds: number | null = null;

    // 1. SRT/VTT range line — use the start time.
    const srtMatch = line.match(SRT_VTT_RE);
    if (srtMatch) {
      const startTs = srtMatch[0].split("-->")[0].trim();
      const s = parseTimestamp(startTs);
      if (s >= 0) parsedSeconds = s;
    }

    // 2. Bracketed timestamp.
    if (parsedSeconds === null) {
      const bracketMatch = line.match(BRACKETED_RE);
      if (bracketMatch) {
        const s = parseTimestamp(bracketMatch[0]);
        if (s >= 0) parsedSeconds = s;
      }
    }

    // 3. Standalone timestamp (first one found on the line).
    if (parsedSeconds === null) {
      const standaloneMatch = line.match(STANDALONE_RE);
      if (standaloneMatch) {
        // Group 1 is the raw timestamp text without surrounding whitespace.
        const s = parseTimestamp(standaloneMatch[1] ?? standaloneMatch[0]);
        if (s >= 0) parsedSeconds = s;
      }
    }

    if (parsedSeconds !== null) {
      currentSeconds = parsedSeconds;
    }

    result.push({ seconds: currentSeconds, line });
  }

  return result;
}

/**
 * Slice a time-coded transcript into overlapping windows.
 *
 * Window layout (with default constants):
 *   Window 0:  [0 s  … 1500 s)   (0 – 25 min)
 *   Window 1:  [1200 s … 2700 s)  (20 – 45 min)
 *   Window 2:  [2400 s … 3900 s)  (40 – 65 min)
 *   …
 *
 * Advance per step = windowSec − overlapSec = 25 min − 5 min = 20 min.
 *
 * Edge cases handled:
 *   - If a window contains no lines, it is skipped.
 *   - Identical consecutive windows (same content) are deduplicated.
 *   - The final window always includes everything up to the last line.
 */
export function sliceByTimestamp(
  text: string,
  windowSec: number,
  overlapSec: number
): string[] {
  const timedLines = parseTimedLines(text);
  if (timedLines.length === 0) return [text];

  const lastTimestamp = timedLines[timedLines.length - 1].seconds;
  const advanceSec = windowSec - overlapSec;
  if (advanceSec <= 0) {
    throw new Error(
      `sliceByTimestamp: overlapSec (${overlapSec}) must be less than windowSec (${windowSec})`
    );
  }

  const slices: string[] = [];
  let windowStart = 0;

  while (true) {
    const windowEnd = windowStart + windowSec;

    // Collect every line whose timestamp falls within [windowStart, windowEnd).
    const windowLines = timedLines
      .filter((tl) => tl.seconds >= windowStart && tl.seconds < windowEnd)
      .map((tl) => tl.line);

    if (windowLines.length > 0) {
      const sliceText = windowLines.join("\n");

      // Avoid pushing an exact duplicate of the previous slice.
      if (slices.length === 0 || slices[slices.length - 1] !== sliceText) {
        slices.push(sliceText);
      }
    }

    // Stop once the window covers the entire transcript.
    if (windowEnd > lastTimestamp) break;

    windowStart += advanceSec;
  }

  // If we ended up with nothing (e.g. all timestamps were 0), fall back.
  if (slices.length === 0) {
    return [text];
  }

  return slices;
}

// ---------------------------------------------------------------------------
// Character-based slicing
// ---------------------------------------------------------------------------

/**
 * Slice a plain-text (no timestamps) transcript into overlapping character
 * windows.
 *
 * Algorithm:
 *   1. stepSize = maxChars − overlap
 *   2. Start at position 0; take up to maxChars characters.
 *   3. Prefer to break at the last newline within the chunk so we do not cut
 *      mid-sentence.  If no newline is found, break at the last space.  If no
 *      space is found either, cut hard at maxChars.
 *   4. The next chunk starts at (start + stepSize).
 *   5. Repeat until the entire text is covered.
 *
 * Edge cases:
 *   - If stepSize ≤ 0 we would loop forever; we raise an error.
 *   - The very last chunk may be shorter than maxChars — that is fine.
 *   - Single-line content with no newlines or spaces still terminates.
 */
export function sliceByChars(
  text: string,
  maxChars: number,
  overlap: number
): string[] {
  const stepSize = maxChars - overlap;
  if (stepSize <= 0) {
    throw new Error(
      `sliceByChars: overlap (${overlap}) must be less than maxChars (${maxChars})`
    );
  }

  const slices: string[] = [];
  let start = 0;

  while (start < text.length) {
    const rawEnd = Math.min(start + maxChars, text.length);

    let end = rawEnd;

    // Prefer to break at a paragraph boundary (double newline) within the window.
    if (rawEnd < text.length) {
      const window = text.slice(start, rawEnd);

      // Try double-newline first (paragraph break).
      const paraBreak = window.lastIndexOf("\n\n");
      if (paraBreak !== -1 && paraBreak > 0) {
        end = start + paraBreak + 2; // include the blank line
      } else {
        // Fall back to single newline.
        const lineBreak = window.lastIndexOf("\n");
        if (lineBreak !== -1 && lineBreak > 0) {
          end = start + lineBreak + 1;
        } else {
          // Fall back to last space in the window.
          const spaceBreak = window.lastIndexOf(" ");
          if (spaceBreak !== -1 && spaceBreak > 0) {
            end = start + spaceBreak + 1;
          }
          // else: hard cut at rawEnd (already set).
        }
      }
    }

    const chunk = text.slice(start, end).trim();
    if (chunk.length > 0) {
      slices.push(chunk);
    }

    // Advance by stepSize from the original (pre-boundary-snap) start.
    start = start + stepSize;

    // Safety: if we somehow did not advance, force progress to avoid an
    // infinite loop (should not occur with valid inputs but is a safeguard).
    if (end <= start && end < text.length) {
      start = end;
    }
  }

  return slices;
}
