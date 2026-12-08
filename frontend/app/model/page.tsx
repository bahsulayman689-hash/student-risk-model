"use client";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ErrorNote, Panel, Stat, Title, tooltipStyle } from "@/components/ui";
import { api, ModelInfo } from "@/lib/api";
import { pct } from "@/lib/risk";

export default function Model() {
  const [m, setM] = useState<ModelInfo | null>(null); const [err, setErr] = useState("");
  useEffect(() => { api.model().then(setM).catch((e) => setErr(e.message)); }, []);
  const labels = m ? Object.fromEntries(m.features.map((f) => [f.name, f.label])) : {};
  const imp = m ? Object.entries(m.importance).slice(0, 12).map(([k, v]) => ({ name: labels[k] ?? k, value: v })) : [];
  return (
    <>
      <Title title="Under the hood" sub="A gradient-boosted classifier trained on 289k student records from six sources. Outcome columns such as pass rate and final score are excluded so it warns early instead of reading the answer." />
      {err && <ErrorNote msg={err} />}
      {m && (<div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <Stat label="AUC" value={m.metrics.auc} /><Stat label="Accuracy" value={pct(m.metrics.accuracy, 1)} /><Stat label="Precision" value={pct(m.metrics.precision, 1)} />
          <Stat label="Recall" value={pct(m.metrics.recall, 1)} hint="at-risk students caught" /><Stat label="F1" value={m.metrics.f1} />
        </div>
        <Panel><h2 className="mb-4 font-display text-xl font-semibold">What the model relies on most</h2>
          <div className="h-96"><ResponsiveContainer><BarChart data={imp} layout="vertical" margin={{ left: 60 }}><CartesianGrid stroke="var(--grid-color)" horizontal={false} /><XAxis type="number" stroke="var(--chart-label)" fontSize={12} /><YAxis type="category" dataKey="name" stroke="var(--chart-label)" fontSize={12} width={150} /><Tooltip contentStyle={tooltipStyle} /><Bar dataKey="value" fill="rgb(var(--iris-rgb))" radius={6} /></BarChart></ResponsiveContainer></div>
          <p className="mt-2 text-xs text-mist">Permutation importance: the AUC lost when a feature is shuffled. Version {m.version}, trained on {m.rows.toLocaleString()} rows ({m.feedback_rows} from feedback).</p></Panel>
      </div>)}
    </>
  );
}
