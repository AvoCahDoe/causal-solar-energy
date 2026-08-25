"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ErrorBar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import type { Robustness, Summary } from "@/lib/api";

function pretty(method: string) {
  return method.replace(/_/g, " ");
}

export function AteSection({
  summary,
  robustness,
}: {
  summary: Summary | null;
  robustness: Robustness | null;
}) {
  const trueAte = summary?.true_ate ?? 0;
  const rows =
    summary?.ate_table.map((r) => {
      const boot =
        r.method === "doubly_robust"
          ? robustness?.bootstrap.doubly_robust
          : r.method === "t_learner"
            ? robustness?.bootstrap.t_learner
            : null;
      const err =
        boot && Number.isFinite(boot.ci_high)
          ? [Math.abs(r.ate - boot.ci_low), Math.abs(boot.ci_high - r.ate)]
          : [0, 0];
      return {
        method: pretty(r.method),
        ate: Number(r.ate.toFixed(3)),
        bias: Number(r.abs_bias.toFixed(3)),
        err,
      };
    }) ?? [];

  return (
    <section id="ate" className="section-pad border-t border-white/5 bg-slate py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Stages 3–4</p>
      <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold md:text-5xl">
        Average treatment effect
      </h2>
      <p className="mt-4 max-w-2xl text-mist">
        Estimated ATE of advanced weather on forecast error (% points). Negative values mean
        lower error. Ground truth from the semi-synthetic design:{" "}
        <span className="font-mono text-amber">{trueAte.toFixed(2)}%</span>
      </p>

      <div className="mt-12 h-96 w-full">
        {rows.length === 0 ? (
          <p className="text-mist">No ATE results yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 24, left: 24, bottom: 8 }}>
              <CartesianGrid stroke="rgba(159,176,199,0.12)" horizontal={false} />
              <XAxis type="number" stroke="#9fb0c7" tick={{ fill: "#9fb0c7", fontSize: 12 }} />
              <YAxis
                type="category"
                dataKey="method"
                width={140}
                stroke="#9fb0c7"
                tick={{ fill: "#9fb0c7", fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{ background: "#0b1220", border: "1px solid #2a3a50", color: "#e8eef6" }}
              />
              <ReferenceLine x={trueAte} stroke="#5eb0d4" strokeDasharray="4 4" />
              <Bar dataKey="ate" fill="#f0a43a" radius={[0, 2, 2, 0]}>
                <ErrorBar dataKey="err" width={4} stroke="#e8eef6" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
