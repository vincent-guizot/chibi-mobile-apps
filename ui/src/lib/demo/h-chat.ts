import { emitDemo } from "./bus";
import { audit, byDateDesc, fail, iso, me, rid, seq, userById } from "./core";
import { db, persist } from "./store";
import type { Add } from "./server";
import type { DConversation, DMessage, DUser } from "./types";
import { conversationView, isPremium, messageView, summaryOf } from "./views";

const REPLIES = [
  "Hehe iya, setuju banget!",
  "Boleh, kabarin aja ya waktunya 👍",
  "Wah seru nih. Aku ikut!",
  "Oke siap, nanti kita atur lagi.",
  "Terima kasih infonya 🙏",
  "Hahaha betul juga.",
  "Menarik! Ceritain lebih lanjut dong.",
];

function pushMessage(conv: DConversation, m: Omit<DMessage, "id" | "conversationId" | "createdAt"> & { createdAt?: string }): DMessage {
  const msg: DMessage = { ...m, id: seq(), conversationId: conv.id, createdAt: m.createdAt ?? iso() };
  db().messages.push(msg);
  persist();
  return msg;
}

/** Lawan bicara palsu: membalas beberapa detik kemudian lewat "socket" demo. */
function scheduleReply(conv: DConversation, viewer: DUser) {
  const others = conv.memberIds.filter((id) => id !== viewer.id).map(userById).filter((u): u is DUser => !!u && u.roles.length === 1 && u.roles[0] === "USER");
  if (!others.length || conv.frozen) return;
  const who = others[Math.floor(Math.random() * others.length)];
  setTimeout(() => emitDemo("typing", { conversationId: conv.id, displayName: who.displayName, isTyping: true }), 700);
  setTimeout(() => {
    const body = REPLIES[Math.floor(Math.random() * REPLIES.length)];
    const msg = pushMessage(conv, { senderId: who.id, clientMessageId: null, type: "TEXT", body, payload: null, mediaUrl: null });
    emitDemo("message", messageView(msg, viewer.id));
  }, 2200 + Math.random() * 1500);
}

function findDirect(a: string, b: string) {
  return db().conversations.find((c) => c.type === "DIRECT" && c.memberIds.includes(a) && c.memberIds.includes(b));
}

