"use client";

import { useState } from "react";
import { TranscriptForm } from "@/components/generate/transcript-form";
import { PipelineStatus } from "@/components/generate/pipeline-status";

export default function GeneratePage() {
  const [transcriptId, setTranscriptId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (rawContent: string) => {
    setIsSubmitting(true);
    setError(null);
    setTranscriptId(null);

    try {
      const res = await fetch("/api/transcripts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawContent }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Unexpected error: ${res.status}`);
      }

      const data = await res.json();
      if (!data.id) throw new Error("Server did not return a transcript ID.");
      setTranscriptId(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setTranscriptId(null);
    setError(null);
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Generate Notes</h1>
        <p className="mt-1 text-sm text-gray-500">
          Paste a lecture transcript or upload a .txt / .srt / .vtt file to generate structured notes.
        </p>
      </div>

      {/* Error banner */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          <strong>Error:</strong> {error}
        </div>
      )}

      {!transcriptId ? (
        /* Form state */
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <TranscriptForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
        </div>
      ) : (
        /* Pipeline state */
        <div className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center justify-between">
            <p className="text-sm text-blue-800">
              <span className="font-medium">Transcript submitted.</span> Your notes are being generated.
            </p>
            <button
              onClick={handleReset}
              className="text-xs text-blue-600 hover:text-blue-800 underline font-medium ml-4 flex-shrink-0"
            >
              Submit another
            </button>
          </div>
          <PipelineStatus transcriptId={transcriptId} />
        </div>
      )}
    </div>
  );
}
