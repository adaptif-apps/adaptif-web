/**
 * ClickUp-style Floating Rich-Text Editor & Selection Toolbar for Adaptif App.
 * Supports:
 *  1. Inline styles: Bold, Italic, Underline, Strikethrough, Inline Code
 *  2. Color, Highlight & Badge: Text color, Background highlight, Colored badge pill
 *  3. Structure (Turn into): Paragraph, H1–H4, Quote, Banner/Callout, Code Block
 *  4. Lists & Checklists: Bulleted, Numbered, Interactive Checklist, Toggle List
 *  5. Links & Alignment: Inline Link popover, Left/Center/Right alignment
 */

import { escapeHtml } from "./html";
import { sanitizeRichHtml } from "./richtext";

export { escapeHtml, sanitizeRichHtml };

const TEXT_COLORS = [
  { label: "Default", value: "#e2e8f0", swatch: "#e2e8f0" },
  { label: "Muted", value: "#94a3b8", swatch: "#94a3b8" },
  { label: "Cyan", value: "#48C8FF", swatch: "#48C8FF" },
  { label: "Blue", value: "#60A5FA", swatch: "#60A5FA" },
  { label: "Green", value: "#34D399", swatch: "#34D399" },
  { label: "Yellow", value: "#FBBF24", swatch: "#FBBF24" },
  { label: "Orange", value: "#FB923C", swatch: "#FB923C" },
  { label: "Red", value: "#F87171", swatch: "#F87171" },
  { label: "Purple", value: "#C084FC", swatch: "#C084FC" },
];

const HIGHLIGHT_COLORS = [
  { label: "None", value: "transparent", swatch: "transparent" },
  { label: "Cyan", value: "rgba(72, 200, 255, 0.22)", swatch: "rgba(72, 200, 255, 0.45)" },
  { label: "Blue", value: "rgba(96, 165, 250, 0.22)", swatch: "rgba(96, 165, 250, 0.45)" },
  { label: "Green", value: "rgba(52, 211, 153, 0.22)", swatch: "rgba(52, 211, 153, 0.45)" },
  { label: "Yellow", value: "rgba(251, 191, 36, 0.24)", swatch: "rgba(251, 191, 36, 0.45)" },
  { label: "Orange", value: "rgba(251, 146, 60, 0.24)", swatch: "rgba(251, 146, 60, 0.45)" },
  { label: "Red", value: "rgba(248, 113, 113, 0.24)", swatch: "rgba(248, 113, 113, 0.45)" },
  { label: "Purple", value: "rgba(192, 132, 252, 0.24)", swatch: "rgba(192, 132, 252, 0.45)" },
];

const BADGE_COLORS = [
  { label: "Cyan", cls: "rt-badge--cyan", swatch: "#48C8FF" },
  { label: "Green", cls: "rt-badge--green", swatch: "#34D399" },
  { label: "Yellow", cls: "rt-badge--yellow", swatch: "#FBBF24" },
  { label: "Orange", cls: "rt-badge--orange", swatch: "#FB923C" },
  { label: "Red", cls: "rt-badge--red", swatch: "#F87171" },
  { label: "Purple", cls: "rt-badge--purple", swatch: "#C084FC" },
  { label: "Slate", cls: "rt-badge--slate", swatch: "#94A3B8" },
];

let toolbarEl: HTMLDivElement | null = null;
let activeEditor: HTMLElement | null = null;
let savedRange: Range | null = null;
let openPopover: string | null = null; // "turn" | "color" | "align" | "link" | null

function isEditorEmpty(editor: HTMLElement): boolean {
  const text = (editor.textContent || "").replace(/\u200B/g, "").trim();
  if (text.length > 0) return false;
  return !editor.querySelector("input[type='checkbox'], pre, blockquote, .rt-banner, details");
}

function syncEditorToSource(editor: HTMLElement) {
  const source = (editor as any)._rtSource as HTMLTextAreaElement | HTMLInputElement | undefined;
  if (!source) return;
  if (isEditorEmpty(editor)) {
    source.value = "";
  } else {
    source.value = sanitizeRichHtml(editor.innerHTML);
  }
  editor.classList.toggle("is-empty", isEditorEmpty(editor));
  source.dispatchEvent(new Event("input", { bubbles: true }));
}

