/** Client-side API helpers. */

const LOCAL_API = "http://127.0.0.1:8001";
const CLOUD_API = "https://causal-solar-api.onrender.com";

function isLocalHost(): boolean {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
}

function getApiBase(): string {
  // Browser: always same-origin proxy (Next/Vercel rewrites → local or Render).
  if (typeof window !== "undefined") return "";

  const fromEnv = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  return fromEnv || process.env.API_URL || LOCAL_API;
}

function buildUrl(path: string): string {
  const base = getApiBase();
  return base ? `${base}${path}` : `/api/backend${path}`;
}

async function fetchWithRetry(path: string, init?: RequestInit, attempts = 3): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(buildUrl(path), { cache: "no-store", ...init });
      return res;
    } catch (e) {
      lastError = e;
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Failed to fetch");
}

async function get<T>(path: string): Promise<T> {
  const res = await fetchWithRetry(path);
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(detail || res.statusText);
  }
  return res.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetchWithRetry(path, {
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

export { isLocalHost, CLOUD_API };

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
