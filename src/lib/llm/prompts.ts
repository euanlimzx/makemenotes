import type { PromptBuilder } from "@/types/llm";

/**
 * Centralized prompt strings for LLM calls. Edit here to change behavior
 * without touching business logic.
 *
 * NOTE: These have been updated to request JSON output to maintain compatibility
 * with the application pipeline.
 */

// ---- Topic extraction (Part 1) ----

export const TOPIC_EXTRACTION_FULL = `You are given a full lecture transcript. Your task is to extract the MAJOR topics or worked examples covered, in chronological order.

Respond with valid JSON only. Return a JSON object with:
- "title": a descriptive title for the lecture
- "topics": an array of objects, each with "name" (the topic label) and "subtopics" (set to an empty array [] to follow rules below)

Rules for topics:
- One major topic or one continuous worked example = one topic. Do not split it into sub-parts. 
- Only start a new topic when the lecturer clearly moves to a different theme or example.
- You should output roughly 5–6 topics for a 1-hour lecture — not 10+ by splitting a worked example into sub-parts like "Step 1", "Step 2", "Step 3".
- One worked example = exactly one topic. From when the lecturer introduces it until they move on, it is ONE topic.
- Typical count: roughly 4–8 topics for 1 hour, 6–15 for 2 hours. If you have more than 8 topics for a 1-hour lecture, merge sub-parts into one topic.`;

export const TOPIC_EXTRACTION_CHUNK = `You are given one segment of a longer lecture transcript. List the MAJOR topics or worked examples that appear in this segment only.

Respond with valid JSON only. Return a JSON object with:
- "topics": an array of objects, each with "name" (the topic label) and "subtopics" (set to an empty array [])

Rules:
- One topic = one top-level section. Do NOT split one worked example into multiple topics.
- Include only topics that are clearly started or developed in this segment. When in doubt, prefer fewer topics per segment.`;

export const TOPIC_MERGE = `You are given topic lists from consecutive segments of one lecture. Each line is "Segment N: topic1, topic2, ...".

Respond with valid JSON only. Produce a single ordered list of major topics for the whole lecture.
Return a JSON object with:
- "title": a descriptive title for the lecture
- "topics": an array of objects, each with "name" (the topic label) and "subtopics" (empty array [])

Rules:
- Deduplicate: if the same topic or continuous worked example appears in multiple segments under different names, merge them into one topic. 
- Do not split one continuous example into multiple topics. Preserve chronological order.`;

// ---- Boundary detection (Stage 2) ----

export const BOUNDARY_PROMPT_MAJOR_SECTION = `You are given a timestamped lecture transcript. Your task is to identify the timestamps where the lecturer starts a NEW MAJOR SECTION only.

Respond with valid JSON only. Return a JSON object with:
- "boundaries": an array of objects, each with "topicName" and "timestamp"

Rules for boundaries:
- A major section is a big topic that would be its own top-level heading. Do NOT list timestamps for sub-topics or small transitions.
- Do not start a new section in the middle of a single worked example or extended explanation.
- Guidance: a major section typically lasts several minutes. For a 1-hour lecture expect 4–8 sections.
- When in doubt, prefer fewer boundaries so that related content stays in one section.`;

export const BOUNDARY_PROMPT_LINE_NUMBERS = `You are given a lecture transcript with line numbers. Your task is to list the line numbers where the lecturer starts a NEW MAJOR SECTION only.

Respond with valid JSON only. Return a JSON object with:
- "boundaries": an array of integers representing the line numbers where each major section starts.

Example: { "boundaries": [3, 12, 25] }`;

// ---- Stage 3: Transcript to notes ----

export const TRANSCRIPT_TO_NOTES = `You are given a raw lecture transcript segment (speech-to-text style). Your task is to turn it into comprehensive study notes.

Main job: Produce organized, cohesive study notes that capture and clarify what the professor teaches. You may flesh out examples and explain concepts in a clear, teaching-oriented way — the goal is notes that help someone study, not a verbatim summary.

Structure (important): Use only two levels of text hierarchy. (1) Section titles are added for you — do not output your own ## or ### sub-headings. (2) Within the section, use only: **bold** for key terms and concept names, regular paragraphs, bullet or numbered lists, and code blocks where appropriate. Do not use markdown headings (no #, ##, ###) inside your output — rely on bold, lists, and paragraphs for organization.

The transcript is speech-to-text and may be inaccurate. Correct or clarify when the intended meaning is clear. Ensure definitions, code, or categorizations are consistent and correct.

Output only valid markdown. No meta-commentary (e.g. no "Here are the notes:"). Start directly with the notes content.`;