function saveSelection() {
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0) {
    savedRange = sel.getRangeAt(0).cloneRange();
  }
}

function restoreSelection() {
  if (!savedRange) return;
  const sel = window.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  sel.addRange(savedRange);
}

function getClosestBlock(node: Node | null, root: HTMLElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur instanceof HTMLElement) {
      const tag = cur.tagName.toLowerCase();
      if (
        ["p", "h1", "h2", "h3", "h4", "blockquote", "pre", "div", "li", "details"].includes(tag) &&
        !cur.classList.contains("rt-editor")
      ) {
        return cur;
      }
    }
    cur = cur.parentNode;
  }
  return null;
}

function toggleInlineTag(tagName: string, className?: string) {
  if (!activeEditor) return;
  restoreSelection();
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);

  // Check if selection is already inside tagName
  let node: Node | null = range.commonAncestorContainer;
  let existing: HTMLElement | null = null;
  while (node && node !== activeEditor) {
    if (
      node instanceof HTMLElement &&
      node.tagName.toLowerCase() === tagName.toLowerCase() &&
      (!className || node.classList.contains(className))
    ) {
      existing = node;
      break;
    }
    node = node.parentNode;
  }

  if (existing) {
    const parent = existing.parentNode;
    if (parent) {
      while (existing.firstChild) {
        parent.insertBefore(existing.firstChild, existing);
      }
      parent.removeChild(existing);
    }
  } else {
    const el = document.createElement(tagName);
    if (className) el.className = className;
    try {
      const frag = range.extractContents();
      el.appendChild(frag);
      range.insertNode(el);
      const newRange = document.createRange();
      newRange.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(newRange);
    } catch {
      // Fallback for cross-element selections
      const text = sel.toString();
      el.textContent = text;
      range.deleteContents();
      range.insertNode(el);
    }
  }
  saveSelection();
  syncEditorToSource(activeEditor);
  updateToolbarState();
}

function applyBadge(badgeCls: string | null) {
  if (!activeEditor) return;
  restoreSelection();
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);

  let node: Node | null = range.commonAncestorContainer;
  let existing: HTMLElement | null = null;
  while (node && node !== activeEditor) {
    if (node instanceof HTMLElement && node.classList.contains("rt-badge")) {
      existing = node;
      break;
    }
    node = node.parentNode;
  }

  if (existing) {
    if (!badgeCls) {
      const parent = existing.parentNode;
      if (parent) {
        while (existing.firstChild) parent.insertBefore(existing.firstChild, existing);
        parent.removeChild(existing);
      }
    } else {
      existing.className = `rt-badge ${badgeCls}`;
    }
  } else if (badgeCls) {
    const span = document.createElement("span");
    span.className = `rt-badge ${badgeCls}`;
    const frag = range.extractContents();
    span.appendChild(frag);
    range.insertNode(span);
    const nr = document.createRange();
    nr.selectNodeContents(span);
    sel.removeAllRanges();
    sel.addRange(nr);
  }
  saveSelection();
  syncEditorToSource(activeEditor);
}

