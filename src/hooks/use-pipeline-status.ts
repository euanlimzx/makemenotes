"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { POLL_INTERVAL_MS } from "@/lib/constants";
import type { PipelineStage } from "@/types/database";

interface PipelineStatus {
  pipeline_stage: PipelineStage;
  error_message: string | null;
  is_symlink: boolean;
  symlink_target_id: string | null;
}

export function usePipelineStatus(transcriptId: string | null) {
  const [status, setStatus] = useState<PipelineStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const isTerminal = (stage: PipelineStage | undefined): boolean =>
    stage === "completed" || stage === "failed" || stage === "duplicate";

  const poll = useCallback(async () => {
    if (!transcriptId) return;
    try {
      const res = await fetch(`/api/transcripts/${transcriptId}/status`);
      if (res.ok) {
        const data: PipelineStatus = await res.json();
        setStatus(data);
        // Stop polling once a terminal state is reached
        if (isTerminal(data.pipeline_stage)) {
          if (intervalRef.current !== null) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        }
      }
    } catch (err) {
      console.error("Failed to poll status:", err);
    }
  }, [transcriptId]);

  useEffect(() => {
    if (!transcriptId) {
      setStatus(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    poll().then(() => setLoading(false));

    // Only set up interval if not already in a terminal state
    intervalRef.current = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [transcriptId, poll]);

  return {
    status,
    loading,
    isTerminal: isTerminal(status?.pipeline_stage),
  };
}
