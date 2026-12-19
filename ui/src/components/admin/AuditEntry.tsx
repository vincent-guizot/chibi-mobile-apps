"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Cpu, ShieldCheck, User } from "lucide-react";
import { LABELS, type AuditLogView } from "@/contracts";
import { compactDateTime } from "@/lib/format";
import { Pill, type Tone } from "@/components/admin/ui";

const CATEGORY_TONE: Record<string, Tone> = {
  AUTH: "blue",
  PROFILE: "gray",
  BILLING: "green",
  SUBSCRIPTION: "amber",
  EVENT: "violet",
  GROUP: "violet",
  CHAT: "gray",
  SAFETY: "red",
  MATCHMAKING: "pink",
  ADMIN: "red",
  SYSTEM: "gray",
};

/** Satu baris audit log: siapa, melakukan apa, kapan, dari mana. Bisa dibuka untuk melihat perubahan. */
export function AuditEntry({ log, showActor = true }: { log: AuditLogView; showActor?: boolean }) {
  const [open, setOpen] = useState(false);
  const hasDetail = !!(log.changes || log.metadata || log.userAgent);
  const triggeredBy = log.metadata?.triggeredBy as { id: string; role: string } | undefined;
  const ActorIcon =log.actorType === "SYSTEM" ? Cpu : log.actorType === "STAFF" ? ShieldCheck : User;
  return (
    <div className="px-4 py-3">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-slate-100 text-[#5B6485] flex items-center justify-center shrink-0">
          <ActorIcon className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill tone={CATEGORY_TONE[log.category] ?? "gray"}>{LABELS.auditCategory[log.category]}</Pill>
            <code className="text-[10px] text-[#5B6485] bg-slate-50 px-1.5 rounded">{log.action}</code>
          </div>
          <p className="text-xs text-[#0B1A7C] font-medium">{log.summary}</p>
          <p className="text-[10px] text-[#8A93B5]">
            {compactDateTime(log.occurredAt)} WIB
            {showActor && (
              <>
                {" · "}
                {log.actor ? (
                  <Link href={`/admin/users/${log.actor.id}`} className="font-bold text-[#5B6485] hover:underline">
                    {log.actor.displayName}
                  </Link>
                ) : (
                  "Sistem"
                )}
                {log.actorRole && ` (${log.actorRole})`}
              </>
            )}
            {triggeredBy && (
              <>
                {" · dipicu "}
                <Link href={`/admin/users/${triggeredBy.id}`} className="font-bold text-[#5B6485] hover:underline">
                  staf {triggeredBy.role}
                </Link>
              </>
            )}
            {log.ip && ` · IP ${log.ip}`}
            {log.entityType && ` · ${log.entityType} ${log.entityId ?? ""}`}
          </p>
        </div>
        {hasDetail && (
          <button onClick={() => setOpen(!open)} className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center" aria-label="Detail">
            <ChevronDown className={`w-4 h-4 text-[#8A93B5] transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 ml-11 space-y-1.5">
          {log.changes && <pre className="text-[10px] bg-slate-50 border border-[#E6ECF8] rounded-xl p-2.5 overflow-x-auto">{JSON.stringify(log.changes, null, 2)}</pre>}
          {log.metadata && <pre className="text-[10px] bg-slate-50 border border-[#E6ECF8] rounded-xl p-2.5 overflow-x-auto">{JSON.stringify(log.metadata, null, 2)}</pre>}
          {log.userAgent && <p className="text-[10px] text-[#8A93B5] break-all">{log.userAgent}</p>}
        </div>
      )}
    </div>
  );
}
