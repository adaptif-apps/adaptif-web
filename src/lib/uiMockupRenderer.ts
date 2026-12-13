import type { AcademySlide, SlideUiMockup, SlideUiMockupArchetype } from "./academyDb";

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanSnippet(raw: string, maxLen = 46): string {
  const txt = String(raw || "").replace(/<[^>]+>/g, "").trim();
  if (txt.length <= maxLen) return txt;
  return txt.slice(0, maxLen - 1).trimEnd() + "…";
}

export function synthesizeUiMockupFromSlide(
  slide: Pick<AcademySlide, "eyebrow" | "title" | "body" | "bullets" | "imagePlaceholder" | "uiMockup">,
  forcedArchetype?: SlideUiMockupArchetype
): SlideUiMockup {
  if (!forcedArchetype && slide.uiMockup && Array.isArray(slide.uiMockup.items) && slide.uiMockup.items.length > 0) {
    return slide.uiMockup;
  }

  const text = `${slide.eyebrow || ""} ${slide.title || ""} ${slide.body || ""} ${slide.imagePlaceholder || ""} ${(slide.bullets || []).join(" ")}`.toLowerCase();
  const rawBullets = Array.isArray(slide.bullets) ? slide.bullets : [];
  const bullets = rawBullets.filter((b) => {
    const trimmed = String(b || "").trim();
    return trimmed.length > 3 && !/^\d+\.?$/.test(trimmed);
  });

  let archetype: SlideUiMockupArchetype = forcedArchetype || "creative-spaces";
  if (!forcedArchetype) {
    if (/\b(terminal|cli|bash|zsh|shell|npm|npx|git|claude\s*code|command\s*line|install|env|environment|setup|sdk)\b/i.test(text)) {
      archetype = "terminal-cli";
    } else if (/\b(n8n|make|zapier|langgraph|flow\s*graph|node\s*graph|branch|router|webhook.*node|trigger.*action|multi-step|orchestrat)\b/i.test(text)) {
      archetype = "flow-canvas";
    } else if (/\b(agent|tool\s*call|reasoning|trace|mcp|memory|subagent|autonomous|loop|eval)\b/i.test(text)) {
      archetype = "agent-trace";
    } else if (/\b(code|typescript|python|json|schema|artifact|diff|snippet|component|api\s*response)\b/i.test(text)) {
      archetype = "code-artifact";
    } else if (/\b(storyboard|30-second|sequence|hook.*cta|scene|capcut|premiere|editing|cut|b-roll|voiceover|waveform)\b/i.test(text)) {
      archetype = "video-storyboard";
    } else if (/\b(magnific|higgsfield|spaces|upscale|mystic|character|lora|avatar|frame|lip-sync|video|render|image|seed|lens|camera|motion)\b/i.test(text)) {
      archetype = "creative-spaces";
    } else if (/\b(setting|settings|capabilit|toggle|enable|disable|config|preference|privacy|permission|account|billing)\b/i.test(text)) {
      archetype = "settings-panel";
    } else if (/\b(webhook|trigger|automation|node|api|pipeline|workflow)\b/i.test(text)) {
      archetype = "node-workflow";
    } else if (/\b(system prompt|workbench|playground|temperature|max tokens|formula|script)\b/i.test(text)) {
      archetype = "prompt-workbench";
    } else if (/\b(ads manager|roas|ctr|cpa|campaign|table|analytics|dashboard|comparison|matrix|benchmark)\b/i.test(text)) {
      archetype = "table-dashboard";
    } else if (/\b(claude|chatgpt|project|conversation|chat|assistant|knowledge)\b/i.test(text)) {
      archetype = "chat-workspace";
    }
  }

  const titleShort = cleanSnippet(slide.title || "Workflow Step", 34);
  const hintShort = cleanSnippet(slide.imagePlaceholder || slide.body || "", 58);

  if (archetype === "terminal-cli") {
    const isClaude = /\bclaude\b/i.test(text);
    const hasMcp = /\bmcp\b/i.test(text);
    return {
      archetype,
      appTitle: isClaude ? "zsh · claude-code" : "zsh · workspace-cli",
      spotlightLabel: "CLI Session",
      items: [
        {
          label: "$",
          value: isClaude ? "claude --init ./adaptif-workspace" : "npx adaptif-cli init ./workspace",
          badge: "CMD"
        },
        {
          label: "✓",
          value: hasMcp ? "MCP servers & local config verified" : "Runtime & environment checks passed",
          badge: "OK",
          highlight: true
        },
        {
          label: "→",
          value: hintShort || "Ready for structured AI execution",
          badge: "READY"
        }
      ]
    };
  }

  if (archetype === "flow-canvas") {
    return {
      archetype,
      appTitle: "Flow Canvas · Orchestrator",
      spotlightLabel: "4-Node Graph",
      items: [
        { label: "Webhook Trigger", hint: cleanSnippet(bullets[0] || "POST /events", 24), badge: "Trigger" },
        { label: "LLM Router", hint: cleanSnippet(bullets[1] || "Classify & extract", 24), badge: "Claude", highlight: true },
        { label: "Tool / API", hint: cleanSnippet(bullets[2] || "CRM + Vector DB", 24), badge: "Action" },
        { label: "Structured Output", hint: cleanSnippet(bullets[3] || "Deliver & notify", 24), badge: "Output" }
      ]
    };
  }

  if (archetype === "agent-trace") {
    return {
      archetype,
      appTitle: "Agent Trace · Tool Execution",
      spotlightLabel: "Live Trace",
      items: [
        { label: "USER", value: cleanSnippet(bullets[0] || titleShort, 44), badge: "Prompt" },
        { label: "TOOL CALL", value: cleanSnippet(bullets[1] || "mcp.execute_workflow({ mode: 'auto' })", 44), badge: "240ms", highlight: true },
        { label: "RESULT", value: cleanSnippet(bullets[2] || hintShort || "Verified JSON payload returned", 44), badge: "200 OK" }
      ]
    };
  }

  if (archetype === "code-artifact") {
    return {
      archetype,
      appTitle: "workflow.ts · Artifact",
      spotlightLabel: "Preview Ready",
      items: [
        { label: "01", value: cleanSnippet(bullets[0] || "const agent = createPipeline({ model: 'claude' });", 46) },
        { label: "02", value: cleanSnippet(bullets[1] || "const result = await agent.run(context);", 46), highlight: true },
        { label: "03", value: cleanSnippet(bullets[2] || "return { status: 'verified', data: result };", 46) }
      ]
    };
  }

  if (archetype === "settings-panel") {
    const isClaude = /\bclaude|anthropic\b/i.test(text);
    return {
      archetype,
      appTitle: isClaude ? "Claude · Settings" : "Workspace · Settings",
      activeNav: "Capabilities",
      navItems: ["General", "Capabilities", "Connectors", "Privacy"],
      spotlightLabel: cleanSnippet(bullets[0] || "Configure this setting", 32),
      items: [
        {
          label: cleanSnippet(bullets[0] || "Artifacts & Live Previews", 28),
          hint: "Render interactive components & outputs",
          enabled: true,
          highlight: true
        },
        {
          label: cleanSnippet(bullets[1] || "Project Knowledge Context", 28),
          hint: "Persist reference files across turns",
          enabled: true
        },
        {
          label: cleanSnippet(bullets[2] || "Extended Thinking", 28),
          value: "Auto",
          enabled: false
        }
      ]
    };
  }

  if (archetype === "chat-workspace") {
    const isClaude = /\bclaude|anthropic\b/i.test(text);
    return {
      archetype,
      appTitle: isClaude ? "Claude · Project Space" : "AI Assistant · Workspace",
      spotlightLabel: "Context + Output",
      items: [
        {
          label: "Knowledge",
          value: cleanSnippet(bullets[0] || "brand-guidelines.md", 30),
          badge: "Attached"
        },
        {
          label: "Prompt",
          value: cleanSnippet(bullets[1] || slide.body || titleShort, 44)
        },
        {
          label: "Generated Artifact",
          value: cleanSnippet(bullets[2] || "Structured Output Ready", 34),
          badge: "Ready",
          highlight: true
        }
      ]
    };
  }

  if (archetype === "node-workflow") {
    return {
      archetype,
      appTitle: "Automation · Pipeline",
      spotlightLabel: "Active Step",
      items: [
        { label: cleanSnippet(bullets[0] || "Trigger / Input", 24), badge: "Input" },
        {
          label: cleanSnippet(bullets[1] || titleShort, 26),
          hint: cleanSnippet(hintShort, 40),
          badge: "Process",
          highlight: true
        },
        { label: cleanSnippet(bullets[2] || "Export & Publish", 24), badge: "Output" }
      ]
    };
  }

  if (archetype === "prompt-workbench") {
    return {
      archetype,
      appTitle: "Workbench · Prompt Studio",
      activeNav: "System",
      navItems: ["System", "User", "Schema"],
      spotlightLabel: "Key Parameter",
      items: [
        { label: "System Role", value: cleanSnippet(bullets[0] || slide.body || titleShort, 48), highlight: true },
        { label: "Model", value: cleanSnippet(bullets[1] || "Claude Sonnet / Mystic", 24) },
        { label: "Output Format", value: cleanSnippet(bullets[2] || "Structured JSON", 24) }
      ]
    };
  }

  if (archetype === "table-dashboard") {
    return {
      archetype,
      appTitle: "Performance · Dashboard",
      spotlightLabel: "Winning Variant",
      items: [
        { label: cleanSnippet(bullets[0] || "Control Baseline", 26), value: "1.4x", badge: "Standard" },
        { label: cleanSnippet(bullets[1] || titleShort, 26), value: "3.4x", badge: "Winner", highlight: true },
        { label: cleanSnippet(bullets[2] || "Scale Batch", 26), value: "2.8x", badge: "Active" }
      ]
    };
  }

  if (archetype === "video-storyboard") {
    return {
      archetype,
      appTitle: "Ad Sequence · Storyboard",
      spotlightLabel: "00:00 – 00:30",
      items: [
        { label: "00:00–00:03", value: cleanSnippet(bullets[0] || "Pattern-Interrupt Hook", 22), badge: "HOOK", highlight: true },
        { label: "00:03–00:12", value: cleanSnippet(bullets[1] || "Problem & Agitation", 22), badge: "STORY" },
        { label: "00:12–00:24", value: cleanSnippet(bullets[2] || "AI Demo & Social Proof", 22), badge: "PROOF" },
        { label: "00:24–00:30", value: cleanSnippet(bullets[3] || "Direct Offer CTA", 22), badge: "CTA" }
      ]
    };
  }

  // Default: Magnific Spaces / Higgsfield visual node canvas
  const isVideo = /\b(higgsfield|video|motion|lip-sync|voice|camera|dolly|clip)\b/i.test(text);
  return {
    archetype: "creative-spaces",
    appTitle: isVideo ? "Higgsfield · Motion Space" : "Magnific Spaces · Flow",
    spotlightLabel: cleanSnippet(bullets[1] || (isVideo ? "Motion & Camera" : "Upscale & Style"), 28),
    items: [
      {
        label: cleanSnippet(bullets[0] || "Reference Input", 24),
        hint: "Anchor frame / prompt",
        badge: "Input"
      },
      {
        label: cleanSnippet(bullets[1] || titleShort, 24),
        value: isVideo ? "Motion: 0.7 · 24fps" : "Creativity: 2 · HDR +1",
        badge: isVideo ? "Higgsfield" : "Mystic 2.5",
        highlight: true
      },
      {
        label: cleanSnippet(bullets[2] || (isVideo ? "1080p Ad Clip" : "4K Upscaled Asset"), 24),
        hint: cleanSnippet(hintShort, 36),
        badge: "Output"
      }
    ]
  };
}

