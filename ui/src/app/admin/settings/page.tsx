"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  LABELS,
  Permission,
  UpdateProductInput,
  UpsertBankAccountInput,
  type BankAccountView,
  type ProductView,
} from "@/contracts";
import { useAccess } from "@/stores/session";
import {
  useAdminBanks,
  useAdminProducts,
  useSaveBank,
  useUpdateProduct,
} from "@/hooks/use-admin";
import {
  AdminPage,
  Guard,
  Modal,
  Panel,
  Pill,
  QueryState,
  Table,
  td,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { rupiah } from "@/lib/format";
import { errorMessage } from "@/lib/http";

function BankForm({
  bank,
  onClose,
}: {
  bank: BankAccountView | null;
  onClose: () => void;
}) {
  const save = useSaveBank();
  const [v, setV] = useState({
    bankName: bank?.bankName ?? "",
    accountNumber: bank?.accountNumber ?? "",
    accountHolder: bank?.accountHolder ?? "PT Chibi Komunitas Indonesia",
    isActive: bank?.isActive ?? true,
    sortOrder: String(bank?.sortOrder ?? 0),
  });
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setError(null);
    const parsed = UpsertBankAccountInput.safeParse(v);
    if (!parsed.success)
      return setError(
        parsed.error.issues[0].path[0] === "accountNumber"
          ? "Nomor rekening 6–20 digit angka"
          : parsed.error.issues[0].message,
      );
    try {
      await save.mutateAsync({ id: bank?.id ?? null, input: parsed.data });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <div className="space-y-3">
      {error && <Notice tone="error">{error}</Notice>}
      <Field label="Bank">
        <Input
          value={v.bankName}
          onChange={(e) => setV({ ...v, bankName: e.target.value })}
          placeholder="BCA"
        />
      </Field>
      <Field label="Nomor rekening">
        <Input
          inputMode="numeric"
          value={v.accountNumber}
          onChange={(e) =>
            setV({ ...v, accountNumber: e.target.value.replace(/\D/g, "") })
          }
        />
      </Field>
      <Field label="Atas nama">
        <Input
          value={v.accountHolder}
          onChange={(e) => setV({ ...v, accountHolder: e.target.value })}
        />
      </Field>
      <Field label="Urutan tampil">
        <Input
          type="number"
          min={0}
          max={99}
          value={v.sortOrder}
          onChange={(e) => setV({ ...v, sortOrder: e.target.value })}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-[#2E3A63]">
        <input
          type="checkbox"
          checked={v.isActive}
          onChange={(e) => setV({ ...v, isActive: e.target.checked })}
        />{" "}
        Tampilkan di invoice
      </label>
      <Button className="w-full" onClick={submit} disabled={save.isPending}>
        Simpan rekening
      </Button>
    </div>
  );
}

function ProductForm({ p, onClose }: { p: ProductView; onClose: () => void }) {
  const update = useUpdateProduct();
  const [v, setV] = useState({
    name: p.name,
    description: p.description,
    price: String(p.price),
    durationDays: String(p.durationDays ?? ""),
    introQuota: String(p.introQuota ?? ""),
    features: p.features.join("\n"),
    isActive: p.isActive,
  });
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setError(null);
    const parsed = UpdateProductInput.safeParse({
      name: v.name,
      description: v.description,
      price: v.price,
      durationDays: v.durationDays || undefined,
      introQuota:
        p.type === "MATCHMAKING" ? v.introQuota || undefined : undefined,
      features: v.features
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      isActive: v.isActive,
    });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    try {
      await update.mutateAsync({ id: p.id, input: parsed.data });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <div className="space-y-3">
      <Notice tone="info">
        Perubahan harga hanya berlaku untuk invoice baru; invoice yang sudah
        terbit tidak berubah.
      </Notice>
      {error && <Notice tone="error">{error}</Notice>}
      <Field label="Nama">
        <Input
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
        />
      </Field>
      <Field label="Deskripsi">
        <Textarea
          value={v.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Harga (Rp)">
          <Input
            type="number"
            min={0}
            value={v.price}
            onChange={(e) => setV({ ...v, price: e.target.value })}
          />
        </Field>
        <Field label="Durasi (hari)">
          <Input
            type="number"
            min={1}
            value={v.durationDays}
            onChange={(e) => setV({ ...v, durationDays: e.target.value })}
          />
        </Field>
        {p.type === "MATCHMAKING" && (
          <Field label="Kuota perkenalan">
            <Input
              type="number"
              min={0}
              value={v.introQuota}
              onChange={(e) => setV({ ...v, introQuota: e.target.value })}
            />
          </Field>
        )}
      </div>
      <Field label="Fitur" hint="Satu per baris.">
        <Textarea
          value={v.features}
          onChange={(e) => setV({ ...v, features: e.target.value })}
          rows={5}
        />
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-[#2E3A63]">
        <input
          type="checkbox"
          checked={v.isActive}
          onChange={(e) => setV({ ...v, isActive: e.target.checked })}
        />{" "}
        Aktif (bisa dibeli)
      </label>
      <Button className="w-full" onClick={submit} disabled={update.isPending}>
        Simpan produk
      </Button>
    </div>
  );
}

export default function SettingsPage() {
  const { can } = useAccess();
  const banks = useAdminBanks();
  const products = useAdminProducts();
  const canBanks = can(Permission.BANK_ACCOUNTS_MANAGE);
  const canProducts = can(Permission.PRODUCTS_MANAGE);
  const [bank, setBank] = useState<BankAccountView | null | undefined>(
    undefined,
  );
  const [product, setProduct] = useState<ProductView | null>(null);

  return (
    <Guard allowed={can(Permission.PAYMENTS_VERIFY) || canBanks}>
      <AdminPage
        title="Rekening & produk"
        description="Rekening tujuan transfer dan harga paket. Hanya Super Admin yang bisa mengubah."
      >
        {!canBanks && !canProducts && (
          <Notice tone="info">
            Kamu hanya bisa melihat halaman ini. Perubahan dilakukan oleh Super
            Admin.
          </Notice>
        )}
        <Panel
          title="Rekening tujuan transfer"
          actions={
            canBanks && (
              <Button size="sm" onClick={() => setBank(null)}>
                <Plus className="w-4 h-4 mr-1" /> Tambah
              </Button>
            )
          }
        >
          <QueryState isLoading={banks.isLoading} error={banks.error} />
          {banks.data && (
            <Table
              head={["Bank", "No. rekening", "Atas nama", "Status", ""]}
              empty={!banks.data.length}
            >
              {banks.data.map((b) => (
                <tr key={b.id}>
                  <td className={`${td} font-bold`}>{b.bankName}</td>
                  <td className={`${td} font-mono`}>{b.accountNumber}</td>
                  <td className={td}>{b.accountHolder}</td>
                  <td className={td}>
                    {b.isActive ? (
                      <Pill tone="green">Aktif</Pill>
                    ) : (
                      <Pill>Nonaktif</Pill>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    {canBanks && (
                      <Button
                        size="pill"
                        variant="outline"
                        onClick={() => setBank(b)}
                      >
                        Ubah
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Panel title="Produk & harga">
          <QueryState isLoading={products.isLoading} error={products.error} />
          {products.data && (
            <Table
              head={[
                "Produk",
                "Jenis",
                "Harga",
                "Durasi",
                "Kuota",
                "Status",
                "",
              ]}
              empty={!products.data.length}
            >
              {products.data.map((p) => (
                <tr key={p.id}>
                  <td className={td}>
                    <p className="font-bold text-[#0B1A7C]">{p.name}</p>
                    <p className="text-[10px] text-[#8A93B5] font-mono">
                      {p.code}
                    </p>
                  </td>
                  <td className={td}>{LABELS.productType[p.type]}</td>
                  <td className={`${td} font-bold whitespace-nowrap`}>
                    {rupiah(p.price)}
                  </td>
                  <td className={td}>
                    {p.durationDays ? `${p.durationDays} hari` : "—"}
                  </td>
                  <td className={td}>{p.introQuota ?? "—"}</td>
                  <td className={td}>
                    {p.isActive ? (
                      <Pill tone="green">Aktif</Pill>
                    ) : (
                      <Pill>Nonaktif</Pill>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    {canProducts && (
                      <Button
                        size="pill"
                        variant="outline"
                        onClick={() => setProduct(p)}
                      >
                        Ubah
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Modal
          open={bank !== undefined}
          onClose={() => setBank(undefined)}
          title={bank ? `Ubah rekening ${bank.bankName}` : "Rekening baru"}
        >
          {bank !== undefined && (
            <BankForm
              key={bank?.id ?? "new"}
              bank={bank}
              onClose={() => setBank(undefined)}
            />
          )}
        </Modal>
        <Modal
          open={!!product}
          onClose={() => setProduct(null)}
          title={product ? `Ubah ${product.name}` : ""}
        >
          {product && (
            <ProductForm
              key={product.id}
              p={product}
              onClose={() => setProduct(null)}
            />
          )}
        </Modal>
      </AdminPage>
    </Guard>
  );
}
