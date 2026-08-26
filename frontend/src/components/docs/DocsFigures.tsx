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
import { FALLBACK_HTE, FALLBACK_SUMMARY, bestAteMethod } from "@/data/fallback";
import { prettyMethod } from "@/lib/chart-utils";
import { BlockMath, InlineMath } from "@/components/docs/Math";
import { MermaidDiagram } from "@/components/docs/MermaidDiagram";

const DAG = `
flowchart LR
  R["Weather regime"] --> T["Treatment T"]
  H["Historical conditions"] --> T
  S["PV site"] --> T
  R --> Y["Forecast error Y"]
  H --> Y
  S --> Y
  T -->|"τ"| Y
`;

const PIPELINE = `
flowchart TD
  A["Open-Meteo + pvlib"] --> B["Train basic & advanced forecasters"]
  B --> C["Build Y0, Y1, T, X, τ*"]
  C --> D["ATE / HTE estimators"]
  D --> E["Robustness suite"]
  E --> F["Dashboard + Playground"]
`;

export function DocsFigures() {
  const best = bestAteMethod(FALLBACK_SUMMARY);
  const hteData = FALLBACK_HTE.ground_truth.map((r) => {
    const est = FALLBACK_HTE.causal_forest.find((c) => c.regime === r.regime);
    return {
      regime: r.regime,
      truth: Number(r.ate_true.toFixed(2)),
      estimated: Number((est?.ate_est ?? 0).toFixed(2)),
    };
  });
  const ateData = FALLBACK_SUMMARY.ate_table.map((r) => ({
    method: prettyMethod(r.method),
    ate: Number(r.ate.toFixed(2)),
    bias: Number(r.abs_bias.toFixed(2)),
  }));

  return (
    <div className="space-y-14 text-[15px] leading-relaxed text-text">
      <section id="question" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">1. Research question</h2>
        <blockquote className="border-l-4 border-accent bg-accent-soft/35 px-4 py-3">
          What is the causal effect of incorporating advanced weather information into renewable
          energy forecasting, and does this effect vary across weather regimes?
        </blockquote>
        <p className="text-muted">
          Richer NWP inputs often improve <em>predictive</em> accuracy. The decision question is
          causal: does advanced weather information <strong>cause</strong> lower forecast error, and
          for which regimes is the product worth buying?
        </p>
      </section>

      <section id="design" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">2. Causal design</h2>
        <p className="text-muted">
          Let <InlineMath tex="T \in \{0,1\}" /> indicate access to advanced weather features,{" "}
          <InlineMath tex="Y" /> the absolute percentage forecast error, and{" "}
          <InlineMath tex="X" /> confounders (lags, calendar, regime, site). Potential outcomes are{" "}
          <InlineMath tex="Y(0)" /> and <InlineMath tex="Y(1)" />.
        </p>

        <BlockMath tex="\mathrm{ATE} \;=\; \mathbb{E}\!\left[Y(1)-Y(0)\right]" />
        <BlockMath tex="\tau(x) \;=\; \mathbb{E}\!\left[Y(1)-Y(0)\mid X=x\right]" />

        <p className="text-muted">
          Negative values mean advanced weather <em>reduces</em> error. Because operational A/B
          assignment of weather products is rare, we use a semi-synthetic design with known{" "}
          <InlineMath tex="\tau^{\!*}" /> so estimators can be scored against ground truth.
        </p>

        <MermaidDiagram
          chart={DAG}
          caption="Directed acyclic graph: regime, history, and site confound T and Y; T affects forecast error."
        />

        <dl className="grid gap-3 sm:grid-cols-2">
          {[
            {
              k: "Treatment T",
              v: "T=1: GHI, DNI, cloud, clear-sky index. T=0: basic meteorology + calendar + lags.",
            },
            {
              k: "Outcome Y",
              v: "Hourly absolute percentage forecast error.",
            },
            {
              k: "Covariates X",
              v: "Historical production, calendar, weather regime, site indicators.",
            },
            {
              k: "Ground truth",
              v: "τ* = Y(1) − Y(0) from paired basic vs advanced forecasts.",
            },
          ].map((row) => (
            <div key={row.k} className="rounded-xl border border-border bg-white px-4 py-3">
              <dt className="text-sm font-semibold">{row.k}</dt>
              <dd className="mt-1 text-sm text-muted">{row.v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="pipeline" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">3. Pipeline</h2>
        <MermaidDiagram
          chart={PIPELINE}
          caption="End-to-end flow from weather/PV data to interactive dashboard."
        />
        <ol className="list-decimal space-y-2 pl-5 text-muted">
          <li>Fetch multi-site hourly weather; synthesize PV with pvlib (Seville, Munich, Phoenix).</li>
          <li>Train RF, LightGBM, XGBoost, LSTM on basic and advanced feature sets.</li>
          <li>
            Construct causal table: <InlineMath tex="Y(0),\,Y(1),\,T,\,X,\,\tau^{\!*}" />.
          </li>
          <li>Estimate ATE / HTE; run overlap, bootstrap, placebo, sensitivity, temporal PEHE.</li>
          <li>Serve artifacts; Playground re-samples T under adjustable confounding.</li>
        </ol>
      </section>

      <section id="estimators" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">4. Estimators</h2>
        <p className="text-muted">
          Inverse-propensity weighting uses propensity <InlineMath tex="e(x)=\mathbb{P}(T=1\mid X=x)" />:
        </p>
        <BlockMath tex="\widehat{\mathrm{ATE}}_{\mathrm{IPW}} \;=\; \frac{1}{n}\sum_{i=1}^{n}\left(\frac{T_i Y_i}{\hat e(X_i)}-\frac{(1-T_i)Y_i}{1-\hat e(X_i)}\right)" />
        <p className="text-muted">
          Doubly robust combines outcome regression <InlineMath tex="\hat\mu_t(x)" /> with IPW
          residuals. Meta-learners (S/T/X) and Causal Forests target{" "}
          <InlineMath tex="\tau(x)" /> for regime-level HTE.
        </p>

        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-bg/80 text-muted">
                <th className="px-4 py-2.5 font-medium">Family</th>
                <th className="px-4 py-2.5 font-medium">Methods</th>
                <th className="px-4 py-2.5 font-medium">Target</th>
              </tr>
            </thead>
            <tbody className="text-muted">
              <tr className="border-b border-border">
                <td className="px-4 py-2.5 font-medium text-text">Classical</td>
                <td className="px-4 py-2.5">Regression, IPW, doubly robust</td>
                <td className="px-4 py-2.5">
                  <InlineMath tex="\mathrm{ATE}" />
                </td>
              </tr>
              <tr className="border-b border-border">
                <td className="px-4 py-2.5 font-medium text-text">Meta-learners</td>
                <td className="px-4 py-2.5">S-, T-, X-learner</td>
                <td className="px-4 py-2.5">
                  <InlineMath tex="\tau(x)" />
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium text-text">Causal ML</td>
                <td className="px-4 py-2.5">Causal Forest</td>
                <td className="px-4 py-2.5">
                  HTE by regime
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <figure className="rounded-xl border border-border bg-white p-4">
          <p className="text-sm font-medium">ATE recovery vs ground truth</p>
          <p className="text-xs text-muted">
            Best in this run: {prettyMethod(best.method)} (bias {best.abs_bias.toFixed(3)} pp). Green
            reference ≈ {FALLBACK_SUMMARY.true_ate.toFixed(2)}%.
          </p>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ateData} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" unit="%" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="method" width={118} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value, name) => [
                    `${Number(value).toFixed(2)}%`,
                    String(name),
                  ]}
                />
                <Bar dataKey="ate" name="ATE" fill="#2563eb" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <figcaption className="mt-2 text-center text-sm text-muted">
            Figure: estimated ATE by method (bundled GPU run).
          </figcaption>
        </figure>
      </section>

      <section id="validation" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">5. Validation</h2>
        <p className="text-muted">
          Precision in estimation of heterogeneous effects (PEHE) on known{" "}
          <InlineMath tex="\tau^{\!*}" />:
        </p>
        <BlockMath tex="\mathrm{PEHE} \;=\; \sqrt{\frac{1}{n}\sum_{i=1}^{n}\big(\hat\tau(X_i)-\tau^{\!*}(X_i)\big)^{2}}" />
        <ul className="list-disc space-y-2 pl-5 text-muted">
          <li>
            <strong className="text-text">Overlap</strong> — propensity histograms; watch mass near 0/1.
          </li>
          <li>
            <strong className="text-text">Bootstrap CIs</strong> — resampling intervals for DR / T-learner.
          </li>
          <li>
            <strong className="text-text">Placebo</strong> — shuffle <InlineMath tex="T" />; estimate → 0.
          </li>
          <li>
            <strong className="text-text">Sensitivity</strong> — γ-tilt on propensity weights.
          </li>
          <li>
            <strong className="text-text">Temporal PEHE</strong> — time-split holdout vs{" "}
            <InlineMath tex="\tau^{\!*}" />.
          </li>
        </ul>
      </section>

      <section id="findings" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">6. Interpreted findings</h2>
        <div className="border-l-4 border-accent bg-white px-5 py-4 shadow-sm">
          <p className="font-medium">
            True ATE ≈ {FALLBACK_SUMMARY.true_ate.toFixed(2)}% — advanced weather cuts absolute %
            error by ~{Math.abs(FALLBACK_SUMMARY.true_ate).toFixed(1)} pp on average.
          </p>
          <p className="mt-2 text-sm text-muted">
            Heterogeneity dominates: clear ≈{" "}
            {FALLBACK_HTE.ground_truth.find((r) => r.regime === "clear")?.ate_true.toFixed(1)}%,
            extreme ≈{" "}
            {FALLBACK_HTE.ground_truth.find((r) => r.regime === "extreme")?.ate_true.toFixed(1)}%.
            Policy: target hard regimes rather than buying high-res weather uniformly.
          </p>
        </div>

        <figure className="rounded-xl border border-border bg-white p-4">
          <p className="text-sm font-medium">Heterogeneous effects by weather regime</p>
          <p className="text-xs text-muted">Causal Forest vs ground-truth τ*</p>
          <div className="mt-3 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hteData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="regime" tick={{ fontSize: 12 }} />
                <YAxis unit="%" tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="estimated" name="Causal Forest" fill="#2563eb" radius={[4, 4, 0, 0]} />
                <Bar dataKey="truth" name="Ground truth" fill="#64748b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <figcaption className="mt-2 text-center text-sm text-muted">
            Figure: treatment effect τ by regime (negative = helps).
          </figcaption>
        </figure>
      </section>

      <section id="limits" className="scroll-mt-8 space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">7. Limitations</h2>
        <ul className="list-disc space-y-2 pl-5 text-muted">
          <li>Semi-synthetic <InlineMath tex="T" /> is not an operational NWP A/B trial.</li>
          <li>Spatial resolution and forecast latency are abstracted.</li>
          <li>
            Future: plant SCADA + commercial forecast products; policy learning for when to purchase
            high-resolution weather.
          </li>
        </ul>
      </section>

      <section id="api" className="scroll-mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">8. API & reproducibility</h2>
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-bg/80 text-muted">
                <th className="px-4 py-2.5 font-medium">Endpoint</th>
                <th className="px-4 py-2.5 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="text-muted">
              <tr className="border-b border-border">
                <td className="px-4 py-2.5 font-mono text-xs text-text">GET /results/*</td>
                <td className="px-4 py-2.5">ATE, HTE, forecasts, robustness</td>
              </tr>
              <tr className="border-b border-border">
                <td className="px-4 py-2.5 font-mono text-xs text-text">POST /experiment</td>
                <td className="px-4 py-2.5">Playground under confounding / seed</td>
              </tr>
              <tr className="border-b border-border">
                <td className="px-4 py-2.5 font-mono text-xs text-text">POST /whatif</td>
                <td className="px-4 py-2.5">Scenario τ under weather inputs</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono text-xs text-text">POST /train</td>
                <td className="px-4 py-2.5">Full GPU pipeline (local only)</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted">
          Math rendered with{" "}
          <a className="text-accent hover:underline" href="https://katex.org/" target="_blank" rel="noreferrer">
            KaTeX
          </a>
          ; diagrams with{" "}
          <a className="text-accent hover:underline" href="https://mermaid.js.org/" target="_blank" rel="noreferrer">
            Mermaid
          </a>
          ; charts with Recharts. Source:{" "}
          <a
            className="text-accent hover:underline"
            href="https://github.com/AvoCahDoe/causal-solar-energy"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
          .
        </p>
      </section>
    </div>
  );
}
