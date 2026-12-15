# No Double / Adjacent Hairline Dividers

- **Never place two dividers back-to-back:** Adjacent sections, blocks, or headers must never both render touching borders (`border-bottom` on the upper element plus `border-top` on the lower element).
- **No divider adjacent to a bordered card:** When a card or bordered container already sits directly above or below a button bar or section (e.g., an email preview card above `Send Email` / `Copy Message`), the card's own border is already sufficient visual separation; never add an extra hairline divider right next to it.
- **Single-divider rule:** Always use a single divider to separate two unbordered groups (prefer `border-top` on the new section so its heading sits visually below the line and directly above its own content), and audit neighboring elements whenever adding or moving a border.
