"use client";

import { useState } from "react";
import Link from "next/link";
import { LABELS, Permission, ReportStatus, type AdminReportRow, type ResolveReportInput } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminReports, useResolveReport } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, Guard, KV, Modal, Pager, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { compactDateTime } from "@/lib/format";
import { errorMessage } from "@/lib/http";

const TARGET: Record<string, string> = { USER: "Profil", MESSAGE: "Pesan", GROUP_POST: "Postingan grup" };
type Act = NonNullable<ResolveReportInput["action"]>;
const ACTIONS: { value: Act; label: string }[] = [
  { value: "WARN", label: "Beri peringatan" },
  { value: "REMOVE_CONTENT", label: "Hapus konten" },
  { value: "SUSPEND", label: "Suspend sementara" },
  { value: "BAN", label: "Ban permanen" },
];

function Resolve({ r, onClose }: { r: AdminReportRow; onClose: () => void }) {
  const resolve = useResolveReport();
  const [outcome, setOutcome] = useState<"ACTION_TAKEN" | "DISMISSED">("ACTION_TAKEN");
  const [action, setAction] = useState<Act>("WARN");
  const [days, setDays] = useState("7");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const open = r.status === "OPEN" || r.status === "IN_REVIEW";
  const content = r.targetMessage?.body ?? r.targetPost?.body;

  const submit = async () => {
    setError(null);
    try {
      await resolve.mutateAsync({
        id: r.id,
        input: {
          outcome,
          note,
          action: outcome === "ACTION_TAKEN" ? action : undefined,
          suspendDays: outcome === "ACTION_TAKEN" && action === "SUSPEND" ? Number(days) : undefined,
        },
      });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Modal open onClose={onClose} title="Tinjau laporan">
      <div className="divide-y divide-slate-100">
        <KV label="Pelapor">
          <Link href={`/admin/users/${r.reporter.id}`} className="text-[#0B63F6] font-bold">
            {r.reporter.displayName}
          </Link>
        </KV>
        <KV label="Dilaporkan">
          <Link href={`/admin/users/${r.targetUser.id}`} className="text-[#0B63F6] font-bold">
            {r.targetUser.displayName}
          </Link>{" "}
          <StatusPill status={r.targetUser.status} label={LABELS.userStatus[r.targetUser.status]} />
        </KV>
        <KV label="Jenis">{TARGET[r.targetType]}</KV>
        <KV label="Alasan">{LABELS.reportReason[r.reason]}</KV>
        <KV label="Waktu">{compactDateTime(r.createdAt)}</KV>
      </div>
      {r.description && <p className="text-xs bg-slate-50 rounded-xl p-3 text-[#2E3A63]">{r.description}</p>}
      {content && (
        <div className="space-y-1">
          <p className="text-[11px] font-bold text-[#0B1A7C]">Konten yang dilaporkan</p>
          <p className="text-xs bg-red-50 border border-red-100 rounded-xl p-3 text-[#2E3A63] whitespace-pre-line">{content}</p>
        </div>
      )}
      {!open ? (
        <Notice tone="info">
          {LABELS.reportStatus[r.status]} {r.resolvedAt && `· ${compactDateTime(r.resolvedAt)}`}
          {r.resolutionNote && <span className="block mt-1">{r.resolutionNote}</span>}
        </Notice>
      ) : (
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex gap-2">
            {(["ACTION_TAKEN", "DISMISSED"] as const).map((o) => (
              <button
                key={o}
                onClick={() => setOutcome(o)}
                className={`flex-1 h-9 rounded-full text-xs font-bold border ${outcome === o ? "bg-[#0B63F6] text-white border-[#0B63F6]" : "bg-white border-[#E6ECF8]"}`}
              >
                {o === "ACTION_TAKEN" ? "Ambil tindakan" : "Abaikan"}
              </button>
            ))}
          </div>
          {outcome === "ACTION_TAKEN" && (
            <>
              <select className={selectClass} value={action} onChange={(e) => setAction(e.target.value as Act)}>
                {ACTIONS.filter((a) => a.value !== "REMOVE_CONTENT" || content).map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
              {action === "SUSPEND" && (
                <Field label="Lama suspend (hari)">
                  <Input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
                </Field>
              )}
            </>
          )}
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan keputusan (tercatat di audit log)" maxLength={1000} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button className="w-full" disabled={note.trim().length < 3 || resolve.isPending} onClick={submit}>
            Simpan keputusan
          </Button>
        </div>
      )}
    </Modal>
  );
}

export default function ReportsPage() {
  const { can } = useAccess();
  const [status, setStatus] = useState<ReportStatus | undefined>("OPEN");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminReportRow | null>(null);
  const q = useAdminReports({ status, page });

  return (
    <Guard allowed={can(Permission.REPORTS_MANAGE)}>
      <AdminPage
        title="Laporan"
        description="Laporan pelanggaran dari member: profil, pesan, dan postingan grup."
        actions={<FilterSelect value={status} onChange={(v) => (setStatus(v), setPage(1))} options={Object.values(ReportStatus)} labels={LABELS.reportStatus} all="Semua status" />}
      >
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["Dilaporkan", "Jenis", "Alasan", "Pelapor", "Status", "Waktu"]} empty={!q.data.items.length}>
              {q.data.items.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setOpen(r)}>
                  <td className={`${td} font-bold text-[#0B1A7C]`}>{r.targetUser.displayName}</td>
                  <td className={td}>{TARGET[r.targetType]}</td>
                  <td className={td}>{LABELS.reportReason[r.reason]}</td>
                  <td className={td}>{r.reporter.displayName}</td>
                  <td className={td}>
                    <StatusPill status={r.status} label={LABELS.reportStatus[r.status]} />
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{compactDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </Table>
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
        {open && <Resolve r={open} onClose={() => setOpen(null)} />}
      </AdminPage>
    </Guard>
  );
}
