"use client";
import { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { ErrorNote, Panel, RoleGate, Title } from "@/components/ui";
import { api, StudentReport, User } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Admin() {
  const { user } = useAuth();
  return <RoleGate allow={["admin"]} role={user?.role}><AdminInner me={user!} /></RoleGate>;
}

function AdminInner({ me }: { me: User }) {
  const [users, setUsers] = useState<User[]>([]); const [audit, setAudit] = useState<Awaited<ReturnType<typeof api.audit>>>([]);
  const [reports, setReports] = useState<StudentReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [f, setF] = useState({ name: "", email: "", staff_id: "", student_id: "", role: "teacher" as User["role"], password: "" });
  const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const load = useCallback(() => {
    setReportsLoading(true);
    Promise.all([api.users(), api.audit(), api.adminStudentReports()])
      .then(([u, a, r]) => { setUsers(u); setAudit(a); setReports(r); setErr(""); })
      .catch((e) => setErr(e.message))
      .finally(() => setReportsLoading(false));
  }, []);
  useEffect(load, [load]);
  const input = "mt-1 w-full rounded-xl border border-edge bg-surface/60 px-3 py-2.5 text-sm outline-none focus:border-iris";

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setOk("");
    try {
      const u = await api.createUser({ ...f, staff_id: f.role === "student" ? f.student_id : f.staff_id, student_id: f.role === "student" ? f.student_id : undefined });
      setOk(`Created ${u.name}. Share the temporary password privately and ask them to change it.`);
      setF({ name: "", email: "", staff_id: "", student_id: "", role: "teacher", password: "" });
      load();
    } catch (x: any) { setErr(x.message); }
  };
  const toggle = async (u: User) => { try { await api.setActive(u.id, !u.active); load(); } catch (x: any) { setErr(x.message); } };

  return (
    <>
      <Title title="Users and audit" sub="Create student and staff accounts, switch them off when someone leaves, and review who did what." />
      {err && <div className="mb-4"><ErrorNote msg={err} /></div>}
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Panel>
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold"><UserPlus size={20} className="text-iris" />New account</h2>
          <form onSubmit={create} className="space-y-3 text-sm">
            <label className="block">Full name<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={input} /></label>
            <label className="block">School email<input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={input} /></label>
            <label className="block">{f.role === "student" ? "Student ID (must match the dataset)" : "School ID"}<input required value={f.role === "student" ? f.student_id : f.staff_id} onChange={(e) => setF(f.role === "student" ? { ...f, student_id: e.target.value } : { ...f, staff_id: e.target.value })} className={input} /></label>
            <label className="block">Role<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as User["role"] })} className={input}><option value="student">Student</option><option value="teacher">Teacher</option><option value="counselor">Counselor</option><option value="admin">Admin</option></select></label>
            <label className="block">Temporary password (10+ characters)<input required minLength={10} type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={input} /></label>
            <button className="w-full rounded-xl bg-iris py-2.5 font-semibold text-ink hover:brightness-110">Create account</button>
            {ok && <p className="text-mint">{ok}</p>}
          </form>
          <p className="mt-4 text-xs text-mist">Teachers do not see wellbeing signals. Counselors and admins do.</p>
        </Panel>
        <div className="space-y-6">
          <Panel className="overflow-x-auto"><h2 className="mb-4 font-display text-xl font-semibold">Accounts</h2>
            <table className="w-full text-sm"><thead className="text-left text-mist"><tr><th className="pb-2">Name</th><th>Email</th><th>School / student ID</th><th>Role</th><th /></tr></thead>
              <tbody>{users.map((u) => (<tr key={u.id} className={`border-t border-edge ${u.active ? "" : "opacity-50"}`}><td className="py-2.5">{u.name}</td><td>{u.email}</td><td>{u.student_id ?? u.staff_id}</td><td className="capitalize">{u.role}</td>
                <td className="text-right">{u.id !== me.id && <button onClick={() => toggle(u)} className="rounded-full border border-edge px-3 py-1 text-xs hover:border-iris">{u.active ? "Disable" : "Enable"}</button>}</td></tr>))}</tbody></table></Panel>
          <Panel>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div><h2 className="font-display text-xl font-semibold">Student details inbox</h2><p className="mt-1 text-sm text-mist">Private handoffs from teachers and counselors.</p></div>
              <span className="rounded-full bg-iris/10 px-2.5 py-1 text-xs font-semibold text-iris">{reports.length} {reports.length === 1 ? "report" : "reports"}</span>
            </div>
            {reportsLoading ? (
              <p role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-mist"><span className="h-4 w-4 animate-spin rounded-full border-2 border-iris border-t-transparent" />Loading shared details…</p>
            ) : reports.length === 0 ? (
              <p className="rounded-xl border border-dashed border-edge px-4 py-8 text-center text-sm text-mist">No student details have been shared yet.</p>
            ) : (
              <ol className="divide-y divide-edge">
                {reports.map((report) => (
                  <li key={report.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold">{report.student_name}<span className="ml-2 text-sm font-normal text-mist">ID {report.student_id}</span></h3>
                        <p className="mt-1 text-xs text-mist">Shared by {report.sender_name} · <span className="break-all">{report.sender_email}</span></p>
                      </div>
                      <time dateTime={report.created_at} className="shrink-0 text-xs text-mist">{new Date(report.created_at).toLocaleString()}</time>
                    </div>
                    <dl className="mt-3 grid gap-x-4 gap-y-2 rounded-xl border border-edge bg-surface/30 p-3 text-sm sm:grid-cols-2">
                      <div className="min-w-0"><dt className="text-xs text-mist">Student email</dt><dd className="break-all">{report.student_email || "Not provided"}</dd></div>
                      <div><dt className="text-xs text-mist">Student phone</dt><dd>{report.student_phone || "Not provided"}</dd></div>
                      <div className="min-w-0"><dt className="text-xs text-mist">Guardian</dt><dd className="break-words">{report.guardian_name || "Not provided"}</dd></div>
                      <div className="min-w-0"><dt className="text-xs text-mist">Guardian email</dt><dd className="break-all">{report.guardian_email || "Not provided"}</dd></div>
                      <div><dt className="text-xs text-mist">Guardian phone</dt><dd>{report.guardian_phone || "Not provided"}</dd></div>
                    </dl>
                    <div className="mt-3 rounded-xl border-l-2 border-iris bg-iris/[0.06] px-3 py-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-mist">Teacher note</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed">{report.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
          <Panel className="overflow-x-auto"><h2 className="mb-4 font-display text-xl font-semibold">Recent activity</h2>
            <table className="w-full text-sm"><tbody>{audit.map((a, i) => (<tr key={i} className="border-t border-edge"><td className="whitespace-nowrap py-2 text-mist">{new Date(a.ts).toLocaleString()}</td><td>{a.actor}</td><td className="text-iris">{a.action}</td><td className="text-mist">{a.detail}</td></tr>))}</tbody></table></Panel>
        </div>
      </div>
    </>
  );
}
