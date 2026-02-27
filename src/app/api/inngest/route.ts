import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import {
  ingestTranscript,
  extractTopics,
  detectBoundaries,
  generateNotes,
  handlePipelineFailure,
} from "@/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    ingestTranscript,
    extractTopics,
    detectBoundaries,
    generateNotes,
    handlePipelineFailure,
  ],
});
