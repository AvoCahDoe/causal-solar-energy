"use client";

import type { Robustness } from "@/lib/api";

export function RobustnessSection({ data }: { data: Robustness | null }) {
  if (!data) {
    return (
      <section id="robustness" className="section-pad border-t border-white/5 bg-slate py-24">
        <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold">Robustness</h2>
        <p className="mt-4 text-mist">Awaiting training artifacts.</p>
      </section>
    );
  }

  const { overlap, placebo, sensitivity, temporal, bootstrap } = data;

  return (
    <section id="robustness" className="section-pad border-t border-white/5 bg-slate py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Stage 5</p>
      <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold md:text-5xl">
        Statistical validation
      </h2>
      <p className="mt-4 max-w-2xl text-mist">
        Overlap, placebo, sensitivity to unobserved confounding, bootstrap uncertainty, and
        temporal holdout — classical statistics meeting Causal ML.
      </p>

      <div className="mt-12 grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          <h3 className="font-medium text-paper">Treatment overlap</h3>
          <p className="font-mono text-sm text-mist">
            mean e(x) = {overlap.propensity_mean.toFixed(3)} · outside [0.05,0.95]:{" "}
            {overlap.pct_outside_05_95.toFixed(1)}%
          </p>
        </div>
        <div className="space-y-3">
          <h3 className="font-medium text-paper">Placebo (shuffled T)</h3>
          <p className="font-mono text-sm text-mist">
            ATE = {placebo.placebo_ate.toFixed(3)}% ·{" "}
            <span className={placebo.passes ? "text-[var(--success)]" : "text-[var(--danger)]"}>
              {placebo.passes ? "passes" : "fails"}
            </span>
          </p>
        </div>
        <div className="space-y-3">
          <h3 className="font-medium text-paper">Bootstrap CI (DR)</h3>
          <p className="font-mono text-sm text-mist">
            {bootstrap.doubly_robust.mean.toFixed(2)} [{bootstrap.doubly_robust.ci_low.toFixed(2)},{" "}
            {bootstrap.doubly_robust.ci_high.toFixed(2)}]
          </p>
        </div>
        <div className="space-y-3">
          <h3 className="font-medium text-paper">Temporal PEHE</h3>
          <p className="font-mono text-sm text-mist">
            PEHE = {temporal.pehe?.toFixed(3) ?? "—"} · n_test = {temporal.n_test ?? "—"}
          </p>
        </div>
      </div>

      <div className="mt-12">
        <h3 className="font-medium text-paper">Sensitivity (IPW under γ-inflated propensity odds)</h3>
        <ul className="mt-4 flex flex-wrap gap-6 font-mono text-sm text-mist">
          {sensitivity.map((s) => (
            <li key={s.gamma}>
              γ={s.gamma}: {s.ipw_ate.toFixed(2)}%
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
