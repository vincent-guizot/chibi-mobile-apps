"use client";

import { Ban, BookOpen, Eye, Flag, MessageCircle, Shield } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { MenuRow } from "@/components/ui/rows";

export default function SafetyPage() {
  return (
    <div className="pb-6">
      <PageHeader title="Your Safety Matters ♡" subtitle="We're committed to keeping Chibi a safe, respectful, and positive community for everyone." />
      <div className="px-4 space-y-2.5">
        <div className="rounded-2xl bg-[#FFE6EA] p-3.5 flex gap-3">
          <img src="/art/chibi-boy-safety-shield.jpg" alt="" className="w-16 h-16 rounded-2xl object-cover shrink-0" />
          <div>
            <p className="text-base font-extrabold text-[#0B1A7C]">A Safer Community Together</p>
            <p className="text-xs text-[#5B6485] leading-snug">We combine technology, community guidelines, and an active support team to keep Chibi a safe and friendly space.</p>
          </div>
        </div>
        <MenuRow href="/settings/privacy" icon={Eye} tone="green" title="Profile Privacy" desc="Control who can see your information." />
        <MenuRow href="/settings/messages" icon={MessageCircle} tone="purple" title="Who can message me" desc="Limit who may start a chat." />
        <MenuRow href="/safety/blocked" icon={Ban} tone="red" title="Blocked Users" desc="Manage your blocked members." />
        <MenuRow href="/safety/report" icon={Flag} tone="red" title="Report a Member" desc="Help us keep Chibi safe." />
        <MenuRow href="/guidelines" icon={BookOpen} tone="blue" title="Community Guidelines" desc="Read our rules and expectations." />
        <MenuRow href="/help" icon={Shield} tone="amber" title="Help & Support" desc="Talk to the Chibi team." />
      </div>
    </div>
  );
}
