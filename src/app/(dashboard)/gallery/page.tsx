import { createClient } from "@/lib/supabase/server";
import { GalleryGrid } from "@/components/gallery/gallery-grid";

export default async function GalleryPage() {
  const supabase = await createClient();

  // Fetch initial gallery items (first page, no filters)
  const { data: rawItems, count } = await supabase
    .from("transcripts")
    .select(
      "id, school, major, course_name, topic_outline, final_notes, created_at",
      { count: "exact" }
    )
    .eq("pipeline_stage", "completed")
    .eq("is_symlink", false)
    .order("created_at", { ascending: false })
    .range(0, 19);

  const initialItems = (rawItems ?? []).map((item) => {
    const outline = item.topic_outline as Record<string, unknown> | null;
    return {
      id: item.id,
      title: (outline?.title as string) ?? "Untitled Notes",
      school: item.school,
      major: item.major,
      course_name: item.course_name,
      preview: item.final_notes?.slice(0, 200) ?? "",
      created_at: item.created_at,
    };
  });

  // Fetch distinct filter values
  const [schoolsResult, majorsResult] = await Promise.all([
    supabase
      .from("transcripts")
      .select("school")
      .eq("pipeline_stage", "completed")
      .eq("is_symlink", false)
      .not("school", "is", null)
      .order("school"),
    supabase
      .from("transcripts")
      .select("major")
      .eq("pipeline_stage", "completed")
      .eq("is_symlink", false)
      .not("major", "is", null)
      .order("major"),
  ]);

  const schools = [
    ...new Set(
      (schoolsResult.data ?? [])
        .map((r) => r.school)
        .filter((s): s is string => Boolean(s))
    ),
  ];

  const majors = [
    ...new Set(
      (majorsResult.data ?? [])
        .map((r) => r.major)
        .filter((m): m is string => Boolean(m))
    ),
  ];

  return (
    <div className="max-w-6xl mx-auto">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Gallery</h1>
        <p className="mt-1 text-sm text-gray-500">
          Browse community-generated lecture notes. Filter by school or major to find what you need.
        </p>
      </div>

      <GalleryGrid
        initialItems={initialItems}
        initialTotal={count ?? 0}
        schools={schools}
        majors={majors}
      />
    </div>
  );
}
