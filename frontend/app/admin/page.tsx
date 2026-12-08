"use client";
import { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { ErrorNote, Panel, RoleGate, Title } from "@/components/ui";
import { api, User } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function Admin() {
  const { user } = useAuth();
  return <RoleGate allow={["admin"]} role={user?.role}><AdminInner me={user!} /></RoleGate>;
}

function AdminInner({ me }: { me: User }) {
  const [users, setUsers] = useState<User[]>([]); const [audit, setAudit] = useState<Awaited<ReturnType<typeof api.audit>>>([]);
  const [f, setF] = useState({ name: "", email: "", staff_id: "", student_id: "", role: "teacher" as User["role"], password: "" });
  const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const load = useCallback(() => { Promise.all([api.users(), api.audit()]).then(([u, a]) => { setUsers(u); setAudit(a); }).catch((e) => setErr(e.message)); }, []);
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
          <Panel className="overflow-x-auto"><h2 className="mb-4 font-display text-xl font-semibold">Recent activity</h2>
            <table className="w-full text-sm"><tbody>{audit.map((a, i) => (<tr key={i} className="border-t border-edge"><td className="whitespace-nowrap py-2 text-mist">{new Date(a.ts).toLocaleString()}</td><td>{a.actor}</td><td className="text-iris">{a.action}</td><td className="text-mist">{a.detail}</td></tr>))}</tbody></table></Panel>
        </div>
      </div>
    </>
  );
}
