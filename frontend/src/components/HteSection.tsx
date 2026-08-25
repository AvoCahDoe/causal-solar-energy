"use client";

import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Hte } from "@/lib/api";

const ORDER = ["clear", "cloudy", "variable", "extreme"];

export function HteSection({ hte }: { hte: Hte | null }) {
  const chart =
    ORDER.map((regime) => {
      const est = hte?.causal_forest.find((r) => r.regime === regime);
      const truth = hte?.ground_truth.find((r) => r.regime === regime);
      if (!est && !truth) return null;
      return {
        regime,
        estimated: Number((est?.ate_est ?? 0).toFixed(2)),
        truth: Number((truth?.ate_true ?? truth?.ate_est ?? 0).toFixed(2)),
        n: est?.n ?? truth?.n ?? 0,
      };
    }).filter(Boolean) as {
      regime: string;
      estimated: number;
      truth: number;
      n: number;
    }[];

  return (
    <section id="hte" className="section-pad border-t border-white/5 py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Heterogeneous effects</p>
      <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold md:text-5xl">
        Where the intervention helps
      </h2>
      <p className="mt-4 max-w-2xl text-mist">
        Causal Forest τ(x) by weather regime versus ground-truth potential-outcome contrast.
        The intervention is not equally useful everywhere.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {chart.map((row, i) => (
          <motion.div
            key={row.regime}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="border border-white/10 bg-ink/40 px-5 py-6"
          >
            <p className="font-mono text-xs uppercase tracking-widest text-mist">{row.regime}</p>
            <p className="mt-3 font-[family-name:var(--font-display)] text-4xl font-bold text-amber">
              {row.estimated.toFixed(1)}%
            </p>
            <p className="mt-2 text-sm text-mist">
              truth {row.truth.toFixed(1)}% · n={row.n}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="mt-12 h-80 w-full">
        {chart.length === 0 ? (
          <p className="text-mist">No HTE results yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart}>
              <CartesianGrid stroke="rgba(159,176,199,0.12)" vertical={false} />
              <XAxis dataKey="regime" stroke="#9fb0c7" tick={{ fill: "#9fb0c7" }} />
              <YAxis stroke="#9fb0c7" tick={{ fill: "#9fb0c7" }} unit="%" />
              <Tooltip
                contentStyle={{ background: "#0b1220", border: "1px solid #2a3a50", color: "#e8eef6" }}
              />
              <Legend />
              <Bar dataKey="estimated" name="Causal Forest" fill="#f0a43a" radius={[2, 2, 0, 0]} />
              <Bar dataKey="truth" name="Ground truth" fill="#5eb0d4" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
