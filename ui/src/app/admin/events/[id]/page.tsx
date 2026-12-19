"use client";

import { use, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, QrCode } from "lucide-react";
import { LABELS, Permission, RegistrationStatus } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminEvent, useCheckIn, useEventAction, useRegistrations } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard, KV, Modal, Panel, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { EventForm } from "@/components/admin/EventForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Notice } from "@/components/layout/states";
import { compactDateTime, dateTimeLabel, priceLabel } from "@/lib/format";
import { errorMessage } from "@/lib/http";

type Tab = "overview" | "edit" | "attendees";

function CheckInBox({ eventId }: { eventId: string }) {
  const checkIn = useCheckIn();
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const submit = async () => {
    setMsg(null);
    try {
      const r = await checkIn.mutateAsync({ id: eventId, code });
      setMsg({ tone: "success", text: `${r.user.displayName} berhasil check-in.` });
      setCode("");
    } catch (e) {
      setMsg({ tone: "error", text: errorMessage(e) });
    }
  };
  return (
    <Panel title="Check-in peserta">
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && code.length === 6 && submit()}
          placeholder="Kode 6 karakter"
          maxLength={6}
          className="font-mono tracking-[0.3em] uppercase placeholder:tracking-normal placeholder:font-sans"
          icon={<QrCode className="w-4 h-4" />}
        />
        <Button className="shrink-0" onClick={submit} disabled={code.length !== 6 || checkIn.isPending}>
          Check-in
        </Button>
      </div>
      {msg && (
        <div className="mt-2">
          <Notice tone={msg.tone}>{msg.text}</Notice>
        </div>
      )}
    </Panel>
  );
}

function Attendees({ eventId }: { eventId: string }) {
  const q = useRegistrations(eventId);
  const [status, setStatus] = useState<RegistrationStatus | undefined>();
  const [search, setSearch] = useState("");
  const rows = useMemo(
    () =>
      (q.data ?? []).filter(
        (r) =>
          (!status || r.status === status) &&
          (!search || `${r.user.displayName} ${r.user.email} ${r.checkInCode ?? ""}`.toLowerCase().includes(search.toLowerCase())),
      ),
    [q.data, status, search],
  );
  return (
    <div className="space-y-3">
      <CheckInBox eventId={eventId} />
      <div className="flex flex-wrap gap-2">
        <input className={`${filterClass} w-64`} placeholder="Cari nama / email / kode" value={search} onChange={(e) => setSearch(e.target.value)} />
        <FilterSelect value={status} onChange={setStatus} options={Object.values(RegistrationStatus)} labels={LABELS.registrationStatus} all="Semua status" />
      </div>
      <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
      {q.data && (
        <Table head={["Peserta", "Status", "Kode", "Invoice", "Check-in", "Daftar"]} empty={!rows.length}>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className={td}>
                <Link href={`/admin/users/${r.user.id}`} className="font-bold text-[#0B1A7C] hover:underline">
                  {r.user.displayName}
                </Link>
                <p className="text-[10px] text-[#8A93B5]">{r.user.email}</p>
              </td>
              <td className={td}>
                <StatusPill status={r.status} label={LABELS.registrationStatus[r.status]} />
              </td>
              <td className={`${td} font-mono`}>{r.checkInCode ?? "—"}</td>
              <td className={`${td} font-mono text-[11px]`}>{r.invoiceNo ?? "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{r.checkedInAt ? compactDateTime(r.checkedInAt) : "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{compactDateTime(r.createdAt)}</td>
            </tr>
          ))}
        </Table>
      )}
      <p className="text-[11px] text-[#8A93B5]">{rows.length} peserta ditampilkan</p>
    </div>
  );
}

