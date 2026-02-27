export const PIPELINE_STAGES = [
  "pending",
  "ingesting",
  "extracting_topics",
  "detecting_boundaries",
  "generating_notes",
  "completed",
  "failed",
  "duplicate",
] as const;

export const PIPELINE_STAGE_LABELS: Record<string, string> = {
  pending: "Pending",
  ingesting: "Processing Transcript",
  extracting_topics: "Extracting Topics",
  detecting_boundaries: "Detecting Sections",
  generating_notes: "Generating Notes",
  completed: "Completed",
  failed: "Failed",
  duplicate: "Duplicate Found",
};

// Slicing constants for boundary detection
export const MAX_CHARS_PER_SLICE = 90_000;
export const SLICE_WINDOW_SEC = 25 * 60; // 25 minutes
export const SLICE_OVERLAP_SEC = 5 * 60; // 5 minutes
export const CHAR_OVERLAP_RATIO = 0.25;
export const CHAR_OVERLAP_MAX = 20_000;

// Chunking for topic extraction
export const TOPIC_CHUNK_SIZE = 8_000;

// Polling interval for frontend
export const POLL_INTERVAL_MS = 3_000;
