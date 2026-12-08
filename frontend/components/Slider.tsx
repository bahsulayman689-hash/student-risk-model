"use client";
import { useState } from "react";

type Props = { id: string; label: string; min: number; max: number; step: number; value: number; changed?: boolean; onChange: (v: number) => void };

export default function Slider({ id, label, min, max, step, value, changed, onChange }: Props) {
  const [hover, setHover] = useState(false);
  const p = ((value - min) / (max - min)) * 100;
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} className="group">
      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
        <label htmlFor={id} className={changed ? "text-white" : "text-mist group-hover:text-white"}>{label}{changed && <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-iris align-middle" title="Changed from default" />}</label>
        <input aria-label={`${label} value`} type="number" min={min} max={max} step={step} value={value}
          onChange={(e) => { const n = Number(e.target.value); if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n))); }}
          className="w-16 rounded-lg border border-transparent bg-transparent px-1 text-right tabular-nums text-iris outline-none transition hover:border-edge focus:border-iris" />
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        style={{ background: `linear-gradient(90deg, rgb(var(--iris-rgb)) ${p}%, var(--grid-color) ${p}%)`, boxShadow: hover ? "0 0 12px var(--range-glow)" : "none" }} />
    </div>
  );
}
