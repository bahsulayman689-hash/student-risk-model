"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Check, Loader2, Save, Sparkles, ThumbsDown, ThumbsUp, Wand2 } from "lucide-react";
import Gauge from "@/components/Gauge";
import Slider from "@/components/Slider";
import { ErrorNote, Panel, Title } from "@/components/ui";
import { api, Feature, Prediction, Recommendation } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { bandColor, impactText, pct } from "@/lib/risk";

const PRESETS: Record<string, Record<string, number>> = {
  "Thriving": { attendance_rate: 95, gpa_score_avg: 88, gpa_score_trend: 8, first_assessment_score: 85, stress_level_scale: 2, anxiety_score: 2, depression_score: 1, burnout_score: 2, sleep_hours_per_day: 8, social_support_score: 8, missed_submissions_count: 0, lms_engagement_score: 85, study_hours_per_week: 18 },
  "Slipping": { attendance_rate: 55, gpa_score_avg: 54, gpa_score_trend: -16, first_assessment_score: 48, stress_level_scale: 7, anxiety_score: 7, depression_score: 6, burnout_score: 7, sleep_hours_per_day: 5.5, social_support_score: 3, missed_submissions_count: 8, lms_engagement_score: 30, longest_inactivity_gap_days: 28 },
  "Overwhelmed": { attendance_rate: 45, gpa_score_avg: 48, gpa_score_trend: -25, first_assessment_score: 40, stress_level_scale: 9, anxiety_score: 9, depression_score: 8, burnout_score: 9, sleep_hours_per_day: 4, social_support_score: 2, missed_submissions_count: 12, lms_engagement_score: 20, longest_inactivity_gap_days: 45, submission_lateness_days: 20 },
};
const stepFor = (f: Feature) => { const r = f.max - f.min; return r <= 1 ? 0.01 : r <= 12 ? 0.5 : 1; };
const isToggle = (f: Feature) => f.min === 0 && f.max === 1 && Number.isInteger(f.default);

