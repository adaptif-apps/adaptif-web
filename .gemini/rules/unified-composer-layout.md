# Unified Composer Card Layout

- **No redundant divider above full-width composers:** When a full-width input or rich-text composer card sits at the bottom of a feed, timeline, or list, the card container itself provides clear visual separation. Never add a `border-top` hairline divider above it.
- **Embed compact send action inside the composer card:** Place the primary submit control (e.g., the circular paper-plane icon button in Activity History) inside the bottom row within the same card container rather than stacking extra controls outside below it. Do not re-add unnecessary type selector dropdowns when a single clean note composer suffices.
- **Full-card click-to-focus:** Make the entire card container (including empty space in the bottom action row outside buttons/links) use `cursor: text` and focus the text editor on click.
- **Rich-text and keyboard submit:** Note and message composers should support `AdaptifRichText` (`data-richtext`) and `Cmd/Ctrl + Enter` submission when non-empty.
