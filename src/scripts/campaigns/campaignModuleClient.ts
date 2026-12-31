import { escapeHtml, parseUploadedFiles } from "../academy/fileParser";
import { bindGlobalModalEscape, bindModalDismiss, closeModal, openModal } from "../modalController";
import {
  renderAddPieceCardHtml,
  renderCampaignGalleryCardHtml,
  renderCampaignPieceCardHtml,
  type HubPieceDef,
} from "./campaignHub";
import { buildBriefFromTrend, initCampaignTrendPicker } from "./campaignTrendPicker";

type StepName =
  | "blueprint"
  | "slides"
  | "course-landing"
  | "course"
  | "guide-slides"
  | "guide-landing"
  | "guide"
  | "blog"
  | "improve-slides"
  | "launch-kit";

const GEN_STATE_STORAGE_KEY = "adaptif_cmp_gen_state";

interface PersistedGenState {
  campaignId: string;
  startedAt: number;
  pct: number;
  label: string;
  isRunning: boolean;
  error?: string;
}

function readPersistedGenState(): PersistedGenState | null {
  try {
    const raw = localStorage.getItem(GEN_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedGenState;
    if (!parsed || typeof parsed.campaignId !== "string") return null;
    // Expire stale running entries older than 12 minutes
    if (Date.now() - (parsed.startedAt || 0) > 12 * 60 * 1000) {
      localStorage.removeItem(GEN_STATE_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writePersistedGenState(state: PersistedGenState | null): void {
  try {
    if (!state) localStorage.removeItem(GEN_STATE_STORAGE_KEY);
    else localStorage.setItem(GEN_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function syncCampaignUrlParam(cmpId: string | null): void {
  try {
    const url = new URL(window.location.href);
    const curTab = url.searchParams.get("tab");
    if (cmpId) {
      url.searchParams.set("tab", "campaigns");
      url.searchParams.set("campaign", cmpId);
    } else if (!curTab || curTab === "campaigns") {
      url.searchParams.delete("campaign");
    } else {
      return;
    }
    window.history.replaceState({}, "", url.toString());
  } catch {}
}

export function initCampaignModule(): void {
  const dataEl = document.getElementById("cmp-initial-data");
  if (!dataEl) return;

  const parsed = JSON.parse(dataEl.textContent || "{}");
  let campaigns: any[] = Array.isArray(parsed.campaigns) ? parsed.campaigns : [];
  const archetypes: any[] = Array.isArray(parsed.archetypes) ? parsed.archetypes : [];
  const academyItems: any[] = Array.isArray(parsed.academyItems) ? parsed.academyItems : [];
  const blogPosts: any[] = Array.isArray(parsed.blogPosts) ? parsed.blogPosts : [];

  let selectedId: string | null = null;
  let activeTickerTimer: number | null = null;
  let activePollTimer: number | null = null;

  try {
    const urlCmp = new URLSearchParams(window.location.search).get("campaign");
    if (urlCmp && campaigns.some((c) => c.id === urlCmp)) {
      selectedId = urlCmp;
    }
  } catch {}

  const galleryView = document.getElementById("cmp-gallery-view");
  const emptyState = document.getElementById("cmp-empty-state");
  const galleryContent = document.getElementById("cmp-gallery-content");
  const galleryGrid = document.getElementById("cmp-gallery-grid");
  const totalCountEl = document.getElementById("cmp-total-count");
  const searchInput = document.getElementById("cmp-search-input") as HTMLInputElement | null;
  const searchClearBtn = document.getElementById("cmp-search-clear") as HTMLButtonElement | null;

  const hubView = document.getElementById("cmp-hub-view");
  const hubEyebrow = document.getElementById("cmp-hub-eyebrow");
  const hubTitle = document.getElementById("cmp-hub-title");
  const piecesGrid = document.getElementById("cmp-pieces-grid");
  const publishGateEl = document.getElementById("cmp-publish-gate");
  const publishGateTextEl = document.getElementById("cmp-publish-gate-text");

  const genProgressEl = document.getElementById("cmp-gen-progress");
  const genStatusLabel = document.getElementById("cmp-gen-status-label");
  const genPctEl = document.getElementById("cmp-gen-pct");
  const genBarFill = document.getElementById("cmp-gen-bar-fill") as HTMLElement | null;

  const newModal = document.getElementById("cmp-new-modal");
  const newForm = document.getElementById("cmp-new-form") as HTMLFormElement | null;
  const newTitleInput = document.getElementById("cmp-new-title") as HTMLInputElement | null;
  const bpModal = document.getElementById("cmp-blueprint-modal");
  const addPieceModal = document.getElementById("cmp-add-piece-modal");
  const addPieceList = document.getElementById("cmp-add-piece-list");
  const qualityModal = document.getElementById("cmp-quality-modal");
  const qaMetricsEl = document.getElementById("cmp-qa-metrics");
  const qaListEl = document.getElementById("cmp-qa-list");
  const launchKitModal = document.getElementById("cmp-launch-kit-modal");
  const lkContentEl = document.getElementById("cmp-lk-content");
  const regenModal = document.getElementById("cmp-regen-modal");
  const deleteModal = document.getElementById("cmp-delete-modal");
  const deleteDescEl = document.getElementById("cmp-delete-modal-desc");
  const deleteCascadeEl = document.getElementById("cmp-delete-cascade") as HTMLInputElement | null;
  let pendingDeleteId: string | null = null;
  let activeLkTab: "emails" | "hooks" | "ads" = "emails";

  const editTitle = document.getElementById("cmp-edit-title") as HTMLInputElement | null;
  const editStatus = document.getElementById("cmp-edit-status") as HTMLSelectElement | null;
  const editArchetype = document.getElementById("cmp-edit-archetype") as HTMLSelectElement | null;
  const editGoal = document.getElementById("cmp-edit-goal") as HTMLSelectElement | null;
  const editPlan = document.getElementById("cmp-edit-plan") as HTMLSelectElement | null;
  const editBrief = document.getElementById("cmp-edit-brief") as HTMLTextAreaElement | null;
  const bpAngle = document.getElementById("cmp-bp-angle") as HTMLInputElement | null;
  const bpAudience = document.getElementById("cmp-bp-audience") as HTMLInputElement | null;
  const bpLang = document.getElementById("cmp-bp-lang") as HTMLSelectElement | null;
  const bpTone = document.getElementById("cmp-bp-tone") as HTMLSelectElement | null;
  const bpTemplateReasonEl = document.getElementById("cmp-bp-template-reason");
  let pendingStepsAfterApprove: StepName[] = ["slides"];
  let activeBpDraftToken = 0;

  function showToast(msg: string) {
    const toast = document.getElementById("studio-toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("is-visible");
    setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }

  function getPackMeta(id: string) {
    const found = archetypes.find((a) => a.id === id);
    if (found) return found;
    const readable = id === "auto" ? "AI Auto" : String(id || "Campaign").replace(/-/g, " ");
    return { name: readable, badge: id === "auto" ? "Auto" : readable };
  }

  function renderGallery() {
    const q = (searchInput?.value || "").trim().toLowerCase();
    if (totalCountEl) totalCountEl.textContent = String(campaigns.length);
    if (emptyState) emptyState.hidden = campaigns.length > 0;
    if (galleryContent) galleryContent.hidden = campaigns.length === 0;
    if (!galleryGrid) return;

    const filtered = q ? campaigns.filter((c) => (c.title || "").toLowerCase().includes(q)) : campaigns;
    if (filtered.length === 0) {
      galleryGrid.innerHTML = `<div class="nav-acd-empty">No matching campaigns.</div>`;
      return;
    }

    galleryGrid.innerHTML = filtered
      .map((c) => {
        const pack = getPackMeta(c.archetype);
        const course = c.courseId ? academyItems.find((i) => i.id === c.courseId) : null;
        const pieceCount = (course?.slug ? 2 : 0) + (c.guideId ? 1 : 0) + (c.blogPostId ? 1 : 0);
        return renderCampaignGalleryCardHtml(
          {
            ...c,
            coverImage: course?.coverImage || "",
            previewPath: course?.slug ? `/academy/courses/${course.slug}` : "",
            previewVersion: course?.updatedAt || "",
          },
          pack.name,
          pieceCount,
          pack.accent || "#48c8ff"
        );
      })
      .join("");

    galleryGrid.querySelectorAll<HTMLElement>("[data-cmp-open]").forEach((card) => {
      card.addEventListener("click", (e) => {
        if ((e.target as Element)?.closest("[data-cmp-delete]")) return;
        selectedId = card.dataset.cmpOpen || null;
        renderView();
      });
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectedId = card.dataset.cmpOpen || null;
          renderView();
        }
      });
    });

    galleryGrid.querySelectorAll<HTMLButtonElement>("[data-cmp-delete]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openDeleteModal(btn.dataset.cmpDelete || "");
      });
    });
  }

  function renderHub() {
    const cmp = campaigns.find((c) => c.id === selectedId);
    if (!cmp || !piecesGrid) return;

    const pack = getPackMeta(cmp.archetype);
    if (hubView) (hubView as HTMLElement).style.setProperty("--cmp-pack-accent", pack.accent || "#48c8ff");
    const linkedCourse = cmp.courseId ? academyItems.find((i) => i.id === cmp.courseId) : null;
    const linkedGuide = cmp.guideId ? academyItems.find((i) => i.id === cmp.guideId) : null;
    const linkedBlog = cmp.blogPostId ? blogPosts.find((b) => b.id === cmp.blogPostId) : null;

    const packText = String(pack.name || pack.badge || cmp.archetype || "Campaign")
      .replace(/-/g, " ")
      .toUpperCase();
    if (hubEyebrow) hubEyebrow.textContent = `${packText} · CAMPAIGN HUB`;
    if (hubTitle) hubTitle.textContent = cmp.title || "Untitled Campaign";

    const warnings: string[] = [];
    if (linkedBlog?.status === "published" && (!linkedGuide || linkedGuide.status !== "published")) {
      warnings.push("Blog Post is published, but its Free Guide Landing is still a draft or missing.");
    }
    if (linkedGuide?.status === "published" && (!linkedCourse || linkedCourse.status !== "published")) {
      warnings.push("Free Guide is published, but its Course Landing is still a draft or missing.");
    }
    if (publishGateEl && publishGateTextEl) {
      if (warnings.length > 0) {
        publishGateTextEl.textContent = `Publish Gate: ${warnings.join(" ")}`;
        publishGateEl.hidden = false;
      } else {
        publishGateEl.hidden = true;
      }
    }

    const pieces: HubPieceDef[] = [
      {
        key: "course-landing",
        stepKey: "course",
        title: "Course Landing",
        kicker: "SALES PAGE",
        statusLabel: linkedCourse ? `${linkedCourse.status === "published" ? "Live" : "Draft"} · Sales Page` : "Not generated yet",
        dotClass: linkedCourse?.status === "published" ? "adaptif-status-dot--verified" : "adaptif-status-dot--pending",
        previewTitle: linkedCourse?.title || cmp.title,
        previewMode: "live-hero",
        version: linkedCourse?.updatedAt || "",
        coverImage: linkedCourse?.coverImage || "",
        openHref: linkedCourse?.slug ? `/academy/courses/${linkedCourse.slug}` : undefined,
        editHref: linkedCourse?.slug ? `/academy/courses/${linkedCourse.slug}?edit=1` : undefined,
        exists: Boolean(linkedCourse?.slug && linkedCourse?.landingReady !== false),
      },
      {
        key: "slides",
        stepKey: "course",
        title: "Slide Deck (EN / ES)",
        kicker: "PRESENTATION",
        statusLabel: linkedCourse ? `${linkedCourse.slidesCount || 0} slides` : "Generated with Course",
        dotClass: linkedCourse ? "adaptif-status-dot--verified" : "adaptif-status-dot--pending",
        previewTitle: linkedCourse?.title || cmp.title,
        previewMode: "live-hero",
        version: linkedCourse?.updatedAt || "",
        coverImage: linkedCourse?.coverImage || "",
        badgeText: linkedCourse?.hasEs ? "EN · ES" : "EN",
        qualityScore: typeof linkedCourse?.qualityScore === "number" ? linkedCourse.qualityScore : null,
        qualityCourseId: linkedCourse?.id,
        openHref: linkedCourse?.slug ? `/academy/courses/${linkedCourse.slug}/slides?preview=1&from=campaign` : undefined,
        editHref: linkedCourse?.slug ? `/academy/courses/${linkedCourse.slug}/slides?edit=1&from=campaign` : undefined,
        exists: Boolean(linkedCourse?.slug),
      },
      {
        key: "guide",
        stepKey: "guide",
        title: "Free Guide Landing",
        kicker: "EMAIL GATE",
        statusLabel: linkedGuide ? `${linkedGuide.status === "published" ? "Live" : "Draft"} · PDF + Slides` : "Not generated yet",
        dotClass: linkedGuide?.status === "published" ? "adaptif-status-dot--verified" : "adaptif-status-dot--inferred",
        previewTitle: linkedGuide?.title || `${cmp.title} Guide`,
        previewMode: "live-hero",
        version: linkedGuide?.updatedAt || "",
        coverImage: linkedGuide?.coverImage || "",
        openHref: linkedGuide?.slug ? `/academy/guides/${linkedGuide.slug}` : undefined,
        editHref: linkedGuide?.slug ? `/academy/guides/${linkedGuide.slug}?edit=1` : undefined,
        exists: Boolean(linkedGuide?.slug && linkedGuide?.landingReady !== false),
      },
      {
        key: "blog",
        stepKey: "blog",
        title: "Blog Post",
        kicker: "TOP OF FUNNEL",
        statusLabel: linkedBlog ? `${linkedBlog.status === "published" ? "Live" : "Draft"} · Article` : "Not generated yet",
        dotClass: linkedBlog?.status === "published" ? "adaptif-status-dot--verified" : "adaptif-status-dot--inferred",
        previewTitle: linkedBlog?.title || cmp.title,
        previewMode: "live-hero",
        version: linkedBlog?.updatedAt || "",
        coverImage: linkedBlog?.coverImage || "",
        openHref: linkedBlog?.slug ? `/blog/${linkedBlog.slug}` : undefined,
        editHref: linkedBlog?.slug ? `/blog/${linkedBlog.slug}?edit=1` : undefined,
        exists: Boolean(linkedBlog?.slug),
      },
      {
        key: "launch-kit",
        stepKey: "launch-kit",
        title: "Launch Kit",
        kicker: "EMAILS · HOOKS · ADS",
        statusLabel: cmp.blueprint?.launchKit ? "3 Emails · 5 Hooks · 3 Ads" : "Not generated yet",
        dotClass: cmp.blueprint?.launchKit ? "adaptif-status-dot--verified" : "adaptif-status-dot--pending",
        previewTitle: "Launch Sequence & Ad Copy",
        previewMode: "cover",
        openModalId: "cmp-launch-kit-modal",
        exists: Boolean(cmp.blueprint?.launchKit),
      },
    ];

    const existingPieces = pieces.filter((p) => p.exists);
    const missingSteps: Array<{ key: StepName; label: string; desc: string }> = [];
    if (!linkedCourse?.slug) {
      missingSteps.push({
        key: "slides",
        label: "Course Slides",
        desc: "Generate the modular slide deck first to keep token usage lean.",
      });
    }
    if (!linkedCourse?.slug || linkedCourse?.landingReady === false) {
      missingSteps.push({
        key: "course-landing",
        label: "Course Landing",
        desc: "Sales page generated directly from your course slides.",
      });
    }
    if (!linkedGuide?.slug) {
      missingSteps.push({
        key: "guide-slides",
        label: "Guide Slides",
        desc: "Generate the free lead-magnet slide deck first.",
      });
    }
    if (!linkedGuide?.slug || linkedGuide?.landingReady === false) {
      missingSteps.push({
        key: "guide-landing",
        label: "Guide Landing",
        desc: "Download landing page built directly from your guide slides.",
      });
    }
    if (!linkedBlog?.slug) {
      missingSteps.push({
        key: "blog",
        label: "Blog Post",
        desc: "Top-of-funnel article linking into your guide and course.",
      });
    }
    if (!cmp.blueprint?.launchKit) {
      missingSteps.push({
        key: "launch-kit",
        label: "Launch Kit",
        desc: "3 launch emails, 5 social hooks, and 3 ad copy variants.",
      });
    }

    const totalCards = existingPieces.length + (missingSteps.length > 0 ? 1 : 0);
    const genAllBtn = document.getElementById("btn-cmp-generate-all");
    if (genAllBtn) {
      genAllBtn.textContent = existingPieces.length > 0 ? "Regenerate Funnel" : "Generate Funnel";
    }
    const completeMissingBtn = document.getElementById("btn-cmp-complete-missing") as HTMLButtonElement | null;
    if (completeMissingBtn) {
      if (existingPieces.length > 0 && missingSteps.length > 0) {
        completeMissingBtn.hidden = false;
        completeMissingBtn.textContent = `Complete Missing (${missingSteps.length})`;
        completeMissingBtn.onclick = () => {
          if (!selectedId) return;
          runStepsSequence(selectedId, missingSteps.map((s) => s.key as StepName));
        };
      } else {
        completeMissingBtn.hidden = true;
        completeMissingBtn.onclick = null;
      }
    }
    piecesGrid.dataset.pieceCount = String(totalCards);
    piecesGrid.innerHTML =
      existingPieces.map(renderCampaignPieceCardHtml).join("") +
      (missingSteps.length > 0 ? renderAddPieceCardHtml() : "");

    piecesGrid.querySelectorAll<HTMLButtonElement>("[data-quality-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openQualityModal(btn.dataset.qualityModal || "");
      });
    });

    piecesGrid.querySelectorAll<HTMLButtonElement>("[data-open-piece-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.openPieceModal === "cmp-launch-kit-modal") openLaunchKitModal();
      });
    });

    piecesGrid.querySelectorAll<HTMLButtonElement>("[data-regen-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!selectedId) return;
        const stepKey = btn.dataset.regenStep as StepName;
        if (stepKey) runStepsSequence(selectedId, [stepKey]);
      });
    });

    document.getElementById("btn-cmp-add-piece")?.addEventListener("click", () => {
      if (!addPieceModal || !addPieceList) return;
      addPieceList.innerHTML = missingSteps
        .map(
          (s) => `
            <div class="cmp-add-piece-row">
              <div>
                <strong>${s.label}</strong>
                <span>${s.desc}</span>
              </div>
              <button type="button" class="cms-btn cms-btn--save cmp-piece-btn" data-add-piece-step="${s.key}">Generate</button>
            </div>
          `
        )
        .join("");
      addPieceList.querySelectorAll<HTMLButtonElement>("[data-add-piece-step]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!selectedId) return;
          const stepName = btn.dataset.addPieceStep as StepName;
          if (!stepName) return;
          closeModal(addPieceModal);
          renderGenProgressUI({
            campaignId: selectedId,
            startedAt: Date.now(),
            pct: 6,
            label: `Starting ${stepName}...`,
            isRunning: true,
          });
          runStepsSequence(selectedId, [stepName]);
        });
      });
      openModal(addPieceModal);
    });
  }

  function stopGenTimers() {
    if (activeTickerTimer !== null) {
      window.clearInterval(activeTickerTimer);
      activeTickerTimer = null;
    }
    if (activePollTimer !== null) {
      window.clearInterval(activePollTimer);
      activePollTimer = null;
    }
  }

  function updateGenStagesUI(pctVal: number) {
    const order = ["sources", "outline", "modules", "quality", "landing"];
    const activeIdx = pctVal < 20 ? 0 : pctVal < 40 ? 1 : pctVal < 75 ? 2 : pctVal < 95 ? 3 : 4;
    document.querySelectorAll<HTMLElement>("#cmp-stage-strip .cmp-stage-pill").forEach((el) => {
      const idx = order.indexOf(el.dataset.stage || "");
      el.classList.toggle("is-done", idx < activeIdx || pctVal >= 100);
      el.classList.toggle("is-active", idx === activeIdx && pctVal < 100);
    });
  }

  function renderGenProgressUI(state: PersistedGenState | null) {
    if (!genProgressEl) return;
    if (!state || state.campaignId !== selectedId) {
      genProgressEl.hidden = true;
      if (piecesGrid) piecesGrid.hidden = false;
      return;
    }
    genProgressEl.hidden = false;
    const cmp = campaigns.find((c) => c.id === selectedId);
    const hasPieces = Boolean(cmp?.courseId || cmp?.guideId || cmp?.blogPostId);
    if (piecesGrid) piecesGrid.hidden = Boolean(state.isRunning && !hasPieces);
    const elapsedSec = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
    const suffix = state.isRunning && elapsedSec > 0 ? ` · ${elapsedSec}s` : "";
    if (genStatusLabel) genStatusLabel.textContent = `${state.label}${suffix}`;
    if (genBarFill) genBarFill.style.width = `${state.pct}%`;
    if (genPctEl) genPctEl.textContent = `${state.pct}%`;
    updateGenStagesUI(state.pct);
  }

  function startBackgroundSyncPoll(cmpId: string) {
    if (activePollTimer !== null) window.clearInterval(activePollTimer);
    activePollTimer = window.setInterval(async () => {
      const st = readPersistedGenState();
      if (!st || !st.isRunning || st.campaignId !== cmpId) {
        stopGenTimers();
        return;
      }
      // Keep UI elapsed timer & subtle breathing percentage moving after reload
      if (st.pct < 92) {
        st.pct = Math.min(92, st.pct + 1);
        writePersistedGenState(st);
      }
      renderGenProgressUI(st);

      try {
        const res = await fetch(`/api/campaigns/${encodeURIComponent(cmpId)}`);
        if (!res.ok) return;
        const data = await res.json();
        const remote = data?.campaign;
        if (!remote) return;
        const local = campaigns.find((c) => c.id === cmpId);
        const gainedCourse = !local?.courseId && Boolean(remote.courseId);
        const gainedGuide = !local?.guideId && Boolean(remote.guideId);
        const gainedBlog = !local?.blogPostId && Boolean(remote.blogPostId);
        if (gainedCourse || gainedGuide || gainedBlog) {
          stopGenTimers();
          writePersistedGenState({
            campaignId: cmpId,
            startedAt: st.startedAt,
            pct: 100,
            label: "New pieces generated! Refreshing hub...",
            isRunning: false,
          });
          showToast("Campaign generation finished! Reloading pieces...");
          window.setTimeout(() => {
            writePersistedGenState(null);
            window.location.reload();
          }, 900);
        }
      } catch {}
    }, 4000);
  }

  function renderView() {
    const hasSel = Boolean(selectedId && campaigns.some((c) => c.id === selectedId));
    syncCampaignUrlParam(hasSel ? selectedId : null);
    if (galleryView) galleryView.hidden = hasSel;
    if (hubView) hubView.hidden = !hasSel;
    if (hasSel) {
      renderHub();
      renderGenProgressUI(readPersistedGenState());
    } else {
      renderGallery();
    }
  }

  function renderLaunchKitContent() {
    const cmp = campaigns.find((c) => c.id === selectedId);
    const kit = cmp?.blueprint?.launchKit;
    if (!lkContentEl || !kit) return;

    const copyBtn = (txt: string) =>
      `<button type="button" class="cms-btn cmp-piece-btn" data-lk-copy="${escapeHtml(txt)}">Copy</button>`;

    if (activeLkTab === "emails") {
      lkContentEl.innerHTML = (kit.emails || [])
        .map(
          (em: any, i: number) => `
            <div class="cmp-lk-card">
              <div class="cmp-lk-head">
                <strong>Email ${i + 1}: ${escapeHtml(em.subject || "")}</strong>
                ${copyBtn(`Subject: ${em.subject}\n\n${em.body}`)}
              </div>
              ${em.preview ? `<span class="cmp-lk-sub">${escapeHtml(em.preview)}</span>` : ""}
              <p class="cmp-lk-body">${escapeHtml(em.body || "")}</p>
            </div>
          `
        )
        .join("");
    } else if (activeLkTab === "hooks") {
      lkContentEl.innerHTML = (kit.socialHooks || [])
        .map(
          (h: any) => `
            <div class="cmp-lk-card">
              <div class="cmp-lk-head">
                <span class="cmp-tf-pill">${escapeHtml(h.platform || "Social")}</span>
                ${copyBtn(h.hook || "")}
              </div>
              <p class="cmp-lk-body">${escapeHtml(h.hook || "")}</p>
              ${h.angle ? `<span class="cmp-lk-sub">${escapeHtml(h.angle)}</span>` : ""}
            </div>
          `
        )
        .join("");
    } else {
      lkContentEl.innerHTML = (kit.adCopies || [])
        .map(
          (a: any, i: number) => `
            <div class="cmp-lk-card">
              <div class="cmp-lk-head">
                <strong>Ad ${i + 1}: ${escapeHtml(a.headline || "")}</strong>
                ${copyBtn(`${a.headline}\n\n${a.primaryText}\nCTA: ${a.cta}`)}
              </div>
              <p class="cmp-lk-body">${escapeHtml(a.primaryText || "")}</p>
              <span class="cmp-lk-sub">CTA: ${escapeHtml(a.cta || "Learn More")}</span>
            </div>
          `
        )
        .join("");
    }

    lkContentEl.querySelectorAll<HTMLButtonElement>("[data-lk-copy]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard?.writeText(btn.dataset.lkCopy || "").catch(() => {});
        const prev = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => (btn.textContent = prev || "Copy"), 1300);
      });
    });
  }

  function openLaunchKitModal() {
    if (!launchKitModal) return;
    renderLaunchKitContent();
    openModal(launchKitModal);
  }

  document.querySelectorAll<HTMLButtonElement>("[data-lk-tab]").forEach((b) => {
    b.addEventListener("click", () => {
      activeLkTab = (b.dataset.lkTab as "emails" | "hooks" | "ads") || "emails";
      document.querySelectorAll<HTMLButtonElement>("[data-lk-tab]").forEach((btn) => {
        const active = btn === b;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      renderLaunchKitContent();
    });
  });
  function formatLaunchKitMarkdown(kit: any, title: string): string {
    const lines: string[] = [`# Launch Kit: ${title}`, ""];
    if (Array.isArray(kit?.emails) && kit.emails.length > 0) {
      lines.push("## Launch Emails", "");
      kit.emails.forEach((em: any, i: number) => {
        lines.push(`### Email ${i + 1}: ${em.subject || ""}`);
        if (em.preview) lines.push(`*Preview:* ${em.preview}`);
        lines.push("", em.body || "", "");
      });
    }
    if (Array.isArray(kit?.socialHooks) && kit.socialHooks.length > 0) {
      lines.push("## Social Hooks", "");
      kit.socialHooks.forEach((h: any, i: number) => {
        lines.push(`${i + 1}. **[${h.platform || "Social"}]** ${h.hook || ""}${h.angle ? ` _(${h.angle})_` : ""}`);
      });
      lines.push("");
    }
    if (Array.isArray(kit?.adCopies) && kit.adCopies.length > 0) {
      lines.push("## Ad Copy Variants", "");
      kit.adCopies.forEach((a: any, i: number) => {
        lines.push(`### Ad ${i + 1}: ${a.headline || ""}`);
        lines.push(a.primaryText || "", `**CTA:** ${a.cta || "Learn More"}`, "");
      });
    }
    return lines.join("\n").trim() + "\n";
  }

  document.getElementById("btn-cmp-lk-copy-all")?.addEventListener("click", async () => {
    const cmp = campaigns.find((c) => c.id === selectedId);
    const kit = cmp?.blueprint?.launchKit;
    if (!kit) return;
    await navigator.clipboard?.writeText(formatLaunchKitMarkdown(kit, cmp.title || "Campaign")).catch(() => {});
    showToast("Launch Kit copied as Markdown!");
  });

  document.getElementById("btn-cmp-lk-download")?.addEventListener("click", () => {
    const cmp = campaigns.find((c) => c.id === selectedId);
    const kit = cmp?.blueprint?.launchKit;
    if (!kit) return;
    const md = formatLaunchKitMarkdown(kit, cmp.title || "Campaign");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(cmp.slug || "campaign")}-launch-kit.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Launch Kit downloaded (.md)");
  });

  document.getElementById("btn-cmp-lk-done")?.addEventListener("click", () => closeModal(launchKitModal));
  document.getElementById("btn-cmp-lk-regen")?.addEventListener("click", () => {
    if (!selectedId) return;
    closeModal(launchKitModal);
    runStepsSequence(selectedId, ["launch-kit"]);
  });

  function openQualityModal(courseId: string) {
    const course = academyItems.find((i) => i.id === courseId);
    if (!course || !qualityModal || !qaMetricsEl || !qaListEl) return;
    const report = course.qualityReport || {
      score: course.qualityScore ?? 0,
      passed: (course.qualityScore ?? 0) >= 78,
      clicheHits: 0,
      duplicateHits: 0,
      hasConcreteArtifact: true,
      flaggedSlides: [],
    };
    qaMetricsEl.innerHTML = `
      <div class="cmp-qa-stat"><strong>${report.score}</strong><span>Score</span></div>
      <div class="cmp-qa-stat"><strong>${report.clicheHits ?? 0}</strong><span>AI Clichés</span></div>
      <div class="cmp-qa-stat"><strong>${report.duplicateHits ?? 0}</strong><span>Duplicates</span></div>
      <div class="cmp-qa-stat"><strong>${report.hasConcreteArtifact ? "Yes" : "No"}</strong><span>Artifacts</span></div>
    `;
    const flagged = Array.isArray(report.flaggedSlides) ? report.flaggedSlides : [];
    if (flagged.length === 0) {
      qaListEl.innerHTML = `<div class="cmp-add-piece-row"><div><strong>No flagged slides</strong><span>This deck passes all anti-slop and concrete-artifact checks.</span></div></div>`;
    } else {
      qaListEl.innerHTML = flagged
        .map(
          (f: any) => `
            <div class="cmp-qa-item">
              <strong>Slide ${Number(f.slideIndex) + 1}: ${escapeHtml(f.title || "")}</strong>
              <ul>${(Array.isArray(f.issues) ? f.issues : []).map((iss: string) => `<li>${escapeHtml(iss)}</li>`).join("")}</ul>
            </div>
          `
        )
        .join("");
    }
    const improveBtn = document.getElementById("btn-cmp-improve-slides") as HTMLButtonElement | null;
    if (improveBtn) {
      improveBtn.disabled = flagged.length === 0;
      improveBtn.textContent = flagged.length === 0 ? "All Slides Passing" : `Improve ${flagged.length} Flagged ${flagged.length === 1 ? "Slide" : "Slides"}`;
    }
    openModal(qualityModal);
  }

  async function runCampaignStep(
    cmpId: string,
    stepName: StepName,
    extraPayload: Record<string, any> = {}
  ) {
    const res = await fetch(`/api/campaigns/${encodeURIComponent(cmpId)}/generate-step`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: stepName, ...extraPayload }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || `Failed on ${stepName}`);
    if (data.campaign) {
      campaigns = campaigns.map((c) => (c.id === cmpId ? data.campaign : c));
    }
    if (data.course) {
      const qReport = data.qualityReport || data.course.landingData?.qualityReport || null;
      const qScore = qReport?.score;
      const entry = {
        id: data.course.id,
        title: data.course.title,
        kind: data.course.kind,
        status: data.course.status,
        slug: data.course.slug,
        coverImage: data.course.coverImage || "",
        updatedAt: data.course.updatedAt || new Date().toISOString(),
        slidesCount: Array.isArray(data.course.slides) ? data.course.slides.length : 0,
        qualityReport: qReport,
        qualityScore: typeof qScore === "number" ? qScore : null,
        hasEs: Array.isArray(data.course.landingData?.slidesEs) && data.course.landingData.slidesEs.length > 0,
      };
      const idx = academyItems.findIndex((i) => i.id === entry.id);
      if (idx >= 0) academyItems[idx] = entry;
      else academyItems.unshift(entry);
    }
    if (data.guide) {
      const entry = {
        id: data.guide.id,
        title: data.guide.title,
        kind: data.guide.kind,
        status: data.guide.status,
        slug: data.guide.slug,
        coverImage: data.guide.coverImage || "",
        updatedAt: data.guide.updatedAt || new Date().toISOString(),
        slidesCount: Array.isArray(data.guide.slides) ? data.guide.slides.length : 0,
        qualityScore: null,
        hasEs: false,
      };
      const idx = academyItems.findIndex((i) => i.id === entry.id);
      if (idx >= 0) academyItems[idx] = entry;
      else academyItems.unshift(entry);
    }
    if (data.post) {
      const entry = {
        id: data.post.id,
        title: data.post.title,
        status: data.post.status,
        slug: data.post.slug,
        coverImage: data.post.coverImage || "",
        updatedAt: data.post.updatedAt || new Date().toISOString(),
      };
      const idx = blogPosts.findIndex((b) => b.id === entry.id);
      if (idx >= 0) blogPosts[idx] = entry;
      else blogPosts.unshift(entry);
    }
    renderView();
    return data;
  }

  async function runStepsSequence(cmpId: string, stepKeys: StepName[]) {
    const labels: Record<StepName, string> = {
      blueprint: "Designing Campaign Blueprint...",
      slides: "Generating Course Slide Deck...",
      "course-landing": "Building Course Landing from Slides...",
      course: "Generating Course Landing + EN/ES Slides...",
      "guide-slides": "Generating Guide Slide Deck...",
      "guide-landing": "Building Guide Landing from Slides...",
      guide: "Generating Free Guide Download Landing...",
      blog: "Writing Top-of-Funnel Blog Post...",
      "improve-slides": "Improving Flagged Slides...",
      "launch-kit": "Generating Launch Kit (Emails, Hooks & Ads)...",
    };
    stopGenTimers();
    const genBtn = document.getElementById("btn-cmp-generate-all") as HTMLButtonElement | null;
    if (genBtn) genBtn.disabled = true;
    const startedAt = Date.now();
    try {
      for (let i = 0; i < stepKeys.length; i++) {
        const key = stepKeys[i];
        const startPct = Math.max(8, Math.round((i / stepKeys.length) * 100));
        const endPct = Math.round(((i + 1) / stepKeys.length) * 100);
        const stepLabel = `${i + 1}/${stepKeys.length} ${labels[key]}`;
        let livePct = startPct;

        const saveAndRender = (pctVal: number, isRunning = true, customLabel?: string) => {
          const st: PersistedGenState = {
            campaignId: cmpId,
            startedAt,
            pct: pctVal,
            label: customLabel || stepLabel,
            isRunning,
          };
          writePersistedGenState(st);
          renderGenProgressUI(st);
        };

        saveAndRender(livePct, true);

        // Smooth live heartbeat ticker so long AI steps never look frozen
        if (activeTickerTimer !== null) window.clearInterval(activeTickerTimer);
        activeTickerTimer = window.setInterval(() => {
          const ceiling = Math.max(startPct, endPct - 4);
          if (livePct < ceiling) {
            livePct = Math.min(ceiling, livePct + 1);
          }
          saveAndRender(livePct, true);
        }, 2500);

        try {
          await runCampaignStep(cmpId, key);
        } finally {
          if (activeTickerTimer !== null) {
            window.clearInterval(activeTickerTimer);
            activeTickerTimer = null;
          }
        }

        saveAndRender(endPct, i < stepKeys.length - 1);
      }

      writePersistedGenState({
        campaignId: cmpId,
        startedAt,
        pct: 100,
        label: "Campaign Funnel Ready",
        isRunning: false,
      });
      renderGenProgressUI(readPersistedGenState());
      showToast("Campaign generated!");
      window.setTimeout(() => {
        const current = readPersistedGenState();
        if (current && !current.isRunning && current.pct === 100 && current.campaignId === cmpId) {
          writePersistedGenState(null);
          renderGenProgressUI(null);
        }
      }, 4500);
    } catch (err: any) {
      stopGenTimers();
      const errLabel = err?.message || "Generation paused on error";
      writePersistedGenState({
        campaignId: cmpId,
        startedAt,
        pct: Math.max(8, readPersistedGenState()?.pct || 8),
        label: errLabel,
        isRunning: false,
        error: errLabel,
      });
      renderGenProgressUI(readPersistedGenState());
      showToast(errLabel);
    } finally {
      if (genBtn) genBtn.disabled = false;
    }
  }

  document.getElementById("btn-cmp-back-gallery")?.addEventListener("click", () => {
    selectedId = null;
    renderView();
  });

  document.getElementById("btn-cmp-generate-all")?.addEventListener("click", () => {
    if (!selectedId) return;
    const cmp = campaigns.find((c) => c.id === selectedId);
    const hasExisting = Boolean(cmp?.courseId || cmp?.guideId || cmp?.blogPostId);
    if (hasExisting && regenModal) {
      openModal(regenModal);
    } else {
      runStepsSequence(selectedId, ["blueprint", "course", "guide", "blog"]);
    }
  });

  document.getElementById("btn-cmp-regen-cancel")?.addEventListener("click", () => closeModal(regenModal));
  document.getElementById("btn-cmp-regen-confirm")?.addEventListener("click", () => {
    if (!selectedId) return;
    closeModal(regenModal);
    runStepsSequence(selectedId, ["blueprint", "course", "guide", "blog"]);
  });

  // Delete Modal (supports both Hub and Gallery, optional cascade delete)
  function openDeleteModal(cmpId: string) {
    const cmp = campaigns.find((c) => c.id === cmpId);
    if (!cmp || !deleteModal) return;
    pendingDeleteId = cmp.id;
    if (deleteCascadeEl) deleteCascadeEl.checked = false;
    if (deleteDescEl) {
      deleteDescEl.textContent = `Delete "${cmp.title || "this campaign"}"? Choose below whether to also delete its linked Course, Guide, and Blog Post.`;
    }
    openModal(deleteModal);
  }

  document.getElementById("btn-cmp-delete")?.addEventListener("click", () => {
    if (selectedId) openDeleteModal(selectedId);
  });

  document.getElementById("btn-cmp-delete-cancel")?.addEventListener("click", () => {
    pendingDeleteId = null;
    closeModal(deleteModal);
  });

  document.getElementById("btn-cmp-delete-confirm")?.addEventListener("click", async (e) => {
    const targetId = pendingDeleteId || selectedId;
    if (!targetId) return;
    const cascade = Boolean(deleteCascadeEl?.checked);
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    btn.textContent = "Deleting...";
    try {
      const res = await fetch(
        `/api/campaigns/${encodeURIComponent(targetId)}${cascade ? "?cascade=1" : ""}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed");
      const data = await res.json().catch(() => ({}));
      if (cascade && data.deletedIds) {
        const { courseId, guideId, blogPostId } = data.deletedIds;
        if (courseId || guideId) {
          const rm = new Set([courseId, guideId].filter(Boolean));
          for (let i = academyItems.length - 1; i >= 0; i--) {
            if (rm.has(academyItems[i].id)) academyItems.splice(i, 1);
          }
        }
        if (blogPostId) {
          const bIdx = blogPosts.findIndex((b) => b.id === blogPostId);
          if (bIdx >= 0) blogPosts.splice(bIdx, 1);
        }
      }
      campaigns = campaigns.filter((c) => c.id !== targetId);
      if (selectedId === targetId) selectedId = null;
      pendingDeleteId = null;
      closeModal(deleteModal);
      renderView();
      showToast(cascade ? "Campaign and linked pieces deleted" : "Campaign deleted");
    } catch (err: any) {
      showToast(err?.message || "Could not delete campaign");
    } finally {
      btn.disabled = false;
      btn.textContent = "Delete Campaign";
    }
  });

  // Blueprint Modal
  function openBlueprintModal() {
    const cmp = campaigns.find((c) => c.id === selectedId);
    if (!cmp || !bpModal) return;
    if (editTitle) editTitle.value = cmp.title || "";
    if (editStatus) editStatus.value = cmp.status || "draft";
    if (editArchetype) editArchetype.value = cmp.archetype || "auto";
    if (editGoal) editGoal.value = cmp.funnelGoal || "course";
    if (editPlan) editPlan.value = cmp.planName || "Creative Plan";
    if (editBrief) editBrief.value = cmp.brief || "";
    const bp = cmp.blueprint || {};
    if (bpAngle) bpAngle.value = bp.angle || "";
    if (bpAudience) bpAudience.value = bp.targetAudience || "";
    if (bpLang) bpLang.value = bp.outputLanguage === "es" ? "es" : "en";
    if (bpTone) bpTone.value = bp.editorialTone || "direct-operator";
    if (bpTemplateReasonEl) {
      if (bp.templateReason) {
        bpTemplateReasonEl.textContent = `AI selected ${getPackMeta(bp.recommendedArchetype || cmp.archetype).name}: ${bp.templateReason}`;
        bpTemplateReasonEl.hidden = false;
      } else {
        bpTemplateReasonEl.hidden = true;
      }
    }
    const w = window as any;
    [editStatus, editArchetype, editGoal, editPlan, bpLang, bpTone].forEach((s) => s && w.__STUDIO_SYNC_SELECT__?.(s));
    openModal(bpModal);
  }

  document.getElementById("btn-cmp-open-blueprint")?.addEventListener("click", openBlueprintModal);
  document.getElementById("btn-cmp-gen-blueprint")?.addEventListener("click", async (e) => {
    if (!selectedId) return;
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    btn.textContent = "Drafting...";
    try {
      await runCampaignStep(selectedId, "blueprint");
      openBlueprintModal();
      showToast("Blueprint drafted");
    } catch (err: any) {
      showToast(err?.message || "Failed to draft blueprint");
    } finally {
      btn.disabled = false;
      btn.textContent = "Draft Blueprint";
    }
  });

  async function saveBlueprintChanges(): Promise<boolean> {
    if (!selectedId) return false;
    const existing = campaigns.find((c) => c.id === selectedId);
    const res = await fetch(`/api/campaigns/${encodeURIComponent(selectedId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle?.value.trim() || "Untitled Campaign",
        status: editStatus?.value || "draft",
        archetype: editArchetype?.value || "auto",
        funnelGoal: editGoal?.value || "course",
        planName: editPlan?.value || "Creative Plan",
        brief: editBrief?.value.trim() || "",
        blueprint: {
          ...(existing?.blueprint || {}),
          angle: bpAngle?.value.trim() || "",
          targetAudience: bpAudience?.value.trim() || "",
          outputLanguage: bpLang?.value === "es" ? "es" : "en",
          editorialTone: bpTone?.value || "direct-operator",
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.campaign) {
      campaigns = campaigns.map((c) => (c.id === selectedId ? data.campaign : c));
      renderView();
      return true;
    }
    showToast(data?.error || "Save failed");
    return false;
  }

  document.getElementById("btn-cmp-save")?.addEventListener("click", async () => {
    const ok = await saveBlueprintChanges();
    if (ok) {
      closeModal(bpModal);
      showToast("Campaign saved");
    }
  });

  document.getElementById("btn-cmp-approve-generate")?.addEventListener("click", async () => {
    if (!selectedId) return;
    activeBpDraftToken++;
    const targetId = selectedId;
    const steps: StepName[] =
      pendingStepsAfterApprove.length > 0 ? pendingStepsAfterApprove : (["slides"] as StepName[]);
    // Close modal immediately and reveal sophisticated centered progress state (<50ms)
    closeModal(bpModal);
    renderGenProgressUI({
      campaignId: targetId,
      startedAt: Date.now(),
      pct: 6,
      label: "Saving approved blueprint...",
      isRunning: true,
    });
    const ok = await saveBlueprintChanges();
    if (!ok) {
      renderGenProgressUI(null);
      return;
    }
    runStepsSequence(targetId, steps);
  });

  document.getElementById("btn-cmp-quality-done")?.addEventListener("click", () => closeModal(qualityModal));
  document.getElementById("btn-cmp-improve-slides")?.addEventListener("click", async (e) => {
    if (!selectedId) return;
    const cmp = campaigns.find((c) => c.id === selectedId);
    if (!cmp?.courseId) return;
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    btn.textContent = "Improving...";
    try {
      const data = await runCampaignStep(selectedId, "improve-slides");
      openQualityModal(cmp.courseId);
      showToast(
        data.improvedCount > 0
          ? `Improved ${data.improvedCount} flagged slides (Score: ${data.qualityReport?.score ?? "-"})`
          : "No slides needed changes."
      );
    } catch (err: any) {
      showToast(err?.message || "Failed to improve slides");
      btn.disabled = false;
      btn.textContent = "Improve Flagged Slides";
    }
  });

  // Search
  searchInput?.addEventListener("input", () => {
    if (searchClearBtn) searchClearBtn.hidden = !searchInput.value.trim();
    renderGallery();
  });
  searchClearBtn?.addEventListener("click", () => {
    if (!searchInput) return;
    searchInput.value = "";
    searchClearBtn.hidden = true;
    renderGallery();
    searchInput.focus();
  });

  // 3-Step New Campaign Modal (defaults to Step 0: Trend Finder)
  let cmpAttachedFiles: { name: string; textContent?: string }[] = [];
  const newModalPanel = document.getElementById("cmp-new-modal-panel");
  const step0El = document.getElementById("cmp-modal-step-0");
  const step1El = document.getElementById("cmp-modal-step-1");
  const step2El = document.getElementById("cmp-modal-step-2");
  const skipTrendsBtn = document.getElementById("btn-cmp-skip-trends");
  const stepBackBtn = document.getElementById("btn-cmp-step-back");
  const stepNextBtn = document.getElementById("btn-cmp-step-next");
  const submitModalBtn = document.getElementById("btn-cmp-modal-submit");
  const cmpDropzone = document.getElementById("cmp-dropzone");
  const cmpFileInput = document.getElementById("cmp-file-input") as HTMLInputElement | null;
  const cmpFileChips = document.getElementById("cmp-file-chips");
  let currentModalStep: 0 | 1 | 2 = 0;

  function setCmpModalStep(step: 0 | 1 | 2) {
    currentModalStep = step;
    newModalPanel?.classList.toggle("cmp-modal--trends", step === 0);
    if (step0El) step0El.hidden = step !== 0;
    if (step1El) step1El.hidden = step !== 1;
    if (step2El) step2El.hidden = step !== 2;
    if (skipTrendsBtn) skipTrendsBtn.hidden = step !== 0;
    if (stepBackBtn) {
      stepBackBtn.hidden = step === 0;
      stepBackBtn.textContent = step === 1 ? "← Trends" : "← Back";
    }
    if (stepNextBtn) stepNextBtn.hidden = step !== 1;
    if (submitModalBtn) submitModalBtn.hidden = step !== 2;
    document.querySelectorAll<HTMLButtonElement>("[data-cmp-step-btn]").forEach((b) => {
      const active = Number(b.dataset.cmpStepBtn) === step;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function requireStep1Title(): boolean {
    const val = newTitleInput?.value.trim() || "";
    if (!val) {
      setCmpModalStep(1);
      newTitleInput?.focus();
      showToast("Please enter a campaign title first.");
      return false;
    }
    return true;
  }

  function openNewModal() {
    setCmpModalStep(0);
    openModal(newModal);
  }

  initCampaignTrendPicker({
    showToast,
    onSelectTrend: (trend, language) => {
      const briefEl = document.getElementById("cmp-new-brief") as HTMLTextAreaElement | null;
      const linksEl = document.getElementById("cmp-new-links") as HTMLTextAreaElement | null;
      const langEl = document.getElementById("cmp-new-lang") as HTMLSelectElement | null;
      const archEl = document.getElementById("cmp-new-archetype") as HTMLSelectElement | null;
      const nicheEl = document.getElementById("cmp-trend-niche") as HTMLInputElement | null;

      if (newTitleInput) newTitleInput.value = trend.title || "";
      if (briefEl) briefEl.value = buildBriefFromTrend(trend);
      if (linksEl && Array.isArray(trend.referenceUrls) && trend.referenceUrls.length > 0) {
        linksEl.value = trend.referenceUrls.join("\n");
      }
      if (langEl) langEl.value = language;
      if (archEl) archEl.value = "auto";
      if (nicheEl) nicheEl.value = trend.title || "";

      const w = window as any;
      [langEl, archEl].forEach((s) => s && w.__STUDIO_SYNC_SELECT__?.(s));

      setCmpModalStep(1);
      newTitleInput?.focus();
      showToast("Trend loaded! Review your brief before creating.");
    },
  });

  document.getElementById("btn-cmp-empty-create")?.addEventListener("click", openNewModal);
  document.getElementById("btn-new-campaign")?.addEventListener("click", openNewModal);
  document.getElementById("btn-cmp-modal-cancel")?.addEventListener("click", () => closeModal(newModal));
  skipTrendsBtn?.addEventListener("click", () => setCmpModalStep(1));

  // Bind all modal close buttons, backdrop clicks, and Escape once (no listener leaks)
  bindModalDismiss(newModal, document.getElementById("btn-cmp-modal-close"));
  bindModalDismiss(bpModal, document.getElementById("btn-cmp-bp-close"));
  bindModalDismiss(addPieceModal, document.getElementById("btn-cmp-add-piece-close"));
  bindModalDismiss(qualityModal, document.getElementById("btn-cmp-quality-close"));
  bindModalDismiss(launchKitModal, document.getElementById("btn-cmp-lk-close"));
  bindModalDismiss(regenModal, document.getElementById("btn-cmp-regen-close"));
  bindModalDismiss(deleteModal, document.getElementById("btn-cmp-delete-close"));
  bindGlobalModalEscape(() => [newModal, bpModal, addPieceModal, qualityModal, launchKitModal, regenModal, deleteModal]);

  document.querySelectorAll<HTMLButtonElement>("[data-cmp-step-btn]").forEach((b) => {
    b.addEventListener("click", () => {
      const targetStep = Number(b.dataset.cmpStepBtn) as 0 | 1 | 2;
      if (targetStep === 2) {
        if (!requireStep1Title()) return;
        setCmpModalStep(2);
      } else {
        setCmpModalStep(targetStep);
      }
    });
  });
  stepNextBtn?.addEventListener("click", () => {
    if (!requireStep1Title()) return;
    setCmpModalStep(2);
  });
  stepBackBtn?.addEventListener("click", () => {
    setCmpModalStep(currentModalStep === 2 ? 1 : 0);
  });

  function renderCmpChips() {
    if (!cmpFileChips) return;
    cmpFileChips.innerHTML = cmpAttachedFiles
      .map(
        (f, i) =>
          `<span class="adaptif-chip"><span>${escapeHtml(f.name)}</span><button type="button" data-cmp-rm-file="${i}" aria-label="Remove file">×</button></span>`
      )
      .join("");
    cmpFileChips.querySelectorAll<HTMLButtonElement>("[data-cmp-rm-file]").forEach((btn) => {
      btn.addEventListener("click", () => {
        cmpAttachedFiles.splice(Number(btn.dataset.cmpRmFile), 1);
        renderCmpChips();
      });
    });
  }

  async function handleCmpFiles(list: FileList | null) {
    if (!list) return;
    const { attachments } = await parseUploadedFiles(list);
    cmpAttachedFiles.push(...attachments.map((a) => ({ name: a.name, textContent: a.textContent })));
    renderCmpChips();
  }

  document.getElementById("btn-cmp-browse-files")?.addEventListener("click", () => cmpFileInput?.click());
  cmpFileInput?.addEventListener("change", () => {
    handleCmpFiles(cmpFileInput.files);
    cmpFileInput.value = "";
  });
  cmpDropzone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    cmpDropzone.classList.add("is-dragover");
  });
  cmpDropzone?.addEventListener("dragleave", () => cmpDropzone.classList.remove("is-dragover"));
  cmpDropzone?.addEventListener("drop", (e) => {
    e.preventDefault();
    cmpDropzone.classList.remove("is-dragover");
    handleCmpFiles(e.dataTransfer?.files || null);
  });

  document.getElementById("btn-cmp-trend-run")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    const nicheInput = document.getElementById("cmp-trend-niche") as HTMLInputElement | null;
    const linksEl = document.getElementById("cmp-new-links") as HTMLTextAreaElement | null;
    const niche = nicheInput?.value.trim() || newTitleInput?.value.trim() || "AI Creative Workflows";
    if (nicheInput && !nicheInput.value.trim()) nicheInput.value = niche;
    btn.disabled = true;
    btn.textContent = "Scanning...";
    try {
      const res = await fetch("/api/academy/trends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ niche, kind: "course", platform: "all", language: "en" }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Trend search failed");
      const urls = (Array.isArray(data.groundingSources) ? data.groundingSources : [])
        .map((s: any) => s?.url)
        .filter((u: any) => typeof u === "string" && u.startsWith("http"))
        .slice(0, 5);
      if (linksEl && urls.length > 0) {
        linksEl.value = Array.from(
          new Set([...linksEl.value.split("\n").map((s) => s.trim()).filter(Boolean), ...urls])
        ).join("\n");
      }
      showToast(urls.length > 0 ? `Added ${urls.length} trend source links` : "No live links found");
    } catch (err: any) {
      showToast(err?.message || "Trend search failed");
    } finally {
      btn.disabled = false;
      btn.textContent = "Trend Finder";
    }
  });

  newForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requireStep1Title()) return;
    const submitBtn = document.getElementById("btn-cmp-modal-submit") as HTMLButtonElement | null;
    if (submitBtn) submitBtn.disabled = true;
    try {
      const outputLanguage =
        (document.getElementById("cmp-new-lang") as HTMLSelectElement | null)?.value === "es" ? "es" : "en";
      const editorialTone =
        (document.getElementById("cmp-new-tone") as HTMLSelectElement | null)?.value || "direct-operator";
      const artDirection =
        (document.getElementById("cmp-new-art-dir") as HTMLInputElement | null)?.value.trim() || "";
      const pauseAfterBlueprint =
        (document.getElementById("cmp-pause-blueprint") as HTMLInputElement | null)?.checked ?? true;

      const rawBrief = (document.getElementById("cmp-new-brief") as HTMLTextAreaElement)?.value.trim() || "";
      const rawLinks = (document.getElementById("cmp-new-links") as HTMLTextAreaElement)?.value.trim() || "";
      const fileSnippets = cmpAttachedFiles
        .filter((f) => f.textContent && f.textContent.trim())
        .map((f) => `[File: ${f.name}]\n${f.textContent!.slice(0, 2000)}`)
        .join("\n\n");
      const enrichedBrief = [rawBrief, rawLinks ? `Reference Links:\n${rawLinks}` : "", fileSnippets]
        .filter(Boolean)
        .join("\n\n");

      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitleInput?.value.trim(),
          archetype: (document.getElementById("cmp-new-archetype") as HTMLSelectElement)?.value || "auto",
          funnelGoal: (document.getElementById("cmp-new-goal") as HTMLSelectElement)?.value,
          planName: (document.getElementById("cmp-new-plan") as HTMLSelectElement)?.value,
          brief: enrichedBrief,
          blueprint: {
            outputLanguage,
            editorialTone,
            ...(artDirection ? { artDirection } : {}),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create campaign");

      campaigns.unshift(data.campaign);
      selectedId = data.campaign.id;
      cmpAttachedFiles = [];
      renderCmpChips();
      newForm.reset();
      setCmpModalStep(0);
      closeModal(newModal);
      renderView();
      showToast("Campaign created!");

      const pieceSteps: StepName[] = ["slides"];
      pendingStepsAfterApprove = pieceSteps;

      if (pauseAfterBlueprint) {
        const myDraftToken = ++activeBpDraftToken;
        // Open Blueprint modal immediately (<100ms) instead of blocking silently while AI drafts
        openBlueprintModal();
        const approveBtn = document.getElementById("btn-cmp-approve-generate") as HTMLButtonElement | null;
        if (bpTemplateReasonEl) {
          bpTemplateReasonEl.textContent = "Drafting AI strategic blueprint, audience, and best template pack...";
          bpTemplateReasonEl.hidden = false;
        }
        if (approveBtn) {
          approveBtn.disabled = true;
          approveBtn.textContent = "Drafting...";
        }
        try {
          await runCampaignStep(data.campaign.id, "blueprint", {
            outputLanguage,
            editorialTone,
            artDirection,
          });
          // Never re-open modal if the user already closed or approved it
          if (myDraftToken === activeBpDraftToken && bpModal && !bpModal.hidden) {
            openBlueprintModal();
          }
          showToast("Blueprint drafted! Review & approve to generate.");
        } catch (bpErr: any) {
          if (bpTemplateReasonEl) {
            bpTemplateReasonEl.textContent = bpErr?.message || "Could not draft blueprint automatically. Edit fields or click Draft Blueprint.";
            bpTemplateReasonEl.hidden = false;
          }
          showToast(bpErr?.message || "Blueprint draft failed. You can retry inside Blueprint.");
        } finally {
          if (approveBtn) {
            approveBtn.disabled = false;
            approveBtn.textContent = "Approve & Generate";
          }
        }
      } else {
        closeModal(bpModal);
        runStepsSequence(data.campaign.id, ["blueprint", "slides"]);
      }
    } catch (err: any) {
      showToast(err?.message || "Error creating campaign");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  renderView();

  // If user reloaded while a generation was running, restore progress & auto-sync when DB updates
  const initialGenState = readPersistedGenState();
  if (initialGenState && initialGenState.isRunning && campaigns.some((c) => c.id === initialGenState.campaignId)) {
    if (!selectedId) {
      selectedId = initialGenState.campaignId;
      renderView();
    } else {
      renderGenProgressUI(initialGenState);
    }
    startBackgroundSyncPoll(initialGenState.campaignId);
  }
}
