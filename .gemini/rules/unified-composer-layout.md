# Unified Composer Card Layout

- **No redundant divider above full-width composers:** When a full-width input or rich-text composer card sits at the bottom of a feed, timeline, or list, the card container itself provides clear visual separation. Never add a `border-top` hairline divider above it.
- **Embed compact actions inside the composer card:** Place the composer's type selector dropdown and primary submit button inside a compact bottom action bar within the same card container rather than stacking them outside below the input.
- **Enable rich-text and keyboard submit on note/message boxes:** Note and message composers should support `AdaptifRichText` (`data-richtext`) and `Cmd/Ctrl + Enter` submission when non-empty.
