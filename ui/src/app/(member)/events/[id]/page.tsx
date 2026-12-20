"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Calendar, Clock, Crown, MapPin, QrCode, Share2, Users } from "lucide-react";
import { LABELS } from "@/contracts";
import { useCancelRegistration, useEventDetail, useRegisterEvent, useToggleSave } from "@/hooks/use-events";
import { STATE_LABEL } from "@/components/events/EventCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { ErrorState, LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Sheet, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { dateLabel, dateTimeLabel, priceLabel, timeRange } from "@/lib/format";
import { errorMessage } from "@/lib/http";

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: e, isLoading, error, refetch } = useEventDetail(id);
  const register = useRegisterEvent();
  const cancel = useCancelRegistration();
  const save = useToggleSave();
  const [confirm, setConfirm] = useState<"register" | "cancel" | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);

  if (isLoading) return <LoadingBlock />;
  if (error || !e)
    return (
      <>
        <PageHeader title="Detail event" back="/events" />
        <ErrorState error={error} onRetry={() => refetch()} />
      </>
    );

  const reg = e.myRegistration;
  const active = reg && ["PENDING_PAYMENT", "CONFIRMED", "WAITLISTED", "ATTENDED"].includes(reg.status);
  const state = STATE_LABEL[e.registrationState];
  const canRegister = ["OPEN", "PREMIUM_EARLY_ACCESS", "FULL_WAITLIST"].includes(e.registrationState);

  const doRegister = async () => {
    setConfirm(null);
    try {
      const res = await register.mutateAsync(e.id);
      if (res.order) return router.push(`/orders/${res.order.id}`);
      setNotice({
        tone: "success",
        text: res.registration.status === "WAITLISTED" ? `Kamu masuk waitlist (urutan ${res.registration.waitlistPosition}).` : "Kamu terdaftar! Sampai jumpa di acara.",
      });
    } catch (err) {
      setNotice({ tone: "error", text: errorMessage(err) });
    }
  };
  const doCancel = async () => {
    setConfirm(null);
    try {
      await cancel.mutateAsync(e.id);
      setNotice({ tone: "info", text: "Pendaftaran dibatalkan." });
    } catch (err) {
      setNotice({ tone: "error", text: errorMessage(err) });
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <PageHeader
        title="Detail event"
        back="/events"
        actions={
          <>
            <button
              onClick={() => save.mutate({ id: e.id, save: !e.isSaved })}
              className="w-9 h-9 rounded-full bg-white border border-[#E6ECF8] flex items-center justify-center"
              aria-label="Simpan event"
            >
              <Bookmark className={`w-4 h-4 ${e.isSaved ? "text-[#0B63F6] fill-[#0B63F6]" : "text-[#2E3A63]"}`} />
            </button>
            <button
              onClick={async () => {
                try {
                  if (navigator.share) await navigator.share({ title: e.title, url: location.href });
                  else {
                    await navigator.clipboard.writeText(location.href);
                    setNotice({ tone: "success", text: "Tautan event disalin." });
                  }
                } catch (err) {
                  if (err instanceof DOMException && err.name === "AbortError") return;
                  setNotice({ tone: "error", text: "Tidak bisa membagikan event. Salin tautan dari browser." });
                }
              }}
              className="w-9 h-9 rounded-full bg-white border border-[#E6ECF8] flex items-center justify-center"
              aria-label="Bagikan"
            >
              <Share2 className="w-4 h-4 text-[#2E3A63]" />
            </button>
          </>
        }
      />
      <div className="flex-1 p-4 space-y-4">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {e.status === "CANCELLED" && <Notice tone="error">Event dibatalkan: {e.cancelReason}</Notice>}

        <div className="relative aspect-[8/5] w-full rounded-2xl overflow-hidden shadow-sm bg-slate-100">
          {e.coverUrl && <img src={e.coverUrl} alt={e.title} className="w-full h-full object-cover" />}
          <div className="absolute top-3 left-3 flex gap-2">
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#0B63F6] text-white">{LABELS.eventType[e.type]}</span>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/95 text-[#2E3A63]">{LABELS.eventCategory[e.category]}</span>
            {e.isPremiumOnly && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-400 text-amber-950 flex items-center gap-1">
                <Crown className="w-3 h-3" /> Premium
              </span>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-3">
          <div>
            <h1 className="text-lg font-extrabold text-[#0B1A7C]">{e.title}</h1>
            {e.subtitle && <p className="text-xs text-[#5B6485] mt-0.5">{e.subtitle}</p>}
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs text-[#2E3A63]">
            <p className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-[#0B63F6] shrink-0" /> {dateLabel(e.startsAt)}
            </p>
            <p className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#0B63F6] shrink-0" /> {timeRange(e.startsAt, e.endsAt)}
            </p>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#0B63F6] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block">{e.venueName}</span>
                <span className="text-[11px] text-[#7682A6]">
                  {e.address}, {e.city}
                </span>
                {e.mapsUrl && (
                  <a href={e.mapsUrl} target="_blank" rel="noreferrer" className="block text-[11px] font-bold text-[#0B63F6]">
                    Buka di Maps
                  </a>
                )}
              </div>
            </div>
          </div>
          {e.publicRegistrationAt && e.registrationState !== "PAST" && (
            <p className="text-[11px] text-amber-800 bg-amber-50 rounded-xl px-3 py-2">
              Early access Premium; pendaftaran umum dibuka {dateTimeLabel(e.publicRegistrationAt)}.
            </p>
          )}
        </div>

        {reg?.status === "CONFIRMED" && reg.checkInCode && (
          <div className="rounded-2xl border-2 border-dashed border-[#0B63F6] bg-[#E3EEFF] p-4 flex items-center gap-3">
            <QrCode className="w-10 h-10 text-[#0B63F6]" />
            <div>
              <p className="text-[11px] text-[#5B6485]">Kode check-in — tunjukkan ke panitia</p>
              <p className="text-2xl font-black tracking-[0.3em] text-[#0B1A7C]">{reg.checkInCode}</p>
            </div>
          </div>
        )}
        {reg?.status === "PENDING_PAYMENT" && reg.orderId && (
          <Notice tone="warning">
            Kursi ditahan sampai pembayaran selesai.{" "}
            <Link href={`/orders/${reg.orderId}`} className="font-bold underline">
              Lihat invoice
            </Link>
          </Notice>
        )}
        {reg?.status === "WAITLISTED" && <Notice tone="info">Kamu di waitlist urutan {reg.waitlistPosition}. Kami kabari jika ada kursi.</Notice>}

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2">
          <h3 className="text-xs font-bold text-[#0B1A7C]">Tentang event ini</h3>
          <p className="text-xs text-[#5B6485] leading-relaxed whitespace-pre-line">{e.description}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {e.attendeePreview.map((a) => (
                <img key={a} src={a} alt="" className="w-7 h-7 rounded-full border-2 border-white object-cover" />
              ))}
            </div>
            <span className="text-[11px] text-[#5B6485] flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> {e.registeredCount}
              {e.capacity ? ` / ${e.capacity}` : ""} peserta
              {e.waitlistCount > 0 ? ` · ${e.waitlistCount} waitlist` : ""}
            </span>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${state.tone}`}>{state.text}</span>
        </div>
      </div>

      <div className="sticky bottom-0 bg-white border-t border-[#E6ECF8] p-4 flex items-center justify-between gap-3 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div>
          <span className="text-[10px] text-[#7682A6] block font-medium">Tiket</span>
          <span className="text-base font-extrabold text-[#0B1A7C]">{priceLabel(e.price)}</span>
        </div>
        {active ? (
          reg!.status === "ATTENDED" ? (
            <span className="text-xs font-bold text-emerald-700">Kamu sudah hadir ✓</span>
          ) : (
            <Button variant="outline" size="lg" className="border-red-300 text-red-600 hover:bg-red-50" onClick={() => setConfirm("cancel")}>
              Batalkan
            </Button>
          )
        ) : e.registrationState === "PREMIUM_ONLY" ? (
          <Link href="/profile/premium" className="px-5 h-12 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-white text-xs font-bold flex items-center">
            Khusus Premium
          </Link>
        ) : (
          <Button size="lg" disabled={!canRegister || register.isPending} onClick={() => setConfirm("register")}>
            {e.registrationState === "FULL_WAITLIST" ? "Masuk waitlist" : canRegister ? "Daftar sekarang" : state.text}
          </Button>
        )}
      </div>

      <Sheet open={confirm !== null} onOpenChange={() => setConfirm(null)}>
        <SheetHeader onClose={() => setConfirm(null)}>
          <SheetTitle>{confirm === "cancel" ? "Batalkan pendaftaran?" : "Konfirmasi pendaftaran"}</SheetTitle>
          <SheetDescription>{e.title}</SheetDescription>
        </SheetHeader>
        {confirm === "register" ? (
          <p className="text-xs text-[#5B6485] leading-relaxed">
            {e.registrationState === "FULL_WAITLIST"
              ? "Kuota penuh. Kamu akan masuk waitlist dan mendapat pemberitahuan jika tersedia kursi."
              : e.price > 0
                ? `Tiket ${priceLabel(e.price)}. Kursi ditahan maksimal 24 jam sampai kamu transfer & mengunggah bukti. Pembatalan oleh peserta tidak mendapat refund.`
                : "Event gratis. Kamu akan langsung terdaftar."}
          </p>
        ) : (
          <p className="text-xs text-[#5B6485] leading-relaxed">
            {reg?.status === "CONFIRMED" && e.price > 0
              ? "Tiket yang sudah dibayar tidak dapat dikembalikan jika kamu membatalkan sendiri."
              : "Kursimu akan diberikan ke peserta berikutnya di waitlist."}
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setConfirm(null)}>
            Kembali
          </Button>
          {confirm === "register" ? (
            <Button className="flex-1" onClick={doRegister} disabled={register.isPending}>
              {e.registrationState === "FULL_WAITLIST" ? "Masuk waitlist" : e.price > 0 ? "Lanjut ke pembayaran" : "Daftar"}
            </Button>
          ) : (
            <Button variant="destructive" className="flex-1" onClick={doCancel} disabled={cancel.isPending}>
              Ya, batalkan
            </Button>
          )}
        </div>
      </Sheet>
    </div>
  );
}
