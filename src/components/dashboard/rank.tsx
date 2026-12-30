"use client";
import { useState } from "react";
import { formatDZD, formatNumber } from "@/lib/format";
type Row = { name: string; value: number; qty?: number };
export function Rank({
  rows,
  quantities,
  empty = "Aucune donnée sur cette période",
}: {
  rows: Row[];
  quantities?: Row[];
  empty?: string;
}) {
  const [qty, set] = useState(false);
  const list = qty && quantities ? quantities : rows;
  if (!list.length) return <p className="py-6 text-sm text-muted">{empty}</p>;
  const max = Math.max(1, ...list.map((r) => r.value));
  return (
    <>
      {quantities && (
        <div className="flex gap-2 mb-4">
          {["Valeur HT", "Quantité"].map((label, i) => (
            <button
              type="button"
              className="border rounded-md px-3 py-2 text-xs aria-pressed:bg-primary aria-pressed:text-primary-foreground cursor-pointer"
              key={label}
              aria-pressed={qty === !!i}
              onClick={() => set(!!i)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <ol className="space-y-4">
        {list.map((r, i) => (
          <li key={i}>
            <div className="flex flex-wrap justify-between items-baseline gap-x-2 gap-y-1 text-sm">
              <span className="min-w-0 [overflow-wrap:anywhere]">{r.name}</span>
              <strong className="tabular-nums text-xs">
                {qty ? formatNumber(r.value, 3) : formatDZD(r.value / 100)}
              </strong>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-[var(--ink-blue)]"
                style={{ width: Math.max(0, (r.value / max) * 100) + "%" }}
              />
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
