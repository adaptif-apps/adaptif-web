export const NOTIFICATION_EVENT_KEYS = [
  "assigned",
  "mention",
  "comment",
  "status",
  "priority",
  "due_date",
  "attachment",
  "chat_dm",
  "chat_room",
] as const;

export type NotificationEventKey = (typeof NOTIFICATION_EVENT_KEYS)[number];

export interface NotificationEventMeta {
  key: NotificationEventKey;
  label: string;
  description: string;
  defaultInApp: boolean;
  defaultEmail: boolean;
  bucket: "important" | "other";
}

export const NOTIFICATION_EVENT_META: NotificationEventMeta[] = [
  {
    key: "assigned",
    label: "Assigned to me",
    description: "When someone assigns a ticket or sub-ticket to you.",
    defaultInApp: true,
    defaultEmail: true,
    bucket: "important",
  },
  {
    key: "mention",
    label: "Mentions (@me)",
    description: "When you are directly mentioned in a comment or chat.",
    defaultInApp: true,
    defaultEmail: true,
    bucket: "important",
  },
  {
    key: "comment",
    label: "Comments & Replies",
    description: "New comments on tickets you created, follow, or participate in.",
    defaultInApp: true,
    defaultEmail: false,
    bucket: "important",
  },
  {
    key: "status",
    label: "Status changes",
    description: "When a watched ticket moves across workflow columns.",
    defaultInApp: true,
    defaultEmail: false,
    bucket: "other",
  },
  {
    key: "priority",
    label: "Priority changes",
    description: "When a watched ticket's priority is raised or lowered.",
    defaultInApp: true,
    defaultEmail: false,
    bucket: "other",
  },
  {
    key: "due_date",
    label: "Due date changes",
    description: "When a due date is set, moved, or cleared on a watched ticket.",
    defaultInApp: true,
    defaultEmail: false,
    bucket: "other",
  },
  {
    key: "attachment",
    label: "New attachments",
    description: "When files or assets are uploaded to a watched ticket.",
    defaultInApp: true,
    defaultEmail: false,
    bucket: "other",
  },
  {
    key: "chat_dm",
    label: "Direct Messages (1-on-1)",
    description: "Direct chat messages sent to you by team members or clients.",
    defaultInApp: true,
    defaultEmail: true,
    bucket: "important",
  },
  {
    key: "chat_room",
    label: "Client & Brand Chats",
    description: "New messages in client or brand rooms you belong to.",
    defaultInApp: true,
    defaultEmail: false,
    bucket: "other",
  },
];

export interface NotificationPreferences {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  digestMode: "instant" | "daily";
  events: Record<NotificationEventKey, { inApp: boolean; email: boolean }>;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
  };
  autoWatchCreated: boolean;
  autoWatchCommented: boolean;
  notifySelf: boolean;
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function getDefaultNotificationPreferences(): NotificationPreferences {
  const events = {} as Record<NotificationEventKey, { inApp: boolean; email: boolean }>;
  for (const meta of NOTIFICATION_EVENT_META) {
    events[meta.key] = { inApp: meta.defaultInApp, email: meta.defaultEmail };
  }
  return {
    inAppEnabled: true,
    emailEnabled: false,
    digestMode: "instant",
    events,
    quietHours: {
      enabled: false,
      start: "22:00",
      end: "08:00",
      timezone: "America/Argentina/Buenos_Aires",
    },
    autoWatchCreated: true,
    autoWatchCommented: true,
    notifySelf: false,
  };
}

