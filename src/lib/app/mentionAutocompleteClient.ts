import { escapeHtml as esc } from "./html";

interface MentionUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

const CACHE_TTL_MS = 30_000;
const userCache = new Map<string, { ts: number; users: MentionUser[] }>();

let menuEl: HTMLDivElement | null = null;
let activeEditor: HTMLElement | null = null;
let activeUsers: MentionUser[] = [];
let activeIdx = 0;
let activeMatch: { node: Text; start: number; end: number; query: string } | null = null;

function norm(s: string): string {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function getEditorContext(editor: HTMLElement): {
  mode: "comment" | "chat" | null;
  ticketId: number;
  roomId: number;
  internal: boolean;
} {
  const wrap = editor.closest(".rt-wrap");
  const source = wrap?.querySelector<HTMLTextAreaElement | HTMLInputElement>("[data-richtext]");
  const modeRaw = source?.getAttribute("data-richtext") || "";
  if (modeRaw !== "comment" && modeRaw !== "chat") {
    return { mode: null, ticketId: 0, roomId: 0, internal: false };
  }

  let ticketId = 0;
  let roomId = 0;
  let internal = false;

  if (modeRaw === "comment") {
    const form = editor.closest("form");
    const dock = editor.closest("[data-ticket-id]");
    const pathMatch = window.location.pathname.match(/\/app\/t\/(\d+)/);
    const paramTicket = new URLSearchParams(window.location.search).get("ticket");
    ticketId = Number(
      dock?.getAttribute("data-ticket-id") ||
        (pathMatch ? pathMatch[1] : 0) ||
        paramTicket ||
        0
    );
    const cb = form?.querySelector<HTMLInputElement>('input[name="isInternal"]');
    internal = Boolean(cb?.checked);
  } else {
    const roomHost = editor.closest("[data-room-id]");
    const pathMatch = window.location.pathname.match(/\/app\/chat\/(\d+)/);
    roomId = Number(roomHost?.getAttribute("data-room-id") || (pathMatch ? pathMatch[1] : 0));
    internal = Boolean(editor.closest("#chat-private-form"));
  }

  return { mode: modeRaw, ticketId, roomId, internal };
}

async function fetchMentionUsers(ctx: {
  ticketId: number;
  roomId: number;
  internal: boolean;
}): Promise<MentionUser[]> {
  const qs = new URLSearchParams();
  if (ctx.ticketId) qs.set("ticketId", String(ctx.ticketId));
  else if (ctx.roomId) qs.set("roomId", String(ctx.roomId));
  if (ctx.internal) qs.set("internal", "1");

  const key = qs.toString() || "staff";
  const cached = userCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.users;
  }

  try {
    const res = await fetch(`/api/app/mentions/users?${qs.toString()}`, {
      credentials: "same-origin",
    });
    if (!res.ok) return [];
    const data = await res.json();
    const users = Array.isArray(data?.users) ? (data.users as MentionUser[]) : [];
    userCache.set(key, { ts: Date.now(), users });
    return users;
  } catch {
    return [];
  }
}

function closeMenu() {
  if (menuEl) {
    menuEl.remove();
    menuEl = null;
  }
  activeUsers = [];
  activeIdx = 0;
  activeMatch = null;
}

function getCaretQuery(editor: HTMLElement): {
  node: Text;
  start: number;
  end: number;
  query: string;
} | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  if (!editor.contains(range.startContainer)) return null;
  if (range.startContainer.nodeType !== Node.TEXT_NODE) return null;

  const textNode = range.startContainer as Text;
  if (textNode.parentElement?.closest(".rt-mention")) return null;

  const before = textNode.data.slice(0, range.startOffset);
  const m = /(?:^|[\s\u00a0(])@([^\s@\n]{0,30})$/.exec(before);
  if (!m) return null;

  const query = m[1] || "";
  const atOffset = before.length - query.length - 1;
  return {
    node: textNode,
    start: atOffset,
    end: range.startOffset,
    query,
  };
}

function insertSelectedMention() {
  if (!activeEditor || !activeMatch || activeUsers.length === 0) {
    closeMenu();
    return;
  }
  const user = activeUsers[activeIdx] || activeUsers[0];
  if (!user) {
    closeMenu();
    return;
  }

  const { node, start, end } = activeMatch;
  if (!activeEditor.contains(node)) {
    closeMenu();
    return;
  }

  const sel = window.getSelection();
  if (!sel) {
    closeMenu();
    return;
  }

  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  range.deleteContents();

  const pill = document.createElement("span");
  pill.className = "rt-mention";
  pill.setAttribute("data-mention-id", String(user.id));
  pill.setAttribute("contenteditable", "false");
  pill.textContent = `@${user.name}`;

  const spacer = document.createTextNode("\u00a0");
  range.insertNode(spacer);
  range.insertNode(pill);

  const afterRange = document.createRange();
  afterRange.setStartAfter(spacer);
  afterRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(afterRange);

  activeEditor.classList.remove("is-empty");
  activeEditor.dispatchEvent(new Event("input", { bubbles: true }));
  closeMenu();
}

