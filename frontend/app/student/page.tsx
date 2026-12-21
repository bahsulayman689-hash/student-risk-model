"use client";
import { FormEvent, useEffect, useState } from "react";
import { Check, Loader2, Save, ShieldCheck } from "lucide-react";
import { ErrorNote, Panel, RoleGate, Stat, Title } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { api, StudentProfile, StudentRecord } from "@/lib/api";
import { bandColor, pct } from "@/lib/risk";

const EMPTY_PROFILE: StudentProfile = {
  student_phone: "",
  guardian_name: "",
  guardian_email: "",
  guardian_phone: "",
};

export default function StudentHome() {
  const { user } = useAuth();
  const [record, setRecord] = useState<StudentRecord | null>(null);
  const [recordError, setRecordError] = useState("");
  const [profile, setProfile] = useState<StudentProfile>(EMPTY_PROFILE);
  const [profileError, setProfileError] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user?.role !== "student") return;
    let active = true;
    api.studentRecord().then((value) => { if (active) setRecord(value); })
      .catch((error) => { if (active) setRecordError(error.message); });
    api.studentProfile().then((value) => { if (active) { setProfile(value); setProfileReady(true); } })
      .catch((error) => { if (active) setProfileError(error.message); })
      .finally(() => { if (active) setProfileLoading(false); });
    return () => { active = false; };
  }, [user?.role]);

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setProfileError("");
    try {
      setProfile(await api.saveStudentProfile(profile));
      setSaved(true);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to save your details.");
    } finally {
      setSaving(false);
    }
  };

  const input = "mt-1 w-full rounded-xl border border-edge bg-surface/60 px-3 py-2.5 text-sm outline-none transition focus:border-iris focus:ring-2 focus:ring-iris/20";

  return (
    <RoleGate allow={["student"]} role={user?.role}>
      <Title title="Your student page" sub="Keep your contact details current and review the private student record linked to your account." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(18rem,.85fr)]">
        <Panel>
          <div className="mb-5 flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-iris/10 text-iris"><ShieldCheck size={19} aria-hidden="true" /></span>
            <div>
              <h2 className="font-display text-xl font-semibold">Contact &amp; guardian details</h2>
              <p className="mt-1 text-sm leading-relaxed text-mist">Only you can update these details. They help your school reach you or your guardian when support is needed.</p>
            </div>
          </div>

          <dl className="mb-5 grid gap-3 rounded-2xl border border-edge bg-surface/35 p-4 text-sm sm:grid-cols-3">
            <div className="min-w-0"><dt className="text-xs text-mist">Account name</dt><dd className="mt-1 truncate font-medium">{user?.name}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-mist">Student ID</dt><dd className="mt-1 truncate font-medium">{user?.student_id}</dd></div>
            <div className="min-w-0"><dt className="text-xs text-mist">School email</dt><dd className="mt-1 break-all font-medium">{user?.email}</dd></div>
          </dl>

          {profileError && <div className="mb-4"><ErrorNote msg={profileError} /></div>}
          {profileLoading ? (
            <p role="status" className="flex items-center gap-2 py-4 text-sm text-mist"><Loader2 size={16} className="animate-spin" />Loading your contact details…</p>
          ) : !profileReady ? (
            <button type="button" onClick={() => {
              setProfileLoading(true);
              setProfileError("");
              api.studentProfile().then((value) => { setProfile(value); setProfileReady(true); })
                .catch((error) => setProfileError(error.message))
                .finally(() => setProfileLoading(false));
            }} className="rounded-xl border border-edge px-4 py-2.5 text-sm font-medium transition hover:border-iris focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris">
              Try loading again
            </button>
          ) : (
            <form onSubmit={saveProfile} className="space-y-4">
              <label className="block text-sm">Your phone number
                <input type="tel" maxLength={25} autoComplete="tel" value={profile.student_phone} onChange={(event) => { setProfile({ ...profile, student_phone: event.target.value }); setSaved(false); }} className={input} />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm">Guardian name
                  <input maxLength={120} autoComplete="off" value={profile.guardian_name} onChange={(event) => { setProfile({ ...profile, guardian_name: event.target.value }); setSaved(false); }} className={input} />
                </label>
                <label className="block text-sm">Guardian email
                  <input type="email" maxLength={254} autoComplete="email" value={profile.guardian_email} onChange={(event) => { setProfile({ ...profile, guardian_email: event.target.value }); setSaved(false); }} className={input} />
                </label>
              </div>
              <label className="block text-sm">Guardian phone number
                <input type="tel" maxLength={25} autoComplete="tel" value={profile.guardian_phone} onChange={(event) => { setProfile({ ...profile, guardian_phone: event.target.value }); setSaved(false); }} className={input} />
              </label>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-iris px-4 py-2.5 text-sm font-semibold text-ink transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris disabled:cursor-not-allowed disabled:opacity-50">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} aria-hidden="true" />}
                  {saving ? "Saving…" : "Save details"}
                </button>
                {saved && <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-mint"><Check size={16} aria-hidden="true" />Your details are saved.</p>}
              </div>
            </form>
          )}
        </Panel>

        <div>
          {recordError && <div className="mb-4"><ErrorNote msg={recordError} /></div>}
          {record ? (
            <Panel className="space-y-5">
              <div><h2 className="font-display text-xl font-semibold">Your risk record</h2><p className="mt-1 text-sm text-mist">A private early-support signal linked to your student ID.</p></div>
              <Stat label="Risk probability" value={pct(record.probability)} color={bandColor(record.risk_band)} />
              <div className="flex items-center justify-between rounded-2xl border border-edge px-4 py-3">
                <span className="text-sm text-mist">Risk band</span>
                <span className="font-display text-lg font-semibold" style={{ color: bandColor(record.risk_band) }}>{record.risk_band}</span>
              </div>
              <p className="text-xs leading-relaxed text-mist">This is an early-support signal, not a diagnosis or a measure of your potential. Contact your school counselor if you would like to discuss it.</p>
            </Panel>
          ) : !recordError ? <p role="status" className="text-sm text-mist">Loading your record…</p> : null}
        </div>
      </div>
    </RoleGate>
  );
}
