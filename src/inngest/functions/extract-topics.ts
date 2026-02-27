import { inngest } from "@/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateWithFallback } from "@/lib/llm/provider";
import { chunkText } from "@/lib/pipeline/chunker";
import type { TopicOutline } from "@/types/pipeline";

export const extractTopics = inngest.createFunction(
  {
    id: "extract-topics",
    retries: 5,
    throttle: {
      limit: 5,
      period: "1m",
    },
  },
  { event: "transcript/ingested" },
  async ({ event, step }) => {
    const { transcriptId } = event.data;

    // Step 1: Update pipeline_stage to 'extracting_topics'
    await step.run("update-stage-extracting-topics", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({ pipeline_stage: "extracting_topics" })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to update pipeline stage: ${error.message}`);
      }
    });

    // Step 2: Fetch raw_content + user_email from DB
    const transcript = await step.run("fetch-transcript-content", async () => {
      const supabase = createAdminClient();
      const { data, error } = await supabase
        .from("transcripts")
        .select("raw_content, user_email")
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

      return data as { raw_content: string; user_email: string };
    });

    // Step 3: Chunk raw_content if needed
    const chunks = await step.run("chunk-content", async () => {
      return chunkText(transcript.raw_content);
    });

    // Step 4 / 5: LLM calls — one step.run() per chunk, each with a unique ID
    let topicOutline: TopicOutline;

    if (chunks.length === 1) {
      // Single chunk: one LLM call
      topicOutline = await step.run(
        "extract-topics-chunk-0",
        async () => {
          return generateWithFallback<TopicOutline>("extract-topics", {
            transcript: chunks[0],
          });
        }
      );
    } else {
      // Multi-chunk: one step.run per chunk for partial extraction
      const partialResults: TopicOutline[] = [];

      for (let i = 0; i < chunks.length; i++) {
        const partial = await step.run(
          `extract-topics-chunk-${i}`,
          async () => {
            return generateWithFallback<TopicOutline>(
              "extract-topics-partial",
              { transcript: chunks[i] }
            );
          }
        );
        partialResults.push(partial);
      }

      // One additional step to merge all partial outlines
      topicOutline = await step.run(
        "merge-topic-outlines",
        async () => {
          return generateWithFallback<TopicOutline>("merge-topic-outlines", {
            outlines: JSON.stringify(partialResults),
          });
        }
      );
    }

    // Step 6a: Fetch existing majors/courses from DB for consistency
    const existingMetadata = await step.run(
      "fetch-existing-metadata",
      async () => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from("transcripts")
          .select("major, course_name")
          .eq("is_symlink", false)
          .not("major", "is", null)
          .limit(50);

        if (error) {
          throw new Error(
            `Failed to fetch existing metadata: ${error.message}`
          );
        }

        const majors = [
          ...new Set(
            (data ?? [])
              .map((r) => r.major)
              .filter((m): m is string => m !== null)
          ),
        ];
        const courses = [
          ...new Set(
            (data ?? [])
              .map((r) => r.course_name)
              .filter((c): c is string => c !== null)
          ),
        ];

        return { majors, courses };
      }
    );

    // Step 6b: Extract school from email domain (pure derivation, no LLM)
    const school = await step.run("derive-school-from-email", async () => {
      const domain = transcript.user_email.split("@")[1] ?? "";
      // e.g. "student.berkeley.edu" -> "berkeley"
      const withoutEdu = domain.replace(/\.edu$/, "");
      const parts = withoutEdu.split(".");
      return parts[parts.length - 1] ?? domain;
    });

    // Step 6c: Classify metadata — one LLM call in its own step
    const metadata = await step.run("classify-metadata", async () => {
      return generateWithFallback<{ major: string; course_name: string }>(
        "classify-metadata",
        {
          topicOutline: JSON.stringify(topicOutline),
          school,
          existingMajors: JSON.stringify(existingMetadata.majors),
          existingCourses: JSON.stringify(existingMetadata.courses),
        }
      );
    });

    // Step 7: Save topic_outline, school, major, course_name to DB
    await step.run("save-topic-outline", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({
          topic_outline: topicOutline as unknown as Record<string, unknown>,
          school,
          major: metadata.major,
          course_name: metadata.course_name,
        })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to save topic outline: ${error.message}`);
      }
    });

    // Step 8: Send transcript/topics.extracted event
    await step.sendEvent("send-topics-extracted-event", {
      name: "transcript/topics.extracted",
      data: { transcriptId },
    });

    return { status: "topics_extracted", transcriptId };
  }
);
