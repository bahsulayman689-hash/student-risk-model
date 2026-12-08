import { Monitoring, Role, StudentRecord } from "@/lib/api";
import { pct } from "./risk";

export type NotificationItem = {
  id: string;
  title: string;
  description: string;
  timestamp?: string;
  href: string;
  tone: "risk" | "system" | "personal";
};

export type NotificationDismissalReason = "escape" | "close-button" | "outside-pointer" | "bell-toggle";

export function dismissNotificationPanel(
  reason: NotificationDismissalReason,
  close: () => void,
  focusBell: () => void,
): void {
  close();
  if (reason === "escape" || reason === "close-button") focusBell();
}

type RecentPrediction = {
  prediction_id: string;
  timestamp: string;
  probability: number;
  risk_band: string;
};

export function studentNotifications(record: StudentRecord): NotificationItem[] {
  return [{
    id: "student-current-risk",
    title: "Your current risk status",
    description: `Your current risk is ${record.risk_band.toLowerCase()} at ${pct(record.probability)}.`,
    href: "/student",
    tone: "personal",
  }];
}

export function riskNotifications(records: RecentPrediction[]): NotificationItem[] {
  return records
    .filter((record) => record.risk_band === "High")
    .map((record) => ({
      id: `risk:${record.prediction_id}`,
      title: "High-risk prediction",
      description: `A recent prediction has a high risk score of ${pct(record.probability)}.`,
      timestamp: record.timestamp,
      href: "/",
      tone: "risk" as const,
    }));
}

function monitoringAlertId(alert: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < alert.length; index += 1) {
    const code = alert.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ (code + index), 0x85ebca6b);
  }
  const hash = `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
  return `monitoring-alert:${hash}`;
}

export function monitoringNotifications(alerts: Monitoring["alerts"]): NotificationItem[] {
  return alerts.map((alert) => ({
    id: monitoringAlertId(alert),
    title: "System monitoring alert",
    description: alert,
    href: "/monitor",
    tone: "system",
  }));
}

export function notificationStorageKey(userId: number, role: Role): string {
  return `sentinel-notifications:v1:${role}:${userId}`;
}
