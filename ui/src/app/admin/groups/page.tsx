"use client";

import { useState } from "react";
import { ImagePlus, Plus } from "lucide-react";
import { GroupCategory, LABELS, Permission, UpsertGroupInput, type GroupDetailView } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminGroups, useArchiveGroup, useSaveGroup, type AdminGroupRow } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard, Modal, Pager, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { uploadMedia } from "@/lib/upload";
import { api, errorMessage } from "@/lib/http";
import { useDebounced } from "@/hooks/use-debounced";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/ui/field";
import { LoadingBlock, Notice } from "@/components/layout/states";

function GroupForm({ group, onClose }: { group: GroupDetailView | null; onClose: () => void }) {
  const save = useSaveGroup();
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [category, setCategory] = useState<GroupCategory>(group?.category ?? "LIFESTYLE");
  const [rules, setRules] = useState((group?.rules ?? []).join("\n"));
  const [isOfficial, setOfficial] = useState(group?.isOfficial ?? true);
  const [cover, setCover] = useState<{ id: string | null; url: string | null }>({ id: null, url: group?.coverUrl ?? null });
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    const parsed = UpsertGroupInput.safeParse({
      name,
      description,
      category,
      rules: rules.split("\n").map((r) => r.trim()).filter(Boolean),
      isOfficial,
      coverMediaId: cover.id ?? undefined,
      coverUrl: cover.id ? undefined : cover.url,
    });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    try {
      await save.mutateAsync({ id: group?.id ?? null, input: parsed.data });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-3">
      {error && <Notice tone="error">{error}</Notice>}
      <label className="block aspect-[3/1] rounded-xl bg-slate-50 border-2 border-dashed border-[#C9D6EE] overflow-hidden cursor-pointer relative">
        {cover.url ? (
          <img src={cover.url} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#8A93B5]">
            <ImagePlus className="w-4 h-4" /> Cover grup
          </span>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const m = await uploadMedia(f, "GROUP_COVER");
              setCover({ id: m.id, url: m.url });
            } catch (err) {
              setError(errorMessage(err));
            }
          }}
        />
      </label>
      <Field label="Nama grup">
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </Field>
      <Field label="Kategori">
        <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value as GroupCategory)}>
          {Object.values(GroupCategory).map((c) => (
            <option key={c} value={c}>
              {LABELS.groupCategory[c]}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Deskripsi">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} />
      </Field>
      <Field label="Aturan grup" hint="Satu aturan per baris, maksimal 10.">
        <Textarea value={rules} onChange={(e) => setRules(e.target.value)} rows={4} />
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-[#2E3A63]">
        <input type="checkbox" checked={isOfficial} onChange={(e) => setOfficial(e.target.checked)} /> Grup resmi Chibi
      </label>
      <Button className="w-full" onClick={submit} disabled={save.isPending}>
        {save.isPending ? "Menyimpan..." : group ? "Simpan perubahan" : "Buat grup"}
      </Button>
    </div>
  );
}

export default function AdminGroupsPage() {
  const { can } = useAccess();
  const [category, setCategory] = useState<GroupCategory | undefined>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const qText = useDebounced(search);
  const q = useAdminGroups({ category, q: qText || undefined, page });
  const archive = useArchiveGroup();
  const [editing, setEditing] = useState<{ loading: boolean; group: GroupDetailView | null } | null>(null);

  const openEdit = async (g: AdminGroupRow) => {
    setEditing({ loading: true, group: null });
    try {
      setEditing({ loading: false, group: await api.get<GroupDetailView>(`/groups/${g.id}`) });
    } catch {
      setEditing(null);
    }
  };

  return (
    <Guard allowed={can(Permission.GROUPS_MANAGE)}>
      <AdminPage
        title="Grup"
        description="Grup hanya dibuat admin. Bergabung khusus member Premium; saat Premium berakhir, keanggotaan dibekukan otomatis."
        actions={
          <Button size="sm" onClick={() => setEditing({ loading: false, group: null })}>
            <Plus className="w-4 h-4 mr-1" /> Grup baru
          </Button>
        }
      >
        <div className="flex flex-wrap gap-2">
          <input className={`${filterClass} w-64`} placeholder="Cari nama grup" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
          <FilterSelect value={category} onChange={(v) => (setCategory(v), setPage(1))} options={Object.values(GroupCategory)} labels={LABELS.groupCategory} all="Semua kategori" />
        </div>
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["Grup", "Kategori", "Anggota", "Status", ""]} empty={!q.data.items.length}>
              {q.data.items.map((g) => (
                <tr key={g.id}>
                  <td className={td}>
                    <p className="font-bold text-[#0B1A7C]">{g.name}</p>
                    <p className="text-[10px] text-[#8A93B5] line-clamp-1 max-w-md">{g.description}</p>
                  </td>
                  <td className={td}>{LABELS.groupCategory[g.category]}</td>
                  <td className={td}>{g.memberCount}</td>
                  <td className={td}>
                    <StatusPill status={g.status} label={g.status === "ARCHIVED" ? "Diarsipkan" : "Aktif"} />
                  </td>
                  <td className={`${td} text-right whitespace-nowrap space-x-1.5`}>
                    <Button size="pill" variant="outline" onClick={() => openEdit(g)}>
                      Ubah
                    </Button>
                    <Button
                      size="pill"
                      variant={g.status === "ARCHIVED" ? "secondary" : "ghost"}
                      disabled={archive.isPending}
                      onClick={() =>
                        confirm(g.status === "ARCHIVED" ? "Pulihkan grup ini?" : "Arsipkan grup? Anggota tidak bisa lagi mengirim pesan.") &&
                        archive.mutate({ id: g.id, archive: g.status !== "ARCHIVED" })
                      }
                    >
                      {g.status === "ARCHIVED" ? "Pulihkan" : "Arsipkan"}
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
        <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.group ? `Ubah ${editing.group.name}` : "Grup baru"}>
          {editing?.loading ? <LoadingBlock /> : editing && <GroupForm key={editing.group?.id ?? "new"} group={editing.group} onClose={() => setEditing(null)} />}
        </Modal>
      </AdminPage>
    </Guard>
  );
}
