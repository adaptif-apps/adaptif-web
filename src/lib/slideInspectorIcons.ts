/**
 * Schematic mini-SVG icons for the Slide Inspector icon grids.
 * Each icon visually represents the geometry of its layout, UI archetype, or background preset.
 */

const LAYOUT_ICONS: Record<string, string> = {
  cover: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="1.5" y="1.5" width="21" height="13" rx="2" opacity="0.45"/><path d="M5 6.5h10M5 9.5h14M5 12h6" stroke-width="1.6"/></svg>`,
  split: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="1.5" y="1.5" width="21" height="13" rx="2" opacity="0.45"/><path d="M12 2v12" opacity="0.5"/><path d="M4 5.5h5.5M4 8.5h5.5M4 11h4"/><rect x="14.5" y="4.5" width="5.5" height="7" rx="1"/></svg>`,
  bullets: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="5" cy="4.5" r="1" fill="currentColor"/><path d="M8 4.5h11"/><circle cx="5" cy="8" r="1" fill="currentColor"/><path d="M8 8h11"/><circle cx="5" cy="11.5" r="1" fill="currentColor"/><path d="M8 11.5h9"/></svg>`,
  grid: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="2.5" width="8" height="4.5" rx="1"/><rect x="13" y="2.5" width="8" height="4.5" rx="1"/><rect x="3" y="9" width="8" height="4.5" rx="1"/><rect x="13" y="9" width="8" height="4.5" rx="1"/></svg>`,
  quote: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M6 6.5h3v3H6zm6 0h3v3h-3z" fill="currentColor" opacity="0.7"/><path d="M5 12h14"/></svg>`,
  cta: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M6 5h12"/><rect x="7" y="8.5" width="10" height="4" rx="2" fill="currentColor" opacity="0.25"/></svg>`,
  timeline: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M3 8h18" opacity="0.5"/><circle cx="6" cy="8" r="1.8" fill="currentColor"/><circle cx="12" cy="8" r="1.8" fill="currentColor"/><circle cx="18" cy="8" r="1.8" fill="currentColor"/><path d="M4.5 4h3M10.5 12h3M16.5 4h3"/></svg>`,
  comparison: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2.5" y="2.5" width="8" height="11" rx="1.5"/><rect x="13.5" y="2.5" width="8" height="11" rx="1.5"/><path d="M5 6h3M5 9h3M16 6h3M16 9h3"/></svg>`,
  "prompt-recipe": `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2.5" y="2.5" width="19" height="11" rx="2"/><path d="M6 6l2.5 2L6 10M10.5 10h6"/></svg>`,
  "stat-hero": `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M5 10.5c0-3 2-5 4.5-5s4.5 2 4.5 5" stroke-width="1.8"/><path d="M16 6h4M16 9h3M5 13h14" opacity="0.7"/></svg>`,
  checklist: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5l1.3 1.3L7.5 3.6M10 4.5h9M4 8.5l1.3 1.3L7.5 7.6M10 8.5h9M4 12.5l1.3 1.3 2.2-2.2M10 12.5h7"/></svg>`,
  diagram: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="5.5" width="5" height="5" rx="1"/><rect x="9.5" y="5.5" width="5" height="5" rx="1"/><rect x="17" y="5.5" width="5" height="5" rx="1"/><path d="M7 8h2.5M14.5 8H17"/></svg>`,
  venn: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="9.5" cy="8" r="4.8"/><circle cx="14.5" cy="8" r="4.8"/></svg>`,
  chapter: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M5 5v6M8.5 5l3 6 3-6" opacity="0.65"/><path d="M5 13h14"/></svg>`,
  pillars: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="4" width="4.5" height="9.5" rx="1"/><rect x="9.75" y="2.5" width="4.5" height="11" rx="1"/><rect x="16.5" y="5" width="4.5" height="8.5" rx="1"/></svg>`,
  spread: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><rect x="2" y="2.5" width="20" height="11" rx="2" opacity="0.45"/><path d="M5 6h14M5 9.5h10"/></svg>`,
  index: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M4 4h2M8 4h11M4 8h2M8 8h11M4 12h2M8 12h9"/></svg>`,
  chart: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 13h16"/><rect x="5.5" y="8" width="2.5" height="5" rx="0.5"/><rect x="10.5" y="4.5" width="2.5" height="8.5" rx="0.5"/><rect x="15.5" y="6.5" width="2.5" height="6.5" rx="0.5"/></svg>`,
  funnel: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M4 3.5h16l-3 3.5H7L4 3.5z"/><path d="M7.5 8.5h9l-2 3.5h-5l-2-3.5z"/></svg>`,
  radar: `<svg viewBox="0 0 24 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><polygon points="12,2 18.5,6.5 16,13.5 8,13.5 5.5,6.5" opacity="0.55"/><polygon points="12,4.5 15.5,7.5 14,11.5 10,11.5 8.5,7.5" fill="currentColor" opacity="0.25"/></svg>`
};

