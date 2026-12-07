"use client";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import Gauge from "@/components/Gauge";
import { ErrorNote, Panel, Title } from "@/components/ui";
import { api, Feature, Prediction } from "@/lib/api";
import { bandColor, impactText } from "@/lib/risk";

const PRESETS: Record<string, Record<string, number>> = {
  "Thriving": { attendance_rate: 95, gpa_score_avg: 88, gpa_score_trend: 8, first_assessment_score: 85, stress_level_scale: 2, anxiety_score: 2, depression_score: 1, burnout_score: 2, sleep_hours_per_day: 8, social_support_score: 8, missed_submissions_count: 0, lms_engagement_score: 85, study_hours_per_week: 18 },
  "Slipping": { attendance_rate: 62, gpa_score_avg: 60, gpa_score_trend: -12, first_assessment_score: 55, stress_level_scale: 6, anxiety_score: 6, depression_score: 5, burnout_score: 6, sleep_hours_per_day: 6, social_support_score: 4, missed_submissions_count: 5, lms_engagement_score: 40, longest_inactivity_gap_days: 21 },
  "Overwhelmed": { attendance_rate: 45, gpa_score_avg: 48, gpa_score_trend: -25, first_assessment_score: 40, stress_level_scale: 9, anxiety_score: 9, depression_score: 8, burnout_score: 9, sleep_hours_per_day: 4, social_support_score: 2, missed_submissions_count: 12, lms_engagement_score: 20, longest_inactivity_gap_days: 45, submission_lateness_days: 20 },
};
const stepFor = (f: Feature) => { const r = f.max - f.min; return r <= 1 ? 0.01 : r <= 12 ? 0.5 : 1; };
const isToggle = (f: Feature) => f.min === 0 && f.max === 1 && Number.isInteger(f.default);

export default function Studio() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [vals, setVals] = useState<Record<string, number>>({});
  const [res, setRes] = useState<Prediction | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fb, setFb] = useState<"" | "sent">("");

  useEffect(() => { api.model().then((m) => { setFeatures(m.features); setVals(Object.fromEntries(m.features.map((f) => [f.name, f.default]))); }).catch((e) => setErr(e.message)); }, []);
  const groups = useMemo(() => features.reduce<Record<string, Feature[]>>((a, f) => ((a[f.group] ??= []).push(f), a), {}), [features]);
  const defaults = useMemo(() => Object.fromEntries(features.map((f) => [f.name, f.default])), [features]);

  const analyze = async () => { setBusy(true); setErr(""); setFb(""); try { setRes(await api.predict(vals)); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const sendFb = async (actual: number) => { if (!res) return; try { await api.feedback(res.prediction_id, actual); setFb("sent"); } catch (e: any) { setErr(e.message); } };
  const maxImpact = Math.max(0.01, ...(res?.explanation.map((c) => Math.abs(c.impact)) ?? [0]));

  return (
    <>
      <Title title="Who needs help before the term slips away?" sub="Adjust a student's signals, run the analysis, and see the risk with the exact factors pushing it up or down." />
      {err && <div className="mb-4"><ErrorNote msg={err} /></div>}
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-2 text-sm text-mist">Start from a profile</span>
              {Object.entries(PRESETS).map(([name, p]) => (
                <button key={name} onClick={() => { setVals({ ...defaults, ...p }); setRes(null); }} className="rounded-full border border-edge px-4 py-1.5 text-sm text-mist transition hover:border-iris hover:text-white">{name}</button>
              ))}
              <button onClick={() => { setVals(defaults); setRes(null); }} className="rounded-full px-3 py-1.5 text-sm text-mist underline-offset-4 hover:text-white hover:underline">Reset</button>
            </div>
          </Panel>
          {Object.entries(groups).map(([g, fs]) => (
            <Panel key={g}>
              <h2 className="mb-5 font-display text-xl font-semibold">{g}</h2>
              <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
                {fs.map((f) => isToggle(f) ? (
                  <label key={f.name} className="flex cursor-pointer items-center justify-between rounded-xl border border-edge px-4 py-3 text-sm">
                    <span>{f.label}</span>
                    <input type="checkbox" className="h-5 w-5 accent-iris" checked={vals[f.name] === 1} onChange={(e) => setVals({ ...vals, [f.name]: e.target.checked ? 1 : 0 })} />
                  </label>
                ) : (
                  <div key={f.name}>
                    <div className="mb-2 flex justify-between text-sm"><label htmlFor={f.name}>{f.label}</label><span className="tabular-nums text-iris">{vals[f.name]}</span></div>
                    <input id={f.name} type="range" min={f.min} max={f.max} step={stepFor(f)} value={vals[f.name] ?? f.default} onChange={(e) => setVals({ ...vals, [f.name]: Number(e.target.value) })} />
                  </div>
                ))}
              </div>
            </Panel>
          ))}
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <Panel className="space-y-6">
            <Gauge value={res?.probability ?? null} />
            <button onClick={analyze} disabled={busy || !features.length} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-iris to-coral px-5 py-3.5 font-display text-lg font-semibold text-ink transition hover:brightness-110 disabled:opacity-50">
              {busy ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}{busy ? "Analyzing" : "Analyze student"}
            </button>
            <AnimatePresence mode="wait">
              {res && (
                <motion.div key={res.prediction_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                  <div className="flex items-center justify-between rounded-2xl border border-edge px-4 py-3 text-sm">
                    <span className="text-mist">Risk band</span><span className="font-display text-lg font-semibold" style={{ color: bandColor(res.risk_band) }}>{res.risk_band}</span>
                  </div>
                  <div>
                    <h3 className="mb-3 font-display text-lg font-semibold">What is driving this</h3>
                    <ul className="space-y-2.5">
                      {res.explanation.map((c, i) => (
                        <li key={c.feature} className="text-sm">
                          <div className="mb-1 flex justify-between"><span>{c.label} <span className="text-mist">({Math.round(c.value * 100) / 100})</span></span><span className="tabular-nums" style={{ color: c.impact > 0 ? "#FF6B7A" : "#3DDBB0" }}>{impactText(c.impact)}</span></div>
                          <div className="h-1.5 rounded-full bg-edge"><motion.div className="h-full rounded-full" style={{ background: c.impact > 0 ? "#FF6B7A" : "#3DDBB0" }} initial={{ width: 0 }} animate={{ width: `${(Math.abs(c.impact) / maxImpact) * 100}%` }} transition={{ delay: i * 0.05 }} /></div>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs text-mist">Red raises risk, green lowers it, measured against a typical student.</p>
                  </div>
                  <div className="rounded-2xl border border-edge p-4">
                    {fb ? <p className="flex items-center gap-2 text-sm text-mint"><Check size={16} />Thanks, this label will be used when the model retrains.</p> : (
                      <><p className="mb-3 text-sm">Was this student really at risk? Your answer teaches the model.</p>
                        <div className="flex gap-2">
                          <button onClick={() => sendFb(1)} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-edge py-2 text-sm hover:border-coral"><ThumbsUp size={16} />Yes, at risk</button>
                          <button onClick={() => sendFb(0)} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-edge py-2 text-sm hover:border-mint"><ThumbsDown size={16} />No, fine</button>
                        </div></>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Panel>
        </div>
      </div>
    </>
  );
}
