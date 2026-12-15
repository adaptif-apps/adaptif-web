# Segmented Toggles & Pill Switcher Animation Rule

- Every segmented control or pill toggle bar in Adaptif (`.adaptif-segmented` and any equivalent multi-option tab/mode switcher) **must** animate transitions with a smooth sliding active indicator pill (`220ms cubic-bezier(0.22, 1, 0.36, 1)`) plus subtle tactile press feedback (`scale(0.97)`), rather than snapping the active background instantaneously.
- Always use the shared `.adaptif-segmented` + `initSegmentedToggles()` pattern ([segmentedToggle.ts](file:///Users/nestor/Desktop/Adaptif%20Website/src/lib/segmentedToggle.ts), auto-wired via `initStudioDropdowns`) when building new segmented toggles in this project so the sliding pill indicator works automatically without duplicating per-component animation code.
