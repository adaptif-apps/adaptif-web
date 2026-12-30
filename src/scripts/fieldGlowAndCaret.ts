/**
 * Global 3-phase interactive field glow (cyan hover spotlight -> outward light ring -> settled focus)
 * and custom glowing cyan text caret (instant-on, fade-out only when disappearing).
 * Safe to call multiple times across pages/layouts; binds once per window.
 */
export function initFieldGlowAndCaret(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const w = window as unknown as Record<string, unknown>;
  if (w.__adaptifFieldGlowInit) return;
  w.__adaptifFieldGlowInit = true;

  const isGlowTextInput = (el: Element | null): el is HTMLInputElement => {
    if (!(el instanceof HTMLInputElement)) return false;
    const t = (el.type || "text").toLowerCase();
    return ["text", "search", "email", "url", "number", "tel", "password"].includes(t);
  };

  const resolveGlowTarget = (
    target: EventTarget | null
  ): { el: HTMLElement; native: boolean; isButton?: boolean; tone?: "danger" | "neutral" } | null => {
    if (!(target instanceof Element)) return null;
    const searchWrap = target.closest(".leads-search-wrap, .adaptif-sidebar-search-wrap");
    if (searchWrap instanceof HTMLElement) {
      const toggle = target.closest(".drawer-activity-search-toggle");
      if (toggle instanceof HTMLElement && !searchWrap.classList.contains("is-expanded")) {
        return { el: toggle, native: false, isButton: true };
      }
      if (searchWrap.classList.contains("adaptif-sidebar-search-wrap")) {
        const inp = searchWrap.querySelector("input");
        return inp instanceof HTMLElement ? { el: inp, native: false } : null;
      }
      return { el: searchWrap, native: true };
    }
    const tabBtn = target.closest(".cms-tab-btn:not(.is-active), .adaptif-segmented button:not(.is-active), .acd-filter-chip:not(.is-active), .asv-lang-btn:not(.is-active), .asv-source-btn:not(.is-active)");
    if (tabBtn instanceof HTMLElement) {
      if (
        (tabBtn instanceof HTMLButtonElement && tabBtn.disabled) ||
        tabBtn.classList.contains("is-disabled") ||
        tabBtn.getAttribute("aria-disabled") === "true"
      ) {
        return null;
      }
      return { el: tabBtn, native: false, isButton: true };
    }
    const statCard = target.closest(".leads-stat-card");
    if (statCard instanceof HTMLElement) {
      if (statCard.classList.contains("is-active")) return null;
      return { el: statCard, native: false, isButton: true };
    }
    const glassBtn = target.closest(
      ".cms-btn, .adaptif-tool-back, .adaptif-btn--dark, .adaptif-glass-dd-trigger, .studio-dropdown-trigger, .icon-mini-btn, .gen-trend-pill, .adaptif-sidebar-item:not(.is-active), .viewer-topbar .btn-viewer-ghost, .viewer-topbar .topbar-back, .viewer-topbar .btn-tool-link, .viewer-topbar .btn-download-pdf, .viewer-stage .stage-nav"
    );
    if (glassBtn instanceof HTMLElement) {
      if (
        (glassBtn instanceof HTMLButtonElement && glassBtn.disabled) ||
        glassBtn.classList.contains("is-disabled") ||
        glassBtn.getAttribute("aria-disabled") === "true"
      ) {
        return null;
      }
      if (glassBtn.closest(".drawer-activity-search-wrap.is-expanded")) return null;
      const explicitTone = glassBtn.getAttribute("data-glow-tone");
      const isDanger =
        explicitTone === "danger" || glassBtn.classList.contains("cms-btn--danger");
      const isNeutral =
        !isDanger &&
        explicitTone !== "cyan" &&
        (explicitTone === "neutral" ||
          glassBtn.classList.contains("adaptif-btn--dark") ||
          (glassBtn.classList.contains("cms-btn") &&
            !glassBtn.classList.contains("cms-btn--save") &&
            !glassBtn.classList.contains("cms-btn--danger") &&
            !glassBtn.classList.contains("adaptif-glass-dd-trigger") &&
            !glassBtn.classList.contains("gen-trend-btn")));
      const tone: "danger" | "neutral" | undefined = isDanger
        ? "danger"
        : isNeutral
          ? "neutral"
          : undefined;
      return { el: glassBtn, native: false, isButton: true, ...(tone ? { tone } : {}) };
    }
    const noteBox = target.closest(".drawer-activity-note-box");
    if (noteBox instanceof HTMLElement) {
      if (target.closest("button, a, .drawer-activity-note-send-btn")) return null;
      return { el: noteBox, native: false };
    }
    const editable = target.closest(".rt-editor, [contenteditable='true']");
    if (editable instanceof HTMLElement) {
      const box = editable.closest(".drawer-activity-note-box");
      return { el: box instanceof HTMLElement ? box : editable, native: false };
    }
    const field = target.closest("input, textarea");
    if (field instanceof HTMLTextAreaElement || isGlowTextInput(field)) {
      if (field.disabled || field.readOnly) return null;
      return { el: field, native: false };
    }
    return null;
  };

  let fieldHoverEl: HTMLDivElement | null = null;
  let currentHoverTarget: HTMLElement | null = null;

  const ensureFieldHoverEl = (): HTMLDivElement => {
    if (fieldHoverEl && document.body.contains(fieldHoverEl)) return fieldHoverEl;
    fieldHoverEl = document.createElement("div");
    fieldHoverEl.className = "adaptif-field-glow-hover";
    fieldHoverEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(fieldHoverEl);
    return fieldHoverEl;
  };

  const hideFieldHover = (): void => {
    currentHoverTarget = null;
    if (fieldHoverEl) fieldHoverEl.classList.remove("is-visible");
  };

  const isFieldFocused = (el: HTMLElement | null): boolean => {
    if (!el) return false;
    const active = document.activeElement;
    return active === el || (active instanceof Node && el.contains(active));
  };

  document.addEventListener(
    "pointermove",
    (e) => {
      const hit = resolveGlowTarget(e.target);
      if (!hit) {
        hideFieldHover();
        return;
      }
      const { el, native, isButton, tone } = hit;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      if (native) {
        hideFieldHover();
        el.style.setProperty("--hover-x", `${x.toFixed(2)}%`);
        el.style.setProperty("--hover-y", `${y.toFixed(2)}%`);
        return;
      }
      if (!isButton && isFieldFocused(el)) {
        hideFieldHover();
        return;
      }
      const isOpenBtn = isButton && (el.getAttribute("aria-expanded") === "true" || el.parentElement?.classList.contains("is-open"));
      if (isOpenBtn) {
        hideFieldHover();
        return;
      }
      const layer = ensureFieldHoverEl();
      const cs = getComputedStyle(el);
      layer.style.left = `${rect.left}px`;
      layer.style.top = `${rect.top}px`;
      layer.style.width = `${rect.width}px`;
      layer.style.height = `${rect.height}px`;
      layer.style.borderRadius = cs.borderRadius || "12px";
      layer.style.setProperty("--hover-x", `${x.toFixed(2)}%`);
      layer.style.setProperty("--hover-y", `${y.toFixed(2)}%`);
      layer.classList.toggle("is-danger", tone === "danger");
      layer.classList.toggle("is-neutral", tone === "neutral");
      currentHoverTarget = el;
      layer.classList.add("is-visible");
    },
    true
  );

  document.addEventListener("pointerleave", hideFieldHover);
  window.addEventListener(
    "scroll",
    () => {
      if (currentHoverTarget) hideFieldHover();
    },
    true
  );

  document.addEventListener(
    "pointerdown",
    (e) => {
      const hit = resolveGlowTarget(e.target);
      if (!hit) return;
      const { el, native, isButton, tone } = hit;
      if (!isButton && isFieldFocused(el)) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
      hideFieldHover();
      // Skip outward click ring on tabs/toggles (they have their own sliding indicator)
      // and on modal close/dismiss buttons (modal disappears before ring fades out).
      if (
        el.matches(
          ".cms-tab-btn, .adaptif-segmented button, .acd-filter-chip, .asv-lang-btn, .asv-source-btn, .adaptif-sidebar-item, [aria-label='Close'], .bs-kit-close-btn, .adaptif-modal-close, [data-modal-close]"
        )
      ) {
        return;
      }
      const cs = getComputedStyle(el);
      const host = document.createElement("div");
      host.className = "adaptif-field-glow-ring-host";
      host.setAttribute("aria-hidden", "true");
      host.style.left = `${rect.left}px`;
      host.style.top = `${rect.top}px`;
      host.style.width = `${rect.width}px`;
      host.style.height = `${rect.height}px`;
      host.style.borderRadius = native ? "30px" : cs.borderRadius || "12px";
      const ring = document.createElement("div");
      ring.className =
        hit.tone === "danger"
          ? "adaptif-field-glow-ring is-danger"
          : hit.tone === "neutral"
            ? "adaptif-field-glow-ring is-neutral"
            : "adaptif-field-glow-ring";
      ring.style.setProperty("--glow-x", `${x.toFixed(2)}%`);
      ring.style.setProperty("--glow-y", `${y.toFixed(2)}%`);
      host.appendChild(ring);
      document.body.appendChild(host);
      window.setTimeout(() => {
        host.remove();
      }, 760);
    },
    true
  );

  // Full-box click-to-focus for composite note/editor boxes (fixes dead padding/action-row area)
  document.addEventListener("click", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const noteBox = target.closest(".drawer-activity-note-box");
    if (!(noteBox instanceof HTMLElement)) return;
    if (target.closest("button, a, .drawer-activity-note-send-btn, .rt-editor")) return;
    const editor = noteBox.querySelector(".rt-editor");
    if (!(editor instanceof HTMLElement)) return;
    editor.focus();
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  });

  // Global custom glowing cyan caret (instant-on, fade-out only when disappearing)
  document.documentElement.classList.add("has-custom-caret");

  const caretEl = document.createElement("div");
  caretEl.className = "adaptif-custom-caret";
  caretEl.setAttribute("aria-hidden", "true");
  document.body.appendChild(caretEl);

  const mirror = document.createElement("div");
  mirror.setAttribute("aria-hidden", "true");
  mirror.style.cssText =
    "position:fixed;top:-9999px;left:-9999px;visibility:hidden;pointer-events:none;white-space:pre-wrap;word-wrap:break-word;overflow:hidden;box-sizing:border-box;";
  document.body.appendChild(mirror);

  const MIRROR_PROPS: Array<keyof CSSStyleDeclaration> = [
    "fontFamily",
    "fontSize",
    "fontWeight",
    "fontStyle",
    "fontVariant",
    "letterSpacing",
    "wordSpacing",
    "textTransform",
    "textIndent",
    "textAlign",
    "lineHeight",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
    "borderStyle",
    "boxSizing",
    "tabSize",
  ];

  const isCaretField = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement | HTMLElement => {
    if (!(el instanceof HTMLElement)) return false;
    if (el.isContentEditable) return true;
    if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly;
    if (el instanceof HTMLInputElement) {
      const t = (el.type || "text").toLowerCase();
      return (
        ["text", "search", "email", "url", "tel", "password"].includes(t) &&
        !el.disabled &&
        !el.readOnly
      );
    }
    return false;
  };

  const hideCaret = (): void => {
    caretEl.classList.remove("is-visible");
  };

  const restartBlink = (): void => {
    caretEl.classList.remove("is-visible");
    void caretEl.offsetWidth;
    caretEl.classList.add("is-visible");
  };

  const measureInputCaret = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === null || end === null || start !== end) return null;

    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const cs = getComputedStyle(el);
    if (
      rect.width < 12 ||
      rect.height < 12 ||
      cs.visibility === "hidden" ||
      cs.opacity === "0" ||
      cs.pointerEvents === "none"
    ) {
      return null;
    }
    const isSingle = el instanceof HTMLInputElement;
    const fontSize = parseFloat(cs.fontSize) || 14;
    const caretH = Math.round(Math.min(rect.height - 8, Math.max(fontSize * 1.18, 14)));

    mirror.style.width = `${rect.width}px`;
    mirror.style.height = `${rect.height}px`;
    mirror.style.whiteSpace = isSingle ? "pre" : "pre-wrap";
    for (const prop of MIRROR_PROPS) {
      (mirror.style as unknown as Record<string, string>)[prop as string] = String(cs[prop]);
    }

    mirror.textContent = (el.value || "").slice(0, start);
    const marker = document.createElement("span");
    marker.textContent = "\u200b";
    mirror.appendChild(marker);

    const mRect = mirror.getBoundingClientRect();
    const mkRect = marker.getBoundingClientRect();

    let rawX = rect.left + (mkRect.left - mRect.left) - el.scrollLeft;
    if (isSingle && !el.value && cs.textAlign === "center") {
      rawX = rect.left + rect.width / 2;
    }
    const padLeft = parseFloat(cs.paddingLeft) || 0;
    const padRight = parseFloat(cs.paddingRight) || 0;
    const minX = rect.left + padLeft - 1;
    const maxX = rect.right - padRight;
    if (rawX < minX - 2 || rawX > maxX + 2) return null;

    let y: number;
    if (isSingle) {
      y = rect.top + (rect.height - caretH) / 2;
    } else {
      const rawY = rect.top + (mkRect.top - mRect.top) - el.scrollTop;
      y = rawY + Math.max(0, (mkRect.height - caretH) / 2);
      if (y + caretH < rect.top || y > rect.bottom) return null;
    }
    return { x: rawX, y, height: caretH };
  };

  const measureEditableCaret = (el: HTMLElement) => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0);
    if (!range.collapsed) return null;
    if (!el.contains(range.startContainer)) return null;

    const hostRect = el.getBoundingClientRect();
    if (!hostRect.width || !hostRect.height) return null;
    const cs = getComputedStyle(el);
    if (
      hostRect.width < 12 ||
      hostRect.height < 12 ||
      cs.visibility === "hidden" ||
      cs.opacity === "0" ||
      cs.pointerEvents === "none"
    ) {
      return null;
    }
    const fontSize = parseFloat(cs.fontSize) || 14;
    const defaultH = Math.round(Math.max(fontSize * 1.18, 14));

    let rRect = range.getBoundingClientRect();
    if (!rRect || (rRect.left === 0 && rRect.top === 0 && rRect.height === 0)) {
      const rects = range.getClientRects();
      if (rects && rects.length) rRect = rects[0];
    }
    if (rRect && rRect.height > 0 && (rRect.left !== 0 || rRect.top !== 0)) {
      const h = Math.min(defaultH + 4, Math.max(12, Math.round(rRect.height)));
      const y = rRect.top + Math.max(0, (rRect.height - h) / 2);
      if (y + h < hostRect.top - 2 || y > hostRect.bottom + 2) return null;
      return { x: rRect.left, y, height: h };
    }
    const padL = parseFloat(cs.paddingLeft) || 0;
    const padT = parseFloat(cs.paddingTop) || 0;
    return { x: hostRect.left + padL, y: hostRect.top + padT + 1, height: defaultH };
  };

  let rafId = 0;
  const updateCaret = (resetAnim = false): void => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      const active = document.activeElement;
      if (!isCaretField(active)) {
        hideCaret();
        return;
      }
      const pos = active.isContentEditable
        ? measureEditableCaret(active)
        : measureInputCaret(active as HTMLInputElement | HTMLTextAreaElement);
      if (!pos) {
        hideCaret();
        return;
      }
      caretEl.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
      caretEl.style.height = `${pos.height}px`;
      if (resetAnim || !caretEl.classList.contains("is-visible")) {
        restartBlink();
      }
    });
  };

  let trackUntil = 0;
  let trackRaf = 0;
  const trackCaretDuringTransition = (ms = 320): void => {
    trackUntil = Math.max(trackUntil, performance.now() + ms);
    if (trackRaf) return;
    const step = () => {
      trackRaf = 0;
      const active = document.activeElement;
      if (!isCaretField(active)) {
        hideCaret();
        return;
      }
      updateCaret(false);
      if (performance.now() < trackUntil) {
        trackRaf = requestAnimationFrame(step);
      }
    };
    trackRaf = requestAnimationFrame(step);
  };

  document.addEventListener("focusin", () => {
    updateCaret(true);
    trackCaretDuringTransition(340);
  }, true);
  document.addEventListener(
    "transitionrun",
    (e) => {
      const active = document.activeElement;
      if (isCaretField(active) && e.target instanceof Node && (e.target === active || e.target.contains(active))) {
        trackCaretDuringTransition(340);
      }
    },
    true
  );
  document.addEventListener(
    "transitionend",
    (e) => {
      const active = document.activeElement;
      if (isCaretField(active) && e.target instanceof Node && (e.target === active || e.target.contains(active))) {
        updateCaret(false);
      }
    },
    true
  );
  document.addEventListener(
    "focusout",
    () => {
      window.setTimeout(() => {
        if (!isCaretField(document.activeElement)) hideCaret();
      }, 0);
    },
    true
  );
  document.addEventListener("input", () => updateCaret(true), true);
  document.addEventListener("keydown", () => updateCaret(true), true);
  document.addEventListener("keyup", () => updateCaret(false), true);
  document.addEventListener("pointerup", () => updateCaret(true), true);
  document.addEventListener("selectionchange", () => {
    if (isCaretField(document.activeElement)) updateCaret(false);
  });
  window.addEventListener(
    "scroll",
    () => {
      if (isCaretField(document.activeElement)) updateCaret(false);
    },
    true
  );
  window.addEventListener("resize", () => {
    if (isCaretField(document.activeElement)) updateCaret(false);
  });
}
