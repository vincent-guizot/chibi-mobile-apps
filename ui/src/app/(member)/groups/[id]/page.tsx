"use client";

import { use, useState } from "react";
import Link from "next/link";
import { BadgeCheck, LogOut, MessageCircle, Send, Trash2, Users } from "lucide-react";
import { LABELS } from "@/contracts";
import { useGroupDetail, useGroupMembers, useGroupMutations, useGroupPosts, usePostComments } from "@/hooks/use-groups";
import { useAccess } from "@/stores/session";
import { LockedCard } from "@/components/billing/PremiumGate";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState, ErrorState, LoadingBlock, Notice } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { relativeTime } from "@/lib/format";
import { errorMessage } from "@/lib/http";

function Comments({ groupId, postId }: { groupId: string; postId: string }) {
  const { data, isLoading } = usePostComments(postId);
  const { comment } = useGroupMutations(groupId);
  const [body, setBody] = useState("");
  return (
    <div className="mt-2 pt-2 border-t border-slate-100 space-y-2">
      {isLoading ? (
        <LoadingBlock className="py-2" />
      ) : (
        data?.map((c) => (
          <div key={c.id} className="flex gap-2">
            <UserAvatar src={c.author.avatarUrl} name={c.author.displayName} size="xs" />
            <div className="bg-slate-50 rounded-xl px-2.5 py-1.5 flex-1">
              <p className="text-[10px] font-bold text-[#0B1A7C]">{c.author.displayName}</p>
              <p className="text-[11px] text-[#2E3A63]">{c.body}</p>
            </div>
          </div>
        ))
      )}
      <form
        className="flex gap-1.5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!body.trim()) return;
          await comment.mutateAsync({ postId, body });
          setBody("");
        }}
      >
        <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Tulis komentar..." className="h-9" />
        <Button size="icon" type="submit" disabled={comment.isPending} aria-label="Kirim komentar">
          <Send className="w-3.5 h-3.5" />
        </Button>
      </form>
    </div>
  );
}

