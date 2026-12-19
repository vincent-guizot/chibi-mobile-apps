"use client";

import { useState } from "react";
import { Search, Users } from "lucide-react";
import { GroupCategory, LABELS } from "@/contracts";
import { useGroupList, useMyGroups } from "@/hooks/use-groups";
import { GroupCard } from "@/components/groups/GroupCard";
import { useAccess } from "@/stores/session";
import { useDebounced } from "@/hooks/use-debounced";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingBlock, Notice } from "@/components/layout/states";

export default function GroupsPage() {
  const { isPremium } = useAccess();
  const [category, setCategory] = useState<GroupCategory | undefined>();
  const [q, setQ] = useState("");
  const list = useGroupList(category, useDebounced(q) || undefined);
  const mine = useMyGroups();

  const [tab, setTab] = useState<"discover" | "mine">("discover");
  const myList = (mine.data ?? []).filter((g) => g.membership);

  return (
    <div className="pb-6">
      <PageHeader title="Groups" subtitle="Official Chibi groups. Created and managed by Chibi staff." />
      <div className="px-4 space-y-3">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white shadow-sm">
          {([["discover", "Discover"], ["mine", "My Groups"]] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`h-10 rounded-full text-sm font-bold ${tab === id ? "bg-[#0B63F6] text-white shadow-md shadow-blue-500/25" : "text-[#0B1A7C]"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {!isPremium && <Notice tone="warning">Joining official groups is part of Premium Membership. You can still preview every group.</Notice>}

        {tab === "mine" ? (
          myList.length ? (
            <div className="grid grid-cols-2 gap-3">
              {myList.map((g) => (
                <GroupCard key={g.id} group={g} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No groups joined"
              description="Official groups are created by Chibi staff. Joining is part of Premium Membership."
              action={{ label: "See official groups", href: "/groups" }}
            />
          )
        ) : (
          <div className="space-y-2.5">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search groups..." icon={<Search className="w-4 h-4" />} />
            <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pb-1">
              {[undefined, ...Object.values(GroupCategory)].map((c) => (
                <button
                  key={c ?? "all"}
                  onClick={() => setCategory(c)}
                  className={`shrink-0 px-3.5 h-9 rounded-full text-xs font-bold ${category === c ? "bg-[#0B63F6] text-white" : "bg-white text-[#0B1A7C] shadow-sm"}`}
                >
                  {c ? LABELS.groupCategory[c] : "All"}
                </button>
              ))}
            </div>
            {list.isLoading ? (
              <LoadingBlock />
            ) : list.isError ? (
              <ErrorState error={list.error} onRetry={() => list.refetch()} />
            ) : list.data?.items.length ? (
              <div className="grid grid-cols-2 gap-3">
                {list.data.items.map((g) => (
                  <GroupCard key={g.id} group={g} />
                ))}
              </div>
            ) : (
              <EmptyState icon={Users} title="No results" description="Check the spelling, or try a wider filter." />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
