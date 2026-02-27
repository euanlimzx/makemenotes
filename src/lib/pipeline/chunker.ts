import { TOPIC_CHUNK_SIZE } from "@/lib/constants";

/**
 * Split text into smaller chunks for topic extraction.
 *
 * Unlike the slicer (which targets 90 k-char windows for boundary detection),
 * this chunker operates at a much finer granularity — defaulting to
 * TOPIC_CHUNK_SIZE (8 000 chars) — so that each LLM call receives a focused,
 * manageable piece of the transcript.
 *
 * Algorithm:
 *   - If the entire text fits within maxChars, return it as a single-element
 *     array (no splitting needed).
 *   - Otherwise, accumulate lines into a buffer.  When adding the next line
 *     would exceed maxChars, flush the current buffer as a chunk and start a
 *     new one.  Any remaining text in the buffer after the loop is added as
 *     the final chunk.
 *
 * Note: individual lines longer than maxChars are added to their own chunk
 * rather than being truncated, so no content is ever lost.
 *
 * @param text     - The raw or pre-processed transcript text.
 * @param maxChars - Maximum character count per chunk (defaults to TOPIC_CHUNK_SIZE).
 * @returns        An array of non-empty trimmed strings.
 */
export function chunkText(
  text: string,
  maxChars: number = TOPIC_CHUNK_SIZE
): string[] {
  // Short-circuit: the whole text fits in one chunk.
  if (text.length <= maxChars) {
    return [text];
  }

  const chunks: string[] = [];
  const lines = text.split("\n");
  let currentChunk = "";

  for (const line of lines) {
    // +1 accounts for the newline separator that will be inserted between the
    // current chunk content and the incoming line.
    const wouldExceed =
      currentChunk.length > 0 &&
      currentChunk.length + 1 + line.length > maxChars;

    if (wouldExceed) {
      chunks.push(currentChunk.trim());
      currentChunk = line;
    } else {
      currentChunk = currentChunk ? currentChunk + "\n" + line : line;
    }
  }

  // Flush any remaining content.
  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}
