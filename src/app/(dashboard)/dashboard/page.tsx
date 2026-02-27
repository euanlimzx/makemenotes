import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import Link from "next/link";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const email = user?.email ?? "";
  const domain = email.split("@")[1] ?? "";
  const school = domain.replace(".edu", "").split(".").pop() ?? "";
  const schoolLabel = school.charAt(0).toUpperCase() + school.slice(1);

  // Fetch counts for stats
  const [totalResult, completedResult, inProgressResult] = await Promise.all([
    supabase
      .from("transcripts")
      .select("id", { count: "exact", head: true })
      .eq("user_email", email),
    supabase
      .from("transcripts")
      .select("id", { count: "exact", head: true })
      .eq("user_email", email)
      .eq("pipeline_stage", "completed"),
    supabase
      .from("transcripts")
      .select("id", { count: "exact", head: true })
      .eq("user_email", email)
      .not("pipeline_stage", "in", '("completed","failed","duplicate")'),
  ]);

  const totalNotes = totalResult.count ?? 0;
  const completedNotes = completedResult.count ?? 0;
  const inProgressNotes = inProgressResult.count ?? 0;

  // Recent completed notes for quick access
  const { data: recentNotes } = await supabase
    .from("transcripts")
    .select("id, topic_outline, course_name, major, created_at")
    .eq("user_email", email)
    .eq("pipeline_stage", "completed")
    .order("created_at", { ascending: false })
    .limit(5);

  const stats = [
    {
      label: "Total Notes",
      value: totalNotes,
      icon: "📄",
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Completed",
      value: completedNotes,
      icon: "✅",
      color: "text-green-600",
      bg: "bg-green-50",
    },
    {
      label: "In Progress",
      value: inProgressNotes,
      icon: "⏳",
      color: "text-yellow-600",
      bg: "bg-yellow-50",
    },
  ];

  return (
    <div className="max-w-5xl mx-auto">
      {/* Welcome banner */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back{schoolLabel ? `, ${schoolLabel}` : ""}!
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {email} &middot; Here&apos;s an overview of your notes.
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-8">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="flex items-center gap-4 py-5">
              <div className={`h-12 w-12 rounded-lg ${stat.bg} flex items-center justify-center text-2xl`}>
                {stat.icon}
              </div>
              <div>
                <p className="text-sm text-gray-500">{stat.label}</p>
                <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-8">
        <Link href="/generate">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="flex items-center gap-4 py-5">
              <div className="h-12 w-12 rounded-lg bg-blue-600 flex items-center justify-center">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Generate New Notes</p>
                <p className="text-sm text-gray-500">Paste or upload a transcript</p>
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/gallery">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="flex items-center gap-4 py-5">
              <div className="h-12 w-12 rounded-lg bg-purple-600 flex items-center justify-center">
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                </svg>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Browse Gallery</p>
                <p className="text-sm text-gray-500">Explore community notes</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent notes */}
      {recentNotes && recentNotes.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Notes</h2>
          <Card>
            <ul className="divide-y divide-gray-100">
              {recentNotes.map((note) => {
                const outline = note.topic_outline as Record<string, unknown> | null;
                const title = (outline?.title as string) ?? "Untitled Notes";
                return (
                  <li key={note.id}>
                    <Link
                      href={`/notes/${note.id}`}
                      className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors"
                    >
                      <div>
                        <p className="font-medium text-gray-900 truncate max-w-xs">{title}</p>
                        <p className="text-sm text-gray-500">
                          {note.course_name ?? note.major ?? "—"} &middot;{" "}
                          {new Date(note.created_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </p>
                      </div>
                      <svg className="h-5 w-5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}

      {totalNotes === 0 && (
        <div className="text-center py-16 bg-white rounded-lg border border-gray-200">
          <div className="text-5xl mb-4">📝</div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No notes yet</h3>
          <p className="text-sm text-gray-500 mb-6">
            Get started by generating your first set of notes from a lecture transcript.
          </p>
          <Link
            href="/generate"
            className="inline-flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Generate Notes
          </Link>
        </div>
      )}
    </div>
  );
}
