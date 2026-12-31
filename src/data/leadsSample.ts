export type LeadEmailStatus = "verified" | "inferred" | "pending";
export type LeadSource = "Job Board Signal" | "Web Scrape" | "CSV Import";
export type LeadOutreachStatus = "new" | "contacted" | "called" | "replied" | "interested" | "bounced" | (string & {});

export interface LeadItem {
  id: string;
  name: string;
  role: string;
  company: string;
  domain: string;
  fitScore: number;
  fitBreakdown: {
    companyFit: number;
    painSignal: number;
    reachability: number;
  };
  reasons: string[];
  email: string;
  emailStatus: LeadEmailStatus;
  outreachStatus?: LeadOutreachStatus;
  lastContactedAt?: string | null;
  klaviyoSyncedAt?: string | null;
  clickupTaskId?: string | null;
  clickupTaskUrl?: string | null;
  clickupListId?: string | null;
  clickupListName?: string | null;
  clickupSyncedAt?: string | null;
  phone?: string;
  linkedinUrl: string;
  contactLinks?: {
    twitter?: string;
    instagram?: string;
    facebook?: string;
    blog?: string;
    contactForm?: string;
  };
  location: string;
  department: string;
  employees: number;
  keywords: string[];
  source: LeadSource;
  webSignalNote: string;
  lastScannedAt?: string | null;
  openedAt?: string | null;
  createdAt?: string | null;
}

export interface CompanyItem {
  id: string;
  primaryLeadId?: string;
  name: string;
  domain: string;
  industry: string;
  fitScore: number;
  reasons: string[];
  adPixels?: string[];
  techStack?: string[];
  uxGaps?: string[];
  location: string;
  employees: number;
  decisionMakersCount: number;
  source: LeadSource;
}

export const SAMPLE_LEADS: LeadItem[] = [
  {
    id: "lead-1",
    name: "Elena Vance",
    role: "VP of Marketing",
    company: "Northstar Cloud",
    domain: "northstarcloud.io",
    fitScore: 94,
    fitBreakdown: { companyFit: 96, painSignal: 95, reachability: 91 },
    reasons: ["Hiring Brand Designer", "Series A"],
    email: "elena.vance@northstarcloud.io",
    emailStatus: "verified",
    phone: "+1 (512) 555-0148",
    linkedinUrl: "https://www.linkedin.com/search/results/people/?keywords=Elena%20Vance%20Northstar%20Cloud",
    location: "Austin, TX",
    department: "Marketing",
    employees: 42,
    keywords: ["B2B SaaS", "Cloud Infra"],
    source: "Job Board Signal",
    webSignalNote:
      "Open role for Senior Brand Designer ($135k/yr) posted 4 days ago; homepage hero lacks clear product visual.",
  },
  {
    id: "lead-2",
    name: "Marcus Thorne",
    role: "Founder & CEO",
    company: "Kinetix Pay",
    domain: "kinetixpay.com",
    fitScore: 89,
    fitBreakdown: { companyFit: 90, painSignal: 88, reachability: 89 },
    reasons: ["Outdated Landing UX", "Growing Team"],
    email: "marcus@kinetixpay.com",
    emailStatus: "verified",
    phone: "+1 (212) 555-0192",
    linkedinUrl: "https://www.linkedin.com/search/results/people/?keywords=Marcus%20Thorne%20Kinetix%20Pay",
    location: "New York, NY",
    department: "C-Suite",
    employees: 28,
    keywords: ["Fintech", "Payments"],
    source: "Web Scrape",
    webSignalNote:
      "Built on legacy template with slow LCP (4.2s) and no dedicated pricing comparison page.",
  },
  {
    id: "lead-3",
    name: "Sophia Lin",
    role: "Head of Growth",
    company: "Verve Botanics",
    domain: "vervebotanics.co",
    fitScore: 86,
    fitBreakdown: { companyFit: 85, painSignal: 90, reachability: 83 },
    reasons: ["Scaling Paid Ads", "Shopify Plus"],
    email: "sophia@vervebotanics.co",
    emailStatus: "inferred",
    linkedinUrl: "https://www.linkedin.com/search/results/people/?keywords=Sophia%20Lin%20Verve%20Botanics",
    location: "Los Angeles, CA",
    department: "Growth",
    employees: 19,
    keywords: ["DTC", "Wellness"],
    source: "Web Scrape",
    webSignalNote:
      "Running 18 active Meta ads pointing to generic collection pages instead of conversion landing pages.",
  },
  {
    id: "lead-4",
    name: "David Mercer",
    role: "Co-Founder",
    company: "RelayOps AI",
    domain: "relayops.ai",
    fitScore: 81,
    fitBreakdown: { companyFit: 84, painSignal: 79, reachability: 80 },
    reasons: ["Product Hunt Launch", "Seed Funded"],
    email: "david@relayops.ai",
    emailStatus: "verified",
    phone: "+1 (415) 555-0174",
    linkedinUrl: "https://www.linkedin.com/search/results/people/?keywords=David%20Mercer%20RelayOps%20AI",
    location: "San Francisco, CA",
    department: "C-Suite",
    employees: 14,
    keywords: ["AI Agents", "DevTools"],
    source: "CSV Import",
    webSignalNote:
      "Recently launched v2 on Product Hunt; brand identity and docs site are visually inconsistent.",
  },
  {
    id: "lead-5",
    name: "Claire Dubois",
    role: "Creative Director",
    company: "Atelier Forma",
    domain: "atelierforma.design",
    fitScore: 73,
    fitBreakdown: { companyFit: 75, painSignal: 72, reachability: 72 },
    reasons: ["Hiring Webflow Dev"],
    email: "claire@atelierforma.design",
    emailStatus: "inferred",
    linkedinUrl: "https://www.linkedin.com/search/results/people/?keywords=Claire%20Dubois%20Atelier%20Forma",
    location: "Chicago, IL",
    department: "Design",
    employees: 35,
    keywords: ["Architecture", "Studio"],
    source: "Job Board Signal",
    webSignalNote:
      "Seeking contract Webflow/frontend support for client microsites; strong match for dedicated creative team.",
  },
  {
    id: "lead-6",
    name: "Liam O'Connor",
    role: "Director of Demand Gen",
    company: "PulseMetric",
    domain: "pulsemetric.io",
    fitScore: 68,
    fitBreakdown: { companyFit: 72, painSignal: 64, reachability: 68 },
    reasons: ["High Ad Spend"],
    email: "liam.oconnor@pulsemetric.io",
    emailStatus: "pending",
    linkedinUrl: "https://www.linkedin.com/search/results/people/?keywords=Liam%20OConnor%20PulseMetric",
    location: "Boston, MA",
    department: "Marketing",
    employees: 64,
    keywords: ["Analytics", "B2B SaaS"],
    source: "CSV Import",
    webSignalNote:
      "Consistent LinkedIn & search ad presence; email pattern queued for MX verification.",
  },
];

