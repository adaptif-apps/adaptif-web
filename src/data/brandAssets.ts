export interface BrandAssetItem {
  title: string;
  desc: string;
  file: string;
  url: string;
  format: "SVG" | "PNG" | "JPG";
  surface: "dark" | "light" | "cyan" | "cover";
  group: "logo" | "mark" | "og";
}

export const OFFICIAL_BRAND_ASSETS: BrandAssetItem[] = [
  {
    title: "Logo full (Dark)",
    desc: "Primary wordmark on dark brand navy.",
    file: "logo-full-dark.svg",
    url: "/brand/logo-full-dark.svg",
    format: "SVG",
    surface: "dark",
    group: "logo",
  },
  {
    title: "Logo full (Light)",
    desc: "Primary wordmark on warm cream light.",
    file: "logo-full-light.svg",
    url: "/brand/logo-full-light.svg",
    format: "SVG",
    surface: "light",
    group: "logo",
  },
  {
    title: "Logo + Domain (Dark)",
    desc: "Full lockup with www.adaptif-lab.com.",
    file: "logo-domain-dark.svg",
    url: "/brand/logo-domain-dark.svg",
    format: "SVG",
    surface: "dark",
    group: "logo",
  },
  {
    title: "Logo + Domain (Light)",
    desc: "Full lockup with www.adaptif-lab.com.",
    file: "logo-domain-light.svg",
    url: "/brand/logo-domain-light.svg",
    format: "SVG",
    surface: "light",
    group: "logo",
  },
  {
    title: "Responsive Mark (Dark)",
    desc: "Gradient monogram on dark surfaces.",
    file: "logo-responsive-dark.svg",
    url: "/brand/logo-responsive-dark.svg",
    format: "SVG",
    surface: "dark",
    group: "mark",
  },
  {
    title: "Responsive Mark (Light)",
    desc: "Gradient monogram on light surfaces.",
    file: "logo-responsive-light.svg",
    url: "/brand/logo-responsive-light.svg",
    format: "SVG",
    surface: "light",
    group: "mark",
  },
  {
    title: "Social Media Profile",
    desc: "Square avatar for social channels.",
    file: "social-profile.png",
    url: "/brand/social-profile.png",
    format: "PNG",
    surface: "cyan",
    group: "mark",
  },
  {
    title: "Favicon Mark",
    desc: "Rounded cyan app icon (512x512).",
    file: "favicon-mark.png",
    url: "/brand/favicon-mark.png",
    format: "PNG",
    surface: "cover",
    group: "mark",
  },
  {
    title: "Open Graph Banner",
    desc: "Social share preview card (1200x630).",
    file: "open-graph.jpg",
    url: "/brand/open-graph.jpg",
    format: "JPG",
    surface: "cover",
    group: "og",
  },
];
