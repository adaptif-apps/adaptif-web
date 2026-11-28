# Truncated Text Hover Rule

- Whenever any text element in the UI is visually truncated (`text-overflow: ellipsis`, `white-space: nowrap; overflow: hidden`, or `-webkit-line-clamp`), hovering or focusing that element **must** reveal its full untruncated content.
- Use the global custom styled tooltip (`.app-truncate-tooltip` via `uiEffectsClient.ts`, or `data-truncate-tip` when the full string differs from `textContent`) rather than relying solely on unstyled native `title` attributes.
- Only display the tooltip when the text actually overflows its container (`scrollWidth > clientWidth` or `scrollHeight > clientHeight`), with smooth open/close microanimations (`150ms cubic-bezier(0.22, 1, 0.36, 1)`).