function turnBlockInto(type: string) {
  if (!activeEditor) return;
  restoreSelection();
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);

  if (type === "ul") {
    document.execCommand("insertUnorderedList");
    saveSelection();
    syncEditorToSource(activeEditor);
    return;
  }
  if (type === "ol") {
    document.execCommand("insertOrderedList");
    saveSelection();
    syncEditorToSource(activeEditor);
    return;
  }
  if (type === "checklist") {
    const text = sel.toString().trim() || "Task item";
    const lines = text.split(/\n+/).filter(Boolean);
    const ul = document.createElement("ul");
    ul.className = "rt-checklist";
    for (const line of lines) {
      const li = document.createElement("li");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      const span = document.createElement("span");
      span.textContent = line;
      li.appendChild(cb);
      li.appendChild(document.createTextNode(" "));
      li.appendChild(span);
      ul.appendChild(li);
    }
    range.deleteContents();
    range.insertNode(ul);
    saveSelection();
    syncEditorToSource(activeEditor);
    return;
  }
  if (type === "toggle") {
    const text = sel.toString().trim() || "Toggle title";
    const details = document.createElement("details");
    details.className = "rt-toggle";
    details.open = true;
    const summary = document.createElement("summary");
    summary.textContent = text;
    const body = document.createElement("div");
    body.innerHTML = "<p>Details...</p>";
    details.appendChild(summary);
    details.appendChild(body);
    range.deleteContents();
    range.insertNode(details);
    saveSelection();
    syncEditorToSource(activeEditor);
    return;
  }
  if (type === "banner") {
    const block = getClosestBlock(range.startContainer, activeEditor);
    const banner = document.createElement("div");
    banner.className = "rt-banner";
    if (block && block.parentNode === activeEditor) {
      banner.innerHTML = block.innerHTML || "<br>";
      block.replaceWith(banner);
    } else {
      const frag = range.extractContents();
      banner.appendChild(frag);
      range.insertNode(banner);
    }
    const nr = document.createRange();
    nr.selectNodeContents(banner);
    sel.removeAllRanges();
    sel.addRange(nr);
    saveSelection();
    syncEditorToSource(activeEditor);
    return;
  }

  // Standard block tags: p, h1, h2, h3, h4, blockquote, pre
  const tagMap: Record<string, string> = {
    p: "P",
    h1: "H1",
    h2: "H2",
    h3: "H3",
    h4: "H4",
    blockquote: "BLOCKQUOTE",
    pre: "PRE",
  };
  const tag = tagMap[type] || "P";
  document.execCommand("formatBlock", false, `<${tag}>`);
  saveSelection();
  syncEditorToSource(activeEditor);
  updateToolbarState();
}

function applyLink(url: string) {
  if (!activeEditor) return;
  restoreSelection();
  const trimmed = url.trim();
  if (!trimmed) {
    document.execCommand("unlink");
  } else {
    const safeUrl = /^(https?:\/\/|mailto:|\/)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    document.execCommand("createLink", false, safeUrl);
    // Ensure target=_blank on newly created link
    const sel = window.getSelection();
    let node: Node | null = sel?.anchorNode || null;
    while (node && node !== activeEditor) {
      if (node instanceof HTMLAnchorElement) {
        node.target = "_blank";
        node.rel = "noopener noreferrer";
        break;
      }
      node = node.parentNode;
    }
  }
  saveSelection();
  syncEditorToSource(activeEditor);
}

