# Snaplore prototype · handoff

Clickable prototype of Snaplore: the Chrome extension recording flow, the web app library, and the watch page (video + article), plus sharing.
Live: https://ihorbilyi.github.io/snaplore-proto/ · Repo: IhorBilyi/snaplore-proto (main)
Designer / owner: Ihor. Source of truth: Figma file `C3VenqQ1BEAmu9zBMB3WxU` ("[Snaplore] Redesign").

## Run and ship
- `npm ci` · `npm run dev` · `npm run build` (tsc + vite) · `npx vite preview`
- Push to `main` → `.github/workflows/deploy.yml` builds and force-pushes `dist` to `gh-pages`. Live ~1 min later.
- GitHub Pages caches pages for 10 min: ask for a hard refresh (⌘⇧R) when a change "isn't there".
- No backend, no tests. Check changes with Playwright screenshots (Chromium is preinstalled in cloud sessions).

## Stack
- Vite 8 + React 19 + TypeScript, Tailwind v4 (tokens in `@theme`, `src/index.css`), `motion/react`, `lucide-react`, Geist + Geist Mono.
- Icons: always use the `Ic` wrapper (`src/ui.tsx`), which keeps a 1.75 px stroke. Solid icons (play, pause, stop, bookmark, chapters) are custom SVGs in `ui.tsx`.
- Screenshots used as content are in `public/img`. Logo: `public/logo.svg`.

## Files
- `src/store.ts`: one global store (`useStore`, `set`, `go`, `reset`, `setSim`, `updateItem`).
  - `Route`: `finish` | `library` (`folder`, `view: trash|shared`) | `watch` (`id`, `format: video|article`).
  - `sim`: edge-case toggles (camera blocked, no mic, offline, viewer, signedOut, empty, loading, fast).
  - `gate`: null | signin | noaccess | off. These are the screens a recipient sees when the link is limited or turned off.
- `src/data.ts`: people, items, chapters and comments, plus `transcriptFor()`.
  - `r-export` is the fully specced demo item: 4 chapters, descriptions, a copy block on chapter 2, a transcript, "Before you start" and an article note.
  - `r-close` has 20 chapters. `r-billing` has no chapters. `a-billing` is an article-only item.
  - `Item.share` holds `{video, article}`, which the Share popover's format chips set.
- `src/App.tsx`: app shell and the Review panel (the "Review" pill at bottom right, toggled with the backtick key).
  - The Review panel jumps to any state. `watchAs()` opens the watch page as the owner, a recipient or a signed-out visitor.
- `src/browser.tsx`: fake Chrome window.
  - The browser chrome shows only on the host tab (the Acme billing page, where recording happens).
  - The Snaplore app (library, watch, finish) renders full screen without chrome. This is on purpose (Ihor, Nov 30).
- `src/ext.tsx`: extension popup, Chrome share picker, countdown, recording bar.
- `src/ChapterManager.tsx`: chapters window used while recording and from "Edit chapters and trim".
- `src/Library.tsx`: library grid and list, folders, filters, sort, selection bar, Move dialog, Trash, Finish screen, card ··· menus.
- `src/Watch.tsx`: watch page.
  - Video layout (R1): full-bleed player, title, transcript and comments in the left column. The right column is the 400 px "In this video" panel.
  - Article page (A01).
  - Access gate screens.
- `src/Share.tsx`: Share popover v2 (main view, Embed view, QR poster view).
- `src/ui.tsx`: shared building blocks (Btn, IconBtn, Toggle, Checkbox, Avatar, Menu, Dialog, toasts, Badge, `useOutside`, `useKey`, `fmt`).
  - `useOutside` swallows the click on a popover's own trigger, so a second click closes the popover instead of reopening it.

## Product rules (from Ihor; don't break)
- [ ] Formats (Ihor, Dec 2): **Video**, **Guide**, **Article**, possibly **Slides**. The switch is a four-part segmented control in the header left (Figma F02 `812:52033`); a header dropdown (F06 `812:53169`) is the adaptive fallback. Guide and Slides are placeholders in the prototype. No "Guide me".
- [ ] Recordings are split into **chapters**. Never call them "steps" or "paragraphs". Chapters exist only if the user marks them, so always design the no-chapters case. No auto chapter naming.
- [ ] Recording controls: timer, pause, mark chapter, stop. No mic or camera toggles.
- [ ] Watch page: no tab row and no hide-panel button (full screen instead). Auto-continue is off by default. When it's on, Next chapter and Replay are hidden.
- [ ] When a chapter ends with Auto-continue off, the player pauses and shows the "Chapter N done" card.
- [ ] Comments live under the video, separate from chapters. No likes or reactions.
- [ ] Coral (`rec` / `rec-bright`) is for record, selection, focus and the current item. Copy actions use blue `accent`. Focus colour is coral, never blue.
- [ ] Greys are only the faint warm neutrals in `index.css`. Don't add tinted or orange greys.
- [ ] Geist only. Icons: Lucide at 1.75 stroke. Solid icons only for recording controls.
- [ ] No tablet or mobile layouts for now.
- [ ] **Implement what's designed.** Don't restyle or invent UI. When Ihor asks for a behaviour change, change only the behaviour.
- [ ] Ihor prefers short replies and terse checklists.

