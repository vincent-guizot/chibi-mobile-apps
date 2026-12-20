"use client";

import { Calendar, CreditCard, Crown, FileText, Flag, Headphones, Lock, MessageSquare, Search, Shield, Users, Diamond, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { PageHeader, Section } from "@/components/layout/PageHeader";
import { MenuRow, SOFT, type Tone } from "@/components/ui/rows";
import { Input } from "@/components/ui/input";

const TOPICS: { icon: typeof Crown; tone: Tone; title: string; desc: string; href: string }[] = [
  { icon: Crown, tone: "amber", title: "Membership and Premium", desc: "What Premium includes, upgrading, renewal, and cancelling.", href: "/profile/premium" },
  { icon: Calendar, tone: "blue", title: "Events", desc: "How to confirm attendance, cancel, and what happens when an event is full.", href: "/events" },
  { icon: Users, tone: "green", title: "Groups", desc: "Who can join official groups and how group chats work.", href: "/groups" },
  { icon: MessageSquare, tone: "purple", title: "Chat and privacy", desc: "Message requests, who can message you, blocking and reporting.", href: "/settings/messages" },
  { icon: Diamond, tone: "pink", title: "Matchmaking", desc: "How the assisted service works, packages, and introductions.", href: "/matchmaking" },
  { icon: CreditCard, tone: "slate", title: "Payments and receipts", desc: "Bank transfer, invoices, failed payments, and refunds policy.", href: "/profile/payments" },
];

export default function HelpPage() {
  const [q, setQ] = useState("");
  const topics = TOPICS.filter((t) => `${t.title} ${t.desc}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="pb-6">
      <PageHeader title="Help & Support" subtitle="Find an answer, or talk to the Chibi team." />
      <div className="px-4 space-y-4">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help topics..." icon={<Search className="w-4 h-4" />} />
        <Section title="Popular topics">
          <div className="space-y-2.5">
            {topics.map((t) => (
              <MenuRow key={t.title} href={t.href} icon={t.icon} tone={t.tone} title={t.title} desc={t.desc} />
            ))}
            {topics.length === 0 && <p className="text-sm text-[#5B6485]">Tidak ada topik yang cocok.</p>}
          </div>
        </Section>
        <Section title="Contact us">
          <div className={`${SOFT} p-3.5 space-y-3`}>
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-xl bg-[#E3EEFF] text-[#0B63F6] flex items-center justify-center">
                <Headphones className="w-5 h-5" />
              </span>
              <div>
                <p className="text-[15px] font-extrabold text-[#0B1A7C]">Chibi Support</p>
                <p className="text-xs text-[#5B6485]">Monday to Friday, 09:00 – 18:00 WIB. We reply within 1 working day.</p>
              </div>
            </div>
            <a href="mailto:support@chibi.id" className="block text-center h-11 leading-[44px] rounded-full bg-[#0B63F6] text-white font-bold text-sm">
              Email us
            </a>
          </div>
        </Section>
        <Section title="Report a problem">
          <div className="space-y-2.5">
            <MenuRow href="/safety/report" icon={Flag} tone="red" title="Report a member" desc="Harassment, spam, fake profile, or unsafe behaviour." />
          </div>
        </Section>
        <Section title="Good to know">
          <div className="space-y-2.5">
            <MenuRow href="/guidelines" icon={FileText} tone="purple" title="Community Guidelines" />
            <MenuRow href="/safety" icon={Shield} tone="green" title="Privacy & Safety" />
            {process.env.NEXT_PUBLIC_TERMS_URL && <MenuRow href={process.env.NEXT_PUBLIC_TERMS_URL} icon={FileText} tone="slate" title="Terms of Service" />}
            {process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL && <MenuRow href={process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL} icon={Lock} tone="slate" title="Privacy Policy" />}
          </div>
        </Section>
        <p className="rounded-2xl bg-[#FFF4D6] text-[#8A5A00] text-xs p-3 flex items-start gap-2">
          <TriangleAlert className="w-4 h-4 shrink-0" /> Chibi staff never ask for your password or for payment outside the app. Report anyone who does.
        </p>
      </div>
    </div>
  );
}
