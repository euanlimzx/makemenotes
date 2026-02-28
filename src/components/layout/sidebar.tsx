"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface SidebarTranscript {
  id: string;
  topic_outline: { title?: string } | null;
  created_at: string;
  pipeline_stage: string;
}

interface SidebarProps {
  transcripts: SidebarTranscript[];
}

export function Sidebar({ transcripts }: SidebarProps) {
  const pathname = usePathname();

  const navLinks = [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/generate", label: "Generate" },
    { href: "/gallery", label: "Gallery" },
  ];

  return (
    <aside className="w-64 h-screen bg-white border-r border-gray-200 flex flex-col fixed left-0 top-0">
      {/* Brand */}
      <div className="px-6 py-5 border-b border-gray-200">
        <h1 className="text-xl font-bold text-gray-900">makemenotes</h1>
      </div>

      {/* Nav Links */}
      <nav className="px-3 py-4 space-y-1">
        {navLinks.map((link) => {
          const isActive =
            pathname === link.href || pathname.startsWith(link.href + "/");
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`block px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      {/* Divider */}
      <div className="border-t border-gray-200 mx-3" />

      {/* Past Transcriptions */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <h2 className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
          Your Notes
        </h2>
        {transcripts.length === 0 ? (
          <p className="px-3 text-sm text-gray-400">No notes yet</p>
        ) : (
          <div className="space-y-1">
            {transcripts.map((t) => (
              <Link
                key={t.id}
                href={`/notes/${t.id}`}
                className={`block px-3 py-2 rounded-md text-sm hover:bg-gray-100 transition-colors ${
                  pathname === `/notes/${t.id}` ? "bg-gray-100" : ""
                }`}
              >
                <div className="font-medium text-gray-800 truncate">
                  {(t.topic_outline as any)?.title ?? "Processing..."}
                </div>
                <div className="text-xs text-gray-500">
                  {new Date(t.created_at).toLocaleDateString()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
