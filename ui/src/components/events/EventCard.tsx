import Link from "next/link";
import { ArrowRight, Clock, Crown, MapPin } from "lucide-react";
import { LABELS, type EventCardView, type RegistrationState } from "@/contracts";
import { dateLabel, priceLabel, shortDate, timeRange } from "@/lib/format";

export const STATE_LABEL: Record<RegistrationState, { text: string; tone: string }> = {
  OPEN: { text: "Terbuka", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  PREMIUM_EARLY_ACCESS: { text: "Early access Premium", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  PREMIUM_ONLY: { text: "Khusus Premium", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  NOT_YET_OPEN: { text: "Segera dibuka", tone: "bg-slate-50 text-slate-600 border-slate-200" },
  FULL_WAITLIST: { text: "Penuh · waitlist", tone: "bg-orange-50 text-orange-700 border-orange-200" },
  CLOSED: { text: "Registrasi ditutup", tone: "bg-slate-100 text-slate-600 border-slate-200" },
  CANCELLED: { text: "Dibatalkan", tone: "bg-red-50 text-red-600 border-red-200" },
  PAST: { text: "Selesai", tone: "bg-slate-100 text-slate-500 border-slate-200" },
};

export function EventCard({ event, compact = false }: { event: EventCardView; compact?: boolean }) {
  const state = STATE_LABEL[event.registrationState];
  const mine = event.myRegistration;
  if (compact) {
    return (
      <Link href={`/events/${event.id}`} className="flex gap-3 rounded-2xl bg-white p-2.5 shadow-sm hover:shadow-md">
        <div className="relative w-[38%] shrink-0 rounded-xl overflow-hidden bg-tint-blue">
          {event.coverUrl && <img src={event.coverUrl} alt="" className="absolute inset-0 size-full object-cover" />}
          <span className="absolute bottom-2 left-2 right-2 w-fit rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-primary">{LABELS.eventCategory[event.category]}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5 py-1">
          <h4 className="text-[15px] font-extrabold leading-tight text-navy-ink [overflow-wrap:anywhere]">{event.title}</h4>
          <p className="flex gap-1.5 text-[11px] text-muted"><Clock className="size-3.5 mt-0.5 shrink-0" />{dateLabel(event.startsAt)}<br />{timeRange(event.startsAt, event.endsAt)}</p>
          <p className="flex gap-1.5 text-[11px] text-muted"><MapPin className="size-3.5 mt-0.5 shrink-0" /><span className="[overflow-wrap:anywhere]">{event.venueName}, {event.city}</span></p>
          <span className="flex gap-1 items-center text-xs font-bold text-primary">Lihat detail <ArrowRight className="size-3.5" /></span>
        </div>
      </Link>
    );
  }
  return (
    <Link
      href={`/events/${event.id}`}
      className="group block rounded-2xl bg-white shadow-[0_2px_10px_rgba(30,70,160,0.08)] overflow-hidden hover:shadow-md transition-all"
    >
      <div className="relative w-full overflow-hidden bg-slate-100 h-40">
        {event.coverUrl && (
          <img src={event.coverUrl} alt={event.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
        )}
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0B63F6] text-white shadow-sm">
            {LABELS.eventCategory[event.category]}
          </span>
          {event.isPremiumOnly && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-amber-950 flex items-center gap-1">
              <Crown className="w-3 h-3" /> Premium
            </span>
          )}
        </div>
        <div className="absolute top-2.5 right-2.5 w-11 rounded-xl bg-white/95 text-center py-1 shadow-sm">
          <span className="block text-[9px] font-bold text-[#0B63F6] uppercase">{shortDate(event.startsAt).split(" ")[1]}</span>
          <span className="block text-sm font-extrabold text-[#0B1A7C] leading-none">{shortDate(event.startsAt).split(" ")[0]}</span>
        </div>
      </div>
      <div className="p-3.5 space-y-2">
        <div>
          <h4 className="text-sm font-bold text-[#0B1A7C] leading-snug [overflow-wrap:anywhere]">{event.title}</h4>
          {event.subtitle && <p className="text-[11px] text-[#5B6485] [overflow-wrap:anywhere]">{event.subtitle}</p>}
        </div>
        <div className="space-y-1 text-[11px] text-[#5B6485]">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#0B63F6] shrink-0" />
            <span>
              {dateLabel(event.startsAt)} · {timeRange(event.startsAt, event.endsAt)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#0B63F6] shrink-0" />
            <span className="[overflow-wrap:anywhere]">
              {event.venueName}, {event.city}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 items-center justify-between pt-2 border-t border-[#E6ECF8]">
          <div className="flex items-center gap-2">
            {event.attendeePreview.length > 0 && (
              <div className="flex -space-x-1.5">
                {event.attendeePreview.slice(0, 3).map((av) => (
                  <img key={av} src={av} alt="" className="w-5 h-5 rounded-full border-2 border-white object-cover" />
                ))}
              </div>
            )}
            <span className="text-[11px] text-[#5B6485] font-medium">
              {event.registeredCount}
              {event.capacity ? `/${event.capacity}` : ""} ikut
            </span>
          </div>
          {mine ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#E3EEFF] text-[#0B63F6]">
              {LABELS.registrationStatus[mine.status]}
            </span>
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${state.tone}`}>{state.text}</span>
              <span className="text-[11px] font-extrabold text-[#0B1A7C]">{priceLabel(event.price)}</span>
              <span className="px-3 py-1.5 rounded-full bg-[#0B63F6] text-white text-[11px] font-bold flex items-center gap-1">View Details <ArrowRight className="w-3 h-3" /></span>
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
