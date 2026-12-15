# No Unnecessary Bento Card Wrappers ("Desbentizar")

- **Avoid nested card boxes around inputs and controls:** Do not wrap individual textareas, search fields, filter bars, note composers, or empty states inside extra bordered/padded Bento-style cards (`border`, `border-radius`, `background` containers) when the column or panel already provides the surface.
- **Let controls sit directly on the panel surface:** Place form inputs, dropdowns, and action buttons directly on the column background, using clean vertical spacing and subtle hairline dividers (`border-top` / `border-bottom`) instead of enclosing every widget in its own box.
- **Audit related views:** When adding or refactoring drawers, sidebars, or forms, keep layout hierarchy flat and breathable rather than stacking mini-cards inside cards.
