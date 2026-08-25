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

export function prettyMethod(method: string) {
  return method.replace(/_/g, " ");
}

export function regimeColor(regime: string, active = true) {
  const colors: Record<string, string> = {
    clear: active ? "#22c55e" : "#bbf7d0",
    cloudy: active ? "#64748b" : "#e2e8f0",
    variable: active ? "#f59e0b" : "#fde68a",
    extreme: active ? "#ef4444" : "#fecaca",
  };
  return colors[regime] ?? "#2563eb";
}
