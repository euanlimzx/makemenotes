import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const school = searchParams.get("school");
  const major = searchParams.get("major");
  const course = searchParams.get("course");
  const page = parseInt(searchParams.get("page") ?? "1", 10);
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "20", 10), 50);
  const offset = (page - 1) * limit;

  let query = supabase
    .from("transcripts")
    .select(
      "id, school, major, course_name, topic_outline, final_notes, created_at",
      { count: "exact" }
    )
    .eq("pipeline_stage", "completed")
    .eq("is_symlink", false)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (school) query = query.eq("school", school);
  if (major) query = query.eq("major", major);
  if (course) query = query.ilike("course_name", `%${course}%`);

  const { data, error, count } = await query;

  if (error) {
    console.error("Gallery query failed:", error);
    return NextResponse.json(
      { error: "Failed to fetch gallery" },
      { status: 500 }
    );
  }

  // Transform: extract title from topic_outline, truncate final_notes for preview
  const items = (data ?? []).map((item) => {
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

  return NextResponse.json({
    items,
    total: count ?? 0,
    page,
    limit,
  });
}
