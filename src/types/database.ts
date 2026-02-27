export type PipelineStage =
  | "pending"
  | "ingesting"
  | "extracting_topics"
  | "detecting_boundaries"
  | "generating_notes"
  | "completed"
  | "failed"
  | "duplicate";

export interface Transcript {
  id: string;
  content_hash: string;
  user_email: string;
  school: string | null;
  major: string | null;
  course_name: string | null;
  topic_outline: Record<string, unknown> | null;
  normalized_content: string | null;
  raw_content: string | null;
  final_notes: string | null;
  is_symlink: boolean;
  symlink_target_id: string | null;
  pipeline_stage: PipelineStage;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export type TranscriptInsert = {
  content_hash: string;
  user_email: string;
  school?: string | null;
  major?: string | null;
  course_name?: string | null;
  topic_outline?: Record<string, unknown> | null;
  normalized_content?: string | null;
  raw_content?: string | null;
  final_notes?: string | null;
  is_symlink?: boolean;
  symlink_target_id?: string | null;
  pipeline_stage?: PipelineStage;
  error_message?: string | null;
};

export type TranscriptUpdate = Partial<{
  content_hash: string;
  user_email: string;
  school: string | null;
  major: string | null;
  course_name: string | null;
  topic_outline: Record<string, unknown> | null;
  normalized_content: string | null;
  raw_content: string | null;
  final_notes: string | null;
  is_symlink: boolean;
  symlink_target_id: string | null;
  pipeline_stage: PipelineStage;
  error_message: string | null;
}>;
