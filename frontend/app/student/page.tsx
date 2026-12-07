"use client";
import { useEffect, useState } from "react";
import { ErrorNote, Panel, RoleGate, Stat, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { api, StudentRecord } from "@/lib/api";
import { bandColor, pct } from "@/lib/risk";

export default function StudentHome() {
  const { user } = useAuth();
  const [record, setRecord] = useState<StudentRecord | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (user?.role !== "student") return;
    api.studentRecord().then(setRecord).catch((e) => setErr(e.message));
  }, [user?.role]);

  return (
    <RoleGate allow={["student"]} role={user?.role}>
      <Title title="Your student risk record" sub="This private view only shows the record linked to your student ID." />
      {err && <div className="mb-4"><ErrorNote msg={err} /></div>}
      {record ? (
        <Panel className="max-w-xl space-y-5">
          <div className="text-sm text-mist">Student ID <span className="ml-2 text-white">{record.student_id}</span></div>
          <Stat label="Risk probability" value={pct(record.probability)} color={bandColor(record.risk_band)} />
          <div className="flex items-center justify-between rounded-2xl border border-edge px-4 py-3">
            <span className="text-sm text-mist">Risk band</span>
            <span className="font-display text-lg font-semibold" style={{ color: bandColor(record.risk_band) }}>{record.risk_band}</span>
          </div>
          <p className="text-xs leading-relaxed text-mist">This is an early-support signal, not a diagnosis or a measure of your potential. Contact your school counselor if you would like to discuss it.</p>
        </Panel>
      ) : !err ? <p className="text-sm text-mist">Loading your record…</p> : null}
    </RoleGate>
  );
}
