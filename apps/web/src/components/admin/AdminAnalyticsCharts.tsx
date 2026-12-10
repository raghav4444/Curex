"use client";

import React from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

export function StockAvailabilityDonut({
  inStock,
  limited,
  outOfStock,
}: {
  inStock: number;
  limited: number;
  outOfStock: number;
}) {
  const total = inStock + limited + outOfStock;
  const chartData = [
    { name: "Available (In Stock)", value: inStock, color: "#0E7967" },
    { name: "Limited Stock", value: limited, color: "#D99116" },
    { name: "Out of Stock", value: outOfStock, color: "#B53122" },
  ].filter((d) => d.value > 0);

  const safeData =
    chartData.length > 0 ? chartData : [{ name: "No Active SKUs", value: 1, color: "#D8E7DF" }];

  return (
    <div className="space-y-4">
      <div className="h-[200px] w-full relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={safeData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={78}
              paddingAngle={chartData.length > 1 ? 3 : 0}
              strokeWidth={0}
              isAnimationActive={false}
            >
              {safeData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "#071D1A",
                borderColor: "#1B3F38",
                borderRadius: "10px",
                color: "#EFF8F4",
                fontSize: "12px",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[22px] font-semibold tabular-nums">{total}</span>
          <span className="text-[11px] text-[var(--ink-muted)]">SKUs</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-[12px]">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="h-2 w-2 rounded-full bg-[#0E7967]" />
            Available
          </div>
          <div className="font-semibold tabular-nums text-[15px] mt-0.5">{inStock}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="h-2 w-2 rounded-full bg-[#D99116]" />
            Limited
          </div>
          <div className="font-semibold tabular-nums text-[15px] mt-0.5">{limited}</div>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-frame)]/50 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[var(--ink-muted)]">
            <span className="h-2 w-2 rounded-full bg-[#B53122]" />
            Out
          </div>
          <div className="font-semibold tabular-nums text-[15px] mt-0.5">{outOfStock}</div>
        </div>
      </div>
    </div>
  );
}

export function CategoryDistributionBar({
  categories,
}: {
  categories: Array<{ name: string; count: number }>;
}) {
  if (categories.length === 0) {
    return (
      <div className="h-[240px] flex items-center justify-center text-[13px] text-[var(--ink-muted)]">
        No category data recorded yet.
      </div>
    );
  }

  return (
    <div className="h-[250px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={categories} margin={{ top: 8, right: 8, left: -18, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(14,121,103,0.14)" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: "#647F78" }}
            tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
            axisLine={{ stroke: "rgba(14,121,103,0.22)" }}
            tickLine={false}
            interval={0}
            angle={-12}
            textAnchor="end"
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#647F78" }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#071D1A",
              borderColor: "#1B3F38",
              borderRadius: "10px",
              color: "#EFF8F4",
              fontSize: "12px",
            }}
          />
          <Bar
            dataKey="count"
            name="Medicines"
            fill="#0E7967"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
