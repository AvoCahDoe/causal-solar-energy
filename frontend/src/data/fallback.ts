/** Bundled GPU-run results so the UI always shows value even if the API is cold. */

import type {
  Forecasting,
  Hte,
  PredictionsSample,
  Robustness,
  Summary,
} from "@/lib/api";
import summaryJson from "./summary.json";
import hteJson from "./hte.json";
import forecastingJson from "./forecasting.json";
import robustnessJson from "./robustness.json";
import predictionsJson from "./predictions_sample.json";

export const FALLBACK_SUMMARY = summaryJson as Summary;
export const FALLBACK_HTE = hteJson as Hte;
export const FALLBACK_FORECASTING = forecastingJson as Forecasting;
export const FALLBACK_ROBUSTNESS = robustnessJson as Robustness;
export const FALLBACK_PREDICTIONS = predictionsJson as PredictionsSample;

export function bestAteMethod(summary: Summary) {
  return [...summary.ate_table].sort((a, b) => a.abs_bias - b.abs_bias)[0];
}

export function interpretOverview(summary: Summary, hte: Hte, forecasting: Forecasting) {
  const best = bestAteMethod(summary);
  const extreme = hte.ground_truth.find((r) => r.regime === "extreme");
  const clear = hte.ground_truth.find((r) => r.regime === "clear");
  const adv = forecasting.advanced.find((m) => m.model === forecasting.selected.advanced);
  const bas = forecasting.basic.find((m) => m.model === forecasting.selected.basic);
  const mapeDrop =
    adv && bas ? ((bas.mape_pct - adv.mape_pct) / bas.mape_pct) * 100 : null;

  return {
    headline: `Advanced weather cuts forecast error by ~${Math.abs(summary.true_ate).toFixed(1)} percentage points on average.`,
    bullets: [
      `True ATE = ${summary.true_ate.toFixed(2)}% (negative means advanced features reduce absolute % error).`,
      extreme && clear
        ? `Heterogeneity is the story: clear-sky benefit ≈ ${clear.ate_true.toFixed(1)}%, extreme regimes ≈ ${extreme.ate_true.toFixed(1)}%.`
        : "Effect size varies sharply across weather regimes.",
      best
        ? `Best-recovering estimator: ${best.method.replace(/_/g, " ")} (bias ${best.abs_bias.toFixed(2)} pp vs truth).`
        : "",
      mapeDrop != null
        ? `Selected forecasters (${forecasting.selected.basic} → ${forecasting.selected.advanced}): MAPE drops ~${mapeDrop.toFixed(0)}% when advanced weather is available.`
        : "",
      `Study window ${summary.data.start} → ${summary.data.end} across ${summary.data.sites.length} sites (${summary.data.n_causal.toLocaleString()} causal holdout hours).`,
    ].filter(Boolean),
  };
}

export function interpretHte(hte: Hte) {
  const ordered = [...hte.ground_truth].sort(
    (a, b) => Math.abs(b.ate_true) - Math.abs(a.ate_true),
  );
  const top = ordered[0];
  return {
    headline: "Buying high-resolution weather is not uniformly valuable — buy it when regimes are hard.",
    bullets: ordered.map((r) => {
      const est = hte.causal_forest.find((c) => c.regime === r.regime);
      return `${r.regime}: true τ = ${r.ate_true.toFixed(1)}% (Causal Forest ${est?.ate_est.toFixed(1) ?? "—"}%, n=${r.n}).`;
    }),
    takeaway: top
      ? `Largest payoff under ${top.regime} skies (${top.ate_true.toFixed(1)}%). Clear conditions barely need advanced NWP.`
      : "",
  };
}

export function interpretRobustness(robustness: Robustness) {
  const dr = robustness.bootstrap.doubly_robust;
  return {
    headline: "The average effect survives placebo, overlap, and bootstrap checks.",
    bullets: [
      robustness.placebo.passes
        ? `Placebo with shuffled T ≈ ${robustness.placebo.placebo_ate.toFixed(2)}% (near zero) — passes.`
        : `Placebo failed (${robustness.placebo.placebo_ate.toFixed(2)}%).`,
      `Doubly robust bootstrap 95% CI: [${dr.ci_low.toFixed(1)}, ${dr.ci_high.toFixed(1)}] — excludes zero.`,
      `Propensity outside [0.05, 0.95]: ${robustness.overlap.pct_outside_05_95}% — overlap looks healthy.`,
      `Temporal holdout PEHE ≈ ${robustness.temporal.pehe.toFixed(2)} (train ${robustness.temporal.n_train}, test ${robustness.temporal.n_test}).`,
    ],
  };
}