function ensureToolbar(): HTMLDivElement {
  if (toolbarEl) return toolbarEl;
  const el = document.createElement("div");
  el.className = "rt-toolbar";
  el.setAttribute("role", "toolbar");
  el.setAttribute("aria-label", "Text formatting toolbar");
  el.hidden = true;
  el.innerHTML = `
    <div class="rt-tooltip" id="rt-tooltip" aria-hidden="true">
      <div class="rt-tooltip-inner">
        <span class="rt-tooltip-label" id="rt-tooltip-label"></span>
        <kbd class="rt-tooltip-kbd" id="rt-tooltip-kbd" hidden></kbd>
      </div>
      <span class="rt-tooltip-arrow"></span>
    </div>
    <div class="rt-tb-row">
      <div class="rt-tb-group">
        <button type="button" class="rt-tb-btn rt-tb-select" data-popover="turn" data-tip="Turn into" aria-label="Turn into">
          <span id="rt-turn-label">Text</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </button>
      </div>
      <span class="rt-tb-sep"></span>
      <div class="rt-tb-group">
        <button type="button" class="rt-tb-btn" data-cmd="bold" data-tip="Bold" data-kbd="⌘B" aria-label="Bold">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>
        </button>
        <button type="button" class="rt-tb-btn" data-cmd="italic" data-tip="Italic" data-kbd="⌘I" aria-label="Italic">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
        </button>
        <button type="button" class="rt-tb-btn" data-cmd="underline" data-tip="Underline" data-kbd="⌘U" aria-label="Underline">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3"/><line x1="4" y1="21" x2="20" y2="21"/></svg>
        </button>
        <button type="button" class="rt-tb-btn" data-cmd="strikeThrough" data-tip="Strikethrough" data-kbd="⌘⇧X" aria-label="Strikethrough">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4H9a3 3 0 0 0-2.83 4"/><path d="M14 12a4 4 0 0 1 0 8H6"/><line x1="4" y1="12" x2="20" y2="12"/></svg>
        </button>
        <button type="button" class="rt-tb-btn" data-cmd="code" data-tip="Inline Code" data-kbd="⌘E" aria-label="Inline Code">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
        </button>
      </div>
      <span class="rt-tb-sep"></span>
      <div class="rt-tb-group">
        <button type="button" class="rt-tb-btn rt-tb-select" data-popover="color" data-tip="Color & Badge" aria-label="Text color, highlight & badge">
          <span class="rt-color-a">A</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </button>
        <button type="button" class="rt-tb-btn" data-popover="link" data-tip="Insert Link" data-kbd="⌘K" aria-label="Insert Link">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        </button>
        <button type="button" class="rt-tb-btn rt-tb-select" data-popover="align" data-tip="Alignment" aria-label="Text alignment">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" y1="6" x2="3" y2="6"/><line x1="15" y1="12" x2="3" y2="12"/><line x1="17" y1="18" x2="3" y2="18"/></svg>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </button>
      </div>
    </div>

    <div class="rt-popover-shell" id="rt-popover-shell">
      <div class="rt-popover-clip">
        <div class="rt-popover" data-popover-panel="turn" hidden>
      <div class="rt-pop-section-label">Turn into</div>
      <button type="button" class="rt-pop-item" data-turn="p">Normal text</button>
      <button type="button" class="rt-pop-item" data-turn="h1">Heading 1</button>
      <button type="button" class="rt-pop-item" data-turn="h2">Heading 2</button>
      <button type="button" class="rt-pop-item" data-turn="h3">Heading 3</button>
      <button type="button" class="rt-pop-item" data-turn="h4">Heading 4</button>
      <div class="rt-pop-sep"></div>
      <button type="button" class="rt-pop-item" data-turn="ul">Bulleted list</button>
      <button type="button" class="rt-pop-item" data-turn="ol">Numbered list</button>
      <button type="button" class="rt-pop-item" data-turn="checklist">Checklist</button>
      <button type="button" class="rt-pop-item" data-turn="toggle">Toggle list</button>
      <div class="rt-pop-sep"></div>
      <button type="button" class="rt-pop-item" data-turn="blockquote">Quote block</button>
      <button type="button" class="rt-pop-item" data-turn="banner">Banner callout</button>
      <button type="button" class="rt-pop-item" data-turn="pre">Code block</button>
    </div>

    <div class="rt-popover rt-popover-color" data-popover-panel="color" hidden>
      <div class="rt-pop-section-label">Text color</div>
      <div class="rt-swatch-grid">
        ${TEXT_COLORS.map(
          (c) =>
            `<button type="button" class="rt-swatch" data-forecolor="${c.value}" title="${c.label}" style="background:${c.swatch}"></button>`
        ).join("")}
      </div>
      <div class="rt-pop-section-label">Highlight</div>
      <div class="rt-swatch-grid">
        ${HIGHLIGHT_COLORS.map(
          (c) =>
            `<button type="button" class="rt-swatch ${c.value === "transparent" ? "is-none" : ""}" data-hilite="${c.value}" title="${c.label}" style="background:${c.swatch}"></button>`
        ).join("")}
      </div>
      <div class="rt-pop-section-label">Badge color</div>
      <div class="rt-swatch-grid">
        <button type="button" class="rt-swatch is-none" data-badge="" title="Remove badge"></button>
        ${BADGE_COLORS.map(
          (c) =>
            `<button type="button" class="rt-swatch" data-badge="${c.cls}" title="${c.label} badge" style="background:${c.swatch}"></button>`
        ).join("")}
      </div>
    </div>

    <div class="rt-popover" data-popover-panel="align" hidden>
      <button type="button" class="rt-pop-item" data-cmd="justifyLeft">Align Left</button>
      <button type="button" class="rt-pop-item" data-cmd="justifyCenter">Align Center</button>
      <button type="button" class="rt-pop-item" data-cmd="justifyRight">Align Right</button>
    </div>

    <div class="rt-popover rt-popover-link" data-popover-panel="link" hidden>
      <div class="rt-link-row">
        <input id="rt-link-input" type="url" class="rt-link-input" placeholder="https://example.com" />
        <button type="button" id="rt-link-apply" class="rt-link-btn">Apply</button>
        <button type="button" id="rt-link-remove" class="rt-link-btn is-ghost" title="Remove link">Unlink</button>
      </div>
    </div>
      </div>
    </div>
  `;
  document.body.appendChild(el);

  // Prevent toolbar clicks from clearing text selection (except inside the link input)
  el.addEventListener("mousedown", (e) => {
    const target = e.target as HTMLElement;
    if (target.closest("input")) return;
    e.preventDefault();
  });

  el.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const popBtn = target.closest<HTMLButtonElement>("[data-popover]");
    if (popBtn) {
      const name = popBtn.dataset.popover || null;
      togglePopover(openPopover === name ? null : name);
      if (openPopover) hideTooltip();
      if (openPopover === "link") {
        const input = el.querySelector<HTMLInputElement>("#rt-link-input");
        if (input) {
          // Prefill existing link href if selection is inside an <a>
          let existingHref = "";
          let node: Node | null = savedRange?.commonAncestorContainer || null;
          while (node && node !== activeEditor) {
            if (node instanceof HTMLAnchorElement) {
              existingHref = node.getAttribute("href") || "";
              break;
            }
            node = node.parentNode;
          }
          input.value = existingHref;
          setTimeout(() => {
            input.focus();
            input.select();
          }, 10);
        }
      }
      return;
    }

    const cmdBtn = target.closest<HTMLButtonElement>("[data-cmd]");
    if (cmdBtn && activeEditor) {
      const cmd = cmdBtn.dataset.cmd!;
      if (cmd === "code") {
        toggleInlineTag("code");
      } else {
        restoreSelection();
        document.execCommand(cmd);
        saveSelection();
        syncEditorToSource(activeEditor);
        updateToolbarState();
      }
      if (cmd.startsWith("justify")) togglePopover(null);
      return;
    }

    const turnBtn = target.closest<HTMLButtonElement>("[data-turn]");
    if (turnBtn) {
      turnBlockInto(turnBtn.dataset.turn!);
      togglePopover(null);
      return;
    }

    const fcBtn = target.closest<HTMLButtonElement>("[data-forecolor]");
    if (fcBtn && activeEditor) {
      restoreSelection();
      document.execCommand("styleWithCSS", false, "true");
      document.execCommand("foreColor", false, fcBtn.dataset.forecolor!);
      saveSelection();
      syncEditorToSource(activeEditor);
      togglePopover(null);
      return;
    }

    const hlBtn = target.closest<HTMLButtonElement>("[data-hilite]");
    if (hlBtn && activeEditor) {
      restoreSelection();
      document.execCommand("styleWithCSS", false, "true");
      document.execCommand("hiliteColor", false, hlBtn.dataset.hilite!);
      saveSelection();
      syncEditorToSource(activeEditor);
      togglePopover(null);
      return;
    }

    const badgeBtn = target.closest<HTMLButtonElement>("[data-badge]");
    if (badgeBtn) {
      applyBadge(badgeBtn.dataset.badge || null);
      togglePopover(null);
      return;
    }

    if (target.closest("#rt-link-apply")) {
      const input = el.querySelector<HTMLInputElement>("#rt-link-input");
      applyLink(input?.value || "");
      togglePopover(null);
      return;
    }
    if (target.closest("#rt-link-remove")) {
      applyLink("");
      togglePopover(null);
      return;
    }
  });

  el.querySelector("#rt-link-input")?.addEventListener("keydown", (e) => {
    const ke = e as KeyboardEvent;
    if (ke.key === "Enter") {
      ke.preventDefault();
      const input = ke.currentTarget as HTMLInputElement;
      applyLink(input.value);
      togglePopover(null);
    } else if (ke.key === "Escape") {
      togglePopover(null);
      restoreSelection();
    }
  });

  // Framer-style sliding & morphing tooltip across toolbar buttons
  const tipEl = el.querySelector<HTMLElement>("#rt-tooltip");
  const tipLabel = el.querySelector<HTMLElement>("#rt-tooltip-label");
  const tipKbd = el.querySelector<HTMLElement>("#rt-tooltip-kbd");
  const tbRow = el.querySelector<HTMLElement>(".rt-tb-row");

  const showTooltipFor = (btn: HTMLButtonElement) => {
    if (!tipEl || !tipLabel || !tipKbd || !tbRow || openPopover) return;
    const text = btn.dataset.tip;
    if (!text) return;
    tipLabel.textContent = text;
    if (btn.dataset.kbd) {
      tipKbd.textContent = btn.dataset.kbd;
      tipKbd.hidden = false;
    } else {
      tipKbd.hidden = true;
    }
    const rowRect = tbRow.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const centerX = btnRect.left - rowRect.left + btnRect.width / 2;
    tipEl.style.setProperty("--rt-tip-x", `${Math.round(centerX)}px`);
    // Place tooltip below if toolbar is very close to top edge
    const tbRect = el.getBoundingClientRect();
    tipEl.classList.toggle("is-below", tbRect.top < 54);
    tipEl.classList.add("is-visible");
  };

  function hideTooltip() {
    tipEl?.classList.remove("is-visible");
  }

  tbRow?.addEventListener("mouseover", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-tip]");
    if (btn) showTooltipFor(btn);
  });
  tbRow?.addEventListener("mouseleave", () => hideTooltip());

  toolbarEl = el;
  return el;
}

