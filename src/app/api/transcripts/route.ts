import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { inngest } from "@/inngest/client";
import { randomUUID } from "crypto";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const rawContent = body.rawContent;

  if (
    !rawContent ||
    typeof rawContent !== "string" ||
    rawContent.trim().length === 0
  ) {
    return NextResponse.json(
      { error: "rawContent is required" },
      { status: 400 }
    );
  }

  // Insert with temporary hash — pipeline Stage 1 will compute the real hash
  const tempHash = randomUUID();
  const { data, error } = await supabase
    .from("transcripts")
    .insert({
      raw_content: rawContent,
      user_email: user.email,
      content_hash: tempHash,
      pipeline_stage: "pending",
    })
    .select("id")
    .single();

  if (error) {
    console.error("Failed to insert transcript:", error);
    return NextResponse.json(
      { error: "Failed to create transcript" },
      { status: 500 }
    );
  }

  // Trigger the pipeline
  await inngest.send({
    name: "transcript/submitted",
    data: {
      transcriptId: data.id,
      rawContent,
      userEmail: user.email,
    },
  });

  return NextResponse.json({ id: data.id });
}