export default function AdminEventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAccess();
  const q = useAdminEvent(id);
  const action = useEventAction();
  const [tab, setTab] = useState<Tab>("overview");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const e = q.data;

  const run = async (a: "publish" | "close" | "cancel") => {
    if (!e) return;
    setError(null);
    try {
      await action.mutateAsync({ id: e.id, action: a, reason });
      setCancelOpen(false);
      q.refetch();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Guard allowed={can(Permission.EVENTS_MANAGE)}>
      <AdminPage
        title={e?.title ?? "Event"}
        description={e ? `${dateTimeLabel(e.startsAt)} · ${e.venueName}, ${e.city}` : undefined}
        back="/admin/events"
        actions={
          e && (
            <>
              <StatusPill status={e.status} label={LABELS.eventStatus[e.status]} />
              {e.status === "DRAFT" && (
                <Button size="sm" onClick={() => confirm("Publikasikan event ini ke member?") && run("publish")} disabled={action.isPending}>
                  Publikasikan
                </Button>
              )}
              {e.status === "PUBLISHED" && (
                <Button size="sm" variant="outline" onClick={() => confirm("Tutup registrasi?") && run("close")} disabled={action.isPending}>
                  Tutup registrasi
                </Button>
              )}
              {(e.status === "PUBLISHED" || e.status === "CLOSED" || e.status === "DRAFT") && (
                <Button size="sm" variant="destructive" onClick={() => setCancelOpen(true)}>
                  Batalkan event
                </Button>
              )}
            </>
          )
        }
      >
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {error && <Notice tone="error">{error}</Notice>}
        {e && (
          <>
            <div className="flex gap-1 bg-white rounded-full border border-[#E6ECF8] p-1 w-fit">
              {(["overview", "attendees", "edit"] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 h-8 rounded-full text-xs font-bold ${tab === t ? "bg-[#0B63F6] text-white" : "text-[#5B6485]"}`}
                >
                  {{ overview: "Ringkasan", attendees: "Peserta & check-in", edit: "Ubah" }[t]}
                </button>
              ))}
            </div>
            {tab === "overview" && (
              <div className="grid lg:grid-cols-2 gap-4">
                <Panel title="Detail">
                  <div className="divide-y divide-slate-100">
                    <KV label="Kategori">
                      {LABELS.eventCategory[e.category]} · {LABELS.eventType[e.type]}
                    </KV>
                    <KV label="Harga">{priceLabel(e.price)}</KV>
                    <KV label="Kapasitas">{e.capacity ?? "Tanpa batas"}</KV>
                    <KV label="Terdaftar">{e.registeredCount}</KV>
                    <KV label="Waitlist">{e.waitlistCount}</KV>
                    <KV label="Khusus Premium">{e.isPremiumOnly ? "Ya" : "Tidak"}</KV>
                    <KV label="Early access Premium">{e.premiumEarlyAccessAt ? compactDateTime(e.premiumEarlyAccessAt) : "—"}</KV>
                    <KV label="Registrasi umum">{e.publicRegistrationAt ? compactDateTime(e.publicRegistrationAt) : "Langsung"}</KV>
                    <KV label="Registrasi tutup">{e.registrationClosesAt ? compactDateTime(e.registrationClosesAt) : "Saat mulai"}</KV>
                    <KV label="Alamat">{e.address}</KV>
                    {e.mapsUrl && (
                      <KV label="Maps">
                        <a href={e.mapsUrl} target="_blank" rel="noreferrer" className="text-[#0B63F6] inline-flex items-center gap-1">
                          Buka <ExternalLink className="w-3 h-3" />
                        </a>
                      </KV>
                    )}
                    {e.cancelReason && <KV label="Alasan batal">{e.cancelReason}</KV>}
                  </div>
                </Panel>
                <Panel title="Deskripsi">
                  {e.coverUrl && (
                    <img src={e.coverUrl} alt="" className="w-full aspect-[16/9] object-cover rounded-xl mb-3" />
                  )}
                  <p className="text-xs text-[#2E3A63] whitespace-pre-line leading-relaxed">{e.description}</p>
                </Panel>
              </div>
            )}
            {tab === "attendees" && <Attendees eventId={e.id} />}
            {tab === "edit" && (
              <EventForm
                key={e.id}
                event={e}
                onSaved={() => {
                  q.refetch();
                  setTab("overview");
                }}
              />
            )}
          </>
        )}
        <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Batalkan event">
          <Notice tone="warning">
            Semua peserta akan diberi tahu. Peserta yang sudah membayar otomatis mendapat <b>refund penuh</b> (muncul di menu Refund). Tindakan ini tidak bisa dibatalkan.
          </Notice>
          <Textarea value={reason} onChange={(ev) => setReason(ev.target.value)} placeholder="Alasan pembatalan (dikirim ke peserta)" maxLength={300} />
          <Button variant="destructive" className="w-full" disabled={reason.trim().length < 5 || action.isPending} onClick={() => run("cancel")}>
            <CheckCircle2 className="w-4 h-4 mr-1.5" /> Ya, batalkan event
          </Button>
        </Modal>
      </AdminPage>
    </Guard>
  );
}
