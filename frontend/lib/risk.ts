export type Band = "Low" | "Medium" | "High";
export const bandFor = (p: number): Band => (p < 0.35 ? "Low" : p < 0.65 ? "Medium" : "High");
export const colorFor = (p: number): string => (p < 0.35 ? "#3DDBB0" : p < 0.65 ? "#FFB547" : "#FF6B7A");
export const pct = (p: number, d = 0): string => `${(p * 100).toFixed(d)}%`;
export const bandColor = (b: string): string => (b === "Low" ? "#3DDBB0" : b === "Medium" ? "#FFB547" : "#FF6B7A");
export const impactText = (i: number): string => `${i >= 0 ? "+" : "−"}${Math.abs(i * 100).toFixed(1)} pts`;
