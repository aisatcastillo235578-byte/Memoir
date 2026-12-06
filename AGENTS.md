# Project navigation

Use the existing `graphify-out/graph.json` for architecture and relationship questions before reading many source files. Start with a 600-token query for small questions. Anchor queries with `--seed` and use `--context` when a known edge type narrows the result; if output is truncated, narrow the seed/context before increasing the budget. Raise it only when relevant evidence is still cut. Verify relevant source lines before making changes.

On Windows, Smart App Control blocks `graphify.exe`; do not try that launcher. Use the installed Python interpreter and only verified CLI options:

```powershell
$graphPython = (Get-Content -LiteralPath 'graphify-out\.graphify_python' -Raw).Trim()
& $graphPython -m graphify query "<question>" --seed "src/App.jsx" --context imports --budget 600
```

The query command has no `--depth` option; its traversal depth is built in. Keep queries focused, and do not load `graphify-out/graph.json` or `graphify-out/extraction.json` in full. Read CSS directly for styling changes and use `rg`/file inspection for simple symbol lookups; the graph does not parse CSS or binary GLB models.

After a relevant batch of code changes, run one local AST refresh with `& $graphPython -m graphify update .` (the installed CLI performs this without an LLM). Do not refresh once per file, run semantic extraction for code-only changes, or install Graphify hooks/watchers that could overlap refreshes. If semantic extraction is explicitly needed for changed documentation, do it once for the completed batch. If the interpreter path is unavailable on another machine, resolve that machine's Graphify installation. Graph edges describe static evidence, not proof of runtime behavior.

For `graphify-out/cost.json`, store unavailable token counts as `null`, never `0`. The query `--budget` is an output cap, not an actual Codex-usage measurement; do not claim total savings without measured usage. Record one entry per confirmed refresh batch. Do not merge historical entries as duplicates unless their identity is verified; otherwise note the ambiguity and preserve the records.

Entry points: `src/main.jsx` (bootstrap), `src/App.jsx` (application state), `src/three/experience.js` (3D scenes and camera), `src/data/chapters.js` (chapter content), `src/pages/HomePage.jsx` (folder archive), `src/components/archive/FolderNavigation.jsx` (shared paper/page composition), `src/navigation/folder-navigation.js` (transition queue), `src/styles/` (styles), and `tests/e2e/smoke.test.mjs` (smoke checks).

Keep the MEMOIR branding and the welcome wording “Welcome to My College Journey.” Preserve stylesheet import order in `src/App.jsx`; the existing feature styles load through the archive/page components. Model URLs are centralized in `src/config/assets.js`; the files live in `public/assets/models/`. Keep hash routes and local-storage keys stable during refactors. See README.md for architecture, test commands, and the retained legacy migration script. Do not delete legacy/unused files without the user's approval.
