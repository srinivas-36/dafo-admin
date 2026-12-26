"use client";

import { useEffect, useState } from "react";
import { PageFrame } from "@/components/layout/PageFrame";
import { ApiError, apiRequest } from "@/lib/api";

type PushCooldown = {
  enabled: boolean;
  duration_seconds: number;
};

export default function PushCooldownPage() {
  const [enabled, setEnabled] = useState(true);
  const [seconds, setSeconds] = useState("300");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    apiRequest<PushCooldown>("/api/v1/matching/push-cooldown/")
      .then((data) => {
        if (cancelled) return;
        setEnabled(data.enabled);
        setSeconds(String(data.duration_seconds));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load the setting.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    const duration = Number(seconds);
    if (!Number.isInteger(duration) || duration < 0) {
      setError("Duration must be a whole number of seconds.");
      setSaving(false);
      return;
    }
    try {
      const saved = await apiRequest<PushCooldown>("/api/v1/matching/push-cooldown/", {
        method: "PATCH",
        body: { enabled, duration_seconds: duration },
      });
      setEnabled(saved.enabled);
      setSeconds(String(saved.duration_seconds));
      setMessage(saved.enabled ? `Hold is on for ${saved.duration_seconds} seconds.` : "Hold is off.");
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : "Could not save the setting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageFrame
      title="Notification hold"
      subtitle="Limit how often a matched person gets a push. They still see every incoming request."
      breadcrumbs={[{ label: "Matching" }, { label: "Notification hold" }]}
    >
      <section className="max-w-xl rounded-[20px] border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-md)]">
        {loading ? (
          <p className="text-sm text-[var(--muted)]">Loading…</p>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-semibold">Rule enabled</span>
                <span className="block text-xs text-[var(--muted)]">
                  Off sends a push for every incoming request.
                </span>
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
                className="h-5 w-5"
              />
            </label>
            <label className="block">
              <span className="block text-sm font-semibold">Duration in seconds</span>
              <span className="mb-2 block text-xs text-[var(--muted)]">300 seconds is 5 minutes.</span>
              <input
                type="number"
                min={0}
                max={86400}
                value={seconds}
                onChange={(event) => setSeconds(event.target.value)}
                disabled={!enabled}
                className="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-50"
              />
            </label>
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </form>
        )}
      </section>
    </PageFrame>
  );
}
