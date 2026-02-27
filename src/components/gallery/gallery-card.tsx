"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface GalleryItem {
  id: string;
  title: string;
  school: string | null;
  major: string | null;
  course_name: string | null;
  preview: string;
  created_at: string;
}

interface GalleryCardProps {
  item: GalleryItem;
}

export function GalleryCard({ item }: GalleryCardProps) {
  const router = useRouter();

  const formattedDate = new Date(item.created_at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  // Strip markdown for cleaner preview text
  const plainPreview = item.preview
    .replace(/#{1,6}\s+/g, "")
    .replace(/[*_`~]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();

  return (
    <Card
      onClick={() => router.push(`/notes/${item.id}`)}
      className="flex flex-col h-full cursor-pointer hover:shadow-md transition-shadow"
    >
      <CardContent className="flex flex-col flex-1 py-5">
        {/* Badges */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {item.school && (
            <Badge variant="indigo">{item.school}</Badge>
          )}
          {item.major && (
            <Badge variant="purple">{item.major}</Badge>
          )}
          {item.course_name && (
            <Badge variant="teal">{item.course_name}</Badge>
          )}
        </div>

        {/* Title */}
        <h3 className="text-base font-semibold text-gray-900 mb-2 line-clamp-2 leading-snug">
          {item.title}
        </h3>

        {/* Preview */}
        <p className="text-sm text-gray-500 flex-1 line-clamp-3 leading-relaxed">
          {plainPreview || "No preview available."}
        </p>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
          <span className="text-xs text-gray-400">{formattedDate}</span>
          <span className="text-xs text-blue-600 font-medium group-hover:underline">
            Read notes &rarr;
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
