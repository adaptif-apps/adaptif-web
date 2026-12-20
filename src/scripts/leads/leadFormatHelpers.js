// Pure formatting, signal-extraction, scoring, and slug helpers for Adaptif Leads.

export function extractLeadSignals(lead) {
  const note = String(lead?.webSignalNote || "").trim();
  const adsMatch = note.match(/Active ads:\s*([^.]+)\./i);
  const stackMatch = note.match(/Stack:\s*([^.]+)\./i);
  const gapsMatch = note.match(/UX gaps:\s*([^.]+)\./i);

  const adPixels = adsMatch ? adsMatch[1].trim() : "";
  const techStack = stackMatch ? stackMatch[1].trim() : "";
  const uxGaps = gapsMatch ? gapsMatch[1].trim() : "";

  const cleanBaseNote = note
    .replace(/Active ads:\s*[^.]+\./gi, "")
    .replace(/Stack:\s*[^.]+\./gi, "")
    .replace(/UX gaps:\s*[^.]+\./gi, "")
    .replace(/Decision maker found:\s*[^.]+\./gi, "")
    .replace(/Site title:\s*"[^"]*"\./gi, "")
    .replace(/\(https?:\/\/[^)]+\)/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  return { adPixels, techStack, uxGaps, cleanBaseNote };
}

export function buildSignalHook(lead) {
  const primarySignal = (lead.reasons && lead.reasons[0]) || "Growth Signal";
  const { adPixels, techStack, uxGaps, cleanBaseNote } = extractLeadSignals(lead);
  const siteLabel = lead.domain || lead.company || "your site";

  if (adPixels && uxGaps) {
    return `I saw ${lead.company} is already investing in ${adPixels}${techStack ? ` on ${techStack}` : ""}, yet we spotted a few quick conversion gaps on ${siteLabel} (${uxGaps.toLowerCase()}) that are likely leaving paid traffic on the table.`;
  }
  if (adPixels) {
    return `I noticed ${lead.company} is actively running ${adPixels}${techStack ? ` on ${techStack}` : ""}, and wanted to share a couple of creative and landing-page angles that could lift ROAS fast.`;
  }
  if (uxGaps) {
    return `I took a close look at ${siteLabel}${techStack ? ` (built on ${techStack})` : ""} and spotted a few immediate UX/conversion wins (${uxGaps.toLowerCase()}) we could tighten up.`;
  }
  if (cleanBaseNote) {
    return `I noticed ${lead.company} triggered our ${primarySignal.toLowerCase()} signal: ${cleanBaseNote.charAt(0).toLowerCase() + cleanBaseNote.slice(1)}`;
  }
  if (/hiring/i.test(primarySignal)) {
    return `I saw ${lead.company} is actively ${primarySignal.toLowerCase()}, which usually means design bandwidth is stretched thin.`;
  }
  if (/landing|ux|website/i.test(primarySignal)) {
    return `I took a close look at ${siteLabel} and spotted a few quick UX/conversion wins on your main funnel.`;
  }
  return `I noticed ${lead.company} triggered our ${primarySignal} signal and wanted to share a quick perspective.`;
}

export function resolveFirstName(lead) {
  const rawName = String(lead?.name || "").trim();
  if (
    !rawName ||
    /^Hiring Lead\s*\(/i.test(rawName) ||
    /^Team\s*\(/i.test(rawName) ||
    /^Decision Maker$/i.test(rawName)
  ) {
    return lead?.company ? `${lead.company} team` : "there";
  }
  return rawName.split(" ")[0] || rawName;
}

export function fillVariables(text, lead) {
  if (!text || !lead) return "";
  const first = resolveFirstName(lead);
  const primarySignal = (lead.reasons && lead.reasons[0]) || "Growth Signal";
  const { adPixels, techStack, uxGaps } = extractLeadSignals(lead);
  const hook = buildSignalHook(lead);
  return text
    .replace(/\{\{first_name\}\}/g, first)
    .replace(/\{\{name\}\}/g, lead.name || "")
    .replace(/\{\{company\}\}/g, lead.company || "")
    .replace(/\{\{role\}\}/g, lead.role || "leader")
    .replace(/\{\{domain\}\}/g, lead.domain || lead.company || "")
    .replace(/\{\{signal\}\}/g, primarySignal)
    .replace(/\{\{ad_pixels\}\}/g, adPixels || "paid channels")
    .replace(/\{\{tech_stack\}\}/g, techStack || "your current stack")
    .replace(/\{\{ux_gaps\}\}/g, uxGaps || "conversion UX gaps")
    .replace(/\{\{signal_hook\}\}/g, hook);
}

export function getScoreSolidColor(pct) {
  const n = Number(pct) || 0;
  if (n >= 80) return "#34d399";
  if (n >= 60) return "#fbbf24";
  return "#f87171";
}

export function applyMeterScoreBar(el, pct) {
  if (!el) return;
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  el.style.width = `${clamped}%`;
  el.style.backgroundColor = getScoreSolidColor(clamped);
}

export function slugifyPipelineValue(label) {
  return String(label || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}
