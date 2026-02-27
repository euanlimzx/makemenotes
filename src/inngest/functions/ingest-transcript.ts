import { inngest } from "@/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeTranscript } from "@/lib/pipeline/normalize";
import { hashContent } from "@/lib/pipeline/hash";

export const ingestTranscript = inngest.createFunction(
  {
    id: "ingest-transcript",
    retries: 5,
    throttle: {
      limit: 10,
      period: "1m",
      key: "event.data.userEmail",
    },
  },
  { event: "transcript/submitted" },
  async ({ event, step }) => {
    const { transcriptId, rawContent, userEmail } = event.data;

    // Step 1: Update pipeline_stage to 'ingesting'
    await step.run("update-stage-ingesting", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({ pipeline_stage: "ingesting" })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to update pipeline stage: ${error.message}`);
      }
    });

    // Step 2: Normalize raw content (deterministic — for hashing only)
    const normalizedContent = await step.run("normalize-content", async () => {
      return normalizeTranscript(rawContent);
    });

    // Step 3: Hash the normalized content
    const contentHash = await step.run("hash-content", async () => {
      return hashContent(normalizedContent);
    });

    // Step 4: Check DB for existing hash (excluding current transcript ID)
    // Step 4: Check DB for existing hash (excluding current transcript ID)
    const duplicate = await step.run("check-duplicate-hash", async () => {
      const supabase = createAdminClient();
      const { data, error } = await supabase
        .from("transcripts")
        .select("id, pipeline_stage") // Fetch stage to check for failures
        .eq("content_hash", contentHash)
        .neq("id", transcriptId)
        .eq("is_symlink", false)
        .limit(1)
        .maybeSingle();

      if (error) {
        throw new Error(`Failed to check for duplicate hash: ${error.message}`);
      }

      return data as { id: string; pipeline_stage: string } | null;
    });

    // Step 5: If duplicate — mark as symlink and return early
    if (duplicate) {
      // If the existing canonical record failed, revive it for the benefit of both users
      if (duplicate.pipeline_stage === "failed") {
        await step.run("revive-failed-canonical", async () => {
          const supabase = createAdminClient();
          const { error } = await supabase
            .from("transcripts")
            .update({
              pipeline_stage: "pending",
              error_message: null,
            })
            .eq("id", duplicate.id);

          if (error) {
            throw new Error(`Failed to revive canonical: ${error.message}`);
          }
        });

        // Re-trigger the pipeline for the canonical record
        await step.sendEvent("retrigger-canonical-pipeline", {
          name: "transcript/submitted",
          data: {
            transcriptId: duplicate.id,
            rawContent,
            userEmail, // Using current user's email for throttle bucket is intentional
          },
        });
      }

      await step.run("mark-as-symlink", async () => {
        const supabase = createAdminClient();
        const { error } = await supabase
          .from("transcripts")
          .update({
            is_symlink: true,
            symlink_target_id: duplicate.id,
            pipeline_stage: "duplicate",
            // NOTE: Do NOT set content_hash here. The unique constraint on the hash field
            // means only the 'canonical' record should own it. The symlink retains
            // its initial random UUID hash from the API insert.
            normalized_content: normalizedContent,
          })
          .eq("id", transcriptId);

        if (error) {
          throw new Error(
            `Failed to mark transcript as symlink: ${error.message}`,
          );
        }
      });

      return { status: "duplicate", symlinkTargetId: duplicate.id };
    }

    // Step 6: If new — save content_hash and normalized_content to DB
    await step.run("save-normalized-content", async () => {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("transcripts")
        .update({
          content_hash: contentHash,
          normalized_content: normalizedContent,
        })
        .eq("id", transcriptId);

      if (error) {
        throw new Error(`Failed to save normalized content: ${error.message}`);
      }
    });

    // Step 7: Send transcript/ingested event
    await step.sendEvent("send-ingested-event", {
      name: "transcript/ingested",
      data: { transcriptId },
    });

    return { status: "ingested", transcriptId };
  },
);