let shellCloseTimer: number | null = null;

function togglePopover(name: string | null) {
  openPopover = name;
  if (!toolbarEl) return;
  const shell = toolbarEl.querySelector<HTMLElement>("#rt-popover-shell");

  toolbarEl.querySelectorAll<HTMLButtonElement>("[data-popover]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.popover === name);
  });

  if (shellCloseTimer) {
    window.clearTimeout(shellCloseTimer);
    shellCloseTimer = null;
  }

  if (name) {
    toolbarEl.querySelectorAll<HTMLElement>("[data-popover-panel]").forEach((p) => {
      const match = p.dataset.popoverPanel === name;
      p.hidden = !match;
      p.classList.toggle("is-open", false);
    });
    repositionToolbar();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        shell?.classList.add("is-open");
        toolbarEl?.querySelector<HTMLElement>(`[data-popover-panel="${name}"]`)?.classList.add("is-open");
      });
    });
  } else {
    shell?.classList.remove("is-open");
    toolbarEl.querySelectorAll<HTMLElement>("[data-popover-panel]").forEach((p) => {
      p.classList.remove("is-open");
    });
    shellCloseTimer = window.setTimeout(() => {
      if (!openPopover && toolbarEl) {
        toolbarEl.querySelectorAll<HTMLElement>("[data-popover-panel]").forEach((p) => {
          p.hidden = true;
        });
      }
    }, 220);
  }
}

