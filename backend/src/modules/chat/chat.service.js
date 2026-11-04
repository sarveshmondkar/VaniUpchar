import prisma from "../../config/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { emitToUser, emitToUsers, isUserOnline } from "../../sockets/index.js";
import { saveUpload } from "./chat.files.js";

const PEER_SELECT = { id: true, name: true, avatarUrl: true, lastSeenAt: true, role: { select: { name: true, code: true } } };
const ATTACHMENT_SELECT = { id: true, fileName: true, mimeType: true, size: true, kind: true };
const chatLink = (conversationId) => `/chat?c=${conversationId}`;

const sortedPair = (a, b) => (a < b ? [a, b] : [b, a]);
const isA = (conv, userId) => conv.userAId === userId;
const peerIdOf = (conv, userId) => (isA(conv, userId) ? conv.userBId : conv.userAId);
const myLastRead = (conv, userId) => (isA(conv, userId) ? conv.userALastReadAt : conv.userBLastReadAt);
const peerLastRead = (conv, userId) => (isA(conv, userId) ? conv.userBLastReadAt : conv.userALastReadAt);

function previewOf(message) {
  if (!message) return null;
  if (message.deletedAt) return "Message deleted";
  if (message.body) return message.body.slice(0, 120);
  const first = message.attachments?.[0];
  if (!first) return "";
  return first.kind === "IMAGE" ? "📷 Photo" : `📎 ${first.fileName}`;
}

function serializeMessage(m) {
  const deleted = !!m.deletedAt;
  return {
    id: m.id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    body: deleted ? null : m.body,
    deleted,
    createdAt: m.createdAt,
    attachments: deleted ? [] : m.attachments || [],
  };
}

async function unreadCountFor(conv, userId) {
  const since = myLastRead(conv, userId);
  return prisma.chatMessage.count({
    where: { conversationId: conv.id, senderId: { not: userId }, deletedAt: null, ...(since ? { createdAt: { gt: since } } : {}) },
  });
}

async function findParticipantConversation(instituteId, userId, conversationId) {
  const conv = await prisma.chatConversation.findFirst({
    where: { id: conversationId, instituteId, OR: [{ userAId: userId }, { userBId: userId }] },
  });
  if (!conv) throw ApiError.notFound("Conversation not found");
  return conv;
}

// ---------------------------------------------------------------- directory

// Every active colleague (the "All" tab), with their conversation summary if
// one exists. Online users first, then by name.
export async function listUsers(instituteId, me, query) {
  const search = query.search?.trim();
  const [users, conversations] = await Promise.all([
    prisma.user.findMany({
      where: {
        instituteId,
        isActive: true,
        deletedAt: null,
        id: { not: me.id },
        ...(search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { email: { contains: search, mode: "insensitive" } }] } : {}),
      },
      select: PEER_SELECT,
      orderBy: { name: "asc" },
      take: 300,
    }),
    prisma.chatConversation.findMany({ where: { instituteId, OR: [{ userAId: me.id }, { userBId: me.id }] } }),
  ]);

  const byPeer = new Map(conversations.map((c) => [peerIdOf(c, me.id), c]));
  const rows = await Promise.all(
    users.map(async (u) => {
      const conv = byPeer.get(u.id);
      return {
        ...u,
        online: isUserOnline(u.id),
        conversationId: conv?.id || null,
        unreadCount: conv ? await unreadCountFor(conv, me.id) : 0,
      };
    })
  );
  return rows.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
}

