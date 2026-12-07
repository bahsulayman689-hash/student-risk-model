export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Feature = { name: string; label: string; min: number; max: number; default: number; group: string };
export type Contribution = { feature: string; label: string; value: number; impact: number };
export type Prediction = { prediction_id: string; probability: number; prediction: number; risk_band: string; model_version: string; explanation: Contribution[] };
export type ModelInfo = { version: string; trained_at: string; rows: number; feedback_rows: number; metrics: Record<string, number>; importance: Record<string, number>; features: Feature[] };
export type Monitoring = {
  status: string; total_predictions: number; model_version: string; alerts: string[]; avg_probability?: number; positive_rate?: number;
  train_metrics: Record<string, number>; feedback: { labelled: number; accuracy: number | null };
  drift: { feature: string; label: string; psi: number }[]; daily: { date: string; count: number; avg_risk: number }[]; band_counts: Record<string, number>;
};

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API}${path}`, { cache: "no-store", ...init });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? `Request failed (${r.status})`);
  return r.json();
}
export const api = {
  model: () => req<ModelInfo>("/model"),
  predict: (body: Record<string, number>) => req<Prediction>("/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  feedback: (prediction_id: string, actual: number) => req<{ ok: boolean }>("/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prediction_id, actual }) }),
  monitoring: () => req<Monitoring>("/monitoring"),
  recent: () => req<{ prediction_id: string; timestamp: string; probability: number; risk_band: string; actual: string | number }[]>("/log/recent?n=8"),
  retrain: (key?: string) => req<{ version: string; rows: number; feedback_rows: number; metrics: Record<string, number> }>("/retrain", { method: "POST", headers: key ? { "X-Admin-Key": key } : {} }),
  batch: (file: File) => { const f = new FormData(); f.append("file", file); return req<{ rows: number; summary: Record<string, number>; top: { student_id?: string; prediction_id: string; probability: number; risk_band: string }[] }>("/predict/batch", { method: "POST", body: f }); },
};
