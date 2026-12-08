"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LockKeyhole } from "lucide-react";
import { useAuth } from "@/lib/auth";
import ThemeToggle from "@/components/ThemeToggle";

export default function Login() {
  const { user, signIn } = useAuth(); const router = useRouter();
  const [id, setId] = useState(""); const [pw, setPw] = useState(""); const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { if (user) router.replace("/"); }, [user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await signIn(id, pw); router.replace("/"); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="relative grid min-h-screen place-items-center p-4">
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <div className="grid w-full max-w-4xl overflow-hidden rounded-[2rem] border border-edge md:grid-cols-[1.1fr_1fr]">
        <div className="login-brand-panel relative hidden flex-col justify-between p-10 md:flex">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-iris via-coral to-amber font-display text-xl font-bold text-ink">S</span>
          <div><h1 className="font-display text-4xl font-semibold leading-tight">Find the students who need help, before they fall behind.</h1>
            <p className="mt-4 text-mist">For students, teachers, counselors, and school administrators. Every action is recorded.</p></div>
        </div>
        <form onSubmit={submit} className="panel space-y-5 p-8 md:p-10">
          <div><LockKeyhole className="mb-3 text-iris" /><h2 className="font-display text-3xl font-semibold">Sign in</h2><p className="mt-1 text-sm text-mist">Use your school email or your school ID.</p></div>
          <label className="block text-sm">Email or school ID
            <input value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" required placeholder="name@school.edu or T001" className="mt-2 w-full rounded-xl border border-edge bg-surface/60 px-4 py-3 outline-none transition focus:border-iris" /></label>
          <label className="block text-sm">Password
            <div className="relative mt-2"><input value={pw} onChange={(e) => setPw(e.target.value)} type={show ? "text" : "password"} autoComplete="current-password" required className="w-full rounded-xl border border-edge bg-surface/60 px-4 py-3 pr-12 outline-none transition focus:border-iris" />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-mist hover:text-white">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label>
          {err && <p role="alert" className="rounded-xl border border-coral/40 bg-coral/10 px-4 py-2.5 text-sm text-coral">{err}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-iris to-coral py-3 font-display text-lg font-semibold text-ink transition hover:brightness-110 disabled:opacity-60">{busy && <Loader2 className="animate-spin" size={18} />}Sign in</button>
          <p className="text-xs text-mist">Forgot your password? Ask a school administrator to reset your account.</p>
        </form>
      </div>
    </div>
  );
}
