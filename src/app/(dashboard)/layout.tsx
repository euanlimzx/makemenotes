import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch user's transcripts for sidebar
  const { data: transcripts } = await supabase
    .from("transcripts")
    .select("id, topic_outline, created_at, pipeline_stage")
    .eq("user_email", user.email!)
    .order("created_at", { ascending: false })
    .limit(20);

  // Derive a human-readable school name from the email domain
  const domain = user.email?.split("@")[1] ?? "";
  const school = domain.replace(".edu", "").split(".").pop() ?? "";
  const schoolLabel = school.charAt(0).toUpperCase() + school.slice(1);

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar transcripts={transcripts ?? []} />
      <div className="ml-64">
        <Header schoolName={schoolLabel} userEmail={user.email ?? ""} />
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}
