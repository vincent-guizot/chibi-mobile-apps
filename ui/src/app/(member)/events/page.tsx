"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar } from "lucide-react";
import { EventCategory, LABELS } from "@/contracts";
import { useEventList, useMyEvents } from "@/hooks/use-events";
import { EventCard } from "@/components/events/EventCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/layout/states";

const TABS = [
  { id: "upcoming", label: "All Events" },
  { id: "mine", label: "My Events" },
  { id: "saved", label: "Saved" },
  { id: "past", label: "Past Events" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function EventsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get("tab") as Tab) ?? "upcoming";
  const [category, setCategory] = useState<EventCategory | undefined>();

  const all = useEventList(category, tab === "past" ? "past" : "upcoming");
  const mine = useMyEvents(tab === "saved" ? "saved" : "upcoming");
  const query = tab === "mine" || tab === "saved" ? mine : all;
  const items = tab === "mine" || tab === "saved" ? mine.data : all.data?.items;

  return (
    <div className="pb-6">
      <PageHeader title="Events" subtitle="Join exciting events, meet new people, and create unforgettable memories together." />
      <div className="px-4 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => router.replace(`/events?tab=${t.id}`)}
            aria-pressed={tab === t.id}
            className={`grow px-1.5 min-h-10 rounded-full text-[11px] min-[360px]:text-xs font-bold ${tab === t.id ? "bg-[#0B63F6] text-white shadow-md shadow-blue-500/25" : "bg-white text-[#0B1A7C] shadow-sm"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {(tab === "upcoming" || tab === "past") && (
        <div className="flex flex-wrap gap-1.5 pb-1">
          <button
            onClick={() => setCategory(undefined)}
            aria-pressed={!category}
            className={`grow px-2 min-h-9 rounded-full text-xs font-bold ${!category ? "bg-[#DCE8FF] text-[#0B63F6]" : "bg-white text-[#0B1A7C] shadow-sm"}`}
          >
            All
          </button>
          {Object.values(EventCategory).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`grow px-2 min-h-9 rounded-full text-xs font-bold ${category === c ? "bg-[#DCE8FF] text-[#0B63F6]" : "bg-white text-[#0B1A7C] shadow-sm"}`}
            >
              {LABELS.eventCategory[c]}
            </button>
          ))}
        </div>
      )}
      {query.isLoading ? (
        <LoadingBlock />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : items?.length ? (
        <div className="space-y-3">
          {items.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Calendar}
          title={tab === "mine" ? "You have not joined an event yet" : tab === "saved" ? "Nothing saved yet" : "No events yet"}
          description={tab === "mine" ? "Official Chibi events show up here after you confirm your attendance." : tab === "saved" ? "Tap the bookmark icon on an event to keep it here for later." : undefined}
          action={tab !== "upcoming" ? { label: "Browse official events", href: "/events" } : undefined}
        />
      )}
      </div>
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <EventsContent />
    </Suspense>
  );
}
