import {
  getUserNotificationPreferences,
  getUsersNotificationPreferencesMap,
  shouldDeliverEmail,
  shouldDeliverInApp,
} from "./notificationPrefs";
import { sendNotificationEmail } from "./notificationEmail";

export type NotificationKind =
  | "assigned"
  | "mention"
  | "comment"
  | "status"
  | "priority"
  | "due_date"
  | "attachment"
  | "created"
  | "chat_dm"
  | "chat_room";

export type NotificationBucket = "important" | "other";

const HTML_ENTITY_MAP: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(nbsp|amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (full, entity: string) => {
    const key = entity.toLowerCase();
    if (key in HTML_ENTITY_MAP) return HTML_ENTITY_MAP[key];
    if (key.startsWith("#x")) {
      const cp = Number.parseInt(key.slice(2), 16);
      if (cp === 160) return " ";
      if (cp > 0 && cp <= 0x10ffff) return String.fromCodePoint(cp);
      return full;
    }
    if (key.startsWith("#")) {
      const cp = Number.parseInt(key.slice(1), 10);
      if (cp === 160) return " ";
      if (cp > 0 && cp <= 0x10ffff) return String.fromCodePoint(cp);
      return full;
    }
    return full;
  });
}

function stripHtmlPreview(raw: string, maxLen = 140): string {
  const withoutTags = String(raw || "").replace(/<[^>]+>/g, " ");
  const plain = decodeHtmlEntities(withoutTags).replace(/\s+/g, " ").trim();
  if (plain.length <= maxLen) return plain;
  return `${plain.slice(0, maxLen - 1)}…`;
}

function dispatchEmailAsync(
  sql: any,
  notifId: number | null,
  params: {
    toEmail: string;
    toName: string;
    title: string;
    body?: string;
    kind: string;
    brandName?: string | null;
    href: string;
  }
) {
  void sendNotificationEmail(params)
    .then(async (res) => {
      if (res.sent && notifId) {
        await sql`
          UPDATE app_notifications
          SET email_sent_at = NOW()
          WHERE id = ${notifId}
        `.catch(() => {});
      }
    })
    .catch(() => {});
}

/**
 * Automatically adds the user as a watcher on a ticket if their preference allows,
 * without overriding an explicit mute.
 */
export async function autoWatchTicket(
  sql: any,
  ticketId: number,
  userId: number,
  reason: "created" | "commented"
) {
  try {
    if (!ticketId || !userId) return;
    const prefs = await getUserNotificationPreferences(sql, userId);
    const enabled = reason === "created" ? prefs.autoWatchCreated : prefs.autoWatchCommented;
    if (!enabled) return;

    await sql`
      INSERT INTO app_ticket_watchers (ticket_id, user_id, muted)
      VALUES (${ticketId}, ${userId}, false)
      ON CONFLICT (ticket_id, user_id) DO NOTHING
    `;
  } catch {
    // Non-blocking watcher registration
  }
}

/**
 * Emits ClickUp-style in-app & email notifications for ticket events.
 * Strictly respects internal-only visibility, muted watchers, and user preferences.
 */
export async function emitTicketNotification(
  sql: any,
  opts: {
    ticketId: number;
    actorId: number | null;
    kind: NotificationKind;
    bucket?: NotificationBucket;
    title: string;
    body?: string;
    isInternal?: boolean;
    targetUserIds?: number[];
    excludeUserIds?: number[];
  }
) {
  try {
    const ticketRows = await sql`
      SELECT t.id, t.client_id, t.assignee_id, t.created_by, t.is_internal_only,
             c.name AS brand_name
      FROM app_tickets t
      INNER JOIN app_clients c ON c.id = t.client_id
      WHERE t.id = ${opts.ticketId}
      LIMIT 1
    `;
    const ticket = ticketRows[0];
    if (!ticket) return;

    const isInternal = Boolean(opts.isInternal || ticket.is_internal_only);
    const bucket: NotificationBucket =
      opts.bucket ||
      (["assigned", "mention", "comment"].includes(opts.kind) ? "important" : "other");

    const recipientSet = new Set<number>();

    if (Array.isArray(opts.targetUserIds) && opts.targetUserIds.length > 0) {
      for (const uid of opts.targetUserIds) {
        if (Number(uid) > 0) recipientSet.add(Number(uid));
      }
    } else {
      if (ticket.assignee_id) recipientSet.add(Number(ticket.assignee_id));
      if (ticket.created_by) recipientSet.add(Number(ticket.created_by));

      const [assignees, watchers, commenters] = await Promise.all([
        sql`
          SELECT user_id
          FROM app_ticket_assignees
          WHERE ticket_id = ${opts.ticketId}
        `,
        sql`
          SELECT user_id, muted
          FROM app_ticket_watchers
          WHERE ticket_id = ${opts.ticketId}
        `,
        sql`
          SELECT DISTINCT user_id
          FROM app_ticket_comments
          WHERE ticket_id = ${opts.ticketId} AND user_id IS NOT NULL
        `,
      ]);

      for (const a of assignees) {
        if (a.user_id) recipientSet.add(Number(a.user_id));
      }

      for (const c of commenters) {
        if (c.user_id) recipientSet.add(Number(c.user_id));
      }
      for (const w of watchers) {
        if (!w.muted && w.user_id) recipientSet.add(Number(w.user_id));
      }
      for (const w of watchers) {
        if (w.muted && w.user_id) recipientSet.delete(Number(w.user_id));
      }
    }

    if (opts.actorId) {
      const actorId = Number(opts.actorId);
      const actorPrefs = await getUserNotificationPreferences(sql, actorId);
      if (actorPrefs.notifySelf) {
        recipientSet.add(actorId);
      } else {
        recipientSet.delete(actorId);
      }
    }

    if (Array.isArray(opts.excludeUserIds)) {
      for (const exId of opts.excludeUserIds) {
        recipientSet.delete(Number(exId));
      }
    }

    if (recipientSet.size === 0) return;

    const candidateIds = Array.from(recipientSet);
    const [eligibleUsers, prefsMap] = await Promise.all([
      sql`
        SELECT id, role, email, name
        FROM app_users
        WHERE id = ANY(${candidateIds}::int[])
          AND is_active = true
          AND (${!isInternal} OR role <> 'client')
      `,
      getUsersNotificationPreferencesMap(sql, candidateIds),
    ]);

    if (eligibleUsers.length === 0) return;

    const cleanBody = stripHtmlPreview(opts.body || "");
    const href = `/app/t/${opts.ticketId}`;

    for (const u of eligibleUsers) {
      const uid = Number(u.id);
      const prefs = prefsMap.get(uid);
      const deliverInApp = !prefs || shouldDeliverInApp(prefs, opts.kind);
      const deliverEmail = Boolean(prefs && shouldDeliverEmail(prefs, opts.kind) && u.email);

      if (!deliverInApp && !deliverEmail) continue;

      let insertedId: number | null = null;
      if (deliverInApp) {
        const ins = await sql`
          INSERT INTO app_notifications (
            user_id, actor_id, kind, bucket, entity_type, entity_id, client_id, title, body, href
          )
          VALUES (
            ${uid},
            ${opts.actorId},
            ${opts.kind},
            ${bucket},
            'ticket',
            ${opts.ticketId},
            ${Number(ticket.client_id)},
            ${opts.title},
            ${cleanBody},
            ${href}
          )
          RETURNING id
        `;
        insertedId = ins[0]?.id ? Number(ins[0].id) : null;
      }

      if (deliverEmail) {
        dispatchEmailAsync(sql, insertedId, {
          toEmail: String(u.email),
          toName: String(u.name || ""),
          title: opts.title,
          body: cleanBody,
          kind: opts.kind,
          brandName: ticket.brand_name ? String(ticket.brand_name) : null,
          href,
        });
      }
    }
  } catch {
    // Non-blocking notification delivery
  }
}

