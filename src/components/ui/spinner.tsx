interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function Spinner({ size = "md", className = "" }: SpinnerProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-6 w-6",
    lg: "h-8 w-8",
  };

  return (
    <div
      className={`${sizeClasses[size]} animate-spin rounded-full border-2 border-gray-300 border-t-blue-600 ${className}`}
    />
  );
}

interface SpinnerOverlayProps {
  label?: string;
}

export function SpinnerOverlay({ label }: SpinnerOverlayProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      {label && <p className="text-sm text-gray-500">{label}</p>}
    </div>
  );
}
