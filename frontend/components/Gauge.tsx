"use client";
import { animate, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { bandFor, colorFor, pct } from "@/lib/risk";

function CountUp({ to }: { to: number }) {
  const [n, setN] = useState(to); const from = useRef(to);
  useEffect(() => { const c = animate(from.current, to, { duration: 0.6, ease: "easeOut", onUpdate: (v) => { from.current = v; setN(v); } }); return () => c.stop(); }, [to]);
  return <>{pct(n)}</>;
}

export default function Gauge({ value }: { value: number | null }) {
  const R = 110, C = Math.PI * R;
  const v = value ?? 0, color = value === null ? "var(--grid-color)" : colorFor(v);
  return (
    <div className="relative mx-auto w-full max-w-[320px]" role="img" aria-label={value === null ? "No prediction yet" : `Risk ${pct(v)}`}>
      <svg viewBox="0 0 260 150" className="w-full overflow-visible">
        <defs><filter id="glow"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
        <path d="M20 130 A110 110 0 0 1 240 130" fill="none" stroke="var(--grid-color)" strokeWidth="18" strokeLinecap="round" />
        <motion.path d="M20 130 A110 110 0 0 1 240 130" fill="none" stroke={color} strokeWidth="18" strokeLinecap="round" filter="url(#glow)"
          strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - v), stroke: color }} transition={{ type: "spring", stiffness: 60, damping: 16 }} />
        {[0.35, 0.65].map((t) => { const a = Math.PI * (1 - t), x = 130 + 128 * Math.cos(a), y = 130 - 128 * Math.sin(a), x2 = 130 + 98 * Math.cos(a), y2 = 130 - 98 * Math.sin(a);
          return <line key={t} x1={x} y1={y} x2={x2} y2={y2} stroke="var(--page-bg)" strokeWidth="3" />; })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="font-display text-6xl font-semibold tabular-nums" style={{ color: value === null ? "var(--chart-label)" : color }}>{value === null ? "—" : <CountUp to={v} />}</div>
        <div className="mt-1 text-sm text-mist">{value === null ? "Run an analysis to see the risk" : `${bandFor(v)} risk of academic failure or dropout`}</div>
      </div>
    </div>
  );
}
