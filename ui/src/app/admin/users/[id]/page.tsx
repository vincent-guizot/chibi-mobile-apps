"use client";

import { use, useState } from "react";
import { BadgeCheck, Crown } from "lucide-react";
import { AuditCategory, LABELS, ModerationActionType, Permission, ROLE_LABELS, RoleCode, type AdminUserDetail } from "@/contracts";
import { useAccess } from "@/stores/session";
import { useAdminUser, useModerateUser, useSetRoles, useSetVerified, useUserActivity } from "@/hooks/use-admin";
import { AdminPage, FilterSelect, Guard, KV, Panel, Pill, QueryState, StatusPill } from "@/components/admin/ui";
import { AuditEntry } from "@/components/admin/AuditEntry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, selectClass } from "@/components/ui/field";
import { UserAvatar } from "@/components/ui/user-avatar";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { compactDateTime, dateLabel } from "@/lib/format";
import { errorMessage } from "@/lib/http";

const ELEVATED: RoleCode[] = ["ADMIN", "SUPER_ADMIN"];
type ModAction = Exclude<ModerationActionType, "REMOVE_CONTENT">;
const MOD_LABEL: Record<ModAction, string> = { WARN: "Peringatan", SUSPEND: "Suspend sementara", BAN: "Ban permanen", UNBAN: "Pulihkan akun" };

function Roles({ u }: { u: AdminUserDetail }) {
  const { me, can } = useAccess();
  const setRoles = useSetRoles();
  const [roles, setLocal] = useState<RoleCode[]>(u.roles);
  const [error, setError] = useState<string | null>(null);
  const isSelf = me?.id === u.id;
  const isSuper = !!me?.roles.includes("SUPER_ADMIN");
  const dirty = roles.slice().sort().join() !== u.roles.slice().sort().join();
  if (!can(Permission.USERS_MANAGE)) return null;

  return (
    <Panel title="Role & akses">
      <div className="space-y-2">
        {Object.values(RoleCode).map((r) => {
          const disabled = isSelf || r === "USER" || (ELEVATED.includes(r) && !isSuper);
          return (
            <label key={r} className={`flex items-center gap-2 text-xs ${disabled ? "opacity-50" : ""}`}>
              <input
                type="checkbox"
                disabled={disabled}
                checked={roles.includes(r)}
                onChange={(e) => setLocal(e.target.checked ? [...roles, r] : roles.filter((x) => x !== r))}
              />
              <span className="font-bold text-[#2E3A63]">{ROLE_LABELS[r]}</span>
            </label>
          );
        })}
        {isSelf && <p className="text-[11px] text-[#8A93B5]">Role akun sendiri tidak bisa diubah.</p>}
        {!isSuper && <p className="text-[11px] text-[#8A93B5]">Hanya Super Admin yang bisa memberi/mencabut role Admin.</p>}
        {error && <Notice tone="error">{error}</Notice>}
        {dirty && (
          <Button
            size="sm"
            disabled={setRoles.isPending}
            onClick={async () => {
              setError(null);
              try {
                await setRoles.mutateAsync({ id: u.id, roles: roles.includes("USER") ? roles : ["USER", ...roles] });
              } catch (e) {
                setError(errorMessage(e));
                setLocal(u.roles);
              }
            }}
          >
            Simpan role
          </Button>
        )}
      </div>
    </Panel>
  );
}

