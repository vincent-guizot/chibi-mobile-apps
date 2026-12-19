"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, Crown } from "lucide-react";
import { LABELS, Permission, ROLE_LABELS, RoleCode, UserStatus } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminUsers } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, filterClass, Guard, Pager, Pill, QueryState, StatusPill, Table, td } from "@/components/admin/ui";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useDebounced } from "@/hooks/use-debounced";
import { compactDateTime, relativeTime } from "@/lib/format";

export default function AdminUsersPage() {
  const router = useRouter();
  const { can } = useAccess();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<RoleCode | undefined>();
  const [status, setStatus] = useState<UserStatus | undefined>();
  const [premium, setPremium] = useState<"yes" | "no" | undefined>((params.get("premium") as "yes" | "no") || undefined);
  const [page, setPage] = useState(1);
  const qText = useDebounced(search);
  const q = useAdminUsers({ q: qText || undefined, role, status, premium, page });

  return (
    <Guard allowed={can(Permission.USERS_VIEW)}>
      <AdminPage title="User" description="Semua akun member dan staf. Klik baris untuk melihat detail dan riwayat aktivitas.">
        <div className="flex flex-wrap gap-2">
          <input className={`${filterClass} w-64`} placeholder="Cari nama / email / username" value={search} onChange={(e) => (setSearch(e.target.value), setPage(1))} />
          <FilterSelect value={role} onChange={(v) => (setRole(v), setPage(1))} options={Object.values(RoleCode)} labels={ROLE_LABELS} all="Semua role" />
          <FilterSelect value={status} onChange={(v) => (setStatus(v), setPage(1))} options={Object.values(UserStatus)} labels={LABELS.userStatus} all="Semua status" />
          <FilterSelect value={premium} onChange={(v) => (setPremium(v), setPage(1))} options={["yes", "no"] as const} labels={{ yes: "Premium", no: "Non-premium" }} all="Premium & non" />
        </div>
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {q.data && (
          <>
            <Table head={["User", "Role", "Status", "Premium", "Login terakhir", "Daftar"]} empty={!q.data.items.length}>
              {q.data.items.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => router.push(`/admin/users/${u.id}`)}>
                  <td className={td}>
                    <div className="flex items-center gap-2.5">
                      <UserAvatar src={u.avatarUrl} name={u.displayName} size="sm" />
                      <div>
                        <p className="font-bold text-[#0B1A7C] flex items-center gap-1">
                          {u.displayName} {u.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-[#0B63F6]" />}
                        </p>
                        <p className="text-[10px] text-[#8A93B5]">
                          {u.email} {!u.emailVerified && "· email belum terverifikasi"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {u.roles.map((r) => (
                        <Pill key={r} tone={r === "USER" ? "gray" : "violet"}>
                          {ROLE_LABELS[r]}
                        </Pill>
                      ))}
                    </div>
                  </td>
                  <td className={td}>
                    <StatusPill status={u.status} label={LABELS.userStatus[u.status]} />
                  </td>
                  <td className={td}>
                    {u.premiumStatus ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                        <Crown className="w-3.5 h-3.5" /> {LABELS.subscriptionStatus[u.premiumStatus]}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{u.lastLoginAt ? relativeTime(u.lastLoginAt) : "—"}</td>
                  <td className={`${td} whitespace-nowrap`}>{compactDateTime(u.createdAt)}</td>
                </tr>
              ))}
            </Table>
            <Pager meta={q.data.meta} onPage={setPage} />
          </>
        )}
      </AdminPage>
    </Guard>
  );
}
