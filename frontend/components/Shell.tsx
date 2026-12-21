"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Activity, BrainCircuit, FileUp, Gauge, Loader2, LogOut, ShieldCheck, UserRound, Users } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Role } from "@/lib/api";
import ThemeToggle from "@/components/ThemeToggle";
import NotificationCenter from "@/components/NotificationCenter";

const nav: { href: string; label: string; icon: any; roles: Role[] }[] = [
  { href: "/student", label: "My risk record", icon: UserRound, roles: ["student"] },
  { href: "/", label: "Risk studio", icon: Gauge, roles: ["teacher", "counselor", "admin"] },
  { href: "/batch", label: "Cohort upload", icon: FileUp, roles: ["teacher", "counselor", "admin"] },
  { href: "/model", label: "Model", icon: BrainCircuit, roles: ["teacher", "counselor", "admin"] },
  { href: "/monitor", label: "Monitoring", icon: Activity, roles: ["admin"] },
  { href: "/admin", label: "Users and audit", icon: Users, roles: ["admin"] },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const { user, loading, signOut } = useAuth();
  useEffect(() => {
    if (!loading && !user && path !== "/login") router.replace("/login");
    if (!loading && user?.role === "student" && path !== "/student") router.replace("/student");
    if (!loading && user && user.role !== "student" && path === "/student") router.replace("/");
  }, [loading, user, path, router]);

  if (path === "/login") return <>{children}</>;
  if (loading || !user) return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-iris" size={32} /></div>;
  if ((user.role === "student" && path !== "/student") || (user.role !== "student" && path === "/student")) {
    return <div className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-iris" size={32} /></div>;
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-6 p-4 md:flex-row md:p-6">
      <aside className="md:sticky md:top-6 md:h-[calc(100vh-3rem)] md:w-60 md:shrink-0">
        <div className="panel flex h-full flex-col rounded-3xl p-5">
          <div className="relative z-40 mb-8 flex items-start justify-between gap-3 md:gap-0">
            <Link href="/" className="flex items-center gap-3 md:gap-2">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-iris via-coral to-amber font-display text-lg font-bold text-ink md:h-8 md:w-8 md:rounded-xl md:text-base">S</span>
              <span className="whitespace-nowrap font-display text-xl font-semibold leading-none md:text-lg">Sentinel<br /><span className="text-sm font-normal text-mist md:text-xs">student risk AI</span></span>
            </Link>
            <div className="flex shrink-0 items-center gap-2 md:gap-1.5">
              <NotificationCenter />
              <ThemeToggle compactInSidebar />
            </div>
          </div>
          <nav className="flex gap-2 overflow-x-auto md:flex-col">
            {nav.filter((n) => n.roles.includes(user.role)).map(({ href, label, icon: Icon }) => {
              const on = path === href;
              return (
                <Link key={href} href={href} aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm transition ${on ? "bg-iris/20 text-white ring-1 ring-iris/60" : "text-mist hover:bg-white/5 hover:text-white"}`}>
                  <Icon size={18} />{label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto hidden space-y-3 md:block">
            <p className="text-xs leading-relaxed text-mist">Predictions support staff, they never replace them. Gender and disability are not model inputs.</p>
            <div className="rounded-2xl border border-edge p-3">
              <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} className="text-mint" /><span className="truncate">{user.name}</span></div>
              <div className="mt-0.5 text-xs capitalize text-mist">{user.role} · {user.student_id ?? user.staff_id}</div>
              <button onClick={() => { signOut(); router.replace("/login"); }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-edge py-2 text-sm text-mist transition hover:border-coral hover:text-white"><LogOut size={15} />Sign out</button>
            </div>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
