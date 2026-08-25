"use client";

import { motion } from "framer-motion";
import type { Dag } from "@/lib/api";

const POS: Record<string, { x: number; y: number }> = {
  weather_regime: { x: 50, y: 12 },
  historical: { x: 18, y: 42 },
  site: { x: 82, y: 42 },
  treatment: { x: 35, y: 68 },
  outcome: { x: 65, y: 88 },
};

export function CausalSetup({ dag }: { dag: Dag | null }) {
  const nodes = dag?.nodes ?? [];
  const edges = dag?.edges ?? [];

  return (
    <section id="setup" className="section-pad border-t border-white/5 bg-slate py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Stage 2</p>
      <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold md:text-5xl">
        Causal formulation
      </h2>
      <p className="mt-4 max-w-2xl text-mist">
        Treatment <span className="text-paper">T</span> = advanced weather features available.
        Outcome <span className="text-paper">Y</span> = absolute percentage forecast error.
        We estimate ATE and regime-specific τ(x) under confounding by weather regime.
      </p>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <dl className="space-y-6">
          <div>
            <dt className="font-mono text-sm text-sky-bright">T = 1</dt>
            <dd className="mt-1 text-paper">High-resolution irradiance + cloud features in the forecaster</dd>
          </div>
          <div>
            <dt className="font-mono text-sm text-mist">T = 0</dt>
            <dd className="mt-1 text-paper">Basic meteorology only (temp, humidity, wind, calendar, lags)</dd>
          </div>
          <div>
            <dt className="font-mono text-sm text-amber">Y</dt>
            <dd className="mt-1 text-paper">Forecast APE (%) — lower is better; negative τ means the intervention helps</dd>
          </div>
        </dl>

        <div className="relative aspect-[4/3] w-full overflow-hidden bg-ink/60">
          <svg viewBox="0 0 100 100" className="h-full w-full">
            {edges.map((e) => {
              const a = POS[e.from];
              const b = POS[e.to];
              if (!a || !b) return null;
              return (
                <motion.line
                  key={`${e.from}-${e.to}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke="rgba(159,176,199,0.45)"
                  strokeWidth={0.4}
                  initial={{ pathLength: 0, opacity: 0 }}
                  whileInView={{ pathLength: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.8 }}
                />
              );
            })}
            {nodes.map((n) => {
              const p = POS[n.id] ?? { x: 50, y: 50 };
              return (
                <g key={n.id}>
                  <motion.circle
                    cx={p.x}
                    cy={p.y}
                    r={n.id === "treatment" || n.id === "outcome" ? 5.5 : 4.5}
                    fill={n.id === "treatment" ? "#f0a43a" : n.id === "outcome" ? "#5eb0d4" : "#1a2a40"}
                    stroke="rgba(232,238,246,0.35)"
                    strokeWidth={0.3}
                    initial={{ scale: 0 }}
                    whileInView={{ scale: 1 }}
                    viewport={{ once: true }}
                  />
                  <text
                    x={p.x}
                    y={p.y + 9}
                    textAnchor="middle"
                    fill="#9fb0c7"
                    fontSize="3.2"
                    fontFamily="IBM Plex Sans, sans-serif"
                  >
                    {n.label.split("\n")[0]}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}
