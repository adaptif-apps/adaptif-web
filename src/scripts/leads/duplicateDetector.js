// Duplicate lead detector & safe extra-copy cleanup helper for Adaptif Leads.

function normalizeKey(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function completenessScore(lead) {
  let score = Number(lead?.fitScore || 0);
  if (lead?.email && String(lead.email).includes("@")) score += 50;
  if (lead?.phone) score += 20;
  if (lead?.linkedin) score += 15;
  if (lead?.website) score += 10;
  if (lead?.role) score += 5;
  if (lead?.notes || lead?.webSignalNote) score += 5;
  return score;
}

/**
 * Finds duplicate lead groups by matching either:
 *  - non-empty normalized email, OR
 *  - non-empty normalized name + company.
 * Returns:
 *  - duplicateIds: Set of ALL lead IDs that belong to a duplicate group
 *  - extraIds: Array of redundant copy IDs (keeping the highest-completeness lead per group)
 *  - groupCount: Number of distinct duplicate groups
 */
export function detectDuplicateLeads(leads) {
  const byEmail = new Map();
  const byNameCo = new Map();

  for (const lead of leads || []) {
    if (!lead?.id) continue;
    const email = normalizeKey(lead.email);
    if (email && email.includes("@")) {
      if (!byEmail.has(email)) byEmail.set(email, []);
      byEmail.get(email).push(lead);
    }
    const name = normalizeKey(lead.name);
    const company = normalizeKey(lead.company);
    if (name && name.length >= 3 && !/^hiring lead\b/i.test(name)) {
      const key = `${name}|${company}`;
      if (!byNameCo.has(key)) byNameCo.set(key, []);
      byNameCo.get(key).push(lead);
    }
  }

  // Merge connected duplicate groups via Union-Find
  const parent = new Map();
  const find = (id) => {
    if (!parent.has(id)) parent.set(id, id);
    if (parent.get(id) !== id) parent.set(id, find(parent.get(id)));
    return parent.get(id);
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  const linkGroup = (arr) => {
    if (arr.length < 2) return;
    for (let i = 1; i < arr.length; i++) union(arr[0].id, arr[i].id);
  };

  byEmail.forEach(linkGroup);
  byNameCo.forEach(linkGroup);

  const clusters = new Map();
  for (const lead of leads || []) {
    if (!lead?.id || !parent.has(lead.id)) continue;
    const root = find(lead.id);
    if (!clusters.has(root)) clusters.set(root, []);
    clusters.get(root).push(lead);
  }

  const duplicateIds = new Set();
  const extraIds = [];
  let groupCount = 0;

  clusters.forEach((group) => {
    if (group.length < 2) return;
    groupCount += 1;
    const sorted = [...group].sort((a, b) => completenessScore(b) - completenessScore(a));
    sorted.forEach((l, idx) => {
      duplicateIds.add(l.id);
      if (idx > 0) extraIds.push(l.id);
    });
  });

  return { duplicateIds, extraIds, groupCount };
}

export function renderDuplicateBadges(duplicateIds) {
  const rows = document.querySelectorAll("#people-tbody .leads-row");
  rows.forEach((row) => {
    const leadId = row.getAttribute("data-lead-id") || "";
    const isDup = duplicateIds.has(leadId);
    row.setAttribute("data-duplicate", isDup ? "1" : "0");
    const existing = row.querySelector(".lead-dup-badge");
    if (isDup && !existing) {
      const roleEl = row.querySelector(".lead-role-line");
      if (roleEl && roleEl.parentElement) {
        const wrap = document.createElement("div");
        wrap.className = "lead-role-row";
        roleEl.parentElement.insertBefore(wrap, roleEl);
        const badge = document.createElement("span");
        badge.className = "lead-dup-badge";
        badge.textContent = "Duplicate";
        badge.title = "Matches another lead by email or name and company";
        wrap.appendChild(badge);
        wrap.appendChild(roleEl);
      }
    } else if (!isDup && existing) {
      existing.remove();
    }
  });
}
