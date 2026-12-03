export type ToolboxCategory = "web" | "config" | "apps";

export type ToolboxStatus = "live" | "beta" | "coming_soon";

export type ToolboxIcon =
  | "globe"
  | "sliders"
  | "kanban"
  | "sparkles"
  | "layers"
  | "terminal";

export interface ToolboxItem {
  id: string;
  name: string;
  description: string;
  href: string;
  routeLabel: string;
  category: ToolboxCategory;
  categoryLabel: string;
  status: ToolboxStatus;
  statusLabel: string;
  icon: ToolboxIcon;
  external?: boolean;
  tags: string[];
}

export const TOOLBOX_CATEGORIES: { id: "all" | ToolboxCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "web", label: "Public Web" },
  { id: "config", label: "Preferences" },
  { id: "apps", label: "Apps & Ops" },
];

/**
 * Central registry of Adaptif projects and tools.
 * Add a new object to this array to surface a new tool in the Toolbox.
 */
export const TOOLBOX_ITEMS: ToolboxItem[] = [
  {
    id: "adaptif-website",
    name: "Adaptif Website",
    description:
      "Adaptif's public-facing website: services, portfolio, blog, academy, and conversion flows.",
    href: "/",
    routeLabel: "/",
    category: "web",
    categoryLabel: "Public Web",
    status: "live",
    statusLabel: "Live",
    icon: "globe",
    tags: ["Astro", "Public", "CMS"],
  },
  {
    id: "adaptif-studio",
    name: "Adaptif Studio Preferences",
    description:
      "Central preferences hub to manage SEO, portfolio, blog, academy, CRM, and form builders.",
    href: "/studio-adaptif-9x4k",
    routeLabel: "/studio-adaptif-9x4k",
    category: "config",
    categoryLabel: "Preferences",
    status: "live",
    statusLabel: "Live",
    icon: "sliders",
    tags: ["Admin", "SEO", "Settings"],
  },
  {
    id: "adaptif-task-manager",
    name: "Adaptif Task Manager",
    description:
      "Internal operations app for managing tasks, brands, clients, operational views, and team chat.",
    href: "/app",
    routeLabel: "/app",
    category: "apps",
    categoryLabel: "Apps & Ops",
    status: "live",
    statusLabel: "Live",
    icon: "kanban",
    tags: ["Operations", "Clients", "Team"],
  },
  {
    id: "adaptif-leads",
    name: "Adaptif Leads",
    description:
      "Proprietary B2B prospecting hub with web scraping, CSV imports, free email discovery, and Adaptif Fit scoring.",
    href: "/leads",
    routeLabel: "/leads",
    category: "apps",
    categoryLabel: "Apps & Ops",
    status: "beta",
    statusLabel: "Beta",
    icon: "sparkles",
    tags: ["Prospecting", "Scraping", "Fit Score"],
  },
];
