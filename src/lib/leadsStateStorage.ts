export const LEADS_STORAGE_KEYS = {
  view: "adaptif_leads_active_view",
  smartFilters: "adaptif_leads_smart_filters",
  hiddenPeopleCols: "adaptif_leads_hidden_cols_v1",
  hiddenCompanyCols: "adaptif_companies_hidden_cols_v1",
  perPagePeople: "adaptif_leads_per_page",
  perPageCompanies: "adaptif_companies_per_page",
  sessionSearch: "adaptif_leads_session_search",
  sessionPages: "adaptif_leads_session_pages",
  sessionDrawerLead: "adaptif_leads_session_drawer",
} as const;

export interface SmartFilterState {
  list: string;
  reach: string;
  size: string;
}

export interface SessionPageState {
  people: number;
  companies: number;
}

/** Loads the saved Leads workspace tab ("people" | "companies"). */
export function loadActiveView(): "people" | "companies" {
  try {
    const val = localStorage.getItem(LEADS_STORAGE_KEYS.view);
    if (val === "companies") return "companies";
  } catch {}
  return "people";
}

/** Saves the active Leads workspace tab. */
export function saveActiveView(view: string): void {
  try {
    localStorage.setItem(LEADS_STORAGE_KEYS.view, view === "companies" ? "companies" : "people");
  } catch {}
}

/** Loads the saved smart filter bar selections. */
export function loadSmartFilters(): SmartFilterState {
  const fallback: SmartFilterState = { list: "all", reach: "all", size: "all" };
  try {
    const raw = localStorage.getItem(LEADS_STORAGE_KEYS.smartFilters);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      list: String(parsed?.list || "all"),
      reach: String(parsed?.reach || "all"),
      size: String(parsed?.size || "all"),
    };
  } catch {
    return fallback;
  }
}

/** Persists smart filter bar selections to localStorage. */
export function saveSmartFilters(state: SmartFilterState): void {
  try {
    localStorage.setItem(LEADS_STORAGE_KEYS.smartFilters, JSON.stringify(state));
  } catch {}
}

/** Loads a Set of hidden column keys from localStorage. */
export function loadHiddenCols(storageKey: string): Set<string> {
  const set = new Set<string>();
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) parsed.forEach((v) => set.add(String(v)));
    }
  } catch {}
  return set;
}

/** Saves a Set of hidden column keys to localStorage. */
export function saveHiddenCols(storageKey: string, cols: Set<string>): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Array.from(cols)));
  } catch {}
}

/** Loads a custom per-page value from localStorage. */
export function loadPerPage(storageKey: string): string {
  try {
    return localStorage.getItem(storageKey) || "";
  } catch {
    return "";
  }
}

/** Saves or clears a custom per-page value in localStorage. */
export function savePerPage(storageKey: string, value: number | null): void {
  try {
    if (value && value > 0) localStorage.setItem(storageKey, String(value));
    else localStorage.removeItem(storageKey);
  } catch {}
}

/** Loads the search query from sessionStorage. */
export function loadSessionSearch(): string {
  try {
    return sessionStorage.getItem(LEADS_STORAGE_KEYS.sessionSearch) || "";
  } catch {
    return "";
  }
}

/** Saves the search query to sessionStorage. */
export function saveSessionSearch(query: string): void {
  try {
    if (query) sessionStorage.setItem(LEADS_STORAGE_KEYS.sessionSearch, query);
    else sessionStorage.removeItem(LEADS_STORAGE_KEYS.sessionSearch);
  } catch {}
}

/** Loads the last visited people/companies page numbers from sessionStorage. */
export function loadSessionPages(): SessionPageState {
  try {
    const raw = sessionStorage.getItem(LEADS_STORAGE_KEYS.sessionPages);
    if (!raw) return { people: 1, companies: 1 };
    const parsed = JSON.parse(raw);
    return {
      people: Math.max(1, Number(parsed?.people || 1) || 1),
      companies: Math.max(1, Number(parsed?.companies || 1) || 1),
    };
  } catch {
    return { people: 1, companies: 1 };
  }
}

/** Saves the current people/companies page numbers to sessionStorage. */
export function saveSessionPages(pages: Partial<SessionPageState>): void {
  try {
    const current = loadSessionPages();
    const next: SessionPageState = {
      people: Math.max(1, Number(pages.people ?? current.people) || 1),
      companies: Math.max(1, Number(pages.companies ?? current.companies) || 1),
    };
    sessionStorage.setItem(LEADS_STORAGE_KEYS.sessionPages, JSON.stringify(next));
  } catch {}
}

/** Loads the open lead drawer ID from sessionStorage. */
export function loadSessionDrawerLead(): string {
  try {
    return sessionStorage.getItem(LEADS_STORAGE_KEYS.sessionDrawerLead) || "";
  } catch {
    return "";
  }
}

/** Saves or clears the open lead drawer ID in sessionStorage. */
export function saveSessionDrawerLead(leadId: string | null): void {
  try {
    if (leadId) sessionStorage.setItem(LEADS_STORAGE_KEYS.sessionDrawerLead, leadId);
    else sessionStorage.removeItem(LEADS_STORAGE_KEYS.sessionDrawerLead);
  } catch {}
}
