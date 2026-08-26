"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  api,
  isLocalHost,
  type Forecasting,
  type Health,
  type Hte,
  type PredictionsSample,
  type Robustness,
  type Summary,
  type TrainStatus,
  type ExperimentResult,
  type WhatIfResult,
} from "@/lib/api";
import { prettyMethod, regimeColor } from "@/lib/chart-utils";
import {
  FALLBACK_FORECASTING,
  FALLBACK_HTE,
  FALLBACK_PREDICTIONS,
  FALLBACK_ROBUSTNESS,
  FALLBACK_SUMMARY,
  interpretHte,
  interpretOverview,
  interpretRobustness,
} from "@/data/fallback";
import { SiteHeader } from "@/components/SiteHeader";
import { Takeaway } from "@/components/Takeaway";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "playground", label: "Playground" },
  { id: "whatif", label: "What-if" },
  { id: "forecasts", label: "Forecasts" },
  { id: "causal", label: "Causal effect" },
  { id: "weather", label: "By weather" },
  { id: "series", label: "Error series" },
  { id: "robust", label: "Robustness" },
  { id: "train", label: "Train" },
] as const;

const ESTIMATORS = [
  "regression_adjustment",
  "ipw",
  "doubly_robust",
  "t_learner",
  "x_learner",
  "causal_forest",
] as const;

type TabId = (typeof TABS)[number]["id"];

const REGIMES = ["clear", "cloudy", "variable", "extreme"] as const;

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-text">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function ChartTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-white px-3 py-2 text-sm shadow-md">
      {label && <p className="mb-1 font-medium text-text">{label}</p>}
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: <strong>{typeof p.value === "number" ? p.value.toFixed(2) : p.value}</strong>
        </p>
      ))}
    </div>
  );
}

