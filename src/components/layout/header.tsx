"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  schoolName?: string;
  userEmail?: string;
}

export function Header({ schoolName, userEmail }: HeaderProps) {
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const displayTitle = schoolName ?? "Dashboard";
  const truncatedEmail =
    userEmail && userEmail.length > 30
      ? userEmail.slice(0, 27) + "..."
      : userEmail;

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      {/* Left: Page / School title */}
      <div className="flex items-center gap-3">
        <h2 className="text-lg font-semibold text-gray-900">{displayTitle}</h2>
      </div>

      {/* Right: User info + logout */}
      <div className="flex items-center gap-4">
        {truncatedEmail && (
          <span
            className="text-sm text-gray-500 hidden sm:block"
            title={userEmail}
          >
            {truncatedEmail}
          </span>
        )}
        <Button variant="ghost" size="sm" onClick={handleLogout}>
          Log out
        </Button>
      </div>
    </header>
  );
}
