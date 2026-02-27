"use client";

import Link from "next/link";
import { usePipelineStatus } from "@/hooks/use-pipeline-status";
import { Spinner } from "@/components/ui/spinner";
import type { PipelineStage } from "@/types/database";

interface PipelineStatusProps {
  transcriptId: string;
}

const ORDERED_STAGES: { stage: PipelineStage; label: string }[] = [
  { stage: "ingesting", label: "Processing Transcript" },
  { stage: "extracting_topics", label: "Extracting Topics" },
  { stage: "detecting_boundaries", label: "Detecting Sections" },
  { stage: "generating_notes", label: "Generating Notes" },
];

const STAGE_ORDER: Record<string, number> = {
  pending: 0,
  ingesting: 1,
  extracting_topics: 2,
  detecting_boundaries: 3,
  generating_notes: 4,
  completed: 5,
  failed: 5,
  duplicate: 5,
};

type StepStatus = "completed" | "active" | "pending";

function getStepStatus(
  stepStage: PipelineStage,
  currentStage: PipelineStage | undefined,
  isTerminal: boolean
): StepStatus {
  if (!currentStage) return "pending";
  const currentOrder = STAGE_ORDER[currentStage] ?? 0;
  const stepOrder = STAGE_ORDER[stepStage] ?? 0;

  if (currentOrder > stepOrder) return "completed";
  if (isTerminal && currentStage === "completed") return "completed";
  if (currentOrder === stepOrder) return "active";
  return "pending";
}

function CheckIcon() {
  return (
    <svg className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function StepIndicator({ status }: { status: StepStatus }) {
  if (status === "completed") {
    return (
      <div className="h-8 w-8 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
        <CheckIcon />
      </div>
    );
  }
  if (status === "active") {
    return (
      <div className="h-8 w-8 rounded-full bg-blue-100 border-2 border-blue-500 flex items-center justify-center flex-shrink-0">
        <Spinner size="sm" />
      </div>
    );
  }
  return (
    <div className="h-8 w-8 rounded-full bg-gray-100 border-2 border-gray-300 flex items-center justify-center flex-shrink-0">
      <span className="h-2.5 w-2.5 rounded-full bg-gray-300" />
    </div>
  );
}

export function PipelineStatus({ transcriptId }: PipelineStatusProps) {
  const { status, loading, isTerminal } = usePipelineStatus(transcriptId);

  if (loading && !status) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
        <span className="ml-3 text-gray-500">Connecting to pipeline…</span>
      </div>
    );
  }

  const currentStage = status?.pipeline_stage;

  return (
    <div className="space-y-6">
      {/* Progress steps */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
            Pipeline Progress
          </h3>
        </div>
        <ul className="divide-y divide-gray-100">
          {ORDERED_STAGES.map(({ stage, label }, idx) => {
            const stepStatus = getStepStatus(stage, currentStage, isTerminal);
            return (
              <li key={stage} className="flex items-center gap-4 px-6 py-4">
                <StepIndicator status={stepStatus} />
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-sm font-medium ${
                      stepStatus === "completed"
                        ? "text-green-700"
                        : stepStatus === "active"
                        ? "text-blue-700"
                        : "text-gray-400"
                    }`}
                  >
                    {idx + 1}. {label}
                  </p>
                </div>
                {stepStatus === "active" && (
                  <span className="text-xs text-blue-500 font-medium animate-pulse">In progress…</span>
                )}
                {stepStatus === "completed" && (
                  <span className="text-xs text-green-500 font-medium">Done</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Terminal state messages */}
      {isTerminal && currentStage === "completed" && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-5 flex items-start gap-4">
          <div className="h-10 w-10 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
            <CheckIcon />
          </div>
          <div>
            <p className="font-semibold text-green-800 text-lg">Notes ready!</p>
            <p className="text-sm text-green-700 mt-0.5">
              Your notes have been generated successfully.
            </p>
            <Link
              href={`/notes/${transcriptId}`}
              className="mt-3 inline-flex items-center gap-1.5 bg-green-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
            >
              View Notes
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>
      )}

      {isTerminal && currentStage === "duplicate" && status?.symlink_target_id && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-5 flex items-start gap-4">
          <div className="h-10 w-10 rounded-full bg-yellow-400 flex items-center justify-center flex-shrink-0 text-white font-bold text-lg">
            !
          </div>
          <div>
            <p className="font-semibold text-yellow-800 text-lg">Duplicate Found!</p>
            <p className="text-sm text-yellow-700 mt-0.5">
              This transcript matches an existing note. We&apos;re showing you the original.
            </p>
            <Link
              href={`/notes/${status.symlink_target_id}`}
              className="mt-3 inline-flex items-center gap-1.5 bg-yellow-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-yellow-700 transition-colors"
            >
              View Original Notes
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>
      )}

      {isTerminal && currentStage === "failed" && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-5">
          <p className="font-semibold text-red-800 text-lg">Processing Failed</p>
          {status?.error_message && (
            <p className="text-sm text-red-700 mt-1 font-mono bg-red-100 rounded px-3 py-2 mt-2">
              {status.error_message}
            </p>
          )}
          <p className="text-sm text-red-700 mt-3">
            Please try submitting again. If the issue persists, check that your transcript is valid.
          </p>
        </div>
      )}
    </div>
  );
}
