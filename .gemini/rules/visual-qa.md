# Visual QA Gate Before Commit & Deployment

Before running `git commit`, `git push`, or deploying to Vercel (`npx vercel --prod`) for any **frontend, UI, or styling change** on a web app or website (skip for backend-only, API, config, rules, or docs changes):

1. **Preview Locally First:**
   - Start or reuse the local dev/preview server (`npm run dev` or `npm run preview`) so changes are verified before touching production.
2. **Capture & Inspect Screenshot with Playwright:**
   - Use headless **Playwright** (`.jpg` saved under the conversation's `scratch/` folder) rather than the `browser` subagent to open the affected route, interact with the changed UI (scroll, hover, click, or open modals/panels as needed), and capture a `.jpg` screenshot.
   - Inspect the screenshot visually with `read_file` to verify layout, alignment, spacing, contrast, clipping, glows/shadows, z-index/overlays, and responsiveness.
3. **Iterate Until Visually Clean:**
   - If any visual defect is found, fix it in code, take a new Playwright `.jpg` screenshot, and inspect it again. Repeat until the UI looks right.
4. **Commit & Deploy Only After Visual Sign-Off:**
   - Only after the visual inspection passes (and the user explicitly triggers `#deploy`), run `npm run build`, `git commit`, `git push origin main`, and `npx vercel --prod`.
