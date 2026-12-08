"use client";
import { ReactNode } from "react";

export const Panel = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <section className={`panel rounded-3xl p-5 md:p-6 ${className}`}>{children}</section>
);
export const Title = ({ title, sub }: { title: string; sub?: string }) => (
  <header className="mb-6"><h1 className="font-display text-3xl font-semibold md:text-4xl">{title}</h1>{sub && <p className="mt-2 max-w-2xl text-mist">{sub}</p>}</header>
);
export const Stat = ({ label, value, hint, color }: { label: string; value: ReactNode; hint?: string; color?: string }) => (
  <div className="panel rounded-2xl p-4"><div className="text-sm text-mist">{label}</div>
    <div className="mt-1 font-display text-3xl font-semibold tabular-nums" style={{ color }}>{value}</div>{hint && <div className="mt-1 text-xs text-mist">{hint}</div>}</div>
);
export const ErrorNote = ({ msg }: { msg: string }) => (
  <div role="alert" className="rounded-2xl border border-coral/40 bg-coral/10 p-4 text-sm text-coral">{msg}. Is the API running at {process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}?</div>
);
export const tooltipStyle = { background: "rgb(var(--panel-rgb))", border: "1px solid rgb(var(--edge-rgb))", borderRadius: 12, color: "var(--page-fg)" };

export function RoleGate({ allow, role, children }: { allow: string[]; role?: string; children: ReactNode }) {
  if (role && allow.includes(role)) return <>{children}</>;
  return <div className="panel rounded-3xl p-10 text-center"><h1 className="font-display text-2xl font-semibold">Access restricted</h1><p className="mt-2 text-mist">Your account does not have access to this page. Ask a school administrator if you need it.</p></div>;
}
