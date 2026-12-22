# Snaplore · clickable prototype

A clickable design prototype of the Snaplore redesign: recording with the extension, Home, Library, spaces, Video, Guide and Document pages, sharing, plans. It fakes a browser window; nothing is recorded and there is no backend.

- Live: https://ihorbilyi.github.io/snaplore-proto/
- **Implementing the real app from this? Start with [HANDOFF.md](HANDOFF.md).**
- Known issues and missing states: [docs/qa-findings-dec22.md](docs/qa-findings-dec22.md) (Dec 22), [docs/qa-findings.md](docs/qa-findings.md) (Dec 15)
- Figma: “[Snaplore] Redesign” (link and node map in HANDOFF.md)

**Review panel** (bottom right, or press `` ` ``): switch plan, jump to key states, simulate edge cases.

```bash
npm ci
npm run dev
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`.
