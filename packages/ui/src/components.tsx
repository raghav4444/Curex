import * as React from "react";
import { cn } from "./cn";

export type BadgeTone = "emerald" | "citrus" | "amber" | "danger" | "neutral" | "forest";

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald:
    "bg-[#E3F5EF] text-[#0A5D4F] border-[#BBE5D7] dark:bg-[#0E3930] dark:text-[#6EE7C8] dark:border-[#1B574B]",
  citrus:
    "bg-[#F1FAD9] text-[#355200] border-[#D3EC9B] dark:bg-[#273B0B] dark:text-[#C7F36B] dark:border-[#416014]",
  amber:
    "bg-[#FEF3DF] text-[#8E4F03] border-[#F6D7A3] dark:bg-[#362409] dark:text-[#FBBF69] dark:border-[#5D3F11]",
  danger:
    "bg-[#FDECEB] text-[#9E261A] border-[#F6C5C0] dark:bg-[#3A1614] dark:text-[#FCA5A5] dark:border-[#632622]",
  neutral:
    "bg-[#F2F6F4] text-[#455F58] border-[#DCE6E1] dark:bg-[#142924] dark:text-[#A4BFB7] dark:border-[#23413A]",
  forest:
    "bg-[#071D1A] text-[#EFF8F4] border-[#193E38] dark:bg-[#EFF8F4] dark:text-[#071D1A] dark:border-[#C8DDD4]",
};

export function StatusBadge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-5 whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function KpiStrip({
  items,
  className,
}: {
  items: Array<{
    label: string;
    value: string | number;
    caption: string;
    tone?: "default" | "positive" | "warning" | "danger";
    href?: string;
  }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#E1ECE6] dark:divide-[#1D3C35] rounded-2xl border border-[#DCEAE2] dark:border-[#1D3C35] bg-white dark:bg-[#0B1F1B]",
        className
      )}
    >
      {items.map((item) => {
        const valColor =
          item.tone === "danger"
            ? "text-[#B53122] dark:text-[#FCA5A5]"
            : item.tone === "warning"
            ? "text-[#A05B06] dark:text-[#FCD385]"
            : item.tone === "positive"
            ? "text-[#0E7967] dark:text-[#4AE0C2]"
            : "text-[#071D1A] dark:text-[#EFF8F4]";

        return (
          <div key={item.label} className="p-4 lg:p-5 flex flex-col justify-between gap-1.5">
            <span className="text-[13px] font-medium text-[#526D66] dark:text-[#8FB0A7]">
              {item.label}
            </span>
            <span className={cn("text-[26px] font-semibold tracking-tight tabular-nums leading-tight", valColor)}>
              {item.value}
            </span>
            <span className="text-[12px] text-[#647F78] dark:text-[#7B9C93] leading-snug">
              {item.caption}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function FefoHorizonRadar({
  buckets,
}: {
  buckets: {
    expired: number;
    within7Days: number;
    days8to30: number;
    days31to60: number;
    days61to90: number;
    beyond90Days: number;
  };
}) {
  const segments = [
    { key: "expired", label: "Expired (Excluded)", count: buckets.expired, color: "#C93B2B" },
    { key: "within7Days", label: "≤ 7 Days", count: buckets.within7Days, color: "#D97706" },
    { key: "days8to30", label: "8–30 Days", count: buckets.days8to30, color: "#EAB308" },
    { key: "days31to60", label: "31–60 Days", count: buckets.days31to60, color: "#5FA897" },
    { key: "days61to90", label: "61–90 Days", count: buckets.days61to90, color: "#0E7967" },
    { key: "beyond90Days", label: "Safe >90d", count: buckets.beyond90Days, color: "#071D1A" },
  ];

  const total = segments.reduce((acc, s) => acc + s.count, 0);

  return (
    <div className="space-y-3">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#EDF4F0] dark:bg-[#132C26] gap-0.5">
        {total === 0 ? (
          <div className="h-full w-full bg-[#DCE9E2] dark:bg-[#1D3C35]" />
        ) : (
          segments
            .filter((s) => s.count > 0)
            .map((s) => (
              <div
                key={s.key}
                style={{
                  width: `${Math.max((s.count / total) * 100, 2)}%`,
                  backgroundColor: s.color,
                }}
                title={`${s.label}: ${s.count.toLocaleString("en-IN")} units`}
              />
            ))
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-[#4E6962] dark:text-[#96B5AD]">
        {segments.map((s) => (
          <div key={s.key} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full shrink-0"
              style={{ backgroundColor: s.color }}
              aria-hidden="true"
            />
            <span>{s.label}</span>
            <span className="font-semibold tabular-nums text-[#071D1A] dark:text-[#EFF8F4]">
              {s.count.toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