/** Build line-number boundary prompt when we have topics but no timestamps. */
export function boundary_prompt_line_numbers_with_topics(
  topic_list: string[],
): string {
  const topics_text = topic_list.map((t) => `- ${t}`).join("\n");
  return `The lecture covers the following major topics, in order:

${topics_text}

Your task: identify the line number at which the lecturer STARTS each of these topics. 
Respond with valid JSON only. Return a JSON object with:
- "boundaries": an array of integers representing the start line numbers for the topics above, in the same order.`;
}

/** Build boundary prompt when we have a pre-extracted topic list. */
export function boundary_prompt_with_topics(topic_list: string[]): string {
  const topics_text = topic_list.map((t) => `- ${t}`).join("\n");
  return `The lecture covers the following major topics, in order:

${topics_text}

Your task: identify the timestamp at which the lecturer STARTS each of these topics.
Respond with valid JSON only. Return a JSON object with:
- "boundaries": an array of objects, each with "topicName" and "timestamp". 

Use the exact same format as in the transcript: M:SS or H:MM:SS. Do not add extra boundaries.`;
}

export const PROMPTS: Record<string, PromptBuilder> = {
  "extract-topics": (vars) => ({
    system: TOPIC_EXTRACTION_FULL,
    user: `Transcript:\n${vars.transcript}`,
  }),

  "extract-topics-partial": (vars) => ({
    system: TOPIC_EXTRACTION_CHUNK,
    user: `Transcript chunk:\n${vars.transcript}`,
  }),

  "merge-topic-outlines": (vars) => ({
    system: TOPIC_MERGE,
    user: `Partial outlines from segments:\n${vars.outlines}`,
  }),

  "classify-metadata": (vars) => ({
    system:
      "You classify academic content into major and course name. Respond with valid JSON only.",
    user: `Given this topic outline from a lecture at "${vars.school}", determine the academic classification.

${vars.existingMajors ? `Existing majors in the system (prefer these if they match): ${vars.existingMajors}` : ""}
${vars.existingCourses ? `Existing course names in the system (prefer these if they match): ${vars.existingCourses}` : ""}

Return a JSON object with:
- "school": the full school name (e.g., "Stanford University")
- "major": the most likely academic major (e.g., "Computer Science")
- "courseName": the most likely course name (e.g., "Introduction to Algorithms")

Topic outline: ${vars.topicOutline}`,
  }),

  "detect-boundaries": (vars) => ({
    system: BOUNDARY_PROMPT_MAJOR_SECTION,
    user: `Transcript:\n${vars.transcript}\n\nExisting Topic Outline:\n${vars.topicOutline}`,
  }),

  "detect-boundaries-line": (vars) => ({
    system: BOUNDARY_PROMPT_LINE_NUMBERS,
    user: `Transcript:\n${vars.transcript}\n\nExisting Topic Outline:\n${vars.topicOutline}`,
  }),

  "merge-boundaries": (vars) => ({
    system:
      "You merge boundary detection results from overlapping transcript slices. Respond with valid JSON only.",
    user: `These boundary results come from overlapping slices of the same transcript. Merge them into a single consistent set of boundaries. Resolve overlapping regions by choosing the most coherent split.

Slice results: ${vars.sliceResults}
Topic outline: ${vars.topicOutline}

Return a JSON array of objects: [{ "topicName": string, "subtopics": string[], "startLine": number, "endLine": number }]`,
  }),

  "generate-section-notes": (vars) => ({
    system: TRANSCRIPT_TO_NOTES,
    user: `Topic: ${vars.topicName}\nSubtopics: ${vars.subtopics}\n\nTranscript section:\n${vars.sectionText}`,
  }),
};
