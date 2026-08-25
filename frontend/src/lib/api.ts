/** Client-side API helpers. Prefer NEXT_PUBLIC_API_URL, else same-origin /api proxy. */

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  (typeof window === "undefined" ? process.env.API_URL || "http://127.0.0.1:8001" : "");

async function get<T>(path: string): Promise<T> {
  const url = API_BASE ? `${API_BASE}${path}` : `/api/backend${path}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || res.statusText);
  }
  return res.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const url = API_BASE ? `${API_BASE}${path}` : `/api/backend${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || res.statusText);
  }
  return res.json() as Promise<T>;
}

export type Health = {
  status: string;
  cuda: boolean;
  gpu_name: string | null;
  has_results: boolean;
  last_trained_at: string | null;
  train_status: string | null;
  deploy_mode?: string;
  train_enabled?: boolean;
};

export type ExperimentResult = {
  ate: number;
  ate_true: number;
  abs_bias: number;
  estimator: string;
  confounding: number;
  seed: number;
  regime_filter: string;
  n: number;
  treatment_rate: number;
  hte: { regime: string; n: number; ate_est: number; ate_true: number; pehe: number }[];
  runtime_ms: number;
};

export type WhatIfResult = {
  regime: string;
  tau_est: number;
  tau_regime_mean: number;
  cloud_cover: number;
  ghi: number;
  temp: number;
  hour: number;
  interpretation: string;
};

export type Summary = {
  trained_at: string;
  cuda: boolean;
  gpu_name: string | null;
  data: {
    start: string;
    end: string;
    sites: { id: string; name: string }[];
    n_rows: number;
    n_causal: number;
    treatment_rate: number;
  };
  true_ate: number;
  ate_table: { method: string; ate: number; ate_true: number; abs_bias: number }[];
  research_question: string;
};

export type Forecasting = {
  basic: { model: string; feature_set: string; mae: number; rmse: number; mape_pct: number }[];
  advanced: { model: string; feature_set: string; mae: number; rmse: number; mape_pct: number }[];
  selected: { basic: string; advanced: string };
};

export type Hte = {
  causal_forest: { regime: string; n: number; ate_est: number; ate_true: number; pehe: number }[];
  ground_truth: { regime: string; n: number; ate_est: number; ate_true: number; pehe: number }[];
  regimes: { counts: Record<string, number>; shares: Record<string, number>; n: number };
};

export type Robustness = {
  overlap: {
    propensity_mean: number;
    pct_outside_05_95: number;
    histogram: { bins: number[]; treated: number[]; control: number[] };
  };
  bootstrap: {
    doubly_robust: { mean: number; ci_low: number; ci_high: number };
    t_learner: { mean: number; ci_low: number; ci_high: number };
  };
  placebo: { placebo_ate: number; passes: boolean };
  sensitivity: { gamma: number; ipw_ate: number }[];
  temporal: { ate_est: number; ate_true: number; pehe: number; n_train: number; n_test: number };
  true_ate: number;
};

export type Dag = {
  nodes: { id: string; label: string }[];
  edges: { from: string; to: string }[];
};

export type TrainStatus = {
  status: string;
  progress: number;
  message: string;
  logs: string[];
  started_at: string | null;
  finished_at: string | null;
  error: string | null;
};

export type PredictionsSample = {
  timestamps: string[];
  power: number[];
  y0: number[];
  y1: number[];
  Y: number[];
  T: number[];
  regime: string[];
  tau_true: number[];
};

export const api = {
  health: () => get<Health>("/health"),
  summary: () => get<Summary>("/results/summary"),
  hte: () => get<Hte>("/results/hte"),
  forecasting: () => get<Forecasting>("/results/forecasting"),
  robustness: () => get<Robustness>("/results/robustness"),
  dag: () => get<Dag>("/results/dag"),
  predictions: () => get<PredictionsSample>("/predictions/sample"),
  train: (body: Record<string, unknown> = {}) => post<{ ok: boolean; message: string }>("/train", body),
  trainStatus: () => get<TrainStatus>("/train/status"),
  experiment: (body: {
    confounding: number;
    seed: number;
    estimator: string;
    regime?: string | null;
  }) => post<ExperimentResult>("/experiment", body),
  whatif: (body: { cloud_cover: number; ghi: number; temp: number; hour: number }) =>
    post<WhatIfResult>("/whatif", body),
};
