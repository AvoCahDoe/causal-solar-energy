import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { FALLBACK_SUMMARY, FALLBACK_HTE, bestAteMethod } from "@/data/fallback";

export const metadata: Metadata = {
  title: "Documentation — CausalSolar",
  description:
    "Methods, causal design, estimators, and validation for the CausalSolar weather-information study.",
};

const TOC = [
  { id: "question", label: "Research question" },
  { id: "design", label: "Causal design" },
  { id: "pipeline", label: "Pipeline" },
  { id: "estimators", label: "Estimators" },
  { id: "validation", label: "Validation" },
  { id: "findings", label: "Interpreted findings" },
  { id: "limits", label: "Limitations" },
  { id: "api", label: "API & reproducibility" },
] as const;

export default function DocumentationPage() {
  const best = bestAteMethod(FALLBACK_SUMMARY);
  const extreme = FALLBACK_HTE.ground_truth.find((r) => r.regime === "extreme");
  const clear = FALLBACK_HTE.ground_truth.find((r) => r.regime === "clear");

  return (
    <div className="min-h-screen bg-bg">
      <SiteHeader healthLabel="Docs" modeLabel="Methods" />

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[220px_1fr]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">On this page</p>
          <nav className="mt-3 space-y-1 text-sm">
            {TOC.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="block rounded-md px-2 py-1.5 text-muted hover:bg-white hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <Link
            href="/"
            className="mt-6 inline-block text-sm font-medium text-accent hover:underline"
          >
            ← Back to live results
          </Link>
        </aside>

        <article className="max-w-3xl space-y-12 text-[15px] leading-relaxed text-text">
          <header>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Documentation</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">
              Methods & interpretation
            </h1>
            <p className="mt-3 text-muted">
              How CausalSolar turns a forecasting accuracy gap into a causal claim about advanced
              weather information — and how to read the numbers on the results dashboard.
            </p>
          </header>

          <section id="question" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">1. Research question</h2>
            <blockquote className="border-l-4 border-accent bg-accent-soft/30 px-4 py-3 text-base">
              What is the causal effect of incorporating advanced weather information into renewable
              energy forecasting, and does this effect vary across weather regimes?
            </blockquote>
            <p className="text-muted">
              Operators often assume richer NWP inputs <em>must</em> improve forecasts. That is a
              predictive claim. The decision-relevant claim is causal: does providing advanced weather
              information <strong>cause</strong> lower forecast error, and under which meteorological
              conditions is the product worth buying?
            </p>
          </section>

          <section id="design" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">2. Causal design</h2>
            <dl className="space-y-3">
              <div>
                <dt className="font-medium">Treatment T</dt>
                <dd className="text-muted">
                  T=1: forecaster receives advanced features (GHI, DNI, cloud cover, clear-sky index).
                  T=0: basic meteorology / calendar / lag structure only.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Outcome Y</dt>
                <dd className="text-muted">
                  Absolute percentage forecast error at the hourly horizon. Negative treatment effects
                  mean advanced weather <em>reduces</em> error.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Covariates X</dt>
                <dd className="text-muted">
                  Historical production, calendar effects, weather regime, site indicators. These
                  confound assignment and outcomes in the semi-synthetic world.
                </dd>
              </div>
              <div>
                <dt className="font-medium">Estimands</dt>
                <dd className="text-muted">
                  ATE = E[Y(1) − Y(0)] and conditional effects τ(x), especially stratified by clear /
                  cloudy / variable / extreme regimes.
                </dd>
              </div>
            </dl>
            <p className="text-muted">
              Because operational A/B assignment of weather products is rare, we use a{" "}
              <strong>semi-synthetic design</strong>: real Open-Meteo meteorology and pvlib power,
              potential outcomes from basic vs advanced forecasters, and confounded treatment
              assignment with known ground-truth τ*. That lets us score estimator recovery — not only
              point estimates.
            </p>
          </section>

          <section id="pipeline" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">3. Pipeline</h2>
            <ol className="list-decimal space-y-2 pl-5 text-muted">
              <li>
                Fetch multi-site hourly weather and synthesize PV power (Seville, Munich, Phoenix;
                June 2022 – June 2023 in the committed run).
              </li>
              <li>
                Train forecasting baselines on basic and advanced feature sets: Random Forest,
                LightGBM, XGBoost, LSTM.
              </li>
              <li>
                Build the causal table: potential outcomes Y(0), Y(1), observed Y, treatment T,
                regime labels, true τ*.
              </li>
              <li>
                Estimate ATE / HTE with classical and causal-ML estimators; run robustness suite.
              </li>
              <li>
                Serve JSON artifacts to the React dashboard; Playground re-samples treatment under
                adjustable confounding without a full GPU retrain.
              </li>
            </ol>
          </section>

          <section id="estimators" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">4. Estimators</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="py-2 pr-4 font-medium">Family</th>
                    <th className="py-2 pr-4 font-medium">Methods</th>
                    <th className="py-2 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="text-muted">
                  <tr className="border-b border-border">
                    <td className="py-2 pr-4 font-medium text-text">Classical</td>
                    <td className="py-2 pr-4">Regression adjustment, IPW, doubly robust</td>
                    <td className="py-2">Semiparametric ATE under confounding</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="py-2 pr-4 font-medium text-text">Meta-learners</td>
                    <td className="py-2 pr-4">S-, T-, X-learner</td>
                    <td className="py-2">Flexible outcome / effect models</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-medium text-text">Causal ML</td>
                    <td className="py-2 pr-4">Causal Forest</td>
                    <td className="py-2">Heterogeneous τ(x) by regime</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-muted">
              In the bundled GPU run,{" "}
              <strong className="text-text">
                {best.method.replace(/_/g, " ")}
              </strong>{" "}
              recovered truth with the lowest absolute bias ({best.abs_bias.toFixed(3)} pp).
            </p>
          </section>

          <section id="validation" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">5. Validation suite</h2>
            <ul className="list-disc space-y-2 pl-5 text-muted">
              <li>
                <strong className="text-text">Overlap:</strong> propensity histograms for treated vs
                control; flag mass near 0/1.
              </li>
              <li>
                <strong className="text-text">Bootstrap CIs:</strong> resampling intervals for doubly
                robust and T-learner ATEs.
              </li>
              <li>
                <strong className="text-text">Placebo:</strong> shuffle T; estimate should collapse
                toward zero.
              </li>
              <li>
                <strong className="text-text">Sensitivity:</strong> Rosenberg-style γ tilt on
                propensity weights to probe unobserved confounding.
              </li>
              <li>
                <strong className="text-text">Temporal PEHE:</strong> train/test split in time vs
                known τ* on held-out hours.
              </li>
            </ul>
          </section>

          <section id="findings" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">6. Interpreted findings (bundled run)</h2>
            <div className="border-l-4 border-accent bg-white px-5 py-4 shadow-sm">
              <p className="font-medium">
                Advanced weather cuts absolute % error by ≈{" "}
                {Math.abs(FALLBACK_SUMMARY.true_ate).toFixed(1)} pp on average (true ATE{" "}
                {FALLBACK_SUMMARY.true_ate.toFixed(2)}%).
              </p>
              <ul className="mt-3 space-y-2 text-muted">
                <li>
                  Clear skies: small benefit (~{clear?.ate_true.toFixed(1)}%). Extreme / difficult
                  regimes: large benefit (~{extreme?.ate_true.toFixed(1)}%).
                </li>
                <li>
                  Predictive MAPE drops sharply with advanced features for tree ensembles — the
                  causal analysis asks whether that gap survives confounding.
                </li>
                <li>
                  Policy reading: do not buy high-resolution weather uniformly; target variable /
                  extreme regimes where τ is largest.
                </li>
                <li>
                  Sample: {FALLBACK_SUMMARY.data.n_causal.toLocaleString()} causal holdout hours,{" "}
                  {FALLBACK_SUMMARY.data.sites.map((s) => s.name).join("; ")},{" "}
                  {FALLBACK_SUMMARY.data.start} → {FALLBACK_SUMMARY.data.end}.
                </li>
              </ul>
            </div>
          </section>

          <section id="limits" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">7. Limitations & future work</h2>
            <ul className="list-disc space-y-2 pl-5 text-muted">
              <li>Semi-synthetic T is not an operational A/B trial of a commercial NWP product.</li>
              <li>Spatial resolution and forecast latency are abstracted.</li>
              <li>
                Future: plant-level SCADA + operational forecast products; policy learning for when
                to purchase high-resolution weather.
              </li>
            </ul>
          </section>

          <section id="api" className="scroll-mt-8 space-y-3">
            <h2 className="text-xl font-semibold">8. API & reproducibility</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="py-2 pr-4 font-medium">Endpoint</th>
                    <th className="py-2 font-medium">Purpose</th>
                  </tr>
                </thead>
                <tbody className="text-muted">
                  <tr className="border-b border-border">
                    <td className="py-2 pr-4 font-mono text-xs text-text">GET /results/*</td>
                    <td className="py-2">Committed ATE, HTE, forecasts, robustness JSON</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="py-2 pr-4 font-mono text-xs text-text">POST /experiment</td>
                    <td className="py-2">Playground: re-estimate under confounding / seed</td>
                  </tr>
                  <tr className="border-b border-border">
                    <td className="py-2 pr-4 font-mono text-xs text-text">POST /whatif</td>
                    <td className="py-2">Scenario τ under cloud / GHI / temp / hour</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 font-mono text-xs text-text">POST /train</td>
                    <td className="py-2">Full GPU pipeline (local only; disabled in cloud)</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="text-muted">
              Source:{" "}
              <a
                className="text-accent hover:underline"
                href="https://github.com/AvoCahDoe/causal-solar-energy"
                target="_blank"
                rel="noreferrer"
              >
                github.com/AvoCahDoe/causal-solar-energy
              </a>
              . Proposal sketch:{" "}
              <code className="rounded bg-white px-1.5 py-0.5 text-xs">research_proposal.md</code> in
              the repo.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