export default function GroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { isPremium } = useAccess();
  const { data: g, isLoading, error, refetch } = useGroupDetail(id);
  const isMember = g?.membership?.status === "ACTIVE";
  const posts = useGroupPosts(id, isMember);
  const members = useGroupMembers(id, isMember);
  const m = useGroupMutations(id);
  const [tab, setTab] = useState<"posts" | "members" | "about">("posts");
  const [draft, setDraft] = useState("");
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (isLoading) return <LoadingBlock />;
  if (error || !g)
    return (
      <>
        <PageHeader title="Grup" back="/groups" />
        <ErrorState error={error} onRetry={() => refetch()} />
      </>
    );

  const join = async () => {
    try {
      setNotice(null);
      await m.join.mutateAsync();
    } catch (e) {
      setNotice(errorMessage(e));
    }
  };

  return (
    <div className="pb-6">
      <PageHeader title={g.name} subtitle={LABELS.groupCategory[g.category]} back="/groups" />
      <div className="relative h-36 bg-slate-100">
        {g.coverUrl && <img src={g.coverUrl} alt={g.name} className="w-full h-full object-cover" />}
      </div>
      <div className="px-4 -mt-6 relative space-y-4">
        <div className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2 shadow-sm">
          <h2 className="text-base font-extrabold text-[#0B1A7C] flex items-center gap-1.5">
            {g.name} {g.isOfficial && <BadgeCheck className="w-4 h-4 text-[#0B63F6]" />}
          </h2>
          <p className="text-xs text-[#5B6485] leading-relaxed">{g.description}</p>
          <p className="text-[11px] text-[#5B6485] flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> {g.memberCount.toLocaleString("id-ID")} anggota
          </p>
          {notice && <Notice tone="error">{notice}</Notice>}
          {g.membership?.status === "FROZEN" && (
            <Notice tone="warning">
              Keanggotaanmu dibekukan karena Premium berakhir.{" "}
              <Link href="/profile/premium" className="font-bold underline">
                Perpanjang Premium
              </Link>{" "}
              untuk membukanya kembali.
            </Notice>
          )}
          <div className="flex gap-2 pt-1">
            {isMember ? (
              <>
                {g.conversationId && (
                  <Link href={`/chat/${g.conversationId}`} className="flex-1 h-10 rounded-full bg-[#0B63F6] text-white text-xs font-bold flex items-center justify-center gap-1.5">
                    <MessageCircle className="w-4 h-4" /> Chat grup
                  </Link>
                )}
                <Button variant="outline" onClick={() => confirm(`Keluar dari ${g.name}?`) && m.leave.mutate()}>
                  <LogOut className="w-3.5 h-3.5 mr-1" /> Keluar
                </Button>
              </>
            ) : g.membership?.status !== "FROZEN" && isPremium ? (
              <Button className="flex-1" onClick={join} disabled={m.join.isPending}>
                {m.join.isPending ? "Bergabung..." : "Gabung grup"}
              </Button>
            ) : null}
          </div>
        </div>

        {!isMember && !isPremium && g.membership?.status !== "FROZEN" && (
          <LockedCard title="Gabung grup khusus Premium" description="Upgrade untuk bergabung, membaca diskusi, dan ikut chat grup." />
        )}

        <div className="flex gap-1 p-1 rounded-full bg-slate-100">
          {(["posts", "members", "about"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-1.5 rounded-full text-[11px] font-bold ${tab === t ? "bg-[#0B63F6] text-white" : "text-[#5B6485]"}`}
            >
              {t === "posts" ? "Diskusi" : t === "members" ? "Anggota" : "Aturan"}
            </button>
          ))}
        </div>

        {tab === "about" && (
          <ol className="bg-white rounded-2xl border border-[#E6ECF8] p-4 space-y-2 list-decimal list-inside text-xs text-[#2E3A63]">
            {g.rules.length ? g.rules.map((r) => <li key={r}>{r}</li>) : <li>Ikuti pedoman komunitas Chibi.</li>}
          </ol>
        )}

        {tab === "members" &&
          (isMember ? (
            <div className="bg-white rounded-2xl border border-[#E6ECF8] divide-y divide-slate-100">
              {members.data?.map((u) => (
                <Link key={u.id} href={`/explore/member/${u.id}`} className="flex items-center gap-3 px-4 py-2.5">
                  <UserAvatar src={u.avatarUrl} name={u.displayName} size="sm" verified={u.isVerified} />
                  <span className="text-xs font-bold text-[#0B1A7C] flex-1">{u.displayName}</span>
                  {u.role !== "MEMBER" && <span className="text-[10px] font-bold text-[#0B63F6]">{u.role === "OWNER" ? "Owner" : "Moderator"}</span>}
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={Users} title="Daftar anggota untuk anggota grup" />
          ))}

        {tab === "posts" &&
          (isMember ? (
            <div className="space-y-3">
              <div className="bg-white rounded-2xl border border-[#E6ECF8] p-3 space-y-2">
                <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Bagikan sesuatu ke grup..." maxLength={2000} />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={!draft.trim() || m.post.isPending}
                    onClick={async () => {
                      await m.post.mutateAsync({ body: draft, mediaIds: [] });
                      setDraft("");
                    }}
                  >
                    Posting
                  </Button>
                </div>
              </div>
              {posts.isLoading ? (
                <LoadingBlock />
              ) : posts.data?.length ? (
                posts.data.map((p) => (
                  <div key={p.id} className="bg-white rounded-2xl border border-[#E6ECF8] p-3.5">
                    <div className="flex items-center gap-2">
                      <UserAvatar src={p.author.avatarUrl} name={p.author.displayName} size="sm" verified={p.author.isVerified} />
                      <div className="flex-1">
                        <p className="text-xs font-bold text-[#0B1A7C]">{p.author.displayName}</p>
                        <p className="text-[10px] text-[#8A93B5]">{relativeTime(p.createdAt)}</p>
                      </div>
                      {p.isMine && (
                        <button onClick={() => m.deletePost.mutate(p.id)} aria-label="Hapus postingan" className="text-slate-400 hover:text-red-500">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#2E3A63] leading-relaxed mt-2 whitespace-pre-line">{p.body}</p>
                    <button
                      onClick={() => setOpenComments(openComments === p.id ? null : p.id)}
                      className="mt-2 text-[11px] font-bold text-[#0B63F6]"
                    >
                      {p.commentCount} komentar
                    </button>
                    {openComments === p.id && <Comments groupId={id} postId={p.id} />}
                  </div>
                ))
              ) : (
                <EmptyState title="Belum ada diskusi" description="Jadilah yang pertama memulai obrolan." />
              )}
            </div>
          ) : (
            <EmptyState title="Diskusi untuk anggota grup" description="Gabung grup untuk membaca dan menulis postingan." />
          ))}
      </div>
    </div>
  );
}
