/**
 * Assemble the final Markdown notes document from per-section LLM outputs.
 *
 * Structure produced:
 *
 *   # <title>
 *
 *   ## <topicName>
 *
 *   <content>
 *
 *   ## <topicName>
 *
 *   <content>
 *
 * Rules:
 *   - The H1 title is always the first line.
 *   - Each section is separated by a blank line before the H2 heading and
 *     after the content block so the output is well-formed Markdown.
 *   - Sections whose content is empty or only whitespace are omitted to avoid
 *     blank H2 headings in the final document.
 *   - The result is trimmed so there are no leading/trailing newlines.
 */
export function assembleNotes(
  title: string,
  sectionNotes: Array<{ topicName: string; content: string }>
): string {
  const parts: string[] = [`# ${title}`, ""];

  for (const section of sectionNotes) {
    // Skip sections with no meaningful content.
    if (!section.content || !section.content.trim()) {
      continue;
    }

    parts.push(`## ${section.topicName}`);
    parts.push("");
    parts.push(section.content.trim());
    parts.push("");
  }

  return parts.join("\n").trim();
}
