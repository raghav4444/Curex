"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export function MovementChart({
  data,
}: {
  data: Array<{ date: string; inboundUnits: number; outboundUnits: number }>;
}) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(14,121,103,0.14)" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: "#647F78" }}
            tickFormatter={(v: string) => v.slice(5)}
            axisLine={{ stroke: "rgba(14,121,103,0.22)" }}
            tickLine={false}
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
              borderRadius: "12px",
              color: "#EFF8F4",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="inboundUnits" name="Inbound Units" fill="#0E7967" radius={[2, 2, 0, 0]} />
          <Bar dataKey="outboundUnits" name="Outbound Units" fill="#C7F36B" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
