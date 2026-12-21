export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Feature = { name: string; label: string; min: number; max: number; default: number; group: string };
export type Contribution = { feature: string; label: string; value: number; impact: number };
export type Prediction = { prediction_id: string; probability: number; prediction: number; risk_band: string; model_version: string; explanation: Contribution[] };
export type Action = { feature: string; label: string; text: string; from: number; to: number; new_probability: number; reduction: number };
export type Recommendation = { base: number; actions: Action[]; combined: { features: string[]; new_probability: number; reduction: number } | null };
export type ModelInfo = { version: string; trained_at: string; rows: number; feedback_rows: number; metrics: Record<string, number>; importance: Record<string, number>; features: Feature[] };
export type Monitoring = {
  status: string; total_predictions: number; model_version: string; alerts: string[]; avg_probability?: number; positive_rate?: number;
  train_metrics: Record<string, number>; feedback: { labelled: number; accuracy: number | null };
  drift: { feature: string; label: string; psi: number }[]; daily: { date: string; count: number; avg_risk: number }[]; band_counts: Record<string, number>;
};

export type Role = "student" | "teacher" | "counselor" | "admin";
export type User = { id: number; name: string; email: string; staff_id: string; student_id: string | null; role: Role; active: boolean; can_see_wellbeing: boolean; created_at: string };
export type StudentRecord = { student_id: string; probability: number; risk_band: string; model_version: string };
export type StudentProfile = { student_phone: string; guardian_name: string; guardian_email: string; guardian_phone: string };
export type StudentReport = StudentProfile & {
  id: number; student_name: string; student_id: string; student_email: string; note: string;
  sender_name: string; sender_email: string; created_at: string;
};
export type StudentReportNotification = { id: number; created_at: string };
export type StudentReportInput = Omit<StudentReport, "id" | "sender_name" | "sender_email" | "created_at">;
const KEY = "sentinel_token";
export const getToken = () => (typeof window === "undefined" ? null : sessionStorage.getItem(KEY));
export const setToken = (t: string | null) => (t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY));

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = { ...(init.headers as Record<string, string> | undefined), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const r = await fetch(`${API}${path}`, { cache: "no-store", ...init, headers });
  if (r.status === 401 && token) window.dispatchEvent(new Event("sentinel-logout"));
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail ?? `Request failed (${r.status})`);
  return r.json();
}
export const api = {
  login: (identifier: string, password: string) => req<{ token: string; user: User }>("/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier, password }) }),
  me: () => req<User>("/auth/me"),
  changePassword: (current_password: string, new_password: string) => req<{ ok: boolean }>("/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ current_password, new_password }) }),
  users: () => req<User[]>("/admin/users"),
  createUser: (u: { name: string; email: string; staff_id: string; student_id?: string; role: Role; password: string }) => req<User>("/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(u) }),
  setActive: (id: number, on: boolean) => req<{ ok: boolean }>(`/admin/users/${id}/active/${on ? 1 : 0}`, { method: "POST" }),
  audit: () => req<{ ts: string; actor: string; action: string; detail: string }[]>("/admin/audit?n=60"),
  model: () => req<ModelInfo>("/model"),
  studentRecord: (signal?: AbortSignal) => req<StudentRecord>("/student/me", { signal }),
  studentProfile: (signal?: AbortSignal) => req<StudentProfile>("/student/profile", { signal }),
  saveStudentProfile: (profile: StudentProfile) => req<StudentProfile>("/student/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) }),
  submitStudentReport: (report: StudentReportInput) => req<{ id: number; created_at: string }>("/student-reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report) }),
  adminStudentReports: (signal?: AbortSignal) => req<StudentReport[]>("/admin/student-reports", { signal }),
  adminStudentReportNotifications: (signal?: AbortSignal) => req<StudentReportNotification[]>("/admin/student-reports/notifications", { signal }),
  recommend: (body: Record<string, number>) => req<Recommendation>("/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  predict: (body: Record<string, number>, log = true) => req<Prediction>(`/predict?log=${log}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  feedback: (prediction_id: string, actual: number) => req<{ ok: boolean }>("/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prediction_id, actual }) }),
  monitoring: (signal?: AbortSignal) => req<Monitoring>("/monitoring", { signal }),
  recent: (signal?: AbortSignal) => req<{ prediction_id: string; timestamp: string; probability: number; risk_band: string; actual: string | number }[]>("/log/recent?n=8", { signal }),
  retrain: () => req<{ version: string; rows: number; feedback_rows: number; metrics: Record<string, number> }>("/retrain", { method: "POST" }),
  batch: (file: File) => { const f = new FormData(); f.append("file", file); return req<{ rows: number; summary: Record<string, number>; top: { student_id?: string; prediction_id: string; probability: number; risk_band: string }[] }>("/predict/batch", { method: "POST", body: f }); },
};
