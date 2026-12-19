"use client";

import { useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { useSession } from "@/stores/session";
import { useUpdateSettings } from "@/hooks/use-profile";
import { currentPushSubscription, disablePush, enablePush, isStandalone, pushSupported } from "@/lib/push";
import { errorMessage } from "@/lib/http";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { Notice } from "@/components/layout/states";
import { ToggleRow } from "@/components/ui/rows";

const GROUPS: { title: string; items: { k: string; title: string; desc: string }[] }[] = [
  {
    title: "Events",
    items: [{ k: "push.EVENT", title: "Event updates", desc: "New official events, reminders, and changes or cancellations." }],
  },
  {
    title: "Chat",
    items: [{ k: "push.MESSAGE", title: "New messages & requests", desc: "Direct messages and when someone asks to start a chat." }],
  },
  {
    title: "Matchmaking",
    items: [{ k: "push.MATCHMAKING", title: "Matchmaker updates", desc: "Consultation, package, recommendation, and introduction news." }],
  },
  {
    title: "Account and safety",
    items: [
      { k: "push.PAYMENT", title: "Payments", desc: "Invoices, payment review results, and refunds." },
      { k: "push.SUBSCRIPTION", title: "Premium", desc: "Renewal reminders and grace period notices." },
    ],
  },
];

export default function NotificationSettingsPage() {
  const s = useSession((x) => x.me)!.settings;
  const update = useUpdateSettings();
  const [push, setPush] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void currentPushSubscription().then((sub) => setPush(!!sub)).catch((err) => setError(errorMessage(err)));
  }, []);
  const on = (k: string) => s.notificationPrefs[k] !== false;

  return (
    <div className="pb-6">
      <PageHeader title="Notifications" subtitle="Choose what Chibi may send you, and how." />
      <div className="px-4 space-y-3">
        {error && <Notice tone="error">{error}</Notice>}
        {update.error && <Notice tone="error">{errorMessage(update.error)}</Notice>}
        <Section title="Channels">
          {pushSupported() ? (
            <ToggleRow
              title="Push notifications"
              desc={isStandalone() ? "On this device." : "On iPhone, add Chibi to Home Screen first."}
              checked={!!push}
              onChange={async (v) => {
                setError(null);
                try {
                  if (v) await enablePush();
                  else await disablePush();
                  setPush(v);
                } catch (e) {
                  setError(errorMessage(e));
                }
              }}
            />
          ) : (
            <Notice tone="info">This browser does not support push notifications yet.</Notice>
          )}
        </Section>
        {GROUPS.map((g) => (
          <Section key={g.title} title={g.title}>
            <div className="space-y-2.5">
              {g.items.map((i) => (
                <ToggleRow key={i.k} title={i.title} desc={i.desc} checked={on(i.k)} onChange={(v) => update.mutate({ notificationPrefs: { [i.k]: v } })} />
              ))}
            </div>
          </Section>
        ))}
        <p className="rounded-2xl bg-[#E8F0FF] text-xs text-[#5B6485] p-3 flex items-start gap-2">
          <Shield className="w-4 h-4 text-[#0B63F6] shrink-0" /> Safety and account notifications are always delivered.
        </p>
      </div>
    </div>
  );
}
