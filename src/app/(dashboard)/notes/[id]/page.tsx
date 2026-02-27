import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { NoteViewer } from "@/components/notes/note-viewer";
import { Badge } from "@/components/ui/badge";
import type { Transcript } from "@/types/database";

interface NotePageProps {
  params: Promise<{ id: string }>;
}

export default async function NotePage({ params }: NotePageProps) {
  const { id } = await params;
  const supabase = await createClient();

  // Fetch the requested transcript
  const { data: transcript, error } = await supabase
    .from("transcripts")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !transcript) {
    notFound();
  }

  // Resolve symlink — single hop
  let resolvedTranscript: Transcript = transcript as Transcript;
  if (transcript.is_symlink && transcript.symlink_target_id) {
    const { data: target } = await supabase
      .from("transcripts")
      .select("*")
      .eq("id", transcript.symlink_target_id)
      .single();
    if (target) {
      resolvedTranscript = target as Transcript;
    }
  }

  const outline = resolvedTranscript.topic_outline as Record<string, unknown> | null;
  const title = (outline?.title as string) ?? "Untitled Notes";

  const formattedDate = new Date(resolvedTranscript.created_at).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="max-w-5xl mx-auto">
      {/* Duplicate banner */}
      {transcript.is_symlink && (
        <div className="mb-6 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 flex items-start gap-3">
          <svg
            className="h-5 w-5 text-yellow-500 flex-shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div className="text-sm text-yellow-800">
            <strong>This note is a duplicate.</strong> Showing the original content.{" "}
            {transcript.symlink_target_id && (
              <Link
                href={`/notes/${transcript.symlink_target_id}`}
                className="underline font-medium hover:text-yellow-900"
              >
                View original &rarr;
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Not ready yet */}
      {resolvedTranscript.pipeline_stage !== "completed" &&
        resolvedTranscript.pipeline_stage !== "duplicate" && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-800">
          <strong>Notes are still being generated.</strong> Check back in a moment or{" "}
          <Link href="/generate" className="underline font-medium">
            view pipeline status
          </Link>
          .
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="bg-white border border-gray-200 rounded-lg p-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{title}</h1>
            <p className="text-sm text-gray-400 mb-6">{formattedDate}</p>

            {resolvedTranscript.final_notes ? (
              <NoteViewer finalNotes={resolvedTranscript.final_notes} />
            ) : (
              <div className="text-center py-12 text-gray-500">
                <div className="text-4xl mb-3">⏳</div>
                <p className="font-medium">Notes not yet available.</p>
                <p className="text-sm mt-1">
                  The pipeline is still processing this transcript.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Metadata sidebar */}
        <aside className="lg:w-64 flex-shrink-0">
          <div className="bg-white border border-gray-200 rounded-lg p-5 space-y-4 sticky top-6">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wider">
              Metadata
            </h2>

            <div className="space-y-3">
              {resolvedTranscript.school && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">School</p>
                  <Badge variant="indigo">{resolvedTranscript.school}</Badge>
                </div>
              )}

              {resolvedTranscript.major && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Major</p>
                  <Badge variant="purple">{resolvedTranscript.major}</Badge>
                </div>
              )}

              {resolvedTranscript.course_name && (
                <div>
                  <p className="text-xs text-gray-400 mb-1">Course</p>
                  <Badge variant="teal">{resolvedTranscript.course_name}</Badge>
                </div>
              )}

              <div>
                <p className="text-xs text-gray-400 mb-1">Created</p>
                <p className="text-sm text-gray-700">
                  {new Date(resolvedTranscript.created_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-400 mb-1">Status</p>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full ${
                    resolvedTranscript.pipeline_stage === "completed"
                      ? "bg-green-100 text-green-700"
                      : resolvedTranscript.pipeline_stage === "failed"
                      ? "bg-red-100 text-red-700"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      resolvedTranscript.pipeline_stage === "completed"
                        ? "bg-green-500"
                        : resolvedTranscript.pipeline_stage === "failed"
                        ? "bg-red-500"
                        : "bg-blue-400"
                    }`}
                  />
                  {resolvedTranscript.pipeline_stage.replace(/_/g, " ")}
                </span>
              </div>
            </div>

            {/* Back link */}
            <div className="pt-3 border-t border-gray-100">
              <Link
                href="/dashboard"
                className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
                Back to Dashboard
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