// The "Recent" tab: conversations that have at least one message, newest first.
export async function listConversations(instituteId, me) {
  const conversations = await prisma.chatConversation.findMany({
    where: { instituteId, lastMessageAt: { not: null }, OR: [{ userAId: me.id }, { userBId: me.id }] },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
  });
  const peers = await prisma.user.findMany({
    where: { id: { in: conversations.map((c) => peerIdOf(c, me.id)) }, deletedAt: null },
    select: PEER_SELECT,
  });
  const peerById = new Map(peers.map((p) => [p.id, p]));

  const rows = await Promise.all(
    conversations.map(async (conv) => {
      const peer = peerById.get(peerIdOf(conv, me.id));
      if (!peer) return null; // peer was deleted
      const [last, unreadCount] = await Promise.all([
        prisma.chatMessage.findFirst({
          where: { conversationId: conv.id },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          include: { attachments: { select: ATTACHMENT_SELECT, take: 1 } },
        }),
        unreadCountFor(conv, me.id),
      ]);
      return {
        id: conv.id,
        peer: { ...peer, online: isUserOnline(peer.id) },
        lastMessageAt: conv.lastMessageAt,
        lastMessage: last ? { preview: previewOf(last), senderId: last.senderId, createdAt: last.createdAt } : null,
        unreadCount,
      };
    })
  );
  return rows.filter(Boolean);
}

export async function getUnreadTotal(instituteId, userId) {
  const conversations = await prisma.chatConversation.findMany({
    where: { instituteId, lastMessageAt: { not: null }, OR: [{ userAId: userId }, { userBId: userId }] },
  });
  const counts = await Promise.all(conversations.map((c) => unreadCountFor(c, userId)));
  return counts.reduce((sum, n) => sum + n, 0);
}

// --------------------------------------------------------------- conversations

export async function getOrCreateConversation(instituteId, me, otherUserId) {
  if (otherUserId === me.id) throw ApiError.badRequest("You cannot start a chat with yourself");

  const other = await prisma.user.findFirst({
    where: { id: otherUserId, instituteId, isActive: true, deletedAt: null },
    select: PEER_SELECT,
  });
  if (!other) throw ApiError.notFound("User not found");

  const [userAId, userBId] = sortedPair(me.id, otherUserId);
  let conv = await prisma.chatConversation.findUnique({ where: { userAId_userBId: { userAId, userBId } } });
  if (!conv) {
    try {
      conv = await prisma.chatConversation.create({ data: { instituteId, userAId, userBId } });
    } catch (err) {
      if (err.code !== "P2002") throw err; // both people opened the chat at once
      conv = await prisma.chatConversation.findUnique({ where: { userAId_userBId: { userAId, userBId } } });
    }
  }
  return { id: conv.id, peer: { ...other, online: isUserOnline(other.id) }, lastMessageAt: conv.lastMessageAt };
}

export async function getConversation(instituteId, me, conversationId) {
  const conv = await findParticipantConversation(instituteId, me.id, conversationId);
  const peer = await prisma.user.findFirst({ where: { id: peerIdOf(conv, me.id) }, select: PEER_SELECT });
  if (!peer) throw ApiError.notFound("Conversation not found");
  return { id: conv.id, peer: { ...peer, online: isUserOnline(peer.id) }, lastMessageAt: conv.lastMessageAt };
}

// -------------------------------------------------------------------- messages

// Newest page first from the DB, returned oldest -> newest. `nextCursor` is the
// id of the oldest message in the page; pass it back to load older ones.
export async function listMessages(instituteId, me, conversationId, query) {
  const conv = await findParticipantConversation(instituteId, me.id, conversationId);
  const limit = query.limit || 30;

  const rows = await prisma.chatMessage.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    include: { attachments: { select: ATTACHMENT_SELECT } },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: page.reverse().map(serializeMessage),
    nextCursor: hasMore ? page[0].id : null,
    peerLastReadAt: peerLastRead(conv, me.id),
  };
}

