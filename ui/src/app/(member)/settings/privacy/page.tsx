"use client";

import { useRouter } from "next/navigation";
import type { ProfileVisibility } from "@/contracts";
import { useSession } from "@/stores/session";
import { useUpdateSettings } from "@/hooks/use-profile";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { OptionRow, ToggleRow } from "@/components/ui/rows";
import { Notice } from "@/components/layout/states";
import { errorMessage } from "@/lib/http";

const OPTIONS: { v: ProfileVisibility; title: string; desc: string }[] = [
  { v: "MEMBERS", title: "Everyone", desc: "Your profile can be seen by all members." },
  { v: "PREMIUM", title: "Premium members only", desc: "Only Premium Members can see your profile." },
  { v: "HIDDEN", title: "Hidden", desc: "Only visible to the matchmaker team." },
];

export default function PrivacySettingsPage() {
  const router = useRouter();
  const s = useSession((x) => x.me)!.settings;
  const update = useUpdateSettings();
  return (
    <div className="pb-6">
      <PageHeader title="Profile Privacy" subtitle="Control who can see your information and activity on Chibi." />
      <fieldset disabled={update.isPending} className="px-4 space-y-3">
        {update.error && <Notice tone="error">{errorMessage(update.error)}</Notice>}
        <Section title="Profile Visibility">
          <div className="space-y-2.5">
            {OPTIONS.map((o) => (
              <OptionRow key={o.v} title={o.title} desc={o.desc} selected={s.profileVisibility === o.v} onSelect={() => update.mutate({ profileVisibility: o.v })} />
            ))}
          </div>
        </Section>
        <ToggleRow title="Show me in Discover Members" desc="Let Premium members find your profile." checked={s.showInDiscover} onChange={(v) => update.mutate({ showInDiscover: v })} />
        <ToggleRow
          title="Open to matchmaking"
          desc="Allow our matchmaker team to recommend you. Needs matchmaking consent."
          checked={s.openToMatchmaking}
          onChange={(v) => (v ? router.push("/matchmaking/profile") : update.mutate({ openToMatchmaking: false }))}
        />
        <Notice tone="info">You can change these settings anytime. Some information may still be visible to our matchmaker team to provide better matchmaking service.</Notice>
      </fieldset>
    </div>
  );
}
