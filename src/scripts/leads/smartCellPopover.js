// Smart Table Cell Overflow Popover (Zero Column Shift) for Adaptif Leads.

export function initSmartCellPopover(tableWrapIds = ["people-table-wrap", "companies-table-wrap"]) {
  const smartPopover = document.getElementById("smart-cell-popover");
  let popoverTimer = null;
  let activePopoverTd = null;

  function hideSmartPopover() {
    if (popoverTimer) {
      clearTimeout(popoverTimer);
      popoverTimer = null;
    }
    activePopoverTd = null;
    if (smartPopover) {
      smartPopover.classList.remove("is-visible");
      smartPopover.setAttribute("aria-hidden", "true");
    }
  }

  function buildPopoverContent(td) {
    if (!smartPopover) return false;
    const tags = Array.from(td.querySelectorAll(".lead-reason-tag"));
    if (tags.length > 0) {
      const wrap = document.createElement("div");
      wrap.className = "smart-cell-popover-tags";
      tags.forEach((tag, idx) => {
        const chip = document.createElement("span");
        chip.className = `adaptif-tag ${idx === 0 ? "adaptif-tag--cyan" : "adaptif-tag--muted"}`;
        chip.textContent = (tag.textContent || "").trim();
        wrap.appendChild(chip);
      });
      smartPopover.replaceChildren(wrap);
      return true;
    }

    const titleEl = td.querySelector(".lead-name-btn, .lead-company-title");
    const subEl = td.querySelector(".lead-role-line");
    if (titleEl && subEl) {
      const title = document.createElement("div");
      title.className = "smart-cell-popover-title";
      title.textContent = (titleEl.textContent || "").trim();
      const sub = document.createElement("div");
      sub.className = "smart-cell-popover-sub";
      sub.textContent = (subEl.textContent || "").trim();
      smartPopover.replaceChildren(title, sub);
      return true;
    }

    const textEl = td.querySelector(".lead-email-text, .lead-muted-cell, .lead-source-pill");
    const txt = ((textEl || td).textContent || "").trim();
    if (!txt) return false;
    const body = document.createElement("div");
    body.className = "smart-cell-popover-text";
    body.textContent = txt;
    smartPopover.replaceChildren(body);
    return true;
  }

  function positionSmartPopover(td) {
    if (!smartPopover) return;
    const rect = td.getBoundingClientRect();
    const popRect = smartPopover.getBoundingClientRect();
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;

    let left = rect.left + 8;
    if (left + popRect.width > vw - 16) {
      left = Math.max(16, vw - popRect.width - 16);
    }

    let top = rect.bottom + 6;
    if (top + popRect.height > vh - 16) {
      top = Math.max(16, rect.top - popRect.height - 6);
    }

    smartPopover.style.left = `${Math.round(left)}px`;
    smartPopover.style.top = `${Math.round(top)}px`;
  }

  function attach(tableWrapId) {
    const wrap = document.getElementById(tableWrapId);
    const tbody = wrap?.querySelector("tbody");
    if (!tbody) return;

    tbody.addEventListener("mouseover", (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const td = target?.closest("td");
      if (
        !td ||
        td.classList.contains("col-check") ||
        td.classList.contains("col-actions") ||
        target?.closest(".row-status-menu")
      ) {
        hideSmartPopover();
        return;
      }
      if (td === activePopoverTd) return;

      let isOverflowing = td.scrollWidth > td.clientWidth + 2;
      if (!isOverflowing) {
        const els = td.querySelectorAll(
          ".lead-name-btn, .lead-role-line, .lead-email-text, .lead-muted-cell, .lead-reasons, .lead-company-title"
        );
        for (const el of els) {
          if (el.scrollWidth > el.clientWidth + 2) {
            isOverflowing = true;
            break;
          }
        }
      }

      if (!isOverflowing) {
        hideSmartPopover();
        return;
      }

      hideSmartPopover();
      activePopoverTd = td;
      popoverTimer = setTimeout(() => {
        if (activePopoverTd !== td || !smartPopover) return;
        if (!buildPopoverContent(td)) return;
        smartPopover.classList.add("is-visible");
        smartPopover.setAttribute("aria-hidden", "false");
        positionSmartPopover(td);
      }, 180);
    });

    tbody.addEventListener("mouseleave", hideSmartPopover);
  }

  tableWrapIds.forEach(attach);
  document.addEventListener("scroll", hideSmartPopover, true);
  document.addEventListener("mousedown", hideSmartPopover);

  return { hideSmartPopover };
}
