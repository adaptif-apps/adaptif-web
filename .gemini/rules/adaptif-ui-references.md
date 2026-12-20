# Adaptif App — External UI & Animation References Rule (Zero-React)

When designing new UI components, microinteractions, or visual polish in Adaptif App, you may inspect external UI libraries and component showcases—such as **React Bits** (`reactbits.dev`), **shadcn/ui** (`ui.shadcn.com`), **Magic UI**, or **Aceternity UI**—to study interaction physics, ergonomics, and visual craft.

## Mandatory Translation Rules

1. **Reference Only — Never Install React or Heavy Runtimes:**
   - Do **not** install `react`, `react-dom`, `@astrojs/react`, `framer-motion`, or Tailwind component plugins into Adaptif App.
   - Always **translate** the selected effect or pattern into **native CSS + TypeScript/JS** (CSS transitions/keyframes, CSS custom properties, Web Animations API).

2. **Brand & Performance Alignment:**
   - Adapt every ported effect to Adaptif's design tokens (`#48C8FF` cyan accent, dark glassmorphism, crisp SVG icons, `150–220ms cubic-bezier(0.22, 1, 0.36, 1)`).
   - Keep effects subtle, purposeful, and GPU-composited (`transform`, `opacity`, `filter`, CSS variables) so they never distract from productivity.

3. **SWR & 0ms Instant-Feel Compatibility:**
   - Use event delegation (`document.addEventListener`) and lightweight `init` hooks in `AppLayout.astro` so every effect works seamlessly across SWR `innerHTML` swaps and dynamic drawers/modals with **0ms** hydration cost.
