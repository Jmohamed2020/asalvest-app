"use client";

import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine, Cell,
} from "recharts";

export const PALETTE = ["#1f5c3d", "#c98a2b", "#3b82a0", "#8a5a9e", "#5f8f3a", "#b5523b", "#6b7280", "#2f7f73", "#a3842d"];

const fmt = (v: number) => new Intl.NumberFormat("en-KE", { maximumFractionDigits: 1 }).format(v);

export function SimpleBarChart({
  data, xKey, bars, height = 260, horizontal = false, colorByIndex = false,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  bars: { key: string; label: string; color?: string }[];
  height?: number;
  horizontal?: boolean;
  colorByIndex?: boolean;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          {horizontal ? (
            <>
              <XAxis type="number" tickFormatter={fmt} fontSize={11} />
              <YAxis type="category" dataKey={xKey} width={140} fontSize={11} />
            </>
          ) : (
            <>
              <XAxis dataKey={xKey} fontSize={11} />
              <YAxis tickFormatter={fmt} fontSize={11} width={70} />
            </>
          )}
          <Tooltip formatter={(v) => fmt(Number(v))} />
          {bars.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {bars.map((b, i) => (
            <Bar key={b.key} dataKey={b.key} name={b.label} fill={b.color ?? PALETTE[i % PALETTE.length]} radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {colorByIndex && data.map((_, j) => <Cell key={j} fill={PALETTE[j % PALETTE.length]} />)}
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleLineChart({
  data, xKey, lines, height = 260, referenceY, referenceLabel,
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  lines: { key: string; label: string; color?: string; dashed?: boolean }[];
  height?: number;
  referenceY?: number;
  referenceLabel?: string;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey={xKey} fontSize={11} />
          <YAxis tickFormatter={fmt} fontSize={11} width={60} domain={["auto", "auto"]} />
          <Tooltip formatter={(v) => fmt(Number(v))} />
          {lines.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {referenceY != null && <ReferenceLine y={referenceY} stroke="#b5523b" strokeDasharray="4 4" label={{ value: referenceLabel, fontSize: 11, fill: "#b5523b" }} />}
          {lines.map((l, i) => (
            <Line
              key={l.key}
              type="monotone"
              dataKey={l.key}
              name={l.label}
              stroke={l.color ?? PALETTE[i % PALETTE.length]}
              strokeWidth={2}
              strokeDasharray={l.dashed ? "5 5" : undefined}
              dot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
