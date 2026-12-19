"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LABELS, OrderStatus, Permission, ProductType, type AdminOrderRow } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminOrders } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard, KV, Modal, Pager, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { useDebounced } from "@/hooks/use-debounced";
import { compactDateTime, rupiah } from "@/lib/format";

function OrderDetail({ o, onClose }: { o: AdminOrderRow; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={`Invoice ${o.invoiceNo}`}>
      <div className="divide-y divide-slate-100">
        <KV label="Member">
          <Link href={`/admin/users/${o.user.id}`} className="text-[#0B63F6] font-bold">
            {o.user.displayName}
          </Link>{" "}
          <span className="text-[#8A93B5]">{o.user.email}</span>
        </KV>
        <KV label="Jenis">{LABELS.productType[o.productType]}</KV>
        <KV label="Item">{o.itemName}</KV>
        {o.link.eventId && (
          <KV label="Event">
            <Link href={`/admin/events/${o.link.eventId}`} className="text-[#0B63F6] font-bold">
              {o.link.eventTitle}
            </Link>
          </KV>
        )}
        {o.link.engagementId && (
          <KV label="Matchmaking">
            <Link href={`/admin/matchmaking/${o.link.engagementId}`} className="text-[#0B63F6] font-bold">
              Lihat program
            </Link>
          </KV>
        )}
        <KV label="Harga">{rupiah(o.baseAmount)}</KV>
        <KV label="Kode unik">{o.uniqueCode}</KV>
        <KV label="Total">
          <b>{rupiah(o.totalAmount)}</b>
        </KV>
        <KV label="Status">
          <StatusPill status={o.status} label={LABELS.orderStatus[o.status]} />
        </KV>
        <KV label="Dibuat">{compactDateTime(o.createdAt)}</KV>
        <KV label="Batas bayar">{compactDateTime(o.expiresAt)}</KV>
        {o.paidAt && <KV label="Lunas">{compactDateTime(o.paidAt)}</KV>}
        {o.refund && (
          <KV label="Refund">
            {o.refund.refundNo} · {LABELS.refundStatus[o.refund.status]}
          </KV>
        )}
      </div>
      {o.proofs.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[#0B1A7C]">Riwayat bukti transfer</p>
          {o.proofs.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-[11px] bg-slate-50 rounded-xl px-3 py-2">
              <span>
                {rupiah(p.transferredAmount)} · {p.senderBank} · {compactDateTime(p.createdAt)}
              </span>
              <StatusPill status={p.status} label={LABELS.proofStatus[p.status]} />
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

export default function OrdersPage() {
  const { can } = useAccess();
  const params = useSearchParams();
  const [status, setStatus] = useState<OrderStatus | undefined>((params.get("status") as OrderStatus) || undefined);
  const [productType, setType] = useState<ProductType | undefined>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminOrderRow | null>(null);
  const qText = useDebounced(search, 350);
  const q = useAdminOrders({ status, productType, q: qText || undefined, page });

  return (
    <Guard allowed={can(Permission.ORDERS_VIEW)}>
      <AdminPage title="Order & invoice" description="Semua tagihan Premium, matchmaking, dan tiket event.">
        <div className="flex flex-wrap gap-2">
          <input className={`${filterClass} w-64`} placeholder="Cari no. invoice / email / nama" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
          <FilterSelect value={status} onChange={(v) => (setStatus(v), setPage(1))} options={Object.values(OrderStatus)} labels={LABELS.orderStatus} all="Semua status" />
          <FilterSelect value={productType} onChange={(v) => (setType(v), setPage(1))} options={Object.values(ProductType)} labels={LABELS.productType} all="Semua jenis" />
        </div>
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["Invoice", "Member", "Item", "Total", "Status", "Dibuat"]} empty={!q.data.items.length}>
              {q.data.items.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => setOpen(o)}>
                  <td className={`${td} font-mono font-bold text-[#0B63F6]`}>{o.invoiceNo}</td>
                  <td className={td}>
                    <p className="font-bold">{o.user.displayName}</p>
                    <p className="text-[10px] text-[#8A93B5]">{o.user.email}</p>
                  </td>
                  <td className={td}>
                    <p>{o.itemName}</p>
                    <p className="text-[10px] text-[#8A93B5]">{LABELS.productType[o.productType]}</p>
                  </td>
                  <td className={`${td} font-bold whitespace-nowrap`}>{rupiah(o.totalAmount)}</td>
                  <td className={td}>
                    <StatusPill status={o.status} label={LABELS.orderStatus[o.status]} />
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{compactDateTime(o.createdAt)}</td>
                </tr>
              ))}
            </Table>
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
        {open && <OrderDetail o={open} onClose={() => setOpen(null)} />}
      </AdminPage>
    </Guard>
  );
}