## Figma map (page 44:2 "Extension — Final" unless noted)
- R1 watch states: section `576:20839`. Rows are Chapter descriptions, Progress, Player P01–P07, Chapter list CH1–CH13, Transcript TR1–TR10, Comments C01–C08, Page G01–G07, Share G08–G11, Article A01–A04 and AR1–AR8.
- Share states v2 (F3 chips): section `660:32528` (SH01–SH18).
- Recipient views: section `665:30225` (RV01–RV14: what the link recipient sees, access screens, embeds).
- Library: grid L01 / list L02 and recordings management `195:2209`. List view components `285:834`.
- Recording bar and extension: see the "Recording bar · states" section. DS page `109:2` holds variables, components and Share DS `617:1212`.
- Old explorations live on the Trash page `83:126`. Ignore them.

## What's built (Nov 30)
- [x] Extension: popup, picker, countdown, recording bar, chapters window, re-record, mic-lost sim
- [x] Library: grid and list, folders (selectable, equal height), filters, sort, multi-select bar, drag to folder, Move dialog, Trash, empty and loading states
- [x] Watch R1:
  - [x] player with chapter-segmented scrubber and marker hover thumbnail
  - [x] captions toggle, speed, full screen
  - [x] "In this video" panel: Auto-continue, "Read the article" card, expanded current chapter (description, copy block, Next chapter / Replay)
  - [x] completed check badges, 20-chapter search, no-chapters empty state
  - [x] P01 end-of-chapter card, finished card (V07)
  - [x] transcript (current chapter, full view, translate menu, copy)
  - [x] comments (timestamp chips, Reply, own-comment ··· menu, signed-out prompt)
- [x] Article A01: On this page, Before you start, numbered chapters, copy block, Play clip (jumps into the video), "Watch the video" card, comments
- [x] Share v2:
  - [x] main view: Video guide / Article checkbox chips, link card with access menu (anyone / Acme only / invited + invite field)
  - [x] Copy link states: creating, copied, error with Try again, disabled when nothing is picked
  - [x] Embed view: preview varies by format, Copy code, Show chapters/contents, Fit to page width
  - [x] QR poster view: Print, Download PDF
  - [x] watermark line and Pro
- [x] Recipient views (Review panel group "Shared link · recipient"): both shared, video only, article only, signed out, sign in (Acme only), no access, link off

## Gaps and ideas to refine
- [ ] Player P03 loading, P04 failed and P05 processing states are not simulated (could be Review sims).
- [ ] Transcript TR6 generating, TR8 failed and TR7 no speech are not simulated. Translation only changes the label, not the text.
- [ ] Comments: C05 "load more" and C06 "not posted" (offline) are missing. Replies are local only.
- [ ] Page G01/G02 ··· menus and G03 draft, G05 no access and G06 not available exist only partly. Compare with the R1 Page row.
- [ ] Share: the SH17 poster dialog is folded into the QR view. The access setting doesn't drive the recipient gate yet (the Review jumps set it).
- [ ] Recipient embeds on a host page (RV, acme-help.com) are not built.
- [ ] Article page for items with no chapters is minimal. Article-only item `a-billing` uses fixed text.
- [ ] Pixel pass against Figma: spacing, type sizes, colours. Use the Figma MCP (`get_screenshot`, `get_design_context`) on the node ids above.
- [ ] `Library.tsx` (~600 lines) and `Watch.tsx` (~700 lines) are large. Split them if you touch them a lot.

## Gotchas
- Tailwind v4: when both `relative` and `absolute` are on one element, `relative` wins. `MoreBtn` checks for `absolute` in its className.
- Popovers use `useOutside` (mousedown outside closes them). Put a menu inside a `relative` wrapper next to its trigger button.
- Playback runs on `useInterval` at 100 ms. Chapter-end detection lives in the `Watch` interval.
- Commit trailers used so far: `Co-Authored-By` plus a session link.

## Design system alignment (Dec 3)
- [ ] Tokens in `src/index.css` mirror Figma variables one to one. `@theme static` keeps every token in the CSS, so `var(--color-…)` works even when no utility uses it.
- [ ] Disabled states use solid tokens, never opacity: `toggle-on-disabled`, `toggle-off-disabled`, `inv-control-disabled`, `on-inverse-disabled`, `rec-disabled-on-inverse`, `on-rec-disabled`.
- [ ] Buttons: the six Figma variants (primary, accent, neutral, secondary, ghost, danger). Danger (`danger-solid`, #E11D2E) is for irreversible actions such as Delete forever. Disabled filled buttons are `bg-muted` + `text-disabled`.
- [ ] Menu rows are 40 px, semibold 14, 18 px icons, 6 px menu padding (Figma Menu item). Tooltips are 31 px tall and share the menu shadow.
- [ ] Dialog titles are Heading (18 semibold), body 14 secondary (Figma Dialog in "Screen blocks").