export default function Studio() {
  const { user } = useAuth();
  const [features, setFeatures] = useState<Feature[]>([]);
  const [vals, setVals] = useState<Record<string, number>>({});
  const [live, setLive] = useState<Prediction | null>(null);
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [prev, setPrev] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [loggedId, setLoggedId] = useState("");
  const [fb, setFb] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const seq = useRef(0);

  useEffect(() => { api.model().then((m) => { setFeatures(m.features); setVals(Object.fromEntries(m.features.map((f) => [f.name, f.default]))); }).catch((e) => setErr(e.message)); }, []);
  const groups = useMemo(() => features.reduce<Record<string, Feature[]>>((a, f) => ((a[f.group] ??= []).push(f), a), {}), [features]);
  const defaults = useMemo(() => Object.fromEntries(features.map((f) => [f.name, f.default])), [features]);
  const byName = useMemo(() => Object.fromEntries(features.map((f) => [f.name, f])), [features]);

  // Live what-if: re-score 350ms after the last change. Previews are never written to the log.
  useEffect(() => {
    if (!features.length) return;
    const id = ++seq.current; setBusy(true); setLoggedId(""); setFb(false);
    const t = setTimeout(async () => {
      try {
        const [p, r] = await Promise.all([api.predict(vals, false), api.recommend(vals)]);
        if (id !== seq.current) return;
        setLive((cur) => { setPrev(cur ? cur.probability : null); return p; }); setRec(r); setErr("");
      } catch (e: any) { if (id === seq.current) setErr(e.message); } finally { if (id === seq.current) setBusy(false); }
    }, 350);
    return () => clearTimeout(t);
  }, [vals, features.length]);

  const set = (patch: Record<string, number>) => setVals((v) => ({ ...v, ...patch }));
  const save = async () => { setSaving(true); try { const p = await api.predict(vals, true); setLoggedId(p.prediction_id); } catch (e: any) { setErr(e.message); } finally { setSaving(false); } };
  const sendFb = async (actual: number) => { try { await api.feedback(loggedId, actual); setFb(true); } catch (e: any) { setErr(e.message); } };
  const maxImpact = Math.max(0.01, ...(live?.explanation.map((c) => Math.abs(c.impact)) ?? [0]));
  const delta = live && prev !== null ? live.probability - prev : 0;
  const top3 = rec?.combined ? Object.fromEntries(rec.actions.filter((a) => rec.combined!.features.includes(a.feature)).map((a) => [a.feature, a.to])) : null;

  return (
    <>
      <Title title="Who needs help before the term slips away?" sub="Drag any slider and the risk updates live. Then try the suggested changes to see how much a plan could help." />
      {user && !user.can_see_wellbeing && <p className="mb-4 rounded-2xl border border-edge px-4 py-3 text-sm text-mist">Wellbeing signals are visible to counselors only. This score uses academic, attendance and engagement signals, so ask a counselor to review any student who looks at risk.</p>}
      {err && <div className="mb-4"><ErrorNote msg={err} /></div>}
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <Panel>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-2 text-sm text-mist">Start from a profile</span>
              {Object.entries(PRESETS).map(([name, p]) => (
                <button key={name} onClick={() => setVals({ ...defaults, ...p })} className="rounded-full border border-edge px-4 py-1.5 text-sm text-mist transition hover:-translate-y-0.5 hover:border-iris hover:text-white">{name}</button>
              ))}
              <button onClick={() => setVals(defaults)} className="rounded-full px-3 py-1.5 text-sm text-mist underline-offset-4 hover:text-white hover:underline">Reset</button>
            </div>
          </Panel>
          {Object.entries(groups).map(([g, fs]) => (
            <Panel key={g}>
              <h2 className="mb-5 font-display text-xl font-semibold">{g}</h2>
              <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
                {fs.map((f) => isToggle(f) ? (
                  <button key={f.name} type="button" role="switch" aria-checked={vals[f.name] === 1} onClick={() => set({ [f.name]: vals[f.name] === 1 ? 0 : 1 })}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition hover:border-iris/70 ${vals[f.name] === 1 ? "border-iris bg-iris/15" : "border-edge"}`}>
                    <span>{f.label}</span>
                    <span className={`relative h-6 w-11 rounded-full transition ${vals[f.name] === 1 ? "bg-iris" : "bg-edge"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${vals[f.name] === 1 ? "left-[22px]" : "left-0.5"}`} /></span>
                  </button>
                ) : (
                  <Slider key={f.name} id={f.name} label={f.label} min={f.min} max={f.max} step={stepFor(f)} value={vals[f.name] ?? f.default} changed={vals[f.name] !== f.default} onChange={(v) => set({ [f.name]: v })} />
                ))}
              </div>
            </Panel>
          ))}
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto">
          <Panel className="space-y-6">
            <div className="relative">
              <Gauge value={live?.probability ?? null} />
              <div className="absolute right-0 top-0 flex items-center gap-2 text-xs text-mist">
                {busy ? <><Loader2 size={14} className="animate-spin" />Updating</> : <><span className="h-2 w-2 animate-pulse rounded-full bg-mint" />Live</>}
              </div>
              <AnimatePresence>
                {Math.abs(delta) >= 0.005 && !busy && (
                  <motion.div key={live?.probability} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="absolute left-0 top-0 flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: delta > 0 ? "rgb(var(--coral-rgb) / .13)" : "rgb(var(--mint-rgb) / .13)", color: delta > 0 ? "rgb(var(--coral-rgb))" : "rgb(var(--mint-rgb))" }}>
                    {delta > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{(Math.abs(delta) * 100).toFixed(1)} pts
                  </motion.div>)}
              </AnimatePresence>
            </div>

            {live && <div className="flex items-center justify-between rounded-2xl border border-edge px-4 py-3 text-sm"><span className="text-mist">Risk band</span><span className="font-display text-lg font-semibold" style={{ color: bandColor(live.risk_band) }}>{live.risk_band}</span></div>}

            {rec && rec.actions.length > 0 && (
              <div>
                <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold"><Wand2 size={18} className="text-iris" />Biggest levers</h3>
                <ul className="space-y-2">
                  {rec.actions.map((a) => (
                    <li key={a.feature}>
                      <button onClick={() => set({ [a.feature]: a.to })} className="group flex w-full items-center justify-between gap-3 rounded-xl border border-edge px-3 py-2.5 text-left text-sm transition hover:-translate-y-0.5 hover:border-mint">
                        <span>{a.text}<span className="block text-xs text-mist">{byName[a.feature]?.label}: {a.from} → {a.to}</span></span>
                        <span className="shrink-0 rounded-full bg-mint/15 px-2.5 py-1 text-xs font-semibold text-mint">−{(a.reduction * 100).toFixed(1)} pts</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {top3 && rec.combined && (
                  <button onClick={() => set(top3)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-mint/15 px-4 py-2.5 text-sm font-semibold text-mint transition hover:bg-mint/25">
                    <Sparkles size={16} />Apply top 3 together: {pct(rec.base)} → {pct(rec.combined.new_probability)}
                  </button>)}
                <p className="mt-2 text-xs text-mist">Click a lever to apply it to the sliders. These are model what-ifs, not guaranteed outcomes.</p>
              </div>
            )}

            {live && (
              <div>
                <h3 className="mb-3 font-display text-lg font-semibold">What is driving this</h3>
                <ul className="space-y-2.5">
                  {live.explanation.map((c, i) => (
                    <li key={c.feature} className="text-sm">
                      <div className="mb-1 flex justify-between"><span>{c.label} <span className="text-mist">({Math.round(c.value * 100) / 100})</span></span><span className="tabular-nums" style={{ color: c.impact > 0 ? "rgb(var(--coral-rgb))" : "rgb(var(--mint-rgb))" }}>{impactText(c.impact)}</span></div>
                      <div className="h-1.5 rounded-full bg-edge"><motion.div className="h-full rounded-full" style={{ background: c.impact > 0 ? "rgb(var(--coral-rgb))" : "rgb(var(--mint-rgb))" }} initial={false} animate={{ width: `${(Math.abs(c.impact) / maxImpact) * 100}%` }} transition={{ delay: i * 0.03 }} /></div>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-mist">Red raises risk, green lowers it, measured against a typical student.</p>
              </div>
            )}

            <div className="rounded-2xl border border-edge p-4">
              {!loggedId ? (
                <><p className="mb-3 text-sm text-mist">Previews are not stored. Save this student to the log to give feedback and help the model learn.</p>
                  <button onClick={save} disabled={saving || busy || !live} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-iris to-coral px-4 py-2.5 font-semibold text-ink transition hover:brightness-110 disabled:opacity-50">
                    {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}Save to log</button></>
              ) : fb ? <p className="flex items-center gap-2 text-sm text-mint"><Check size={16} />Thanks, this label will be used when the model retrains.</p> : (
                <><p className="mb-3 text-sm">Saved. Was this student really at risk?</p>
                  <div className="flex gap-2">
                    <button onClick={() => sendFb(1)} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-edge py-2 text-sm hover:border-coral"><ThumbsUp size={16} />Yes, at risk</button>
                    <button onClick={() => sendFb(0)} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-edge py-2 text-sm hover:border-mint"><ThumbsDown size={16} />No, fine</button>
                  </div></>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
