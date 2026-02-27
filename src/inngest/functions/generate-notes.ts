import { inngest } from "@/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTextWithFallback } from "@/lib/llm/provider";
import { assembleNotes } from "@/lib/pipeline/assembler";
import type { EnrichedOutline, BoundaryInfo } from "@/types/pipeline";

/**
 * Extract the lines of raw_content that fall within [startLine, endLine].
 * Line numbers are 1-indexed and inclusive.
 */
function extractSegment(
  rawContent: string,
  startLine: number,
  endLine: number
): string {
  const lines = rawContent.split("\n");
  // Clamp to valid indices (convert 1-indexed to 0-indexed)
  const start = Math.max(0, startLine - 1);
  const end = Math.min(lines.length - 1, endLine - 1);
  return lines.slice(start, end + 1).join("\n");
}

export const generateNotes = inngest.createFunction(
  {
    id: "generate-notes",
    retries: 5,
    throttle: {
      limit: 3,
      period: "1m",
    },
  },
  { event: "transcript/boundaries.detected" },
  async ({ event, step }) => {
    const { transcriptId } = event.data;

    // Step 1: Update pipeline_stage to 'generating_notes'
    await step.run("update-stage-generating-notes", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({ pipeline_stage: "generating_notes" })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to update pipeline stage: ${error.message}`);
      }
    });

    // Step 2: Fetch raw_content + topic_outline (with boundaries) from DB
    const transcript = await step.run(
      "fetch-transcript-for-notes",
      async () => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from("transcripts")
          .select("raw_content, topic_outline")
          .eq("id", transcriptId)
          .single();

        if (error || !data) {
          throw new Error(
            `Failed to fetch transcript: ${error?.message ?? "not found"}`
          );
        }

        if (!data.raw_content) {
          throw new Error("Transcript raw_content is null");
        }

        if (!data.topic_outline) {
          throw new Error("Transcript topic_outline is null");
        }

        return data as {
          raw_content: string;
          topic_outline: Record<string, unknown>;
        };
      }
    );

    const enrichedOutline = transcript.topic_outline as unknown as EnrichedOutline;

    // Step 3: Split raw_content by boundary line ranges into segments
    // boundaries array from the enriched outline determines one segment per topic
    const boundaries: BoundaryInfo[] = enrichedOutline.boundaries ?? [];

    // Fall back to estimatedLineRange from topics if boundaries are absent
    const segments =
      boundaries.length > 0
        ? boundaries.map((b) => ({
            topicName: b.topicName,
            subtopics: b.subtopics,
            sectionText: extractSegment(
              transcript.raw_content,
              b.startLine,
              b.endLine
            ),
          }))
        : (enrichedOutline.topics ?? []).map((t) => ({
            topicName: t.name,
            subtopics: t.subtopics,
            sectionText: extractSegment(
              transcript.raw_content,
              t.estimatedLineRange[0],
              t.estimatedLineRange[1]
            ),
          }));

    // Step 4: One step.run PER SEGMENT for notes generation
    const sectionNotes: Array<{ topicName: string; content: string }> = [];

    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const content = await step.run(
        `generate-section-notes-${i}`,
        async () => {
          return generateTextWithFallback("generate-section-notes", {
            topicName: segment.topicName,
            subtopics: JSON.stringify(segment.subtopics),
            sectionText: segment.sectionText,
          });
        }
      );
      sectionNotes.push({ topicName: segment.topicName, content });
    }

    // Step 5: Assemble final markdown — pure function in its own step
    const finalNotes = await step.run("assemble-final-notes", async () => {
      const title = enrichedOutline.title ?? "Lecture Notes";
      return assembleNotes(title, sectionNotes);
    });

    // Step 6: Save final_notes to DB and set pipeline_stage to 'completed'
    await step.run("save-final-notes", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({
          final_notes: finalNotes,
          pipeline_stage: "completed",
        })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to save final notes: ${error.message}`);
      }
    });

    return { status: "completed", transcriptId };
  }
);
