"use client";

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
import type { Forecasting } from "@/lib/api";

export function ForecastingSection({ data }: { data: Forecasting | null }) {
  const chart =
    data?.basic.map((b) => {
      const adv = data.advanced.find((a) => a.model === b.model);
      return {
        model: b.model.replace("_", " "),
        basic_mae: Number(b.mae.toFixed(3)),
        advanced_mae: Number((adv?.mae ?? 0).toFixed(3)),
      };
    }) ?? [];

  return (
    <section id="forecasting" className="section-pad border-t border-white/5 py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Stage 1</p>
      <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold md:text-5xl">
        Forecasting baselines
      </h2>
      <p className="mt-4 max-w-2xl text-mist">
        Same sites and horizons. Basic vs advanced feature sets — MAE on temporal holdout (kW).
      </p>

      <div className="mt-12 h-80 w-full">
        {chart.length === 0 ? (
          <p className="text-mist">No forecasting results yet. Run training.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="rgba(159,176,199,0.12)" vertical={false} />
              <XAxis dataKey="model" stroke="#9fb0c7" tick={{ fill: "#9fb0c7", fontSize: 12 }} />
              <YAxis stroke="#9fb0c7" tick={{ fill: "#9fb0c7", fontSize: 12 }} />
              <Tooltip
                contentStyle={{ background: "#0b1220", border: "1px solid #2a3a50", color: "#e8eef6" }}
              />
              <Legend />
              <Bar dataKey="basic_mae" name="Basic features" fill="#3d7ea6" radius={[2, 2, 0, 0]} />
              <Bar dataKey="advanced_mae" name="Advanced weather" fill="#f0a43a" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