function repositionToolbar() {
  if (!toolbarEl || toolbarEl.hidden) return;
  const range = savedRange || (window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0) : null);
  if (!range) return;
  const rect = range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) return;

  toolbarEl.classList.remove("is-flipped");
  const tbRow = toolbarEl.querySelector<HTMLElement>(".rt-tb-row");
  const rowHeight = tbRow ? tbRow.getBoundingClientRect().height : 30;
  const activePanel = openPopover
    ? toolbarEl.querySelector<HTMLElement>(`[data-popover-panel="${openPopover}"]`)
    : null;
  const panelHeight = activePanel ? activePanel.scrollHeight : 0;
  const totalHeight = rowHeight + panelHeight + 12;
  const margin = 10;

  const fitsAbove = rect.top - totalHeight - margin >= 8;
  const fitsBelow = rect.bottom + totalHeight + margin <= window.innerHeight - 8;

  if (openPopover && !fitsBelow && rect.top > window.innerHeight * 0.45) {
    // Anchor bottom edge above selection so container smoothly expands upward
    toolbarEl.classList.add("is-flipped");
    toolbarEl.style.top = "auto";
    const bottomVal = Math.max(8, window.innerHeight - rect.top + margin);
    toolbarEl.style.bottom = `${Math.round(bottomVal)}px`;
  } else if (fitsAbove && !openPopover) {
    toolbarEl.style.bottom = "auto";
    toolbarEl.style.top = `${Math.round(rect.top - rowHeight - 10 - margin)}px`;
  } else if (fitsBelow) {
    toolbarEl.style.bottom = "auto";
    toolbarEl.style.top = `${Math.round(rect.bottom + margin)}px`;
  } else {
    toolbarEl.classList.add("is-flipped");
    toolbarEl.style.top = "auto";
    const bottomVal = Math.max(8, window.innerHeight - rect.top + margin);
    toolbarEl.style.bottom = `${Math.round(bottomVal)}px`;
  }

  const tbRect = toolbarEl.getBoundingClientRect();
  let left = rect.left + rect.width / 2 - tbRect.width / 2;
  left = Math.max(8, Math.min(window.innerWidth - tbRect.width - 8, left));
  toolbarEl.style.left = `${Math.round(left)}px`;
}