export function Dashboard() {
  const [tab, setTab] = useState<TabId>("overview");
  const [health, setHealth] = useState<Health | null>(null);
  const [summary, setSummary] = useState<Summary | null>(FALLBACK_SUMMARY);
  const [forecasting, setForecasting] = useState<Forecasting | null>(FALLBACK_FORECASTING);
  const [hte, setHte] = useState<Hte | null>(FALLBACK_HTE);
  const [robustness, setRobustness] = useState<Robustness | null>(FALLBACK_ROBUSTNESS);
  const [predictions, setPredictions] = useState<PredictionsSample | null>(FALLBACK_PREDICTIONS);
  const [usingFallback, setUsingFallback] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedRegime, setSelectedRegime] = useState<string | "all">("all");
  const [forecastMetric, setForecastMetric] = useState<"mae" | "rmse" | "mape_pct">("mae");
  const [showBasic, setShowBasic] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [seriesView, setSeriesView] = useState<"errors" | "tau">("errors");

  const [trainStatus, setTrainStatus] = useState<TrainStatus | null>(null);
  const [training, setTraining] = useState(false);

  const [confounding, setConfounding] = useState(1.0);
  const [expSeed, setExpSeed] = useState(42);
  const [expEstimator, setExpEstimator] = useState<string>("doubly_robust");
  const [expRegime, setExpRegime] = useState<string>("all");
  const [expLoading, setExpLoading] = useState(false);
  const [expResult, setExpResult] = useState<ExperimentResult | null>(null);
  const [expError, setExpError] = useState<string | null>(null);

  const [wiCloud, setWiCloud] = useState(55);
  const [wiGhi, setWiGhi] = useState(450);
  const [wiTemp, setWiTemp] = useState(22);
  const [wiHour, setWiHour] = useState(12);
  const [wiLoading, setWiLoading] = useState(false);
  const [wiResult, setWiResult] = useState<WhatIfResult | null>(null);

  const refresh = useCallback(async () => {
    try {
      const h = await api.health();
      setHealth(h);
      setLoadError(null);
      if (!h.has_results) {
        // Keep bundled GPU results visible; interactive tabs still need API.
        setUsingFallback(true);
        return;
      }
      const [s, f, ht, r, p] = await Promise.all([
        api.summary(),
        api.forecasting(),
        api.hte(),
        api.robustness(),
        api.predictions(),
      ]);
      setSummary(s);
      setForecasting(f);
      setHte(ht);
      setRobustness(r);
      setPredictions(p);
      setUsingFallback(false);
    } catch (e) {
      setUsingFallback(true);
      setLoadError(e instanceof Error ? e.message : "API unreachable");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!training) return;
    const id = setInterval(async () => {
      const s = await api.trainStatus();
      setTrainStatus(s);
      if (s.status === "completed") {
        setTraining(false);
        void refresh();
      }
      if (s.status === "failed") setTraining(false);
    }, 2000);
    return () => clearInterval(id);
  }, [training, refresh]);

  const hteChart = useMemo(() => {
    return REGIMES.map((regime) => {
      const est = hte?.causal_forest.find((r) => r.regime === regime);
      const truth = hte?.ground_truth.find((r) => r.regime === regime);
      return {
        regime,
        estimated: Number((est?.ate_est ?? 0).toFixed(2)),
        truth: Number((truth?.ate_true ?? 0).toFixed(2)),
        n: est?.n ?? 0,
        dimmed: selectedRegime !== "all" && selectedRegime !== regime,
      };
    });
  }, [hte, selectedRegime]);

  const forecastChart = useMemo(() => {
    if (!forecasting) return [];
    const models = new Set([
      ...forecasting.basic.map((m) => m.model),
      ...forecasting.advanced.map((m) => m.model),
    ]);
    return [...models].map((model) => {
      const b = forecasting.basic.find((m) => m.model === model);
      const a = forecasting.advanced.find((m) => m.model === model);
      return {
        model: model.replace(/_/g, " "),
        basic: b ? Number(b[forecastMetric].toFixed(3)) : null,
        advanced: a ? Number(a[forecastMetric].toFixed(3)) : null,
      };
    });
  }, [forecasting, forecastMetric]);

  const seriesData = useMemo(() => {
    if (!predictions) return [];
    return predictions.timestamps.map((t, i) => ({
      t: new Date(t).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit" }),
      y0: predictions.y0[i],
      y1: predictions.y1[i],
      Y: predictions.Y[i],
      tau: predictions.tau_true[i],
      regime: predictions.regime[i],
      T: predictions.T[i],
      hidden:
        selectedRegime !== "all" && predictions.regime[i] !== selectedRegime,
    })).filter((row) => !row.hidden);
  }, [predictions, selectedRegime]);

  const overviewStory = useMemo(
    () => (summary && hte && forecasting ? interpretOverview(summary, hte, forecasting) : null),
    [summary, hte, forecasting],
  );
  const hteStory = useMemo(() => (hte ? interpretHte(hte) : null), [hte]);
  const robustStory = useMemo(
    () => (robustness ? interpretRobustness(robustness) : null),
    [robustness],
  );

  const modeLabel = !health
    ? usingFallback
      ? "Bundled results"
      : "Connecting…"
    : health.deploy_mode === "cloud"
      ? "Cloud demo"
      : "Local mode";
  const healthLabel = !health ? (usingFallback ? "Offline OK" : "…") : health.cuda ? "GPU on" : "CPU";

  const propensityChart = useMemo(() => {
    const hist = robustness?.overlap.histogram;
    if (!hist) return [];
    return hist.bins.slice(0, -1).map((b, i) => ({
      bin: `${(b * 100).toFixed(0)}%`,
      treated: hist.treated[i] ?? 0,
      control: hist.control[i] ?? 0,
    }));
  }, [robustness]);

  async function startTrain() {
    if (health?.train_enabled === false) return;
    setTraining(true);
    setTrainStatus(null);
    try {
      await api.train({ lstm_epochs: 8, seed: 42 });
      setTrainStatus(await api.trainStatus());
    } catch (e) {
      setTraining(false);
      setExpError(e instanceof Error ? e.message : "Train failed");
    }
  }

  async function runExperiment() {
    setExpLoading(true);
    setExpError(null);
    try {
      const result = await api.experiment({
        confounding,
        seed: expSeed,
        estimator: expEstimator,
        regime: expRegime === "all" ? null : expRegime,
      });
      setExpResult(result);
    } catch (e) {
      setExpError(e instanceof Error ? e.message : "Experiment failed");
    } finally {
      setExpLoading(false);
    }
  }

  async function runWhatIf() {
    setWiLoading(true);
    try {
      setWiResult(await api.whatif({ cloud_cover: wiCloud, ghi: wiGhi, temp: wiTemp, hour: wiHour }));
    } finally {
      setWiLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-bg">
      <SiteHeader healthLabel={healthLabel} modeLabel={modeLabel} />

      {loadError && (
        <div className="bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Live API unreachable — showing bundled GPU results.{" "}
          {isLocalHost()
            ? "Start the backend for Playground / What-if: uvicorn on port 8001."
            : "Playground may wake the cloud API (~30s)."}{" "}
          ({loadError.slice(0, 80)})
          <button
            type="button"
            onClick={() => void refresh()}
            className="ml-2 rounded border border-amber-300 px-2 py-0.5 text-xs font-medium hover:bg-amber-100"
          >
            Retry API
          </button>
        </div>
      )}

      {usingFallback && !loadError && (
        <div className="bg-emerald-50 px-4 py-2 text-sm text-emerald-900">
          Showing committed GPU run results (ATE ≈ −10.3%). Interactive Playground needs the API.
        </div>
      )}

      <nav className="sticky top-0 z-10 border-b border-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === t.id ? "tab-active" : "tab-inactive"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {/* Regime filter — shared across weather + series tabs */}
        {(tab === "weather" || tab === "series" || tab === "overview") && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">Weather filter:</span>
            <button
              type="button"
              onClick={() => setSelectedRegime("all")}
              className={`rounded-full border px-3 py-1 text-sm capitalize ${
                selectedRegime === "all" ? "pill-active" : "pill-inactive"
              }`}
            >
              All
            </button>
            {REGIMES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRegime(r)}
                className={`rounded-full border px-3 py-1 text-sm capitalize ${
                  selectedRegime === r ? "pill-active" : "pill-inactive"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        )}

        {tab === "overview" && (
          <>
            {overviewStory && (
              <Takeaway
                title="Key finding"
                headline={overviewStory.headline}
                bullets={overviewStory.bullets}
                footer="Negatives mean lower forecast error — advanced weather helps, especially when skies are difficult."
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="True ATE"
                value={summary ? `${summary.true_ate.toFixed(1)}%` : "—"}
                sub="Negative = advanced weather helps"
              />
              <Stat
                label="Treatment rate"
                value={summary ? `${(summary.data.treatment_rate * 100).toFixed(0)}%` : "—"}
                sub="Share with advanced features"
              />
              <Stat
                label="Sample size"
                value={summary ? summary.data.n_causal.toLocaleString() : "—"}
                sub="Holdout timestamps"
              />
              <Stat
                label="Best forecaster"
                value={forecasting?.selected.advanced ?? "—"}
                sub="Advanced feature set"
              />
            </div>

            <div className="card p-5">
              <h2 className="font-semibold text-text">Effect by weather (click bars to filter)</h2>
              <p className="mt-1 text-sm text-muted">Causal Forest vs ground truth — hover for values</p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hteChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="regime" tick={{ fontSize: 12 }} />
                    <YAxis unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip content={<ChartTip />} />
                    <Legend />
                    <Bar
                      dataKey="estimated"
                      name="Estimated"
                      radius={[4, 4, 0, 0]}
                      onClick={(row) => {
                        const regime = (row as { regime?: string }).regime;
                        if (regime) {
                          setSelectedRegime(selectedRegime === regime ? "all" : regime);
                          setTab("weather");
                        }
                      }}
                    >
                      {hteChart.map((row) => (
                        <Cell
                          key={row.regime}
                          fill={row.dimmed ? "#93c5fd" : "#2563eb"}
                          cursor="pointer"
                        />
                      ))}
                    </Bar>
                    <Bar dataKey="truth" name="Ground truth" radius={[4, 4, 0, 0]}>
                      {hteChart.map((row) => (
                        <Cell
                          key={row.regime}
                          fill={row.dimmed ? "#cbd5e1" : "#64748b"}
                          cursor="pointer"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5 text-sm text-muted">
              <strong className="text-text">Setup:</strong> T=1 uses GHI/DNI/cloud features; T=0 uses basic
              weather only. Y = forecast error (%). Semi-synthetic design with known ground truth for validation.{" "}
              <a href="/documentation" className="font-medium text-accent hover:underline">
                Full methods →
              </a>
            </div>
          </>
        )}

        {tab === "playground" && (
          <div className="card p-5">
            <h2 className="font-semibold text-text">Run your own causal experiment</h2>
            <p className="mt-1 text-sm text-muted">
              Resample treatment with different confounding strength — no GPU retrain needed (~1–5s).
            </p>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <label className="block text-sm">
                Confounding strength: <strong>{confounding.toFixed(1)}</strong>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.1}
                  value={confounding}
                  onChange={(e) => setConfounding(Number(e.target.value))}
                  className="mt-2 w-full accent-accent"
                />
              </label>
              <label className="block text-sm">
                Random seed
                <input
                  type="number"
                  value={expSeed}
                  onChange={(e) => setExpSeed(Number(e.target.value))}
                  className="mt-2 w-full rounded-lg border border-border px-3 py-2"
                />
              </label>
              <label className="block text-sm">
                Estimator
                <select
                  value={expEstimator}
                  onChange={(e) => setExpEstimator(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border px-3 py-2"
                >
                  {ESTIMATORS.map((e) => (
                    <option key={e} value={e}>
                      {prettyMethod(e)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Regime filter
                <select
                  value={expRegime}
                  onChange={(e) => setExpRegime(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border px-3 py-2"
                >
                  <option value="all">All regimes</option>
                  {REGIMES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              disabled={expLoading}
              onClick={() => void runExperiment()}
              className="mt-6 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {expLoading ? "Running…" : "Run experiment"}
            </button>
            {expError && <p className="mt-3 text-sm text-red-600">{expError.slice(0, 200)}</p>}
            {expResult && (
              <>
                <div className="mt-6 grid gap-4 sm:grid-cols-4">
                  <Stat label="Your ATE" value={`${expResult.ate.toFixed(2)}%`} />
                  <Stat label="Ground truth" value={`${expResult.ate_true.toFixed(2)}%`} />
                  <Stat label="Bias" value={`${expResult.abs_bias.toFixed(2)}%`} />
                  <Stat label="Runtime" value={`${expResult.runtime_ms} ms`} sub={`n=${expResult.n}`} />
                </div>
                <div className="mt-6 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={expResult.hte.map((r) => ({
                        regime: r.regime,
                        estimated: Number(r.ate_est.toFixed(2)),
                        truth: Number(r.ate_true.toFixed(2)),
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="regime" />
                      <YAxis unit="%" />
                      <Tooltip content={<ChartTip />} />
                      <Legend />
                      <Bar dataKey="estimated" name="Your estimate" fill="#2563eb" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="truth" name="Ground truth" fill="#64748b" radius={[4, 4, 0, 0]} />
                      <ReferenceLine y={expResult.ate_true} stroke="#059669" strokeDasharray="4 4" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        )}

        {tab === "whatif" && (
          <div className="card p-5">
            <h2 className="font-semibold">What-if weather scenario</h2>
            <p className="mt-1 text-sm text-muted">
              Enter weather conditions → estimated treatment effect of advanced weather features.
            </p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <label className="text-sm">
                Cloud cover (%): {wiCloud}
                <input type="range" min={0} max={100} value={wiCloud} onChange={(e) => setWiCloud(Number(e.target.value))} className="mt-2 w-full accent-accent" />
              </label>
              <label className="text-sm">
                GHI (W/m²): {wiGhi}
                <input type="range" min={0} max={1000} value={wiGhi} onChange={(e) => setWiGhi(Number(e.target.value))} className="mt-2 w-full accent-accent" />
              </label>
              <label className="text-sm">
                Temperature (°C): {wiTemp}
                <input type="range" min={-5} max={40} value={wiTemp} onChange={(e) => setWiTemp(Number(e.target.value))} className="mt-2 w-full accent-accent" />
              </label>
              <label className="text-sm">
                Hour: {wiHour}
                <input type="range" min={0} max={23} value={wiHour} onChange={(e) => setWiHour(Number(e.target.value))} className="mt-2 w-full accent-accent" />
              </label>
            </div>
            <button
              type="button"
              disabled={wiLoading}
              onClick={() => void runWhatIf()}
              className="mt-6 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {wiLoading ? "Calculating…" : "Estimate effect"}
            </button>
            {wiResult && (
              <div className="mt-6 rounded-lg border border-border bg-accent-soft/30 p-5">
                <p className="text-xs uppercase text-muted">Predicted regime: {wiResult.regime}</p>
                <p className="mt-2 text-3xl font-bold text-accent">{wiResult.tau_est}%</p>
                <p className="mt-2 text-sm text-text">{wiResult.interpretation}</p>
                <p className="mt-2 text-xs text-muted">Regime average: {wiResult.tau_regime_mean}%</p>
              </div>
            )}
          </div>
        )}

        {tab === "forecasts" && (
          <div className="space-y-4">
            <Takeaway
              title="Predictive value"
              headline="Advanced weather features cut MAPE roughly in half for tree ensembles — but that is not yet a causal claim."
              bullets={[
                "LightGBM / XGBoost / RF all improve sharply with GHI, DNI, and cloud inputs.",
                "LSTM lags in this short-horizon setup; ensembles dominate the selected pair.",
                "Causal tabs answer whether the improvement is attributable to the weather product under confounding.",
              ]}
            />
          <div className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-semibold text-text">Model comparison</h2>
              {(["mae", "rmse", "mape_pct"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setForecastMetric(m)}
                  className={`rounded-lg border px-3 py-1 text-sm uppercase ${
                    forecastMetric === m ? "pill-active" : "pill-inactive"
                  }`}
                >
                  {m === "mape_pct" ? "MAPE" : m.toUpperCase()}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-2 text-sm">
                <input type="checkbox" checked={showBasic} onChange={(e) => setShowBasic(e.target.checked)} />
                Basic
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={showAdvanced} onChange={(e) => setShowAdvanced(e.target.checked)} />
                Advanced
              </label>
            </div>
            <div className="mt-4 h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={forecastChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="model" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip content={<ChartTip />} />
                  <Legend />
                  {showBasic && (
                    <Bar dataKey="basic" name="Basic features" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  )}
                  {showAdvanced && (
                    <Bar dataKey="advanced" name="Advanced weather" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          </div>
        )}

        {tab === "causal" && (
          <div className="space-y-4">
            <Takeaway
              title="Causal ATE"
              headline={`Ground-truth ATE ≈ ${summary?.true_ate.toFixed(2) ?? "—"}%: advanced weather causes lower absolute % error on average.`}
              bullets={[
                "Doubly robust and T-learner recover truth with sub-0.2 pp bias in this run.",
                "IPW and S-learner are more sensitive to propensity / model misspecification.",
                "Green dashed line marks known τ* from the semi-synthetic design — the gold standard for method checks.",
              ]}
            />
          <div className="card p-5">
            <h2 className="font-semibold text-text">Average treatment effect by method</h2>
            <p className="text-sm text-muted">
              Ground truth: {summary?.true_ate.toFixed(2)}% — hover bars for estimate & bias
            </p>
            <div className="mt-4 h-96">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={summary?.ate_table.map((r) => ({
                    method: prettyMethod(r.method),
                    ate: Number(r.ate.toFixed(3)),
                    bias: Number(r.abs_bias.toFixed(3)),
                  }))}
                  margin={{ left: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" unit="%" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="method" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.[0]) return null;
                      const d = payload[0].payload as { method: string; ate: number; bias: number };
                      return (
                        <div className="rounded-lg border bg-white p-3 text-sm shadow-md">
                          <p className="font-medium">{d.method}</p>
                          <p>ATE: {d.ate}%</p>
                          <p>Bias vs truth: {d.bias}%</p>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine x={summary?.true_ate ?? 0} stroke="#059669" strokeDasharray="4 4" label="Truth" />
                  <Bar dataKey="ate" name="ATE" fill="#2563eb" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          </div>
        )}

        {tab === "weather" && (
          <>
            {hteStory && (
              <Takeaway
                title="When weather products pay off"
                headline={hteStory.headline}
                bullets={hteStory.bullets}
                footer={hteStory.takeaway}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {hteChart.map((row) => (
                <button
                  key={row.regime}
                  type="button"
                  onClick={() => setSelectedRegime(selectedRegime === row.regime ? "all" : row.regime)}
                  className={`card p-4 text-left transition hover:border-accent ${
                    selectedRegime === row.regime ? "ring-2 ring-accent" : ""
                  }`}
                >
                  <p className="text-xs uppercase text-muted">{row.regime}</p>
                  <p className="mt-2 text-3xl font-bold" style={{ color: regimeColor(row.regime) }}>
                    {row.estimated}%
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    truth {row.truth}% · n={row.n}
                  </p>
                </button>
              ))}
            </div>
            <div className="card p-5">
              <h2 className="font-semibold">Heterogeneous treatment effects</h2>
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hteChart.filter((r) => selectedRegime === "all" || r.regime === selectedRegime)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="regime" />
                    <YAxis unit="%" />
                    <Tooltip content={<ChartTip />} />
                    <Legend />
                    <Bar dataKey="estimated" name="Estimated τ" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="truth" name="True τ" fill="#64748b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {tab === "series" && (
          <div className="card p-5">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSeriesView("errors")}
                className={`rounded-lg border px-3 py-1 text-sm ${seriesView === "errors" ? "pill-active" : "pill-inactive"}`}
              >
                Y(0) vs Y(1)
              </button>
              <button
                type="button"
                onClick={() => setSeriesView("tau")}
                className={`rounded-lg border px-3 py-1 text-sm ${seriesView === "tau" ? "pill-active" : "pill-inactive"}`}
              >
                True τ over time
              </button>
            </div>
            <p className="mt-2 text-sm text-muted">
              Drag the brush below to zoom. Filter by weather regime above.
            </p>
            <div className="mt-4 h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={seriesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="t" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip content={<ChartTip />} />
                  <Legend />
                  {seriesView === "errors" ? (
                    <>
                      <Line type="monotone" dataKey="y0" name="Y(0) basic" stroke="#94a3b8" dot={false} strokeWidth={2} />
                      <Line type="monotone" dataKey="y1" name="Y(1) advanced" stroke="#2563eb" dot={false} strokeWidth={2} />
                      <Line type="monotone" dataKey="Y" name="Observed Y" stroke="#f59e0b" dot={false} strokeWidth={1.5} strokeDasharray="4 4" />
                    </>
                  ) : (
                    <Line type="monotone" dataKey="tau" name="τ true" stroke="#059669" dot={false} strokeWidth={2} />
                  )}
                  <Brush dataKey="t" height={24} stroke="#2563eb" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === "robust" && robustness && (
          <div className="space-y-4">
            {robustStory && (
              <Takeaway
                title="Can we trust the ATE?"
                headline={robustStory.headline}
                bullets={robustStory.bullets}
              />
            )}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h2 className="font-semibold">Propensity overlap</h2>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={propensityChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="bin" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip content={<ChartTip />} />
                    <Legend />
                    <Bar dataKey="treated" stackId="a" fill="#2563eb" name="Treated" />
                    <Bar dataKey="control" stackId="a" fill="#cbd5e1" name="Control" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="card p-5">
              <h2 className="font-semibold">Sensitivity & validation</h2>
              <ul className="mt-4 space-y-3 text-sm">
                <li className="flex justify-between border-b border-border pb-2">
                  <span>Placebo (shuffled T)</span>
                  <span className={robustness.placebo.passes ? "text-green-600" : "text-red-600"}>
                    {robustness.placebo.placebo_ate.toFixed(2)}%
                  </span>
                </li>
                <li className="flex justify-between border-b border-border pb-2">
                  <span>Bootstrap DR CI</span>
                  <span className="font-mono text-xs">
                    [{robustness.bootstrap.doubly_robust.ci_low.toFixed(1)}, {robustness.bootstrap.doubly_robust.ci_high.toFixed(1)}]
                  </span>
                </li>
                <li className="flex justify-between border-b border-border pb-2">
                  <span>Temporal PEHE</span>
                  <span>{robustness.temporal.pehe?.toFixed(3) ?? "—"}</span>
                </li>
              </ul>
              <div className="mt-4 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={robustness.sensitivity.map((s) => ({ gamma: `γ=${s.gamma}`, ate: Number(s.ipw_ate.toFixed(2)) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="gamma" tick={{ fontSize: 11 }} />
                    <YAxis unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip content={<ChartTip />} />
                    <Line type="monotone" dataKey="ate" stroke="#d97706" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
          </div>
        )}

        {tab === "train" && (
          <div className="card p-5">
            <h2 className="font-semibold">Retrain pipeline</h2>
            {health?.train_enabled === false ? (
              <p className="mt-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
                Full GPU training is disabled on the hosted demo. Use the <strong>Playground</strong> tab to
                run experiments, or clone the repo locally for full training.
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-muted">
                  Fetches weather, trains forecasters + causal models on GPU (~2–3 min).
                </p>
                <button
                  type="button"
                  disabled={training}
                  onClick={() => void startTrain()}
                  className="mt-4 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  {training ? "Training…" : "Start training"}
                </button>
                {trainStatus && (
                  <>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-gray-200">
                      <div
                        className="h-full bg-accent transition-all"
                        style={{ width: `${trainStatus.progress}%` }}
                      />
                    </div>
                    <p className="mt-2 text-sm text-muted">
                      {trainStatus.progress}% — {trainStatus.message}
                    </p>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