export function chatRoutes(r: Add) {
  r("GET", "/conversations", (c) => {
    const v = me(c);
    return db()
      .conversations.filter((x) => x.memberIds.includes(v.id))
      .map((x) => conversationView(x.id, v.id))
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort(byDateDesc((x) => x.lastMessage?.createdAt ?? "0"));
  });

  r("GET", "/conversations/:id", (c) => {
    const v = me(c);
    return conversationView(c.params.id, v.id) ?? fail(404, "CONVERSATION_NOT_FOUND", "Percakapan tidak ditemukan.");
  });

  r("GET", "/conversations/:id/messages", (c) => {
    const v = me(c);
    if (!conversationView(c.params.id, v.id)) fail(404, "CONVERSATION_NOT_FOUND", "Percakapan tidak ditemukan.");
    const limit = Math.min(100, Number(c.query.limit) || 30);
    const before = c.query.before ? Number(c.query.before) : Infinity;
    const all = db().messages.filter((m) => m.conversationId === c.params.id && Number(m.id) < before);
    const page = all.slice(-limit);
    return { items: page.map((m) => messageView(m, v.id)), nextCursor: all.length > limit ? page[0].id : null };
  });

  r("POST", "/conversations/:id/messages", (c) => {
    const v = me(c);
    const conv = db().conversations.find((x) => x.id === c.params.id && x.memberIds.includes(v.id));
    if (!conv) fail(404, "CONVERSATION_NOT_FOUND", "Percakapan tidak ditemukan.");
    if (conv.frozen) fail(403, "CONVERSATION_FROZEN", "Percakapan ini dibekukan.");
    const b = c.body;
    const dup = b.clientMessageId ? db().messages.find((m) => m.conversationId === conv.id && m.clientMessageId === b.clientMessageId) : undefined;
    if (dup) return messageView(dup, v.id);
    const media = b.mediaId ? db().media.find((m) => m.id === b.mediaId) : undefined;
    const msg = pushMessage(conv, {
      senderId: v.id, clientMessageId: b.clientMessageId ?? null, type: b.type ?? "TEXT", body: String(b.body ?? ""),
      payload: b.payload ? { eventId: b.payload.eventId, placeName: b.payload.placeName, address: b.payload.address, mapsUrl: b.payload.mapsUrl } : null, mediaUrl: media?.url ?? null,
    });
    conv.reads[v.id] = msg.id;
    audit(v, { category: "CHAT", action: "chat.send", summary: `${v.displayName} mengirim pesan`, entityType: "Conversation", entityId: conv.id, metadata: { type: msg.type } });
    scheduleReply(conv, v);
    return messageView(msg, v.id);
  });

  r("POST", "/conversations/:id/read", (c) => {
    const v = me(c);
    const conv = db().conversations.find((x) => x.id === c.params.id && x.memberIds.includes(v.id));
    if (conv && c.body.messageId) {
      conv.reads[v.id] = c.body.messageId;
      persist();
    }
    return { ok: true };
  });

  r("POST", "/direct", (c) => {
    const v = me(c);
    const t = userById(c.body.toUserId);
    if (!t || t.id === v.id) fail(404, "NOT_FOUND", "Member tidak ditemukan.");
    const blocked = db().blocks.some((b) => (b.userId === t.id && b.blockedId === v.id) || (b.userId === v.id && b.blockedId === t.id));
    if (blocked || t.settings.whoCanMessage === "NOBODY") fail(403, "CANNOT_MESSAGE", "Member ini tidak menerima pesan.");
    const premium = isPremium(v.id);
    if (t.settings.whoCanMessage === "PREMIUM" && !premium) fail(403, "PREMIUM_REQUIRED", "Member ini hanya menerima pesan dari member Premium.");
    const body = String(c.body.body);
    const existing = findDirect(v.id, t.id);
    if (existing) {
      const m = pushMessage(existing, { senderId: v.id, clientMessageId: null, type: "TEXT", body, payload: null, mediaUrl: null });
      existing.reads[v.id] = m.id;
      scheduleReply(existing, v);
      return { kind: "CONVERSATION", conversationId: existing.id, requestId: null };
    }
    if (premium) {
      const conv: DConversation = { id: rid(), type: "DIRECT", groupId: null, memberIds: [v.id, t.id], frozen: false, reads: {} };
      db().conversations.push(conv);
      const m = pushMessage(conv, { senderId: v.id, clientMessageId: null, type: "TEXT", body, payload: null, mediaUrl: null });
      conv.reads[v.id] = m.id;
      audit(v, { category: "CHAT", action: "chat.start", summary: `${v.displayName} memulai percakapan dengan ${t.displayName}`, entityType: "Conversation", entityId: conv.id });
      scheduleReply(conv, v);
      return { kind: "CONVERSATION", conversationId: conv.id, requestId: null };
    }
    const existingReq = db().messageRequests.find((x) => x.fromId === v.id && x.toId === t.id && x.status === "PENDING");
    if (existingReq) fail(409, "REQUEST_PENDING", "Permintaan pesan kamu masih menunggu jawaban.");
    const req = { id: rid(), fromId: v.id, toId: t.id, firstMessage: body, status: "PENDING" as const, createdAt: iso(), expiresAt: iso(14 * 86_400_000) };
    db().messageRequests.push(req);
    db().notifications.push({ id: rid(), userId: t.id, type: "REQUEST", title: "Permintaan pesan baru", body: `${v.displayName} ingin mengirim pesan.`, data: null, readAt: null, createdAt: iso() });
    audit(v, { category: "CHAT", action: "chat.request", summary: `${v.displayName} mengirim permintaan pesan ke ${t.displayName}`, entityType: "MessageRequest", entityId: req.id });
    persist();
    return { kind: "REQUEST", conversationId: null, requestId: req.id };
  });

  r("GET", "/message-requests", (c) => {
    const v = me(c);
    const box = c.query.box === "sent" ? "sent" : "incoming";
    return db()
      .messageRequests.filter((x) => x.status === "PENDING" && (box === "sent" ? x.fromId === v.id : x.toId === v.id))
      .sort(byDateDesc((x) => x.createdAt))
      .map((x) => ({ id: x.id, from: summaryOf(x.fromId), to: summaryOf(x.toId), firstMessage: x.firstMessage, status: x.status, createdAt: x.createdAt, expiresAt: x.expiresAt }));
  });

  for (const accept of [true, false]) {
    r("POST", `/message-requests/:id/${accept ? "accept" : "decline"}`, (c) => {
      const v = me(c);
      const req = db().messageRequests.find((x) => x.id === c.params.id && x.toId === v.id && x.status === "PENDING");
      if (!req) fail(404, "REQUEST_NOT_FOUND", "Permintaan tidak ditemukan.");
      req.status = accept ? "ACCEPTED" : "DECLINED";
      if (!accept) {
        audit(v, { category: "CHAT", action: "chat.request_decline", summary: `${v.displayName} menolak permintaan pesan`, entityType: "MessageRequest", entityId: req.id });
        persist();
        return { conversationId: null };
      }
      let conv = findDirect(req.fromId, req.toId);
      if (!conv) {
        conv = { id: rid(), type: "DIRECT", groupId: null, memberIds: [req.fromId, req.toId], frozen: false, reads: {} };
        db().conversations.push(conv);
      }
      pushMessage(conv, { senderId: req.fromId, clientMessageId: null, type: "TEXT", body: req.firstMessage, payload: null, mediaUrl: null });
      db().notifications.push({ id: rid(), userId: req.fromId, type: "MESSAGE", title: "Permintaan diterima", body: `${v.displayName} menerima permintaan pesanmu.`, data: null, readAt: null, createdAt: iso() });
      audit(v, { category: "CHAT", action: "chat.request_accept", summary: `${v.displayName} menerima permintaan pesan`, entityType: "MessageRequest", entityId: req.id });
      persist();
      return { conversationId: conv.id };
    });
  }
}
