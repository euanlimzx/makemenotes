"use client";

import { useState } from "react";

interface CopyBlockProps {
  content: string;
  children: React.ReactNode;
}

export function CopyBlock({ content, children }: CopyBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group">
      <button
        onClick={handleCopy}
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 text-xs bg-gray-200 hover:bg-gray-300 rounded z-10"
        aria-label={copied ? "Copied!" : "Copy section"}
      >
        {copied ? "Copied!" : "Copy"}
      </button>
      {children}
    </div>
  );
}