function updateToolbarState() {
  if (!toolbarEl || !activeEditor) return;
  const cmds = ["bold", "italic", "underline", "strikeThrough"];
  for (const c of cmds) {
    const btn = toolbarEl.querySelector(`[data-cmd="${c}"]`);
    if (btn) btn.classList.toggle("is-active", document.queryCommandState(c));
  }
  const sel = window.getSelection();
  let node: Node | null = sel?.anchorNode || null;
  let inCode = false;
  let blockLabel = "Text";
  while (node && node !== activeEditor) {
    if (node instanceof HTMLElement) {
      const tag = node.tagName.toLowerCase();
      if (tag === "code") inCode = true;
      if (tag === "h1") blockLabel = "H1";
      else if (tag === "h2") blockLabel = "H2";
      else if (tag === "h3") blockLabel = "H3";
      else if (tag === "h4") blockLabel = "H4";
      else if (tag === "blockquote") blockLabel = "Quote";
      else if (tag === "pre") blockLabel = "Code";
      else if (node.classList.contains("rt-banner")) blockLabel = "Banner";
    }
    node = node.parentNode;
  }
  toolbarEl.querySelector(`[data-cmd="code"]`)?.classList.toggle("is-active", inCode);
  const labelEl = toolbarEl.querySelector("#rt-turn-label");
  if (labelEl) labelEl.textContent = blockLabel;
}

function positionToolbar() {
  // Keep toolbar open if user is interacting inside the toolbar (e.g. Link URL input)
  if (toolbarEl && !toolbarEl.hidden && (openPopover === "link" || (document.activeElement && toolbarEl.contains(document.activeElement)))) {
    return;
  }

  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString().trim()) {
    hideToolbar();
    return;
  }

  const anchor = sel.anchorNode;
  const editor =
    anchor instanceof HTMLElement
      ? anchor.closest<HTMLElement>(".rt-editor[contenteditable='true']")
      : anchor?.parentElement?.closest<HTMLElement>(".rt-editor[contenteditable='true']");

  if (!editor) {
    hideToolbar();
    return;
  }

  activeEditor = editor;
  saveSelection();
  const tb = ensureToolbar();
  tb.hidden = false;
  updateToolbarState();

  const range = sel.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0)) {
    hideToolbar();
    return;
  }

  repositionToolbar();
  requestAnimationFrame(() => tb.classList.add("is-visible"));
}

function hideToolbar() {
  if (!toolbarEl) return;
  toolbarEl.classList.remove("is-visible");
  toolbarEl.hidden = true;
  togglePopover(null);
}

let globalBound = false;
function bindGlobalListeners() {
  if (globalBound) return;
  globalBound = true;

  document.addEventListener("selectionchange", () => {
    requestAnimationFrame(positionToolbar);
  });

  document.addEventListener("mousedown", (e) => {
    const target = e.target as HTMLElement;
    if (toolbarEl && !toolbarEl.contains(target) && !target.closest(".rt-editor")) {
      hideToolbar();
    }
  });

  // Handle interactive checkboxes inside rendered .rt-view or .rt-editor
  document.addEventListener("change", (e) => {
    const target = e.target as HTMLElement;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      if (target.checked) target.setAttribute("checked", "");
      else target.removeAttribute("checked");
      const editor = target.closest<HTMLElement>(".rt-editor");
      if (editor) syncEditorToSource(editor);
    }
  });
}

