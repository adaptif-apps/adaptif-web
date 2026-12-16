# Flex Column Wrapper & Scoped Specificity Rule

- **Never Inherit Row `flex-basis` in Column Containers:** When reusing a horizontal flex wrapper (such as `.leads-search-wrap` with `flex: 1 1 240px`) inside a `flex-direction: column` parent, ALWAYS explicitly set `flex: 0 0 auto; width: 100%;` (and an explicit height if needed) on the column variant. Otherwise `flex-basis` expands vertically and offsets `position: absolute; top: 50%` child icons.
- **Beat Astro Scoped Specificity from `global.css`:** Any override in `src/styles/global.css` targeting an element styled inside an Astro `<style>` block (which carries `[data-astro-cid-*]`, specificity `(0, 2, 0)` and loads later) MUST use at least `(0, 3, 0)` specificity (e.g., `.parent .child.modifier`).
