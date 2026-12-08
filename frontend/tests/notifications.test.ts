import { describe, expect, it, vi } from "vitest";
import {
  dismissNotificationPanel,
  monitoringNotifications,
  notificationStorageKey,
  riskNotifications,
  studentNotifications,
} from "../lib/notifications";

describe("notification mappings", () => {
  it("only creates staff alerts for high risk and does not expose prediction identifiers", () => {
    const items = riskNotifications([
      { prediction_id: "prediction-123", timestamp: "2026-12-08T05:00:00Z", probability: 0.91, risk_band: "High" },
      { prediction_id: "prediction-456", timestamp: "2026-12-08T04:00:00Z", probability: 0.4, risk_band: "Medium" },
    ]);

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: "High-risk prediction", href: "/", tone: "risk" });
    expect(items[0].description).not.toContain("prediction-123");
    expect(items[0].description).toContain("91%");
  });

  it("phrases the student notification as their own status without including their identifier", () => {
    const items = studentNotifications({ student_id: "student-731", probability: 0.72, risk_band: "High", model_version: "v1" });

    expect(items[0]).toMatchObject({ title: "Your current risk status", href: "/student", tone: "personal" });
    expect(items[0].description).toMatch(/your current risk/i);
    expect(items[0].description).not.toContain("student-731");
  });

  it("maps monitoring alerts only to the monitoring page and scopes read state by role and user", () => {
    expect(monitoringNotifications(["Drift threshold exceeded"])[0]).toMatchObject({
      title: "System monitoring alert",
      description: "Drift threshold exceeded",
      href: "/monitor",
    });
    expect(notificationStorageKey(7, "admin")).not.toBe(notificationStorageKey(7, "teacher"));
    expect(notificationStorageKey(7, "admin")).not.toBe(notificationStorageKey(8, "admin"));
  });

  it("keeps monitoring alert IDs stable across reorder and insertion", () => {
    const original = monitoringNotifications(["Drift threshold exceeded", "Feedback accuracy dropped"]);
    const updated = monitoringNotifications([
      "New alert",
      "Feedback accuracy dropped",
      "Drift threshold exceeded",
    ]);

    expect(updated[1].id).toBe(original[1].id);
    expect(updated[2].id).toBe(original[0].id);
    const readIds = new Set([original[0].id]);
    expect(updated.map((item) => readIds.has(item.id))).toEqual([false, false, true]);
    expect(new Set(updated.map((item) => item.id)).size).toBe(updated.length);
    expect(updated[0].id).not.toContain("New alert");
  });

  it.each([
    ["outside-pointer", false],
    ["bell-toggle", false],
    ["escape", true],
    ["close-button", true],
  ] as const)("restores bell focus after %s dismissal only when explicit", (reason, shouldFocus) => {
    const close = vi.fn();
    const focusBell = vi.fn();

    dismissNotificationPanel(reason, close, focusBell);

    expect(close).toHaveBeenCalledOnce();
    expect(focusBell).toHaveBeenCalledTimes(shouldFocus ? 1 : 0);
  });
});