/**
 * Emits ClickUp-style in-app & email notifications for chat messages.
 * Strictly respects internal_private visibility and user preferences.
 */
export async function emitChatNotification(
  sql: any,
  opts: {
    roomId: number;
    roomType: string;
    roomName: string;
    clientId?: number | null;
    senderId: number;
    senderName: string;
    body: string;
    visibility: "shared" | "internal_private";
    kindOverride?: NotificationKind;
    titleOverride?: string;
    targetUserIds?: number[];
    excludeUserIds?: number[];
  }
) {
  try {
    const isPrivate = opts.visibility === "internal_private";
    const isDm = opts.roomType === "direct";
    const kind: NotificationKind = opts.kindOverride || (isDm ? "chat_dm" : "chat_room");
    const bucket: NotificationBucket =
      kind === "mention" || isDm ? "important" : "other";

    const members = await sql`
      SELECT u.id, u.role, u.email, u.name
      FROM app_chat_members cm
      INNER JOIN app_users u ON u.id = cm.user_id
      WHERE cm.room_id = ${opts.roomId}
        AND cm.user_id <> ${opts.senderId}
        AND u.is_active = true
        AND (${!isPrivate} OR u.role <> 'client')
    `;
    if (members.length === 0) return;

    const targetSet =
      Array.isArray(opts.targetUserIds) && opts.targetUserIds.length > 0
        ? new Set(opts.targetUserIds.map(Number))
        : null;
    const excludeSet = new Set((opts.excludeUserIds || []).map(Number));

    const filteredMembers = members.filter((m: any) => {
      const uid = Number(m.id);
      if (targetSet && !targetSet.has(uid)) return false;
      if (excludeSet.has(uid)) return false;
      return true;
    });
    if (filteredMembers.length === 0) return;

    const memberIds = filteredMembers.map((m: any) => Number(m.id));
    const prefsMap = await getUsersNotificationPreferencesMap(sql, memberIds);

    const title =
      opts.titleOverride ||
      (isDm
        ? `${opts.senderName} sent you a direct message`
        : `${opts.senderName} in ${opts.roomName || "Chat"}`);
    const cleanBody = stripHtmlPreview(opts.body || "Sent an attachment");
    const href = `/app/chat/${opts.roomId}`;

    for (const m of filteredMembers) {
      const uid = Number(m.id);
      const prefs = prefsMap.get(uid);
      const deliverInApp = !prefs || shouldDeliverInApp(prefs, kind);
      const deliverEmail = Boolean(prefs && shouldDeliverEmail(prefs, kind) && m.email);

      if (!deliverInApp && !deliverEmail) continue;

      let insertedId: number | null = null;
      if (deliverInApp) {
        const ins = await sql`
          INSERT INTO app_notifications (
            user_id, actor_id, kind, bucket, entity_type, entity_id, client_id, title, body, href
          )
          VALUES (
            ${uid},
            ${opts.senderId},
            ${kind},
            ${bucket},
            'chat',
            ${opts.roomId},
            ${opts.clientId ? Number(opts.clientId) : null},
            ${title},
            ${cleanBody},
            ${href}
          )
          RETURNING id
        `;
        insertedId = ins[0]?.id ? Number(ins[0].id) : null;
      }

      if (deliverEmail) {
        dispatchEmailAsync(sql, insertedId, {
          toEmail: String(m.email),
          toName: String(m.name || ""),
          title,
          body: cleanBody,
          kind,
          brandName: opts.roomName ? String(opts.roomName) : null,
          href,
        });
      }
    }
  } catch {
    // Non-blocking notification delivery
  }
}