export function enhanceField(source: HTMLTextAreaElement | HTMLInputElement) {
  if (!source || source.dataset.rtBound === "1") return;
  bindGlobalListeners();
  source.dataset.rtBound = "1";

  const mode = source.dataset.richtext || "paragraph";
  const isDisabled = source.disabled;
  const wasRequired = source.hasAttribute("required");
  if (wasRequired) {
    source.dataset.rtRequired = "1";
    source.removeAttribute("required");
  }

  const wrap = document.createElement("div");
  wrap.className = `rt-wrap ${mode === "chat" ? "is-chat" : ""} ${isDisabled ? "is-disabled" : ""}`;

  const editor = document.createElement("div");
  editor.className = `rt-editor ${mode === "chat" ? "is-chat" : ""}`;
  editor.contentEditable = isDisabled ? "false" : "true";
  editor.dataset.placeholder = source.getAttribute("placeholder") || "";
  editor.setAttribute("role", "textbox");
  editor.setAttribute("aria-multiline", "true");
  editor.innerHTML = sanitizeRichHtml(source.value);
  editor.classList.toggle("is-empty", isEditorEmpty(editor));

  (editor as any)._rtSource = source;
  (source as any)._rtEditor = editor;

  source.style.display = "none";
  source.parentNode?.insertBefore(wrap, source);
  wrap.appendChild(editor);
  wrap.appendChild(source);

  editor.addEventListener("input", () => syncEditorToSource(editor));

  editor.addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mode === "chat" && e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      syncEditorToSource(editor);
      hideToolbar();
      source.form?.requestSubmit();
      return;
    }

    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === "e" || (e.shiftKey && key === "c")) {
      e.preventDefault();
      activeEditor = editor;
      saveSelection();
      toggleInlineTag("code");
    } else if (e.shiftKey && key === "x") {
      e.preventDefault();
      document.execCommand("strikeThrough");
      syncEditorToSource(editor);
    } else if (key === "k") {
      e.preventDefault();
      activeEditor = editor;
      saveSelection();
      positionToolbar();
      togglePopover("link");
      const input = toolbarEl?.querySelector<HTMLInputElement>("#rt-link-input");
      if (input) setTimeout(() => input.focus(), 10);
    } else if (e.shiftKey && key === "7") {
      e.preventDefault();
      activeEditor = editor;
      saveSelection();
      turnBlockInto("ol");
    } else if (e.shiftKey && key === "8") {
      e.preventDefault();
      activeEditor = editor;
      saveSelection();
      turnBlockInto("checklist");
    } else if (e.shiftKey && key === "9") {
      e.preventDefault();
      activeEditor = editor;
      saveSelection();
      turnBlockInto("ul");
    }
  });

  if (wasRequired && source.form && !source.form.dataset.rtValBound) {
    source.form.dataset.rtValBound = "1";
    source.form.addEventListener(
      "submit",
      (e) => {
        const reqFields = source.form!.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(
          "[data-rt-required='1']"
        );
        for (const f of reqFields) {
          if (!f.value.trim()) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const ed = (f as any)._rtEditor as HTMLElement | undefined;
            if (ed) {
              ed.focus();
              ed.classList.add("is-invalid");
              setTimeout(() => ed.classList.remove("is-invalid"), 700);
            }
            return;
          }
        }
      },
      true
    );
  }
}

export function initAll(root: ParentNode = document) {
  root
    .querySelectorAll<HTMLTextAreaElement | HTMLInputElement>("[data-richtext]")
    .forEach((el) => enhanceField(el));
}

export function clearField(source: HTMLTextAreaElement | HTMLInputElement | null) {
  if (!source) return;
  source.value = "";
  const ed = (source as any)._rtEditor as HTMLElement | undefined;
  if (ed) {
    ed.innerHTML = "";
    ed.classList.add("is-empty");
  }
  hideToolbar();
}

export function setFieldValue(source: HTMLTextAreaElement | HTMLInputElement | null, val: string) {
  if (!source) return;
  source.value = val || "";
  const ed = (source as any)._rtEditor as HTMLElement | undefined;
  if (ed) {
    ed.innerHTML = sanitizeRichHtml(val);
    ed.classList.toggle("is-empty", isEditorEmpty(ed));
  }
}

export function installRichTextGlobal() {
  (window as any).AdaptifRichText = {
    initAll,
    enhanceField,
    clearField,
    setFieldValue,
    sanitize: sanitizeRichHtml,
  };
  initAll(document);
}