export const SAMPLE_COMPANIES: CompanyItem[] = [
  {
    id: "co-1",
    name: "Northstar Cloud",
    domain: "northstarcloud.io",
    industry: "B2B SaaS · Cloud Infra",
    fitScore: 94,
    reasons: ["Hiring Brand Designer", "Series A"],
    location: "Austin, TX",
    employees: 42,
    decisionMakersCount: 3,
    source: "Job Board Signal",
  },
  {
    id: "co-2",
    name: "Kinetix Pay",
    domain: "kinetixpay.com",
    industry: "Fintech · Payments",
    fitScore: 89,
    reasons: ["Outdated Landing UX", "Growing Team"],
    location: "New York, NY",
    employees: 28,
    decisionMakersCount: 2,
    source: "Web Scrape",
  },
  {
    id: "co-3",
    name: "Verve Botanics",
    domain: "vervebotanics.co",
    industry: "DTC · Wellness",
    fitScore: 86,
    reasons: ["Scaling Paid Ads", "Shopify Plus"],
    location: "Los Angeles, CA",
    employees: 19,
    decisionMakersCount: 2,
    source: "Web Scrape",
  },
  {
    id: "co-4",
    name: "RelayOps AI",
    domain: "relayops.ai",
    industry: "AI Agents · DevTools",
    fitScore: 81,
    reasons: ["Product Hunt Launch", "Seed Funded"],
    location: "San Francisco, CA",
    employees: 14,
    decisionMakersCount: 2,
    source: "CSV Import",
  },
];

export const EMAIL_STATS_PREVIEW = [
  { label: "Emails Sent", value: "0", delta: "0", note: "This month" },
  { label: "Delivered", value: "0", delta: "0%", note: "Delivery rate" },
  { label: "Opened", value: "0", delta: "—", note: "Open rate" },
  { label: "Replied", value: "0", delta: "0%", note: "Reply rate" },
  { label: "Interested", value: "0", delta: "0%", note: "Positive intent" },
  { label: "Bounced", value: "0%", delta: "0%", note: "Bounce rate" },
];