export function normalizeNotificationPreferences(raw?: any): NotificationPreferences {
  const def = getDefaultNotificationPreferences();
  if (!raw || typeof raw !== "object") return def;

  const inAppEnabled =
    typeof raw.in_app_enabled === "boolean"
      ? raw.in_app_enabled
      : typeof raw.inAppEnabled === "boolean"
      ? raw.inAppEnabled
      : def.inAppEnabled;

  const emailEnabled =
    typeof raw.email_enabled === "boolean"
      ? raw.email_enabled
      : typeof raw.emailEnabled === "boolean"
      ? raw.emailEnabled
      : def.emailEnabled;

  const rawDigest = raw.digest_mode ?? raw.digestMode;
  const digestMode = rawDigest === "daily" ? "daily" : "instant";

  const rawEvents = raw.events && typeof raw.events === "object" ? raw.events : {};
  const events = { ...def.events };
  for (const key of NOTIFICATION_EVENT_KEYS) {
    const ev = rawEvents[key];
    if (ev && typeof ev === "object") {
      events[key] = {
        inApp: typeof ev.inApp === "boolean" ? ev.inApp : def.events[key].inApp,
        email: typeof ev.email === "boolean" ? ev.email : def.events[key].email,
      };
    }
  }

  const rawQh = raw.quiet_hours ?? raw.quietHours;
  const qhObj = rawQh && typeof rawQh === "object" ? rawQh : {};
  const start = TIME_RE.test(String(qhObj.start || "")) ? String(qhObj.start) : def.quietHours.start;
  const end = TIME_RE.test(String(qhObj.end || "")) ? String(qhObj.end) : def.quietHours.end;
  const timezone =
    typeof qhObj.timezone === "string" && qhObj.timezone.trim()
      ? qhObj.timezone.trim().slice(0, 80)
      : def.quietHours.timezone;

  const autoWatchCreated =
    typeof raw.auto_watch_created === "boolean"
      ? raw.auto_watch_created
      : typeof raw.autoWatchCreated === "boolean"
      ? raw.autoWatchCreated
      : def.autoWatchCreated;

  const autoWatchCommented =
    typeof raw.auto_watch_commented === "boolean"
      ? raw.auto_watch_commented
      : typeof raw.autoWatchCommented === "boolean"
      ? raw.autoWatchCommented
      : def.autoWatchCommented;

  const notifySelf =
    typeof raw.notify_self === "boolean"
      ? raw.notify_self
      : typeof raw.notifySelf === "boolean"
      ? raw.notifySelf
      : def.notifySelf;

  return {
    inAppEnabled,
    emailEnabled,
    digestMode,
    events,
    quietHours: {
      enabled: Boolean(qhObj.enabled),
      start,
      end,
      timezone,
    },
    autoWatchCreated,
    autoWatchCommented,
    notifySelf,
  };
}

export async function getUserNotificationPreferences(
  sql: any,
  userId: number
): Promise<NotificationPreferences> {
  const rows = await sql`
    SELECT * FROM app_notification_preferences WHERE user_id = ${userId} LIMIT 1
  `;
  return normalizeNotificationPreferences(rows[0]);
}

export async function getUsersNotificationPreferencesMap(
  sql: any,
  userIds: number[]
): Promise<Map<number, NotificationPreferences>> {
  const map = new Map<number, NotificationPreferences>();
  if (!userIds.length) return map;

  const rows = await sql`
    SELECT * FROM app_notification_preferences
    WHERE user_id = ANY(${userIds}::int[])
  `;
  const byId = new Map<number, any>();
  for (const r of rows) {
    byId.set(Number(r.user_id), r);
  }
  for (const uid of userIds) {
    map.set(uid, normalizeNotificationPreferences(byId.get(uid)));
  }
  return map;
}

function parseMinutes(hhmm: string): number {
  const m = TIME_RE.exec(hhmm);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function isWithinQuietHours(
  qh: NotificationPreferences["quietHours"],
  now = new Date()
): boolean {
  if (!qh?.enabled) return false;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: qh.timezone || "UTC",
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(now);

    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    const currentMin = hour * 60 + minute;

    const startMin = parseMinutes(qh.start);
    const endMin = parseMinutes(qh.end);
    if (startMin === endMin) return false;

    if (startMin < endMin) {
      return currentMin >= startMin && currentMin < endMin;
    }
    return currentMin >= startMin || currentMin < endMin;
  } catch {
    return false;
  }
}

export function shouldDeliverInApp(prefs: NotificationPreferences, kind: string): boolean {
  if (!prefs.inAppEnabled) return false;
  const ev = (prefs.events as Record<string, { inApp: boolean; email: boolean }>)[kind];
  if (ev && ev.inApp === false) return false;
  if (isWithinQuietHours(prefs.quietHours)) return false;
  return true;
}

export function shouldDeliverEmail(prefs: NotificationPreferences, kind: string): boolean {
  if (!prefs.emailEnabled) return false;
  if (prefs.digestMode !== "instant") return false;
  const ev = (prefs.events as Record<string, { inApp: boolean; email: boolean }>)[kind];
  if (ev && ev.email === false) return false;
  if (isWithinQuietHours(prefs.quietHours)) return false;
  return true;
}
