export type AppRole = "admin" | "employee" | "client";

export type AppPermissionKey =
  | "view_all_clients"
  | "manage_clients"
  | "view_all_tickets"
  | "create_tickets"
  | "edit_tickets"
  | "delete_tickets"
  | "use_talk_in_private"
  | "manage_chat_members"
  | "chat_with_clients"
  | "send_invitations"
  | "manage_permissions";

export type AppPermissionsMap = Record<AppPermissionKey, boolean>;

export interface PermissionDefinition {
  key: AppPermissionKey;
  label: string;
  description: string;
  group: "Clients & Tickets" | "Chat" | "Administration";
}

export const APP_PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  {
    key: "view_all_clients",
    label: "View all clients",
    description: "Allows viewing all Adaptif clients and brands, not just assigned ones.",
    group: "Clients & Tickets",
  },
  {
    key: "manage_clients",
    label: "Create & edit brands",
    description: "Allows creating new brands and editing their profile.",
    group: "Clients & Tickets",
  },
  {
    key: "view_all_tickets",
    label: "View internal tickets",
    description: "Allows viewing tickets marked as Adaptif internal-only.",
    group: "Clients & Tickets",
  },
  {
    key: "create_tickets",
    label: "Create tickets & sub-tickets",
    description: "Allows creating new tickets and sub-tickets.",
    group: "Clients & Tickets",
  },
  {
    key: "edit_tickets",
    label: "Edit & move tickets",
    description: "Allows changing status, dates, priority, and assignee.",
    group: "Clients & Tickets",
  },
  {
    key: "delete_tickets",
    label: "Delete tickets",
    description: "Allows deleting tickets and sub-tickets.",
    group: "Clients & Tickets",
  },
  {
    key: "use_talk_in_private",
    label: "Use Talk in private",
    description: "Enables the parallel private chat pane for Adaptif team members only.",
    group: "Chat",
  },
  {
    key: "manage_chat_members",
    label: "Manage chat members",
    description: "Allows adding or removing users in client and brand chats.",
    group: "Chat",
  },
  {
    key: "chat_with_clients",
    label: "1-on-1 chat with clients",
    description: "Allows starting direct 1-on-1 chats between Adaptif team and clients.",
    group: "Chat",
  },
  {
    key: "send_invitations",
    label: "Send invitations",
    description: "Allows inviting clients or team members via email.",
    group: "Administration",
  },
  {
    key: "manage_permissions",
    label: "Manage roles & permissions",
    description: "Allows modifying access levels and permission checkboxes for other users.",
    group: "Administration",
  },
];

export const ALL_PERMISSION_KEYS: AppPermissionKey[] = APP_PERMISSION_DEFINITIONS.map(
  (d) => d.key
);

export function getDefaultPermissionsForRole(role: AppRole): AppPermissionsMap {
  if (role === "admin") {
    return {
      view_all_clients: true,
      manage_clients: true,
      view_all_tickets: true,
      create_tickets: true,
      edit_tickets: true,
      delete_tickets: true,
      use_talk_in_private: true,
      manage_chat_members: true,
      chat_with_clients: true,
      send_invitations: true,
      manage_permissions: true,
    };
  }

  if (role === "employee") {
    return {
      view_all_clients: true,
      manage_clients: false,
      view_all_tickets: true,
      create_tickets: true,
      edit_tickets: true,
      delete_tickets: false,
      use_talk_in_private: true,
      manage_chat_members: true,
      chat_with_clients: true,
      send_invitations: false,
      manage_permissions: false,
    };
  }

  // client
  return {
    view_all_clients: false,
    manage_clients: false,
    view_all_tickets: false,
    create_tickets: true,
    edit_tickets: false,
    delete_tickets: false,
    use_talk_in_private: false,
    manage_chat_members: false,
    chat_with_clients: true,
    send_invitations: false,
    manage_permissions: false,
  };
}

export function normalizePermissions(
  role: AppRole,
  raw?: Partial<Record<string, unknown>> | null
): AppPermissionsMap {
  const defaults = getDefaultPermissionsForRole(role);
  if (role === "admin") return defaults;

  const result = { ...defaults };
  if (raw && typeof raw === "object") {
    for (const key of ALL_PERMISSION_KEYS) {
      if (typeof raw[key] === "boolean") {
        result[key] = raw[key] as boolean;
      }
    }
  }

  // Safety guardrail: client role can never access internal-only capabilities
  if (role === "client") {
    result.view_all_clients = false;
    result.view_all_tickets = false;
    result.use_talk_in_private = false;
    result.manage_permissions = false;
    result.send_invitations = false;
  }

  return result;
}

export function hasPermission(
  user: { role: AppRole; permissions: AppPermissionsMap },
  perm: AppPermissionKey
): boolean {
  if (user.role === "admin") return true;
  return Boolean(user.permissions?.[perm]);
}
