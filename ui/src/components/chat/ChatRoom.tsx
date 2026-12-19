"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Calendar, Check, CheckCheck, Flag, MapPin, Send, Users } from "lucide-react";
import type { ConversationView, MessageView } from "@/contracts";
import { useSession } from "@/stores/session";
import { appendMessage, useMarkConversationRead, useMessages, useSendMessage } from "@/hooks/use-chat";
import { getSocket, useTyping } from "@/lib/realtime";
import { PageHeader } from "@/components/layout/PageHeader";
import { LoadingBlock, Notice } from "@/components/layout/states";
import { UserAvatar } from "@/components/ui/user-avatar";
import { dateLabel, priceLabel, timeLabel } from "@/lib/format";
import { errorMessage } from "@/lib/http";

function Bubble({ m, readByPeer, showAuthor }: { m: MessageView; readByPeer: boolean; showAuthor: boolean }) {
  if (m.type === "SYSTEM") {
    return <div className="mx-auto max-w-[85%] text-center text-[10px] text-[#5B6485] bg-white/70 border border-[#E6ECF8] rounded-full px-3 py-1">{m.body}</div>;
  }
  const mine = m.isMine;
  return (
    <div className={`flex gap-2 ${mine ? "justify-end" : "justify-start"}`}>
      {!mine && showAuthor && <UserAvatar src={m.sender?.avatarUrl} name={m.sender?.displayName ?? "?"} size="xs" className="mt-auto" />}
      {!mine && !showAuthor && <span className="w-6" />}
      <div className={`group max-w-[75%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
        {!mine && showAuthor && <span className="text-[10px] font-bold text-[#5B6485] ml-1 mb-0.5">{m.sender?.displayName}</span>}
        <div className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${mine ? "bg-[#0B63F6] text-white rounded-br-md" : "bg-white text-[#2E3A63] border border-[#E6ECF8] rounded-bl-md"}`}>
          {m.type === "EVENT_CARD" && m.payload?.event ? (
            <Link href={`/events/${m.payload.event.id}`} className="block w-52 -mx-1 -my-0.5 rounded-xl overflow-hidden bg-white text-[#2E3A63]">
              {m.payload.event.coverUrl && <img src={m.payload.event.coverUrl} alt="" className="h-24 w-full object-cover" />}
              <div className="p-2">
                <p className="text-[11px] font-bold text-[#0B1A7C]">{m.payload.event.title}</p>
                <p className="text-[10px] text-[#5B6485] flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {dateLabel(m.payload.event.startsAt)} · {priceLabel(m.payload.event.price)}
                </p>
              </div>
            </Link>
          ) : m.type === "LOCATION_CARD" && m.payload?.placeName ? (
            <a href={m.payload.mapsUrl ?? "#"} target="_blank" rel="noreferrer" className="flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              <span>
                <b>{m.payload.placeName}</b>
                {m.payload.address ? <span className="block opacity-80">{m.payload.address}</span> : null}
              </span>
            </a>
          ) : m.type === "IMAGE" && m.mediaUrl ? (
            <img src={m.mediaUrl} alt="" className="rounded-xl max-h-60" />
          ) : (
            <span className="whitespace-pre-wrap break-words">{m.body || <i className="opacity-70">Pesan dihapus</i>}</span>
          )}
        </div>
        <span className="text-[9px] text-[#8A93B5] mt-0.5 mx-1 flex items-center gap-1">
          {timeLabel(m.createdAt)}
          {mine && (readByPeer ? <CheckCheck className="w-3 h-3 text-[#0B63F6]" /> : <Check className="w-3 h-3" />)}
          {!mine && m.sender && (
            <Link
              href={`/safety/report?userId=${m.sender.id}&messageId=${m.id}&name=${encodeURIComponent(m.sender.displayName)}`}
              className="opacity-0 group-hover:opacity-100 text-[#8A93B5] hover:text-red-500"
              aria-label="Laporkan pesan"
            >
              <Flag className="w-3 h-3" />
            </Link>
          )}
        </span>
      </div>
    </div>
  );
}