function positionMenu(editor: HTMLElement) {
  if (!menuEl) return;
  const sel = window.getSelection();
  let rect: DOMRect | null = null;
  if (sel && sel.rangeCount) {
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (r && (r.width > 0 || r.height > 0 || r.top > 0 || r.left > 0)) {
      rect = r;
    }
  }
  if (!rect) rect = editor.getBoundingClientRect();

  const menuRect = menuEl.getBoundingClientRect();
  const menuW = Math.max(240, menuRect.width || 250);
  const menuH = menuRect.height || 180;

  const left = Math.min(window.innerWidth - menuW - 10, Math.max(10, rect.left));
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUp = spaceBelow < menuH + 14 && rect.top > menuH + 14;
  const top = openUp
    ? Math.max(10, rect.top - menuH - 6)
    : Math.min(window.innerHeight - menuH - 10, rect.bottom + 6);

  menuEl.style.left = `${left}px`;
  menuEl.style.top = `${top}px`;
  menuEl.classList.toggle("is-up", openUp);
}

function renderMenu(editor: HTMLElement) {
  if (activeUsers.length === 0) {
    closeMenu();
    return;
  }

  if (!menuEl) {
    menuEl = document.createElement("div");
    menuEl.className = "rt-mention-menu";
    menuEl.setAttribute("role", "listbox");
    document.body.appendChild(menuEl);

    menuEl.addEventListener("mousedown", (e) => {
      const item = (e.target as HTMLElement)?.closest?.<HTMLElement>(".rt-mention-item");
      if (!item) return;
      e.preventDefault();
      e.stopPropagation();
      const idx = Number(item.dataset.idx || 0);
      if (Number.isFinite(idx)) activeIdx = idx;
      insertSelectedMention();
    });
  }

  menuEl.innerHTML = activeUsers
    .map((u, idx) => {
      const initials = esc(String(u.name || "U").slice(0, 2).toUpperCase());
      const role = u.role === "admin" ? "Admin" : u.role === "employee" ? "Team" : "Client";
      return `
        <button type="button" class="rt-mention-item ${idx === activeIdx ? "is-active" : ""}" data-idx="${idx}" role="option" aria-selected="${idx === activeIdx}">
          <span class="rt-mention-avatar">${initials}</span>
          <span class="rt-mention-meta">
            <span class="rt-mention-name">${esc(u.name)}</span>
            <span class="rt-mention-role">${role}</span>
          </span>
        </button>
      `;
    })
    .join("");

  positionMenu(editor);
  requestAnimationFrame(() => {
    menuEl?.classList.add("is-open");
  });
}

function updateActiveRowHighlight() {
  if (!menuEl) return;
  menuEl.querySelectorAll<HTMLElement>(".rt-mention-item").forEach((el, idx) => {
    const on = idx === activeIdx;
    el.classList.toggle("is-active", on);
    el.setAttribute("aria-selected", String(on));
    if (on) el.scrollIntoView({ block: "nearest" });
  });
}

async function handleEditorInput(editor: HTMLElement) {
  const ctx = getEditorContext(editor);
  if (!ctx.mode) {
    closeMenu();
    return;
  }

  const match = getCaretQuery(editor);
  if (!match) {
    closeMenu();
    return;
  }

  activeEditor = editor;
  activeMatch = match;

  const allUsers = await fetchMentionUsers(ctx);
  // Ensure caret didn't move away while fetching
  if (activeEditor !== editor) return;

  const q = norm(match.query);
  const filtered = q
    ? allUsers.filter(
        (u) => norm(u.name).includes(q) || norm(u.email).includes(q)
      )
    : allUsers;

  activeUsers = filtered.slice(0, 8);
  activeIdx = 0;
  renderMenu(editor);
}

let installed = false;

export function installMentionAutocomplete() {
  if (installed) return;
  installed = true;

  document.addEventListener("input", (e) => {
    const ed = (e.target as HTMLElement)?.closest?.<HTMLElement>(".rt-editor");
    if (ed) void handleEditorInput(ed);
  });

  document.addEventListener("keyup", (e) => {
    if (["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key)) return;
    const ed = (e.target as HTMLElement)?.closest?.<HTMLElement>(".rt-editor");
    if (ed) void handleEditorInput(ed);
  });

  document.addEventListener(
    "keydown",
    (e) => {
      if (!menuEl || activeUsers.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopImmediatePropagation();
        activeIdx = (activeIdx + 1) % activeUsers.length;
        updateActiveRowHighlight();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopImmediatePropagation();
        activeIdx = (activeIdx - 1 + activeUsers.length) % activeUsers.length;
        updateActiveRowHighlight();
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        e.stopImmediatePropagation();
        insertSelectedMention();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeMenu();
      }
    },
    true
  );

  document.addEventListener("mousedown", (e) => {
    if (!menuEl) return;
    const t = e.target as HTMLElement;
    if (menuEl.contains(t) || activeEditor?.contains(t)) return;
    closeMenu();
  });
}
