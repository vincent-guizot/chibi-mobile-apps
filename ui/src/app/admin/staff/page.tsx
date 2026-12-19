"use client";

import { useState } from "react";
import Link from "next/link";
import { CreateStaffInput, Permission, ROLE_LABELS, ROLE_PERMISSIONS, PERMISSION_DESCRIPTIONS, type RoleCode } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminUsers, useCreateStaff } from "@/hooks/use-admin";
import { AdminPage, Guard, Panel, Pill, QueryState, Table, td } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, selectClass } from "@/components/ui/field";
import { Notice } from "@/components/layout/states";
import { relativeTime } from "@/lib/format";
import { errorMessage } from "@/lib/http";

type StaffRole = Exclude<RoleCode, "USER">;

function StaffList({ role }: { role: StaffRole }) {
  const q = useAdminUsers({ role, limit: 100 });
  return (
    <>
      {(q.isLoading || q.isError) && (
        <tr><td colSpan={3}><QueryState isLoading={q.isLoading} error={q.error} refetch={() => q.refetch()} /></td></tr>
      )}
      {q.data &&
        q.data.items.map((u) => (
          <tr key={u.id}>
            <td className={td}>
              <Link href={`/admin/users/${u.id}`} className="font-bold text-[#0B1A7C] hover:underline">
                {u.displayName}
              </Link>
              <p className="text-[10px] text-[#8A93B5]">{u.email}</p>
            </td>
            <td className={td}>
              <Pill tone="violet">{ROLE_LABELS[role]}</Pill>
            </td>
            <td className={td}>{u.lastLoginAt ? relativeTime(u.lastLoginAt) : "Belum pernah"}</td>
          </tr>
        ))}
    </>
  );
}

export default function StaffPage() {
  const { can, me } = useAccess();
  const create = useCreateStaff();
  const isSuper = !!me?.roles.includes("SUPER_ADMIN");
  const roles: StaffRole[] = isSuper ? ["MATCHMAKER", "ADMIN", "SUPER_ADMIN"] : ["MATCHMAKER"];
  const [v, setV] = useState({ displayName: "", email: "", password: "", role: "MATCHMAKER" as StaffRole });
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const submit = async () => {
    setMsg(null);
    const parsed = CreateStaffInput.safeParse(v);
    if (!parsed.success) return setMsg({ tone: "error", text: parsed.error.issues[0].message });
    try {
      const u = await create.mutateAsync(parsed.data);
      setMsg({ tone: "success", text: `Akun ${u.displayName} dibuat. Bagikan password sementara secara aman dan minta segera diganti.` });
      setV({ displayName: "", email: "", password: "", role: "MATCHMAKER" });
    } catch (e) {
      setMsg({ tone: "error", text: errorMessage(e) });
    }
  };

  return (
    <Guard allowed={can(Permission.STAFF_MANAGE)}>
      <AdminPage title="Staf" description="Akun internal Chibi. Matchmaker adalah staf internal yang hanya melihat klien yang ditugaskan.">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
          <div className="min-w-0 space-y-4">
            <Table head={["Nama", "Role", "Login terakhir"]}>
              {roles.map((r) => (
                <StaffList key={r} role={r} />
              ))}
            </Table>
            <Panel title="Hak akses per role">
              <div className="grid md:grid-cols-3 gap-3">
                {(["MATCHMAKER", "ADMIN", "SUPER_ADMIN"] as StaffRole[]).map((r) => (
                  <div key={r} className="space-y-1.5">
                    <Pill tone="violet">{ROLE_LABELS[r]}</Pill>
                    <ul className="text-[11px] text-[#5B6485] space-y-0.5 list-disc pl-4">
                      {ROLE_PERMISSIONS[r].map((p) => (
                        <li key={p}>{PERMISSION_DESCRIPTIONS[p]}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
          <Panel title="Tambah staf">
            <div className="space-y-3">
              <Field label="Nama">
                <Input value={v.displayName} onChange={(e) => setV({ ...v, displayName: e.target.value })} />
              </Field>
              <Field label="Email">
                <Input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
              </Field>
              <Field label="Password sementara" hint="Minimal 8 karakter, huruf dan angka.">
                <Input type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
              </Field>
              <Field label="Role">
                <select className={selectClass} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as StaffRole })}>
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </Field>
              {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
              <Button className="w-full" onClick={submit} disabled={create.isPending}>
                Buat akun staf
              </Button>
            </div>
          </Panel>
        </div>
      </AdminPage>
    </Guard>
  );
}