export function ChatRoom({ conversation }: { conversation: ConversationView }) {
  const me = useSession((s) => s.me)!;
  const qc = useQueryClient();
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useMessages(conversation.id);
  const send = useSendMessage(conversation.id);
  const markRead = useMarkConversationRead(conversation.id);
  const typing = useTyping((s) => s.typing[conversation.id]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);

  const messages = useMemo(() => (data ? [...data.pages].reverse().flatMap((p) => p.items) : []), [data]);
  const lastId = messages.at(-1)?.id;

  useLayoutEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  useEffect(() => {
    const last = messages.at(-1);
    if (last && !last.isMine && last.id !== conversation.lastReadMessageId && !last.id.startsWith("tmp-")) markRead.mutate(last.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);

  const onType = (v: string) => {
    setText(v);
    const now = Date.now();
    if (now - lastTyping.current > 2500) {
      lastTyping.current = now;
      getSocket()?.emit("typing", { conversationId: conversation.id, isTyping: true });
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError(null);
    const clientMessageId = crypto.randomUUID();
    // Tampilkan langsung (optimistic); diganti pesan asli saat server membalas.
    appendMessage(qc, conversation.id, {
      id: `tmp-${clientMessageId}`,
      conversationId: conversation.id,
      clientMessageId,
      sender: null,
      type: "TEXT",
      body,
      payload: null,
      mediaUrl: null,
      createdAt: new Date().toISOString(),
      isMine: true,
    });
    setText("");
    try {
      await send.mutateAsync({ clientMessageId, type: "TEXT", body });
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const peerRead = conversation.peerLastReadMessageId ? BigInt(conversation.peerLastReadMessageId) : null;

  return (
    <div className="flex flex-col h-full">
      <PageHeader
        bar
        title={conversation.title}
        subtitle={typing ? `${typing.name} sedang mengetik...` : conversation.group ? `${conversation.group.memberCount} anggota` : conversation.peer?.city ?? undefined}
        back="/chat"
        actions={
          conversation.group ? (
            <Link href={`/groups/${conversation.group.id}`} className="w-9 h-9 rounded-full bg-white border border-[#E6ECF8] flex items-center justify-center" aria-label="Info grup">
              <Users className="w-4 h-4 text-[#2E3A63]" />
            </Link>
          ) : conversation.peer ? (
            <Link href={`/explore/member/${conversation.peer.id}`} aria-label="Profil">
              <UserAvatar src={conversation.peer.avatarUrl} name={conversation.peer.displayName} size="sm" />
            </Link>
          ) : null
        }
      />
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 bg-[#F4F8FF]">
        {hasNextPage && (
          <button onClick={() => fetchNextPage()} className="mx-auto block text-[11px] font-bold text-[#0B63F6]" disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Memuat..." : "Muat pesan sebelumnya"}
          </button>
        )}
        {isLoading ? (
          <LoadingBlock />
        ) : (
          messages.map((m, i) => {
            const prev = messages[i - 1];
            const showAuthor = conversation.type === "GROUP" && (!prev || prev.sender?.id !== m.sender?.id);
            const readByPeer = !!peerRead && /^\d+$/.test(m.id) && BigInt(m.id) <= peerRead;
            return <Bubble key={m.clientMessageId ?? m.id} m={m} readByPeer={readByPeer} showAuthor={showAuthor || (conversation.type === "GROUP" && !m.isMine && i === 0)} />;
          })
        )}
        <div ref={bottomRef} />
      </div>
      {error && <Notice tone="error" className="mx-3 mb-2">{error}</Notice>}
      {conversation.isFrozen ? (
        <div className="p-3 bg-white border-t border-[#E6ECF8] text-center text-[11px] text-[#5B6485]">
          Chat grup terkunci karena Premium berakhir.{" "}
          <Link href="/profile/premium" className="font-bold text-[#0B63F6]">
            Perpanjang
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="p-3 bg-white border-t border-[#E6ECF8] flex items-end gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <textarea
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit(e);
              }
            }}
            rows={1}
            placeholder={`Pesan sebagai ${me.profile.displayName.split(" ")[0]}...`}
            className="flex-1 max-h-28 resize-none rounded-2xl border border-[#E3E9F5] bg-[#F0F3FA] px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#0B63F6] focus:bg-white"
          />
          <button type="submit" disabled={!text.trim()} className="w-10 h-10 rounded-full bg-[#0B63F6] text-white flex items-center justify-center disabled:opacity-40" aria-label="Kirim">
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}
    </div>
  );
}
