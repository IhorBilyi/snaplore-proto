# Snaplore · clickable prototype

A clickable prototype of the whole Snaplore flow, from the first click on the extension to reviewing the finished video. It fakes a browser window; nothing is recorded and there is no backend.

**Flow:** click the Snaplore icon in the toolbar → popup (screen, camera, mic) → Start recording or ⌥ ⇧ S → Chrome's share picker → 3‑2‑1 countdown → recording bar (pause, mark chapter with S, stop; hover for Chapters, E) → chapters window (rename, reorder, trim, split, delete, re-record, undo) → stop → saving page → recording page (video, article, guide; chapters and comments panel; share) → library (grid, list, folders, menus, selection, trash).

**Review panel** (bottom right, or press `` ` ``): jump straight to any state and simulate edge cases (camera blocked, no microphone, microphone lost, offline upload, viewer mode, empty or loading library, fast clock).

Source of truth: Figma file “[Snaplore] Redesign”, page “Extension — Final”.

```bash
npm install
npm run dev
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.
