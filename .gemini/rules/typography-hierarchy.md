# Typography Hierarchy: Section Headings vs. Field Labels

- **Never style section headings and field labels identically:** A section heading (e.g., `Contact & Company`, `CRM Sync`, `Detected Signals & Keywords`) and the individual field labels inside it (e.g., `Email`, `Phone`, `Location`) belong to different hierarchy levels and must not share the same size, weight, and color.
- **Clear visual distinction:**
  - **Section headings:** Higher contrast and weight (e.g., `0.78rem`, `font-weight: 700`, `#e2e8f0`).
  - **Field labels:** Smaller and softer (`0.67rem`, `font-weight: 600`, muted slate `rgba(148, 163, 184, 0.65)`), while field values remain crisp and readable (`#f8fafc` / `var(--color-text-primary)`).
- **Column titles:** Top-level column titles (`Technical Sheet`, `Outreach Composer`, `Activity History`) use the brand cyan accent (`var(--color-brand-cyan)`).