const UI_ICONS: Record<string, string> = {
  auto: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5l1.4 4.1 4.1 1.4-4.1 1.4L10 13.5l-1.4-4.1L4.5 8l4.1-1.4L10 2.5z"/><path d="M15.5 13l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" opacity="0.7"/></svg>`,
  "terminal-cli": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="M6 8l2.5 2L6 12M10.5 12h3.5"/></svg>`,
  "flow-canvas": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="3" width="5.5" height="4.5" rx="1"/><rect x="12" y="3" width="5.5" height="4.5" rx="1"/><rect x="12" y="12.5" width="5.5" height="4.5" rx="1"/><path d="M8 5.25h4M14.75 7.5v5"/></svg>`,
  "agent-trace": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="3" width="14" height="3.5" rx="1"/><rect x="3" y="8.25" width="14" height="3.5" rx="1"/><rect x="3" y="13.5" width="10" height="3.5" rx="1"/></svg>`,
  "code-artifact": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 6L3.5 10 7 14M13 6l3.5 4-3.5 4M11 4.5l-2 11"/></svg>`,
  "settings-panel": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="5" width="14" height="4" rx="2"/><circle cx="13.5" cy="7" r="1.2" fill="currentColor"/><rect x="3" y="11.5" width="14" height="4" rx="2"/><circle cx="6.5" cy="13.5" r="1.2" fill="currentColor"/></svg>`,
  "chat-workspace": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8.5L5 16.5v-3H6a2 2 0 0 1-2-2v-6z"/></svg>`,
  "node-workflow": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="5" cy="5.5" r="2"/><circle cx="15" cy="10" r="2"/><circle cx="5" cy="14.5" r="2"/><path d="M7 6l6 3M7 14l6-3"/></svg>`,
  "prompt-workbench": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="3.5" width="14" height="13" rx="2"/><path d="M3 7.5h14M6.5 11h7M6.5 13.5h4.5"/></svg>`,
  "table-dashboard": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3.5" width="14" height="13" rx="2"/><path d="M3 8h14M3 12h14M8.5 8v8.5"/></svg>`,
  "creative-spaces": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.5" width="14" height="13" rx="2"/><circle cx="7.5" cy="8" r="1.3"/><path d="M4.5 14.5l3.5-3.5 2.5 2.5 2.5-3 3 4"/></svg>`,
  "video-storyboard": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="4" width="6" height="5" rx="1"/><rect x="11" y="4" width="6" height="5" rx="1"/><path d="M3 13v2M6 12v4M9 11v6M12 12.5v3M15 11.5v5M17.5 13v2"/></svg>`
};

const BG_ICONS: Record<string, string> = {
  auto: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3l1.3 3.7L15 8l-3.7 1.3L10 13l-1.3-3.7L5 8l3.7-1.3L10 3z"/></svg>`,
  flow: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 7c3-2.5 5 2.5 8 0s4-2 6 0M3 12.5c3-2.5 5 2.5 8 0s4-2 6 0"/></svg>`,
  velocity: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 13L9 7l3 3 5-5M13 5h4v4"/></svg>`,
  structure: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="10" cy="10" r="6.5"/><circle cx="10" cy="10" r="3.2"/></svg>`,
  discovery: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><ellipse cx="10" cy="10" rx="7" ry="3.2" transform="rotate(-25 10 10)"/><circle cx="10" cy="10" r="1.5" fill="currentColor"/></svg>`,
  none: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="M5.8 5.8l8.4 8.4"/></svg>`
};

const SLOT_ICONS: Record<string, string> = {
  prose: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3.5 5.5h13M3.5 9h13M3.5 12.5h9"/></svg>`,
  "hairline-list": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 5.5h12M4 10h12M4 14.5h12" opacity="0.8"/></svg>`,
  kpi: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 13c0-3.5 2.2-6 5-6s5 2.5 5 6"/><path d="M6 15.5h8" opacity="0.6"/></svg>`,
  venn: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="8" cy="10" r="4.2"/><circle cx="12" cy="10" r="4.2"/></svg>`,
  "prompt-box": `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M6.5 8.5l2 1.5-2 1.5M10.5 11.5h3"/></svg>`,
  checklist: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l1.2 1.2L7.2 5M9.5 6h6.5M4 10.5l1.2 1.2 2-2.2M9.5 10.5h6.5M4 15l1.2 1.2 2-2.2M9.5 15h4.5"/></svg>`,
  image: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.5" cy="8" r="1.2"/><path d="M4.5 14l3.5-3.5 2.5 2.5 2-2.5 3 3.5"/></svg>`,
  chart: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 15.5h12"/><rect x="5" y="10" width="2" height="5.5" rx="0.5"/><rect x="9" y="6" width="2" height="9.5" rx="0.5"/><rect x="13" y="8" width="2" height="7.5" rx="0.5"/></svg>`,
  funnel: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M4 4.5h12l-2.2 3.5H6.2L4 4.5z"/><path d="M6.8 10.5h6.4l-1.5 3.5H8.3l-1.5-3.5z"/></svg>`,
  radar: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><polygon points="10,3 16,7.5 13.8,15 6.2,15 4,7.5" opacity="0.65"/><polygon points="10,6 13,8.5 12,12.5 8,12.5 7,8.5" fill="currentColor" opacity="0.25"/></svg>`
};

export function getLayoutIconSvg(layout: string): string {
  return LAYOUT_ICONS[layout] || LAYOUT_ICONS.bullets;
}

export function getUiArchetypeIconSvg(archetype: string): string {
  return UI_ICONS[archetype] || UI_ICONS.auto;
}

export function getBgPresetIconSvg(preset: string): string {
  return BG_ICONS[preset] || BG_ICONS.auto;
}

export function getSlotIconSvg(slot: string): string {
  return SLOT_ICONS[slot] || SLOT_ICONS.prose;
}
