"use client";

import { Select } from "@/components/ui/select";

interface GalleryFiltersProps {
  schools: string[];
  majors: string[];
  selectedSchool: string;
  selectedMajor: string;
  onSchoolChange: (value: string) => void;
  onMajorChange: (value: string) => void;
}

export function GalleryFilters({
  schools,
  majors,
  selectedSchool,
  selectedMajor,
  onSchoolChange,
  onMajorChange,
}: GalleryFiltersProps) {
  const schoolOptions = [
    { value: "", label: "All Schools" },
    ...schools.map((s) => ({ value: s, label: s })),
  ];

  const majorOptions = [
    { value: "", label: "All Majors" },
    ...majors.map((m) => ({ value: m, label: m })),
  ];

  return (
    <div className="flex flex-wrap gap-3 items-end">
      <div className="min-w-40">
        <Select
          id="school-filter"
          label="School"
          options={schoolOptions}
          value={selectedSchool}
          onChange={(e) => onSchoolChange(e.target.value)}
        />
      </div>
      <div className="min-w-40">
        <Select
          id="major-filter"
          label="Major"
          options={majorOptions}
          value={selectedMajor}
          onChange={(e) => onMajorChange(e.target.value)}
        />
      </div>
      {(selectedSchool || selectedMajor) && (
        <button
          onClick={() => {
            onSchoolChange("");
            onMajorChange("");
          }}
          className="h-10 px-3 text-sm text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
