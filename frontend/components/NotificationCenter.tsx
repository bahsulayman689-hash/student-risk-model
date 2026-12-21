"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, Check, CheckCheck, Loader2, RefreshCw, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  monitoringNotifications,
  dismissNotificationPanel,
  NotificationDismissalReason,
  NotificationItem,
  notificationStorageKey,
  notificationPanelPosition,
  riskNotifications,
  studentReportNotifications,
  studentNotifications,
} from "@/lib/notifications";

const REFRESH_MS = 15_000;

function readStoredIds(key: string): Set<string> {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function saveReadIds(key: string, ids: Set<string>) {
  try {
    window.localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    // Keep read state in memory when browser storage is unavailable.
  }
}

export default function NotificationCenter() {
  const { user } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [panelPosition, setPanelPosition] = useState<{ left: number; top: number } | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const storageKey = user ? notificationStorageKey(user.id, user.role) : "";

  const dismissPanel = useCallback((reason: NotificationDismissalReason) => {
    dismissNotificationPanel(reason, () => setOpen(false), () => bellRef.current?.focus());
  }, []);

  const refresh = useCallback(async (signal: AbortSignal) => {
    if (!user) return;
    try {
      let nextItems: NotificationItem[];
      if (user.role === "student") {
        const record = await api.studentRecord(signal);
        nextItems = studentNotifications(record);
      } else if (user.role === "admin") {
        const [recent, monitoring, reports] = await Promise.all([
          api.recent(signal), api.monitoring(signal), api.adminStudentReportNotifications(signal),
        ]);
        nextItems = [...studentReportNotifications(reports), ...riskNotifications(recent), ...monitoringNotifications(monitoring.alerts)];
      } else {
        const recent = await api.recent(signal);
        nextItems = riskNotifications(recent);
      }
      if (signal.aborted) return;
      setItems(nextItems);
      const currentIds = new Set(nextItems.map((item) => item.id));
      setReadIds((current) => {
        const next = new Set([...current].filter((id) => currentIds.has(id)));
        if (next.size !== current.size) saveReadIds(storageKey, next);
        return next;
      });
      setError("");
    } catch (reason) {
      if (signal.aborted) return;
      setError(reason instanceof Error ? reason.message : "Unable to load notifications.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [storageKey, user]);

  const load = useCallback(() => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    void refresh(controller.signal);
  }, [refresh]);

  useEffect(() => {
    setOpen(false);
    setItems([]);
    setError("");
    setLoading(true);
    setReadIds(storageKey ? readStoredIds(storageKey) : new Set());
    if (!user) {
      setLoading(false);
      return;
    }
    load();
    const interval = window.setInterval(load, REFRESH_MS);
    return () => {
      window.clearInterval(interval);
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [load, storageKey, user]);

  useEffect(() => {
    if (!open) return;
    const updatePanelPosition = () => {
      const bell = bellRef.current;
      if (!bell) return;
      const bounds = bell.getBoundingClientRect();
      setPanelPosition(notificationPanelPosition(bounds, window.innerWidth, window.innerHeight));
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        dismissPanel("escape");
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        dismissPanel("outside-pointer");
      }
    };
    window.addEventListener("resize", updatePanelPosition);
    window.addEventListener("scroll", updatePanelPosition, true);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("resize", updatePanelPosition);
      window.removeEventListener("scroll", updatePanelPosition, true);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [dismissPanel, open]);

  const markRead = (id: string) => {
    setReadIds((current) => {
      const next = new Set(current).add(id);
      saveReadIds(storageKey, next);
      return next;
    });
  };

  const markAllRead = () => {
    const next = new Set(readIds);
    items.forEach((item) => next.add(item.id));
    setReadIds(next);
    saveReadIds(storageKey, next);
  };

  const unreadCount = items.reduce((count, item) => count + (readIds.has(item.id) ? 0 : 1), 0);

  if (!user) return null;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={bellRef}
        type="button"
        onClick={() => {
          if (open) dismissPanel("bell-toggle");
          else {
            const bounds = bellRef.current?.getBoundingClientRect();
            if (bounds) {
              setPanelPosition(notificationPanelPosition(bounds, window.innerWidth, window.innerHeight));
            }
            setOpen(true);
          }
        }}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        aria-controls="sentinel-notifications-panel"
        title="Notifications"
        className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-edge bg-surface/60 text-mist transition hover:border-iris hover:text-iris"
      >
        <Bell size={18} aria-hidden="true" />
        {unreadCount > 0 && (
          <span aria-hidden="true" className="absolute -right-1 -top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-panel bg-coral px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          id="sentinel-notifications-panel"
          aria-label="Notification center"
          style={{
            left: panelPosition?.left ?? 8,
            top: panelPosition?.top ?? 8,
            maxHeight: `calc(100dvh - ${panelPosition?.top ?? 8}px - 1rem)`,
          }}
          className="panel fixed z-50 flex w-[min(22rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl shadow-2xl"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-edge px-4 py-3.5">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold">Notifications</h2>
              {unreadCount > 0 && <span className="rounded-full bg-coral/15 px-2 py-0.5 text-xs font-semibold text-coral">{unreadCount} new</span>}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={markAllRead}
                disabled={unreadCount === 0}
                className="rounded-lg px-2 py-1.5 text-xs font-medium text-mist transition hover:bg-white/5 hover:text-iris disabled:cursor-not-allowed disabled:opacity-40"
              >
                Mark all read
              </button>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => dismissPanel("close-button")}
                className="grid h-8 w-8 place-items-center rounded-lg text-mist transition hover:bg-white/5 hover:text-white"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </header>

          {error && (
            <div role="alert" className="m-3 flex max-h-32 shrink-0 items-start gap-2 overflow-y-auto rounded-xl border border-coral/40 bg-coral/10 p-3 text-sm text-coral">
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p>Couldn’t refresh notifications: {error}</p>
                <button type="button" onClick={load} className="mt-2 inline-flex items-center gap-1.5 font-semibold underline underline-offset-2">
                  <RefreshCw size={13} /> Try again
                </button>
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div role="status" className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-mist">
                <Loader2 size={16} className="animate-spin" /> Checking for updates
              </div>
            ) : items.length === 0 && !error ? (
              <div className="px-5 py-10 text-center">
                <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-mint/10 text-mint"><Check size={19} /></span>
                <p className="mt-3 font-semibold">You’re all caught up</p>
                <p className="mt-1 text-sm text-mist">New updates will appear here.</p>
              </div>
            ) : (
              <ul>
                {items.map((item) => {
                  const isRead = readIds.has(item.id);
                  const accent = item.tone === "risk" ? "text-coral" : item.tone === "system" ? "text-amber" : "text-iris";
                  return (
                    <li key={item.id} className={`border-b border-edge last:border-b-0 ${isRead ? "" : "bg-iris/[0.045]"}`}>
                      <div className="flex items-start gap-3 px-4 py-3.5">
                        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${item.tone === "risk" ? "bg-coral/10" : item.tone === "system" ? "bg-amber/10" : "bg-iris/10"} ${accent}`}>
                          {item.tone === "risk" ? <AlertTriangle size={16} /> : item.tone === "system" ? <Bell size={16} /> : <CheckCheck size={16} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link href={item.href} onClick={() => setOpen(false)} className={`block text-sm font-semibold leading-snug hover:text-iris ${isRead ? "text-mist" : ""}`}>
                            {item.title}
                          </Link>
                          <p className="mt-1 text-sm leading-snug text-mist">{item.description}</p>
                          {item.timestamp && <time dateTime={item.timestamp} className="mt-1.5 block text-xs text-mist/80">{new Date(item.timestamp).toLocaleString()}</time>}
                        </div>
                        {!isRead && (
                          <button
                            type="button"
                            onClick={() => markRead(item.id)}
                            aria-label={`Mark “${item.title}” as read`}
                            title="Mark as read"
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-mist transition hover:bg-white/5 hover:text-mint"
                          >
                            <Check size={16} />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <footer className="flex shrink-0 items-center justify-between border-t border-edge px-4 py-2.5 text-xs text-mist">
            <span>Refreshes every 15 seconds</span>
            <button type="button" onClick={load} aria-label="Refresh notifications" title="Refresh now" className="rounded-lg p-1.5 transition hover:bg-white/5 hover:text-iris">
              <RefreshCw size={14} />
            </button>
          </footer>
        </section>
      )}
    </div>
  );
}