export function renderUiMockupHtml(mockup: SlideUiMockup, caption?: string): string {
  const spotlight = mockup.spotlightLabel
    ? `<span class="um-spotlight">${esc(mockup.spotlightLabel)}</span>`
    : "";

  const header = `
    <div class="um-float-head">
      <span class="um-app-title">${esc(mockup.appTitle)}</span>
      ${spotlight}
    </div>
  `;

  let body = "";

  if (mockup.archetype === "creative-spaces") {
    const items = mockup.items.slice(0, 6);
    const pills = items.length >= 2
      ? items.map((it) => ({ label: it.label, active: Boolean(it.highlight) }))
      : [
          { label: "FRONT VIEW", active: true },
          { label: "SIDE VIEW", active: false },
          { label: "BACK VIEW", active: false },
          { label: "CLOSE-UP", active: false }
        ];
    const activeItem = items.find((it) => it.highlight) || items[0];
    const previewLabel = activeItem?.value || activeItem?.hint || mockup.spotlightLabel || mockup.appTitle;

    body = `
      <div class="um-spaces-node">
        <div class="um-side-ports is-left" aria-hidden="true">
          <div class="um-port-branch">
            <svg class="um-port-wire" viewBox="0 0 34 22" fill="none"><path d="M0 16 H14 Q20 16 20 10 V6 Q20 2 26 2 H34" stroke="currentColor" stroke-width="1.2"/></svg>
            <span class="um-port-icon"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3a2 2 0 0 0-3 0l-6 6"/></svg></span>
          </div>
          <div class="um-port-branch">
            <svg class="um-port-wire" viewBox="0 0 34 22" fill="none"><path d="M0 6 H14 Q20 6 20 12 V16 Q20 20 26 20 H34" stroke="currentColor" stroke-width="1.2"/></svg>
            <span class="um-port-icon is-text">T</span>
          </div>
        </div>

        <div class="um-spaces-card">
          <div class="um-space-preview">
            <div class="um-space-preview-glow" aria-hidden="true"></div>
            <div class="um-space-preview-badge">${esc(activeItem?.badge || "SPACES NODE")}</div>
            <div class="um-space-preview-title">${esc(cleanSnippet(previewLabel, 40))}</div>
          </div>
          <div class="um-space-pills">
            ${pills
              .map(
                (p) =>
                  `<span class="um-space-pill${p.active ? " is-highlighted" : ""}">${esc(p.label)}</span>`
              )
              .join("")}
          </div>
        </div>

        <div class="um-side-ports is-right" aria-hidden="true">
          <div class="um-port-branch">
            <span class="um-port-icon is-text">T</span>
            <svg class="um-port-wire" viewBox="0 0 34 22" fill="none"><path d="M0 2 H8 Q14 2 14 8 V12 Q14 16 20 16 H34" stroke="currentColor" stroke-width="1.2"/></svg>
          </div>
          <div class="um-port-branch">
            <span class="um-port-icon"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3a2 2 0 0 0-3 0l-6 6"/></svg></span>
            <svg class="um-port-wire" viewBox="0 0 34 22" fill="none"><path d="M0 20 H8 Q14 20 14 14 V10 Q14 6 20 6 H34" stroke="currentColor" stroke-width="1.2"/></svg>
          </div>
        </div>
      </div>
    `;
  } else if (mockup.archetype === "settings-panel") {
    const navItems = (mockup.navItems && mockup.navItems.length ? mockup.navItems : ["General", "Capabilities", "Privacy"]).slice(0, 4);
    const navHtml = navItems
      .map((n) => `<div class="um-nav-item${n === mockup.activeNav ? " is-active" : ""}">${esc(n)}</div>`)
      .join("");
    const rowsHtml = mockup.items
      .slice(0, 4)
      .map((it) => {
        const rightCtrl =
          typeof it.enabled === "boolean"
            ? `<span class="um-toggle${it.enabled ? " is-on" : ""}" aria-hidden="true"><span></span></span>`
            : `<span class="um-val-pill">${esc(it.value || "Auto")}</span>`;
        return `
          <div class="um-setting-row${it.highlight ? " is-highlighted" : ""}">
            <div class="um-setting-copy">
              <div class="um-setting-label">${esc(it.label)}</div>
              ${it.hint ? `<div class="um-setting-hint">${esc(it.hint)}</div>` : ""}
            </div>
            ${rightCtrl}
          </div>
        `;
      })
      .join("");
    body = `<div class="um-settings-grid"><aside class="um-sidebar">${navHtml}</aside><div class="um-settings-body">${rowsHtml}</div></div>`;
  } else if (mockup.archetype === "chat-workspace") {
    const cardsHtml = mockup.items
      .slice(0, 3)
      .map(
        (it) => `
      <div class="um-chat-block${it.highlight ? " is-highlighted" : ""}">
        <div class="um-chat-meta">
          <span>${esc(it.label)}</span>
          ${it.badge ? `<span class="um-val-pill">${esc(it.badge)}</span>` : ""}
        </div>
        <div class="um-chat-text">${esc(it.value || it.hint || "")}</div>
      </div>
    `
      )
      .join("");
    body = `<div class="um-chat-body">${cardsHtml}</div>`;
  } else if (mockup.archetype === "node-workflow") {
    const nodesHtml = mockup.items
      .slice(0, 4)
      .map(
        (it, i) => `
      <div class="um-node-card${it.highlight ? " is-highlighted" : ""}">
        <span class="um-node-step">0${i + 1}</span>
        <div class="um-node-copy">
          <div class="um-node-title">${esc(it.label)}</div>
          ${it.hint ? `<div class="um-node-hint">${esc(it.hint)}</div>` : ""}
        </div>
        ${it.badge ? `<span class="um-val-pill">${esc(it.badge)}</span>` : ""}
      </div>
    `
      )
      .join('<div class="um-node-link" aria-hidden="true"></div>');
    body = `<div class="um-nodes-col">${nodesHtml}</div>`;
  } else if (mockup.archetype === "prompt-workbench") {
    const navItems = (mockup.navItems && mockup.navItems.length ? mockup.navItems : ["System", "User", "Schema"]).slice(0, 3);
    const tabsHtml = navItems
      .map((n) => `<span class="um-wb-tab${n === mockup.activeNav ? " is-active" : ""}">${esc(n)}</span>`)
      .join("");
    const blocksHtml = mockup.items
      .slice(0, 3)
      .map(
        (it) => `
      <div class="um-wb-block${it.highlight ? " is-highlighted" : ""}">
        <span class="um-wb-key">${esc(it.label)}</span>
        <code class="um-wb-val">${esc(it.value || it.hint || "")}</code>
      </div>
    `
      )
      .join("");
    body = `<div class="um-wb-tabs">${tabsHtml}</div><div class="um-wb-body">${blocksHtml}</div>`;
  } else if (mockup.archetype === "video-storyboard") {
    const scenesHtml = mockup.items
      .slice(0, 4)
      .map(
        (it, i) => `
      <div class="um-sb-scene${it.highlight ? " is-highlighted" : ""}">
        <div class="um-sb-top">
          <span class="um-sb-time">${esc(it.label || `00:0${i * 5}`)}</span>
          <span class="um-space-badge">${esc(it.badge || `SCENE ${i + 1}`)}</span>
        </div>
        <div class="um-sb-title">${esc(it.value || it.hint || "")}</div>
      </div>
    `
      )
      .join("");
    const bars = Array.from({ length: 24 }, (_, idx) => {
      const h = 25 + ((idx * 37) % 65);
      return `<span style="--bar-h:${h}%;--bar-d:${(idx % 6) * 110}ms"></span>`;
    }).join("");
    body = `
      <div class="um-storyboard-wrap">
        <div class="um-storyboard-grid">${scenesHtml}</div>
        <div class="um-sb-audio-track">
          <span class="um-sb-track-label">VO + LIP-SYNC</span>
          <div class="um-sb-wave" aria-hidden="true">${bars}</div>
        </div>
      </div>
    `;
  } else if (mockup.archetype === "terminal-cli") {
    const linesHtml = mockup.items
      .slice(0, 4)
      .map(
        (it) => `
      <div class="um-term-line${it.highlight ? " is-highlighted" : ""}">
        <span class="um-term-sig">${esc(it.label || "$")}</span>
        <code class="um-term-cmd">${esc(it.value || it.hint || "")}</code>
        ${it.badge ? `<span class="um-val-pill">${esc(it.badge)}</span>` : ""}
      </div>
    `
      )
      .join("");
    body = `
      <div class="um-terminal-body">
        <div class="um-term-bar" aria-hidden="true">
          <span class="um-term-dot is-r"></span>
          <span class="um-term-dot is-y"></span>
          <span class="um-term-dot is-g"></span>
          <span class="um-term-path">~/adaptif-workspace</span>
        </div>
        <div class="um-term-lines">${linesHtml}</div>
      </div>
    `;
  } else if (mockup.archetype === "flow-canvas") {
    const nodes = mockup.items.slice(0, 4);
    const cardsHtml = nodes
      .map(
        (it, i) => `
      <div class="um-flow-node${it.highlight ? " is-highlighted" : ""}" data-node-idx="${i}">
        <div class="um-flow-node-top">
          <span class="um-flow-port is-in" aria-hidden="true"></span>
          <span class="um-flow-badge">${esc(it.badge || `NODE ${i + 1}`)}</span>
          <span class="um-flow-port is-out" aria-hidden="true"></span>
        </div>
        <div class="um-flow-title">${esc(it.label)}</div>
        ${it.hint || it.value ? `<div class="um-flow-sub">${esc(it.hint || it.value)}</div>` : ""}
      </div>
    `
      )
      .join("");
    body = `
      <div class="um-flow-canvas">
        <svg class="um-flow-wires" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 145 48 C 190 48, 210 48, 255 48" />
          <path d="M 300 84 C 300 108, 100 92, 100 118" />
          <path d="M 145 138 C 190 138, 210 138, 255 138" />
        </svg>
        <div class="um-flow-grid">${cardsHtml}</div>
      </div>
    `;
  } else if (mockup.archetype === "agent-trace") {
    const stepsHtml = mockup.items
      .slice(0, 4)
      .map(
        (it) => `
      <div class="um-trace-step${it.highlight ? " is-highlighted" : ""}">
        <div class="um-trace-head">
          <span class="um-trace-role">${esc(it.label)}</span>
          ${it.badge ? `<span class="um-val-pill">${esc(it.badge)}</span>` : ""}
        </div>
        <div class="um-trace-val">${esc(it.value || it.hint || "")}</div>
      </div>
    `
      )
      .join("");
    body = `<div class="um-trace-body">${stepsHtml}</div>`;
  } else if (mockup.archetype === "code-artifact") {
    const codeHtml = mockup.items
      .slice(0, 5)
      .map(
        (it, i) => `
      <div class="um-code-line${it.highlight ? " is-highlighted" : ""}">
        <span class="um-code-num">${esc(it.label || `0${i + 1}`)}</span>
        <code class="um-code-text">${esc(it.value || it.hint || "")}</code>
      </div>
    `
      )
      .join("");
    body = `<div class="um-code-body">${codeHtml}</div>`;
  } else {
    // table-dashboard
    const rowsHtml = mockup.items
      .slice(0, 4)
      .map(
        (it) => `
      <div class="um-table-row${it.highlight ? " is-highlighted" : ""}">
        <span class="um-table-name">${esc(it.label)}</span>
        <span class="um-table-val">${esc(it.value || "—")}</span>
        ${it.badge ? `<span class="um-val-pill">${esc(it.badge)}</span>` : ""}
      </div>
    `
      )
      .join("");
    body = `<div class="um-table-body">${rowsHtml}</div>`;
  }

  const footer = caption ? `<div class="um-footer-caption">${esc(cleanSnippet(caption, 72))}</div>` : "";
  return `<div class="um-shell is-${esc(mockup.archetype)}">${header}${body}${footer}</div>`;
}
