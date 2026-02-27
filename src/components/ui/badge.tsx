import React from "react";

type BadgeVariant =
  | "default"
  | "blue"
  | "green"
  | "yellow"
  | "red"
  | "purple"
  | "pink"
  | "indigo"
  | "teal"
  | "orange";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-gray-100 text-gray-700",
  blue: "bg-blue-100 text-blue-700",
  green: "bg-green-100 text-green-700",
  yellow: "bg-yellow-100 text-yellow-700",
  red: "bg-red-100 text-red-700",
  purple: "bg-purple-100 text-purple-700",
  pink: "bg-pink-100 text-pink-700",
  indigo: "bg-indigo-100 text-indigo-700",
  teal: "bg-teal-100 text-teal-700",
  orange: "bg-orange-100 text-orange-700",
};

export function Badge({ children, variant = "default", className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

// Convenience wrappers for semantic use cases
export function SchoolBadge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="indigo" className={className}>
      {children}
    </Badge>
  );
}

export function MajorBadge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="purple" className={className}>
      {children}
    </Badge>
  );
}

export function CourseBadge({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Badge variant="teal" className={className}>
      {children}
    </Badge>
  );
}
