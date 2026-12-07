"use client";
import { useRef, useState } from "react";
import { Loader2, UploadCloud } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { ErrorNote, Panel, Stat, Title, tooltipStyle } from "@/components/ui";
import { api } from "@/lib/api";
import { bandColor, pct } from "@/lib/risk";

type Result = Awaited<ReturnType<typeof api.batch>>;
export default function Batch() {
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const run = async (file?: File) => {
    if (!file) return; setBusy(true); setErr("");
    try { setRes(await api.batch(file)); } catch (e: any) { setErr(e.message); setRes(null); } finally { setBusy(false); }
  };
  const pie = res ? Object.entries(res.summary).map(([name, value]) => ({ name, value })) : [];

  return (
    <>
      <Title title="Score a whole cohort" sub="Drop a CSV with the model's feature columns (a student_id column is kept). Missing columns fall back to typical values." />
      <Panel>
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); run(e.dataTransfer.files[0]); }}
          onClick={() => input.current?.click()} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && input.current?.click()}
          className={`grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition ${drag ? "border-iris bg-iris/10" : "border-edge hover:border-iris/60"}`}>
          {busy ? <Loader2 className="animate-spin text-iris" size={36} /> : <UploadCloud className="text-iris" size={36} />}
          <p className="mt-3 font-display text-xl">{busy ? "Scoring students" : "Drop a CSV here or click to browse"}</p>
          <p className="text-sm text-mist">Up to 50,000 rows</p>
          <input ref={input} type="file" accept=".csv" hidden onChange={(e) => run(e.target.files?.[0])} />
        </div>
      </Panel>
      {err && <div className="mt-4"><ErrorNote msg={err} /></div>}
      {res && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
          <Panel>
            <div className="mb-2 text-sm text-mist">{res.rows.toLocaleString()} students scored</div>
            <div className="h-56"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={3} stroke="none">{pie.map((p) => <Cell key={p.name} fill={bandColor(p.name)} />)}</Pie><Tooltip contentStyle={tooltipStyle} /></PieChart></ResponsiveContainer></div>
            <div className="grid grid-cols-3 gap-2">{["High", "Medium", "Low"].map((b) => <Stat key={b} label={b} value={res.summary[b] ?? 0} color={bandColor(b)} />)}</div>
          </Panel>
          <Panel className="overflow-x-auto">
            <h2 className="mb-4 font-display text-xl font-semibold">Highest risk first</h2>
            <table className="w-full text-sm"><thead className="text-left text-mist"><tr><th className="pb-2">Student</th><th className="pb-2">Risk</th><th className="pb-2">Band</th></tr></thead>
              <tbody>{res.top.slice(0, 25).map((r) => (
                <tr key={r.prediction_id} className="border-t border-edge"><td className="py-2.5">{r.student_id ?? r.prediction_id}</td>
                  <td className="tabular-nums">{pct(r.probability, 1)}</td><td><span className="rounded-full px-3 py-1 text-xs" style={{ background: bandColor(r.risk_band) + "22", color: bandColor(r.risk_band) }}>{r.risk_band}</span></td></tr>))}</tbody></table>
          </Panel>
        </div>
      )}
    </>
  );
}
