import * as React from "react";

export function BrandMark({
  className = "h-7 w-7",
  accent = "#C7F36B",
  primary = "#0E7967",
}: {
  className?: string;
  accent?: string;
  primary?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="32" height="32" rx="10" fill="#071D1A" />
      <path
        d="M18 8.5V27.5M8.5 18H27.5"
        stroke={primary}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="4.2" fill={accent} />
      <rect
        x="2.5"
        y="2.5"
        width="31"
        height="31"
        rx="9.5"
        stroke="rgba(239,248,244,0.18)"
      />
    </svg>
  );
}
