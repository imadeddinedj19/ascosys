"use client";
import { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { formatDZD } from "@/lib/format";

export function RevenueChart({
  data,
  label,
}: {
  data: { label: string; sales: number; paid: number }[];
  label: string;
}) {
  const [visible, set] = useState({ sales: true, paid: true });
  const series = [
    { key: "sales", name: label, color: "var(--ink-blue)" },
    { key: "paid", name: "Encaissements", color: "var(--ink-orange)" },
  ] as const;
  return (
    <>
      <div className="my-4 flex flex-wrap gap-2">
        {series.map(({ key, name, color }) => (
          <button
            type="button"
            key={key}
            aria-pressed={visible[key]}
            className="flex items-center gap-2 text-xs font-medium border rounded-full px-3 py-2 aria-pressed:bg-surface-2 cursor-pointer"
            onClick={() =>
              set({
                ...visible,
                [key]: !visible[key],
                [key === "paid" ? "sales" : "paid"]:
                  visible[key] || visible[key === "paid" ? "sales" : "paid"],
              })
            }
          >
            <span
              className="size-2.5 rounded-sm"
              style={{ background: visible[key] ? color : "var(--border)" }}
            />
            {name}
          </button>
        ))}
      </div>
      <div className="h-60 min-w-0 overflow-clip">
        {data.some(
          (r) => (visible.sales && r.sales) || (visible.paid && r.paid),
        ) ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              barGap={2}
              margin={{ top: 8, right: 5, bottom: 0, left: 0 }}
            >
              <CartesianGrid
                stroke="var(--border)"
                vertical={false}
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="label"
                stroke="var(--muted)"
                minTickGap={18}
                fontSize={11}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                width={53}
                stroke="var(--muted)"
                tickFormatter={(v) =>
                  Number(v).toLocaleString("fr-FR", {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  })
                }
                fontSize={11}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "var(--surface-2)" }}
                contentStyle={{
                  maxWidth: "min(220px, 60vw)",
                  whiteSpace: "normal",
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  fontSize: 12,
                }}
                formatter={(v) => formatDZD(Number(v))}
              />
              {series.map(
                ({ key, name, color }) =>
                  visible[key] && (
                    <Bar
                      key={key}
                      dataKey={key}
                      name={name}
                      fill={color}
                      maxBarSize={38}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  ),
              )}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="grid h-full place-items-center text-sm text-muted">
            Aucun mouvement sur cette période
          </p>
        )}
      </div>
      <details className="mt-3 overflow-x-auto text-xs">
        <summary className="cursor-pointer py-2 text-muted">
          Voir les montants par date
        </summary>
        <table className="w-full text-right tabular-nums">
          <thead>
            <tr>
              <th>Date</th>
              <th>{label}</th>
              <th>Reçus</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.label} className="border-t">
                <td className="py-2">{r.label}</td>
                <td>{formatDZD(r.sales)}</td>
                <td>{formatDZD(r.paid)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
