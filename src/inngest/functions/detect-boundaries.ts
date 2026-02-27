import { inngest } from "@/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateWithFallback } from "@/lib/llm/provider";
import { sliceTranscript } from "@/lib/pipeline/slicer";
import type { TopicOutline, EnrichedOutline, BoundaryInfo } from "@/types/pipeline";

export const detectBoundaries = inngest.createFunction(
  {
    id: "detect-boundaries",
    retries: 5,
    throttle: {
      limit: 5,
      period: "1m",
    },
  },
  { event: "transcript/topics.extracted" },
  async ({ event, step }) => {
    const { transcriptId } = event.data;

    // Step 1: Update pipeline_stage to 'detecting_boundaries'
    await step.run("update-stage-detecting-boundaries", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({ pipeline_stage: "detecting_boundaries" })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to update pipeline stage: ${error.message}`);
      }
    });

    // Step 2: Fetch raw_content + topic_outline from DB
    const transcript = await step.run(
      "fetch-transcript-for-boundaries",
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

    // Step 3: Slice transcript — pure function, runs in-step (fast, no LLM)
    const slices = await step.run("slice-transcript", async () => {
      return sliceTranscript(transcript.raw_content);
    });

    const topicOutlineStr = JSON.stringify(transcript.topic_outline);

    // Step 4 / 5: One step.run per slice, then optional merge
    let enrichedOutline: EnrichedOutline;

    if (slices.length === 1) {
      // Single slice: one LLM call
      enrichedOutline = await step.run(
        "detect-boundaries-slice-0",
        async () => {
          return generateWithFallback<EnrichedOutline>("detect-boundaries", {
            transcript: slices[0],
            topicOutline: topicOutlineStr,
          });
        }
      );
    } else {
      // Multi-slice: one step.run per slice
      const sliceResults: BoundaryInfo[][] = [];

      for (let i = 0; i < slices.length; i++) {
        const sliceResult = await step.run(
          `detect-boundaries-slice-${i}`,
          async () => {
            return generateWithFallback<EnrichedOutline>("detect-boundaries", {
              transcript: slices[i],
              topicOutline: topicOutlineStr,
            });
          }
        );
        sliceResults.push(sliceResult.boundaries ?? []);
      }

      // Merge all slice boundary results into one enriched outline
      enrichedOutline = await step.run(
        "merge-boundaries",
        async () => {
          return generateWithFallback<EnrichedOutline>("merge-boundaries", {
            sliceResults: JSON.stringify(sliceResults),
            topicOutline: topicOutlineStr,
          });
        }
      );
    }

    // Step 6: Save enriched outline (topic_outline with boundaries) to DB
    await step.run("save-enriched-outline", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({
          topic_outline: enrichedOutline as unknown as Record<string, unknown>,
        })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to save enriched outline: ${error.message}`);
      }
    });

    // Step 7: Send transcript/boundaries.detected event
    await step.sendEvent("send-boundaries-detected-event", {
      name: "transcript/boundaries.detected",
      data: { transcriptId },
    });

    return { status: "boundaries_detected", transcriptId };
  }
);
