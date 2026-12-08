"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorNote, Panel, RoleGate, Stat, Title, tooltipStyle } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { api, Monitoring } from "@/lib/api";
import { bandColor, pct } from "@/lib/risk";

export default function Monitor() {
  const { user } = useAuth();
  return <RoleGate allow={["admin"]} role={user?.role}><MonitorInner /></RoleGate>;
}

function MonitorInner() {
  const [m, setM] = useState<Monitoring | null>(null);
  const [recent, setRecent] = useState<Awaited<ReturnType<typeof api.recent>>>([]);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const load = useCallback(() => { Promise.all([api.monitoring(), api.recent()]).then(([a, b]) => { setM(a); setRecent(b); setErr(""); }).catch((e) => setErr(e.message)); }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const retrain = async () => { setBusy(true); setMsg(""); try { const r = await api.retrain(); setMsg(`Retrained on ${r.rows.toLocaleString()} rows (${r.feedback_rows} from feedback). AUC ${r.metrics.auc}.`); load(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const ok = m && m.status !== "attention";

  return (
    <>
      <Title title="Is the model still telling the truth?" sub="Live drift checks, prediction volume and feedback accuracy, refreshed every 15 seconds from predictive_log.csv." />
      {err && <div className="mb-4"><ErrorNote msg={err} /></div>}
      {m && (<div className="space-y-6">
        <div className={`flex items-start gap-3 rounded-2xl border p-4 ${ok ? "border-mint/40 bg-mint/10" : "border-amber/40 bg-amber/10"}`}>
          {ok ? <CheckCircle2 className="mt-0.5 text-mint" /> : <AlertTriangle className="mt-0.5 text-amber" />}
          <div className="text-sm"><div className="font-display text-lg font-semibold">{m.status === "no-data" ? "No predictions yet" : ok ? "Model is healthy" : "Needs attention"}</div>
            {m.alerts.map((a) => <p key={a} className="text-mist">{a}</p>)}</div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Predictions logged" value={m.total_predictions.toLocaleString()} />
          <Stat label="Average risk" value={m.avg_probability !== undefined ? pct(m.avg_probability, 1) : "—"} />
          <Stat label="Labelled by feedback" value={m.feedback.labelled} hint={m.feedback.accuracy !== null ? `${pct(m.feedback.accuracy)} live accuracy` : "waiting for feedback"} />
          <Stat label="Training accuracy" value={pct(m.train_metrics.accuracy, 1)} hint={`AUC ${m.train_metrics.auc}`} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel><h2 className="mb-4 font-display text-xl font-semibold">Daily volume and average risk</h2>
            <div className="h-64"><ResponsiveContainer><AreaChart data={m.daily}><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(var(--iris-rgb))" stopOpacity={0.6} /><stop offset="100%" stopColor="rgb(var(--iris-rgb))" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="var(--grid-color)" vertical={false} /><XAxis dataKey="date" stroke="var(--chart-label)" fontSize={12} /><YAxis stroke="var(--chart-label)" fontSize={12} /><Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="count" stroke="rgb(var(--iris-rgb))" strokeWidth={2} fill="url(#g)" /></AreaChart></ResponsiveContainer></div></Panel>
          <Panel><h2 className="mb-1 font-display text-xl font-semibold">Feature drift (PSI)</h2><p className="mb-3 text-xs text-mist">Above 0.25 means live data no longer looks like training data.</p>
            {m.drift.length ? <div className="h-60"><ResponsiveContainer><BarChart data={m.drift.slice(0, 8)} layout="vertical" margin={{ left: 40 }}><CartesianGrid stroke="var(--grid-color)" horizontal={false} /><XAxis type="number" stroke="var(--chart-label)" fontSize={12} /><YAxis type="category" dataKey="label" stroke="var(--chart-label)" fontSize={11} width={120} /><Tooltip contentStyle={tooltipStyle} />
              <ReferenceLine x={0.25} stroke="rgb(var(--amber-rgb))" strokeDasharray="4 4" /><Bar dataKey="psi" radius={6}>{m.drift.slice(0, 8).map((d) => <Cell key={d.feature} fill={d.psi > 0.25 ? "rgb(var(--coral-rgb))" : "rgb(var(--iris-rgb))"} />)}</Bar></BarChart></ResponsiveContainer></div>
              : <p className="py-16 text-center text-sm text-mist">Drift appears once enough predictions are logged.</p>}</Panel>
        </div>
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Panel><h2 className="mb-4 font-display text-xl font-semibold">Latest predictions</h2>
            <table className="w-full text-sm"><tbody>{recent.map((r) => (<tr key={r.prediction_id} className="border-t border-edge"><td className="py-2 text-mist">{new Date(r.timestamp).toLocaleTimeString()}</td><td className="tabular-nums">{pct(r.probability, 1)}</td>
              <td style={{ color: bandColor(r.risk_band) }}>{r.risk_band}</td><td className="text-right text-mist">{r.actual === "" ? "no label" : `label: ${r.actual}`}</td></tr>))}</tbody></table></Panel>
          <Panel className="space-y-3"><h2 className="font-display text-xl font-semibold">Retrain now</h2>
            <p className="text-sm text-mist">Rebuilds the model from the base dataset plus every prediction that received feedback.</p>
            <button onClick={retrain} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-iris px-4 py-3 font-semibold text-ink hover:brightness-110 disabled:opacity-50">{busy ? <Loader2 className="animate-spin" size={18} /> : <RefreshCw size={18} />}Retrain model</button>
            {msg && <p className="text-sm text-mint">{msg}</p>}</Panel>
        </div></div>)}
    </>
  );
}