export async function sendMessage(instituteId, me, conversationId, { body, attachmentIds = [] }) {
  const conv = await findParticipantConversation(instituteId, me.id, conversationId);
  const peerId = peerIdOf(conv, me.id);

  const peer = await prisma.user.findFirst({ where: { id: peerId, isActive: true, deletedAt: null }, select: { id: true } });
  if (!peer) throw ApiError.badRequest("You can no longer message this user");

  const uniqueIds = [...new Set(attachmentIds)];
  if (uniqueIds.length) {
    const owned = await prisma.chatAttachment.count({ where: { id: { in: uniqueIds }, instituteId, uploaderId: me.id, messageId: null } });
    if (owned !== uniqueIds.length) throw ApiError.badRequest("One or more attachments are invalid or already used");
  }

  const now = new Date();
  const message = await prisma.$transaction(async (tx) => {
    const created = await tx.chatMessage.create({ data: { conversationId, senderId: me.id, body: body || null, createdAt: now } });
    if (uniqueIds.length) await tx.chatAttachment.updateMany({ where: { id: { in: uniqueIds } }, data: { messageId: created.id } });
    await tx.chatConversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: now, ...(isA(conv, me.id) ? { userALastReadAt: now } : { userBLastReadAt: now }) },
    });
    return tx.chatMessage.findUnique({ where: { id: created.id }, include: { attachments: { select: ATTACHMENT_SELECT } } });
  });

  const payload = serializeMessage(message);
  const event = {
    message: payload,
    conversationId,
    sender: { id: me.id, name: me.name },
    preview: previewOf(message),
  };
  // Both people (and all their tabs) get the message live.
  emitToUsers([me.id, peerId], "chat:message", event);
  await pushChatNotification({ instituteId, recipientId: peerId, sender: me, conversationId, preview: event.preview });

  return payload;
}

// One bell notification per conversation: while it is unread, further messages
// just refresh its text and time instead of piling up.
async function pushChatNotification({ instituteId, recipientId, sender, conversationId, preview }) {
  try {
    const link = chatLink(conversationId);
    const existing = await prisma.notification.findFirst({
      where: { instituteId, userId: recipientId, type: "CHAT_MESSAGE", link, isRead: false },
    });
    const data = { title: `New message from ${sender.name}`, message: preview, createdAt: new Date() };
    const notification = existing
      ? await prisma.notification.update({ where: { id: existing.id }, data })
      : await prisma.notification.create({ data: { instituteId, userId: recipientId, type: "CHAT_MESSAGE", link, ...data } });
    emitToUser(recipientId, "notification:new", notification);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[chat] could not create notification:", err.message);
  }
}

export async function markRead(instituteId, me, conversationId) {
  const conv = await findParticipantConversation(instituteId, me.id, conversationId);
  const readAt = new Date();
  await prisma.chatConversation.update({
    where: { id: conversationId },
    data: isA(conv, me.id) ? { userALastReadAt: readAt } : { userBLastReadAt: readAt },
  });
  await prisma.notification.updateMany({
    where: { instituteId, userId: me.id, type: "CHAT_MESSAGE", link: chatLink(conversationId), isRead: false },
    data: { isRead: true, readAt },
  });
  emitToUsers([me.id, peerIdOf(conv, me.id)], "chat:read", { conversationId, userId: me.id, readAt });
  return { readAt };
}

export async function deleteMessage(instituteId, me, messageId) {
  const message = await prisma.chatMessage.findFirst({ where: { id: messageId, senderId: me.id, deletedAt: null }, include: { conversation: true } });
  if (!message || message.conversation.instituteId !== instituteId) throw ApiError.notFound("Message not found");

  await prisma.chatMessage.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
  emitToUsers([message.conversation.userAId, message.conversation.userBId], "chat:deleted", {
    conversationId: message.conversationId,
    messageId,
  });
}

// --------------------------------------------------------------------- uploads

export async function createUpload(instituteId, me, buffer, fileName) {
  const saved = await saveUpload(buffer, fileName);
  const row = await prisma.chatAttachment.create({
    data: { instituteId, uploaderId: me.id, ...saved },
    select: ATTACHMENT_SELECT,
  });
  return row;
}

// Returns the attachment row if `me` may download it: the uploader (before it
// is sent) or either participant of the conversation it was sent in.
export async function getDownloadableAttachment(instituteId, me, attachmentId) {
  const attachment = await prisma.chatAttachment.findFirst({
    where: { id: attachmentId, instituteId },
    include: { message: { include: { conversation: true } } },
  });
  if (!attachment) throw ApiError.notFound("File not found");

  if (!attachment.message) {
    if (attachment.uploaderId !== me.id) throw ApiError.notFound("File not found");
    return attachment;
  }
  const { conversation, deletedAt } = attachment.message;
  if (deletedAt || (conversation.userAId !== me.id && conversation.userBId !== me.id)) throw ApiError.notFound("File not found");
  return attachment;
}