function Moderation({ u }: { u: AdminUserDetail }) {
  const { can, me } = useAccess();
  const moderate = useModerateUser();
  const [action, setAction] = useState<ModAction>(u.status === "ACTIVE" ? "WARN" : "UNBAN");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState("7");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  if (!can(Permission.MODERATION_ACT) || me?.id === u.id) return null;

  const options: ModAction[] = u.status === "ACTIVE" ? ["WARN", "SUSPEND", "BAN"] : ["UNBAN", "BAN"];
  const submit = async () => {
    setMsg(null);
    try {
      await moderate.mutateAsync({ id: u.id, input: { action, reason, suspendDays: action === "SUSPEND" ? Number(days) : undefined } });
      setReason("");
      setMsg({ tone: "success", text: "Tindakan moderasi tersimpan dan tercatat di audit log." });
    } catch (e) {
      setMsg({ tone: "error", text: errorMessage(e) });
    }
  };

  return (
    <Panel title="Moderasi">
      <div className="space-y-2.5">
        <select className={selectClass} value={action} onChange={(e) => setAction(e.target.value as ModAction)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {MOD_LABEL[o]}
            </option>
          ))}
        </select>
        {action === "SUSPEND" && (
          <Field label="Lama suspend (hari)">
            <Input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} />
          </Field>
        )}
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan (dicatat dan dikirim ke user)" maxLength={500} />
        {(action === "SUSPEND" || action === "BAN") && <Notice tone="warning">Semua sesi login user akan dihentikan.</Notice>}
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <Button size="sm" variant={action === "BAN" ? "destructive" : "default"} disabled={reason.trim().length < 3 || moderate.isPending} onClick={submit}>
          Terapkan
        </Button>
      </div>
      {u.moderation.length > 0 && (
        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
          <p className="text-[11px] font-bold text-[#0B1A7C]">Riwayat</p>
          {u.moderation.map((m) => (
            <div key={m.id} className="text-[11px] bg-slate-50 rounded-xl px-3 py-2">
              <p className="font-bold text-[#2E3A63]">
                {m.action} · {compactDateTime(m.createdAt)} · oleh {m.actor}
              </p>
              <p className="text-[#5B6485]">{m.reason}</p>
              {m.expiresAt && <p className="text-[#8A93B5]">Berakhir {compactDateTime(m.expiresAt)}</p>}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Activity({ userId }: { userId: string }) {
  const { can } = useAccess();
  const [category, setCategory] = useState<AuditCategory | undefined>();
  const q = useUserActivity(userId, { category, limit: 30 }, can(Permission.AUDIT_VIEW));
  if (!can(Permission.AUDIT_VIEW)) return null;
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <section className="bg-white rounded-2xl border border-[#E6ECF8]">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#E6ECF8]">
        <h2 className="text-sm font-extrabold text-[#0B1A7C]">Timeline aktivitas</h2>
        <FilterSelect value={category} onChange={setCategory} options={Object.values(AuditCategory)} labels={LABELS.auditCategory} all="Semua kategori" />
      </div>
      {q.isLoading ? (
        <LoadingBlock />
      ) : items.length === 0 ? (
        <p className="text-center text-xs text-[#8A93B5] py-8">Belum ada aktivitas.</p>
      ) : (
        <div className="divide-y divide-[#EEF2FA]">
          {items.map((l) => (
            <AuditEntry key={l.id} log={l} />
          ))}
        </div>
      )}
      {q.hasNextPage && (
        <div className="p-3 border-t border-[#E6ECF8] text-center">
          <Button size="sm" variant="outline" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage}>
            {q.isFetchingNextPage ? "Memuat..." : "Muat lebih banyak"}
          </Button>
        </div>
      )}
    </section>
  );
}

export default function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { can } = useAccess();
  const q = useAdminUser(id);
  const verify = useSetVerified();
  const u = q.data;

  return (
    <Guard allowed={can(Permission.USERS_VIEW)}>
      <AdminPage title={u?.displayName ?? "User"} description={u?.email} back="/admin/users">
        <QueryState isLoading={q.isLoading} error={q.error} refetch={q.refetch} />
        {u && (
          <div className="grid lg:grid-cols-[360px_1fr] gap-4 items-start">
            <div className="space-y-4">
              <Panel>
                <div className="flex items-center gap-3 mb-3">
                  <UserAvatar src={u.avatarUrl} name={u.displayName} size="lg" />
                  <div>
                    <p className="text-sm font-extrabold text-[#0B1A7C] flex items-center gap-1">
                      {u.displayName} {u.isVerified && <BadgeCheck className="w-4 h-4 text-[#0B63F6]" />}
                    </p>
                    <p className="text-[11px] text-[#5B6485]">{u.profile.username ? `@${u.profile.username}` : u.email}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      <StatusPill status={u.status} label={LABELS.userStatus[u.status]} />
                      {u.roles
                        .filter((r) => r !== "USER")
                        .map((r) => (
                          <Pill key={r} tone="violet">
                            {ROLE_LABELS[r]}
                          </Pill>
                        ))}
                    </div>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  <KV label="ID">
                    <code>{u.id}</code>
                  </KV>
                  <KV label="Email terverifikasi">{u.emailVerified ? "Ya" : "Belum"}</KV>
                  <KV label="Kota">{u.profile.city ?? "—"}</KV>
                  <KV label="Pekerjaan">{u.profile.occupation ?? "—"}</KV>
                  <KV label="Bergabung">{dateLabel(u.createdAt)}</KV>
                  <KV label="Login terakhir">{u.lastLoginAt ? compactDateTime(u.lastLoginAt) : "—"}</KV>
                  {u.suspendedUntil && <KV label="Suspend sampai">{compactDateTime(u.suspendedUntil)}</KV>}
                  <KV label="Order">{u.counts.orders}</KV>
                  <KV label="Registrasi event">{u.counts.registrations}</KV>
                  <KV label="Grup">{u.counts.groups}</KV>
                  <KV label="Dilaporkan">{u.counts.reportsAgainst}x</KV>
                </div>
                {can(Permission.USERS_MANAGE) && (
                  <Button
                    size="sm"
                    variant={u.isVerified ? "outline" : "secondary"}
                    className="w-full mt-3"
                    disabled={verify.isPending}
                    onClick={() => verify.mutate({ id: u.id, verified: !u.isVerified })}
                  >
                    {u.isVerified ? "Cabut badge verified" : "Beri badge verified"}
                  </Button>
                )}
              </Panel>
              <Panel title="Premium">
                {u.subscription ? (
                  <div className="divide-y divide-slate-100">
                    <KV label="Status">
                      <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                        <Crown className="w-3.5 h-3.5" /> {LABELS.subscriptionStatus[u.subscription.status]}
                      </span>
                    </KV>
                    <KV label="Periode">
                      {dateLabel(u.subscription.currentPeriodStart)} – {dateLabel(u.subscription.currentPeriodEnd)}
                    </KV>
                    <KV label="Masa tenggang s/d">{dateLabel(u.subscription.graceEndsAt)}</KV>
                    <KV label="Riwayat periode">{u.subscription.periods.length}x</KV>
                  </div>
                ) : (
                  <p className="text-xs text-[#8A93B5]">Belum pernah berlangganan.</p>
                )}
              </Panel>
              <Roles key={u.roles.join()} u={u} />
              <Moderation key={u.status} u={u} />
            </div>
            <Activity userId={u.id} />
          </div>
        )}
      </AdminPage>
    </Guard>
  );
}
