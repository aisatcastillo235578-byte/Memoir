# Project navigation

Use the existing `graphify-out/graph.json` for architecture and relationship questions before reading many source files. Start with a budgeted query; verify relevant source lines before making changes. Use `rg` directly for simple symbol lookups. Do not load the entire graph JSON into chat.

PowerShell (uses the installed interpreter because the graphify launcher may be blocked):

```powershell
$graphPython = Get-Content -LiteralPath graphify-out/.graphify_python
& $graphPython -m graphify query "<question>" --budget 1200
& $graphPython -m graphify explain "createExperience"
& $graphPython -m graphify update .
```

Refresh the graph after source changes; follow any semantic-update notice for changed documents. If the interpreter path is unavailable on another machine, resolve that machine's graphify installation. Graph edges describe static evidence, not proof of runtime behavior.

Entry points: `src/main.jsx` (bootstrap), `src/App.jsx` (application state), `src/three/experience.js` (3D scenes and camera), `src/data/chapters.js` (chapter content), `src/pages/HomePage.jsx` (folder archive), `src/components/archive/FolderNavigation.jsx` (shared paper/page composition), `src/navigation/folder-navigation.js` (transition queue), `src/styles/` (styles), and `tests/e2e/smoke.test.mjs` (smoke checks). The graph does not parse CSS or binary GLB model contents. Read those directly when needed.

Keep the MEMOIR branding and the welcome wording “Welcome to My College Journey.” Preserve stylesheet import order in `src/App.jsx`; the existing feature styles load through the archive/page components. Model URLs are centralized in `src/config/assets.js`; the files live in `public/assets/models/`. Keep hash routes and local-storage keys stable during refactors. See README.md for architecture, test commands, and the retained legacy migration script. Do not delete legacy/unused files without the user's approval.
