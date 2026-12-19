"use client";

import { use, useState } from "react";
import Link from "next/link";
import { CalendarHeart, Lock, Search, Star } from "lucide-react";
import { Gender, LABELS, Permission, type AdminEngagementDetail, type CandidateSearchRow } from "@/contracts";
import { useAccess } from "@/stores/session";
import {
  useAddNote,
  useAssignMatchmaker,
  useCandidates,
  useEngagement,
  useEngagementStatus,
  useIntroStatus,
  useMatchmakers,
  usePropose,
  useScheduleIntro,
} from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard, KV, Modal, Pager, Panel, QueryState, StatusPill } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/ui/field";
import { UserAvatar } from "@/components/ui/user-avatar";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { compactDateTime, dateLabel, dateTimeLabel, fromLocalInput } from "@/lib/format";
import { errorMessage } from "@/lib/http";
import { useDebounced } from "@/hooks/use-debounced";

type Intro = AdminEngagementDetail["introductions"][number];

function Assign({ e }: { e: AdminEngagementDetail }) {
  const { can } = useAccess();
  const allowed = can(Permission.MATCHMAKING_ASSIGN);
  const mms = useMatchmakers(allowed);
  const assign = useAssignMatchmaker();
  const [error, setError] = useState<string | null>(null);
  if (!allowed) return null;
  return (
    <Panel title="Matchmaker">
      <select
        className={selectClass}
        value={e.matchmaker?.id ?? ""}
        disabled={assign.isPending || ["COMPLETED", "CANCELLED"].includes(e.status)}
        onChange={async (ev) => {
          setError(null);
          try {
            await assign.mutateAsync({ id: e.id, matchmakerId: ev.target.value });
          } catch (err) {
            setError(errorMessage(err));
          }
        }}
      >
        <option value="" disabled>
          Pilih matchmaker
        </option>
        {mms.data?.map((m) => (
          <option key={m.id} value={m.id}>
            {m.displayName} · {m.activeClients} klien aktif
          </option>
        ))}
      </select>
      {error && (
        <div className="mt-2">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </Panel>
  );
}

function Candidates({ e }: { e: AdminEngagementDetail }) {
  const pref = e.preferences;
  const oppositeGender: Gender | undefined = e.clientProfile ? (e.clientProfile.gender === "MALE" ? "FEMALE" : "MALE") : undefined;
  const [gender, setGender] = useState<Gender | undefined>(oppositeGender);
  const [city, setCity] = useState(pref?.cities[0] ?? "");
  const [ageMin, setAgeMin] = useState(String(pref?.ageMin ?? ""));
  const [ageMax, setAgeMax] = useState(String(pref?.ageMax ?? ""));
  const [page, setPage] = useState(1);
  const [pick, setPick] = useState<CandidateSearchRow | null>(null);
  const filters = {
    gender,
    city: useDebounced(city) || undefined,
    ageMin: Number(useDebounced(ageMin)) || undefined,
    ageMax: Number(useDebounced(ageMax)) || undefined,
    page,
    limit: 12,
  };
  const active = e.status === "ACTIVE";
  const q = useCandidates(e.id, filters, active);

  return (
    <Panel title="Cari kandidat">
      {!active ? (
        <Notice tone="info">Pencarian kandidat tersedia saat program berstatus Aktif.</Notice>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <FilterSelect value={gender} onChange={setGender} options={Object.values(Gender)} labels={LABELS.gender} all="Semua gender" />
            <input className={`${filterClass} w-36`} placeholder="Kota" value={city} onChange={(ev) => setCity(ev.target.value)} />
            <input className={`${filterClass} w-24`} type="number" placeholder="Usia min" value={ageMin} onChange={(ev) => setAgeMin(ev.target.value)} />
            <input className={`${filterClass} w-24`} type="number" placeholder="Usia maks" value={ageMax} onChange={(ev) => setAgeMax(ev.target.value)} />
          </div>
          <p className="text-[11px] text-[#8A93B5] flex items-center gap-1">
            <Search className="w-3 h-3" /> Hanya member yang memberi persetujuan data & bersedia jadi kandidat. Yang diblokir klien tidak muncul.
          </p>
          <QueryState isLoading={q.isLoading} error={q.error} />
          {q.data && (
            <>
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {q.data.items.map((c) => (
                  <div key={c.userId} className="rounded-xl border border-[#E6ECF8] p-3 space-y-2">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar src={c.avatarUrl} name={c.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0B1A7C] truncate">
                          {c.displayName}
                          {c.age ? `, ${c.age}` : ""}
                        </p>
                        <p className="text-[10px] text-[#5B6485] truncate">{[c.city, c.occupation].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    <p className="text-[10px] text-[#8A93B5]">
                      {[c.education, c.maritalStatus && LABELS.maritalStatus[c.maritalStatus], c.intent && LABELS.matchIntent[c.intent], c.religion].filter(Boolean).join(" · ")}
                    </p>
                    <Button size="pill" className="w-full" variant={c.alreadyProposed ? "outline" : "default"} disabled={c.alreadyProposed} onClick={() => setPick(c)}>
                      {c.alreadyProposed ? "Sudah direkomendasikan" : "Rekomendasikan"}
                    </Button>
                  </div>
                ))}
              </div>
              {q.data.items.length === 0 && <p className="text-xs text-center text-[#8A93B5] py-6">Tidak ada kandidat untuk filter ini.</p>}
              <Pager meta={q.data.meta} onPage={setPage} />
            </>
          )}
        </div>
      )}
      {pick && <ProposeModal engagementId={e.id} candidate={pick} onClose={() => setPick(null)} />}
    </Panel>
  );
}

function ProposeModal({ engagementId, candidate, onClose }: { engagementId: string; candidate: CandidateSearchRow; onClose: () => void }) {
  const propose = usePropose();
  const [rationale, setRationale] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal open onClose={onClose} title={`Rekomendasikan ${candidate.displayName}`}>
      <p className="text-xs text-[#5B6485]">
        Klien akan menerima rekomendasi ini lebih dulu. Jika klien setuju, kandidat ditanya. Perkenalan dibuat hanya jika keduanya setuju.
      </p>
      <Textarea value={rationale} onChange={(e) => setRationale(e.target.value)} placeholder="Alasan kecocokan (dibaca klien)" rows={4} maxLength={1000} />
      {error && <Notice tone="error">{error}</Notice>}
      <Button
        className="w-full"
        disabled={rationale.trim().length < 10 || propose.isPending}
        onClick={async () => {
          setError(null);
          try {
            await propose.mutateAsync({ id: engagementId, input: { candidateUserId: candidate.userId, rationale } });
            onClose();
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      >
        Kirim rekomendasi
      </Button>
    </Modal>
  );
}

function ScheduleModal({ intro, onClose }: { intro: Intro; onClose: () => void }) {
  const schedule = useScheduleIntro();
  const [when, setWhen] = useState("");
  const [venueName, setVenue] = useState(intro.venueName ?? "");
  const [address, setAddress] = useState(intro.address ?? "");
  const [notes, setNotes] = useState(intro.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <Modal open onClose={onClose} title={`Jadwalkan pertemuan dengan ${intro.partner.displayName}`}>
      <Field label="Waktu (WIB)">
        <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
      </Field>
      <Field label="Tempat">
        <Input value={venueName} onChange={(e) => setVenue(e.target.value)} />
      </Field>
      <Field label="Alamat">
        <Input value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      <Field label="Catatan untuk kedua pihak">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
      </Field>
      {error && <Notice tone="error">{error}</Notice>}
      <Button
        className="w-full"
        disabled={!when || schedule.isPending}
        onClick={async () => {
          setError(null);
          try {
            await schedule.mutateAsync({ id: intro.id, input: { scheduledAt: fromLocalInput(when), venueName, address, notes } });
            onClose();
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      >
        Simpan jadwal & kabari keduanya
      </Button>
    </Modal>
  );
}

function Introductions({ e }: { e: AdminEngagementDetail }) {
  const status = useIntroStatus();
  const [scheduling, setScheduling] = useState<Intro | null>(null);
  return (
    <Panel title="Perkenalan">
      {e.introductions.length === 0 ? (
        <p className="text-xs text-[#8A93B5]">Belum ada perkenalan. Perkenalan otomatis dibuat saat klien & kandidat sama-sama setuju.</p>
      ) : (
        <div className="space-y-3">
          {e.introductions.map((i) => (
            <div key={i.id} className="rounded-xl border border-[#E6ECF8] p-3 space-y-2">
              <div className="flex items-center gap-2.5">
                <UserAvatar src={i.partner.avatarUrl} name={i.partner.displayName} size="sm" />
                <p className="flex-1 text-xs font-bold text-[#0B1A7C]">{i.partner.displayName}</p>
                <StatusPill status={i.status} label={LABELS.introductionStatus[i.status]} />
              </div>
              {i.scheduledAt && (
                <p className="text-[11px] text-[#2E3A63] flex items-center gap-1.5">
                  <CalendarHeart className="w-3.5 h-3.5 text-pink-500" /> {dateTimeLabel(i.scheduledAt)} · {i.venueName}
                </p>
              )}
              {i.feedback.length > 0 && (
                <div className="space-y-1">
                  {i.feedback.map((f) => (
                    <div key={f.fromUserId} className="text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5">
                      <span className="font-bold">{f.fromUserId === e.client.id ? "Klien" : "Kandidat"}</span>{" "}
                      <span className="inline-flex items-center gap-0.5 text-amber-600">
                        {f.rating} <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      </span>{" "}
                      · {f.wantsToContinue ? "ingin lanjut" : "tidak lanjut"}
                      {f.comment && <span className="block text-[#5B6485]">{f.comment}</span>}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {(i.status === "SCHEDULING" || i.status === "SCHEDULED") && (
                  <Button size="pill" onClick={() => setScheduling(i)}>
                    {i.scheduledAt ? "Ubah jadwal" : "Atur jadwal"}
                  </Button>
                )}
                {i.status === "SCHEDULED" && (
                  <Button size="pill" variant="secondary" onClick={() => status.mutate({ id: i.id, status: "ONGOING" })}>
                    Tandai berjalan
                  </Button>
                )}
                {(i.status === "SCHEDULED" || i.status === "ONGOING") && (
                  <Button size="pill" variant="secondary" onClick={() => status.mutate({ id: i.id, status: "COMPLETED" })}>
                    Tandai selesai
                  </Button>
                )}
                {i.status !== "COMPLETED" && i.status !== "CANCELLED" && (
                  <Button size="pill" variant="ghost" onClick={() => confirm("Batalkan perkenalan ini?") && status.mutate({ id: i.id, status: "CANCELLED" })}>
                    Batalkan
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {scheduling && <ScheduleModal intro={scheduling} onClose={() => setScheduling(null)} />}
    </Panel>
  );
}

function Notes({ e }: { e: AdminEngagementDetail }) {
  const add = useAddNote();
  const [body, setBody] = useState("");
  return (
    <Panel title="Catatan internal">
      <p className="text-[10px] text-[#8A93B5] flex items-center gap-1 mb-2">
        <Lock className="w-3 h-3" /> Hanya terlihat oleh staf matchmaking.
      </p>
      <div className="space-y-2">
        <Textarea value={body} onChange={(ev) => setBody(ev.target.value)} placeholder="Hasil konsultasi, observasi, rencana..." rows={3} maxLength={2000} />
        <Button
          size="sm"
          disabled={!body.trim() || add.isPending}
          onClick={async () => {
            await add.mutateAsync({ id: e.id, body });
            setBody("");
          }}
        >
          Tambah catatan
        </Button>
        {e.notes.map((n) => (
          <div key={n.id} className="text-[11px] bg-slate-50 rounded-xl px-3 py-2">
            <p className="font-bold text-[#2E3A63]">
              {n.author.displayName} · {compactDateTime(n.createdAt)}
            </p>
            <p className="text-[#5B6485] whitespace-pre-line">{n.body}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export default function EngagementWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAccess();
  const q = useEngagement(id);
  const setStatus = useEngagementStatus();
  const e = q.data;
  const p = e?.clientProfile;

  return (
    <Guard allowed={can(Permission.MATCHMAKING_VIEW_ALL) || can(Permission.MATCHMAKING_WORK)}>
      <AdminPage
        title={e ? `Klien: ${e.client.displayName}` : "Program matchmaking"}
        description={e ? `${e.product.name} · perkenalan ${e.introsUsed}/${e.introQuota}${e.endsAt ? ` · berlaku s/d ${dateLabel(e.endsAt)}` : ""}` : undefined}
        back="/admin/matchmaking"
        actions={
          e && (
            <>
              <StatusPill status={e.status} label={LABELS.engagementStatus[e.status]} />
              {e.status === "ACTIVE" && (
                <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: e.id, status: "PAUSED" })}>
                  Jeda
                </Button>
              )}
              {e.status === "PAUSED" && (
                <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: e.id, status: "ACTIVE" })}>
                  Lanjutkan
                </Button>
              )}
              {(e.status === "ACTIVE" || e.status === "PAUSED") && (
                <Button size="sm" variant="secondary" onClick={() => confirm("Tandai program selesai?") && setStatus.mutate({ id: e.id, status: "COMPLETED" })}>
                  Selesaikan
                </Button>
              )}
            </>
          )
        }
      >
        {q.isLoading ? <LoadingBlock /> : <QueryState isLoading={false} error={q.error} refetch={q.refetch} />}
        {e && (
          <>
            <Notice tone="info">Membuka halaman ini tercatat di audit log (akses data matchmaking).</Notice>
            <div className="grid xl:grid-cols-[360px_1fr] gap-4 items-start">
              <div className="space-y-4">
                <Panel title="Profil klien">
                  {p ? (
                    <div className="divide-y divide-slate-100">
                      <KV label="Nama">
                        <Link href={`/admin/users/${e.client.id}`} className="text-[#0B63F6] font-bold">
                          {e.client.displayName}
                        </Link>
                      </KV>
                      <KV label="Gender / usia">
                        {LABELS.gender[p.gender]}, {p.age} th
                      </KV>
                      <KV label="Kota">{p.city}</KV>
                      <KV label="Pendidikan">{p.education}</KV>
                      <KV label="Pekerjaan">{p.occupation}</KV>
                      <KV label="Status">{LABELS.maritalStatus[p.maritalStatus]}</KV>
                      <KV label="Niat">{LABELS.matchIntent[p.intent]}</KV>
                      <KV label="Agama">{p.religion ?? "—"}</KV>
                      <KV label="Tinggi">{p.heightCm ? `${p.heightCm} cm` : "—"}</KV>
                      <KV label="Bahasa">{p.languages.join(", ") || "—"}</KV>
                    </div>
                  ) : (
                    <p className="text-xs text-[#8A93B5]">Klien belum mengisi profil matchmaking.</p>
                  )}
                  {e.consultationNote && <p className="mt-3 text-[11px] bg-pink-50 rounded-xl p-2.5 text-[#2E3A63]">“{e.consultationNote}”</p>}
                </Panel>
                <Panel title="Preferensi">
                  {e.preferences ? (
                    <div className="divide-y divide-slate-100">
                      <KV label="Usia">
                        {e.preferences.ageMin}–{e.preferences.ageMax}
                      </KV>
                      <KV label="Kota">{e.preferences.cities.join(", ") || "Bebas"}</KV>
                      <KV label="Pendidikan">{e.preferences.education ?? "—"}</KV>
                      <KV label="Agama">{e.preferences.religion ?? "—"}</KV>
                      <KV label="Tidak bisa ditoleransi">{e.preferences.dealbreakers || "—"}</KV>
                      <KV label="Catatan">{e.preferences.notes || "—"}</KV>
                    </div>
                  ) : (
                    <p className="text-xs text-[#8A93B5]">Klien belum mengisi preferensi.</p>
                  )}
                </Panel>
                <Assign e={e} />
                <Notes e={e} />
              </div>
              <div className="space-y-4">
                <Candidates key={e.id} e={e} />
                <Panel title="Rekomendasi terkirim">
                  {e.proposals.length === 0 ? (
                    <p className="text-xs text-[#8A93B5]">Belum ada rekomendasi.</p>
                  ) : (
                    <div className="space-y-2">
                      {e.proposals.map((pr) => (
                        <div key={pr.id} className="flex items-center gap-2.5 rounded-xl border border-[#E6ECF8] p-2.5">
                          <UserAvatar src={pr.counterpart.avatarUrl} name={pr.counterpart.displayName} size="sm" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-[#0B1A7C]">{pr.counterpart.displayName}</p>
                            <p className="text-[10px] text-[#8A93B5]">
                              Klien: {pr.clientDecision === null ? "menunggu" : pr.clientDecision ? "setuju" : "menolak"} · Kandidat:{" "}
                              {pr.candidateDecision === null ? "menunggu" : pr.candidateDecision ? "setuju" : "menolak"} · {compactDateTime(pr.createdAt)}
                            </p>
                          </div>
                          <StatusPill status={pr.status} label={LABELS.proposalStatus[pr.status]} />
                        </div>
                      ))}
                    </div>
                  )}
                </Panel>
                <Introductions e={e} />
              </div>
            </div>
          </>
        )}
      </AdminPage>
    </Guard>
  );
}
