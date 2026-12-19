import Link from "next/link";
import { BadgeCheck, Users } from "lucide-react";
import { LABELS, type GroupCardView } from "@/contracts";

export function GroupCard({ group }: { group: GroupCardView }) {
  return (
    <Link
      href={`/groups/${group.id}`}
      className="block rounded-2xl bg-white shadow-[0_2px_10px_rgba(30,70,160,0.08)] overflow-hidden hover:shadow-md transition-all"
    >
      <div className="relative h-24 bg-slate-100">
        {group.coverUrl && <img src={group.coverUrl} alt={group.name} className="w-full h-full object-cover" />}
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold bg-white/95 text-[#0B63F6]">
          {LABELS.groupCategory[group.category]}
        </span>
      </div>
      <div className="p-2.5 space-y-1">
        <h4 className="text-xs font-bold text-[#0B1A7C] leading-snug flex items-center gap-1">
          <span className="truncate">{group.name}</span>
          {group.isOfficial && <BadgeCheck className="w-3.5 h-3.5 text-[#0B63F6] shrink-0" />}
        </h4>
        <p className="text-[10px] text-[#5B6485] line-clamp-2 min-h-[26px]">{group.description}</p>
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-[#5B6485] flex items-center gap-1">
            <Users className="w-3 h-3" /> {group.memberCount.toLocaleString("id-ID")}
          </span>
          {group.membership ? (
            <span
              className={`text-[10px] font-bold ${group.membership.status === "FROZEN" ? "text-amber-700" : "text-emerald-700"}`}
            >
              {group.membership.status === "FROZEN" ? "Dibekukan" : "Bergabung"}
            </span>
          ) : (
            <span className="text-[10px] font-bold text-[#0B63F6]">Lihat</span>
          )}
        </div>
      </div>
    </Link>
  );
}
