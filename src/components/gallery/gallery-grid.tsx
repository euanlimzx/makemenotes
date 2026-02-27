"use client";

import { useState, useEffect, useCallback } from "react";
import { GalleryCard, type GalleryItem } from "./gallery-card";
import { GalleryFilters } from "./gallery-filters";
import { Spinner } from "@/components/ui/spinner";

interface GalleryGridProps {
  initialItems: GalleryItem[];
  initialTotal: number;
  schools: string[];
  majors: string[];
}

export function GalleryGrid({
  initialItems,
  initialTotal,
  schools,
  majors,
}: GalleryGridProps) {
  const [items, setItems] = useState<GalleryItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [school, setSchool] = useState("");
  const [major, setMajor] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const LIMIT = 20;

  const fetchItems = useCallback(
    async (schoolFilter: string, majorFilter: string, pageNum: number) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (schoolFilter) params.set("school", schoolFilter);
        if (majorFilter) params.set("major", majorFilter);
        params.set("page", String(pageNum));
        params.set("limit", String(LIMIT));

        const res = await fetch(`/api/gallery?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to load gallery.");
        const data = await res.json();
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load gallery.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Re-fetch when filters change
  useEffect(() => {
    // Skip initial fetch since we have SSR data when no filters are applied
    if (!school && !major && page === 1) return;
    fetchItems(school, major, page);
  }, [school, major, page, fetchItems]);

  const handleSchoolChange = (value: string) => {
    setSchool(value);
    setPage(1);
  };

  const handleMajorChange = (value: string) => {
    setMajor(value);
    setPage(1);
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <GalleryFilters
          schools={schools}
          majors={majors}
          selectedSchool={school}
          selectedMajor={major}
          onSchoolChange={handleSchoolChange}
          onMajorChange={handleMajorChange}
        />
        <p className="text-sm text-gray-500">
          {total.toLocaleString()} {total === 1 ? "note" : "notes"} found
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Loading overlay */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-lg border border-gray-200">
          <div className="text-5xl mb-4">🔍</div>
          <p className="text-lg font-semibold text-gray-900 mb-1">No notes found</p>
          <p className="text-sm text-gray-500">Try adjusting your filters or check back later.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <GalleryCard key={item.id} item={item} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-md disabled:opacity-40 hover:bg-gray-50 transition-colors"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
