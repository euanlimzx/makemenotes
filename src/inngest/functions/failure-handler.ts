import { inngest } from "@/inngest/client";
import { createAdminClient } from "@/lib/supabase/admin";

export const handlePipelineFailure = inngest.createFunction(
  { id: "handle-pipeline-failure" },
  { event: "inngest/function.failed" },
  async ({ event }) => {
    // Extract transcriptId from the original event data that triggered the failed function
    const originalEvent = event.data.event;
    const transcriptId = originalEvent?.data?.transcriptId as
      | string
      | undefined;

    if (!transcriptId) {
      // The failed function was not part of the transcript pipeline — nothing to update
      return { skipped: true };
    }

    const supabase = createAdminClient();
    const { error } = await supabase
      .from("transcripts")
      .update({
        pipeline_stage: "failed",
        error_message:
          (event.data.error as { message?: string } | undefined)?.message ??
          "Unknown error",
      })
      .eq("id", transcriptId);

    if (error) {
      // Log but do not throw — we don't want the failure handler itself to
      // enter an infinite retry loop.
      console.error(
        `[failure-handler] Failed to update transcript ${transcriptId} to failed state:`,
        error.message
      );
    }

    return { transcriptId, updated: !error };
  }
);
