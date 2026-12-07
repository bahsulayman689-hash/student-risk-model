"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BrainCircuit, FileUp, Gauge } from "lucide-react";

const nav = [
  { href: "/", label: "Risk studio", icon: Gauge },
  { href: "/batch", label: "Cohort upload", icon: FileUp },
  { href: "/monitor", label: "Monitoring", icon: Activity },
  { href: "/model", label: "Model", icon: BrainCircuit },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-6 p-4 md:flex-row md:p-6">
      <aside className="md:sticky md:top-6 md:h-[calc(100vh-3rem)] md:w-60 md:shrink-0">
        <div className="panel flex h-full flex-col rounded-3xl p-5">
          <Link href="/" className="mb-8 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-iris via-coral to-amber font-display text-lg font-bold text-ink">S</span>
            <span className="font-display text-xl font-semibold leading-none">Sentinel<br /><span className="text-sm font-normal text-mist">student risk AI</span></span>
          </Link>
          <nav className="flex gap-2 overflow-x-auto md:flex-col">
            {nav.map(({ href, label, icon: Icon }) => {
              const on = path === href;
              return (
                <Link key={href} href={href} aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition ${on ? "bg-iris/20 text-white ring-1 ring-iris/60" : "text-mist hover:bg-white/5 hover:text-white"}`}>
                  <Icon size={18} />{label}
                </Link>
              );
            })}
          </nav>
          <p className="mt-auto hidden text-xs leading-relaxed text-mist md:block">Predictions support advisors, they never replace them. Gender and disability are not used as model inputs.</p>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
