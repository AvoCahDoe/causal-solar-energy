"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type Health, type TrainStatus } from "@/lib/api";

export function TrainPanel({
  health,
  onComplete,
}: {
  health: Health | null;
  onComplete: () => void;
}) {
  const [status, setStatus] = useState<TrainStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const s = await api.trainStatus();
      setStatus(s);
      if (s.status === "completed") {
        setBusy(false);
        onComplete();
      }
      if (s.status === "failed") {
        setBusy(false);
        setError(s.error || s.message);
      }
      return s;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Status fetch failed");
      return null;
    }
  }, [onComplete]);

  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => {
      void poll();
    }, 2000);
    return () => clearInterval(id);
  }, [busy, poll]);

  async function startTrain() {
    setError(null);
    setBusy(true);
    try {
      await api.train({ lstm_epochs: 8, seed: 42 });
      await poll();
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : "Train failed to start");
    }
  }

  return (
    <section id="train" className="section-pad border-t border-white/5 py-24">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber">Live stack</p>
      <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold md:text-5xl">
        Retrain on GPU
      </h2>
      <p className="mt-4 max-w-2xl text-mist">
        Kick off the full pipeline: Open-Meteo fetch, forecasting baselines, causal estimators,
        and robustness suite. Results stream into the sections above when complete.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-mist">
        <span>
          API:{" "}
          <span className="text-paper">{health?.status === "ok" ? "connected" : "offline"}</span>
        </span>
        <span>
          CUDA:{" "}
          <span className="text-paper">
            {health?.cuda ? health.gpu_name || "available" : "CPU only"}
          </span>
        </span>
        <span>
          Last train:{" "}
          <span className="font-mono text-paper">
            {health?.last_trained_at ? new Date(health.last_trained_at).toLocaleString() : "—"}
          </span>
        </span>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void startTrain()}
          className="bg-amber px-6 py-3 font-medium text-ink disabled:opacity-50"
        >
          {busy ? "Training…" : "Start training"}
        </button>
        {status && (
          <span className="font-mono text-sm text-mist">
            {status.status} · {status.progress}% · {status.message}
          </span>
        )}
      </div>

      {busy && (
        <div className="mt-6 h-1 w-full max-w-xl bg-white/10">
          <div
            className="h-full bg-amber transition-all duration-500"
            style={{ width: `${status?.progress ?? 5}%` }}
          />
        </div>
      )}

      {error && <pre className="mt-6 max-w-3xl overflow-auto text-xs text-[var(--danger)]">{error}</pre>}

      {status?.logs?.length ? (
        <pre className="mt-8 max-h-48 max-w-3xl overflow-auto border border-white/10 bg-ink/50 p-4 font-mono text-[11px] text-mist">
          {status.logs.slice(-12).join("\n")}
        </pre>
      ) : null}
    </section>
  );
}
