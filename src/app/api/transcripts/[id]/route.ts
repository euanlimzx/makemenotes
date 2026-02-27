import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: transcript, error } = await supabase
    .from("transcripts")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !transcript) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Resolve symlink — single hop, no recursion
  let resolvedTranscript = transcript;
  if (transcript.is_symlink && transcript.symlink_target_id) {
    const { data: target } = await supabase
      .from("transcripts")
      .select("*")
      .eq("id", transcript.symlink_target_id)
      .single();

    if (target) {
      resolvedTranscript = target;
    }
  }

  // Strip user_email unless requester is the owner
  const isOwner = resolvedTranscript.user_email === user.email;
  const { user_email, ...publicData } = resolvedTranscript;

  return NextResponse.json({
    ...publicData,
    ...(isOwner ? { user_email } : {}),
    // Preserve symlink metadata from the originally requested record
    is_symlink: transcript.is_symlink,
    symlink_target_id: transcript.symlink_target_id,
  });
}
