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
- `src/nav.tsx`: rail, Ask field and the Library panel. The panel follows Figma P11 (Dec 4, to be refined later): views (All videos, Recent, Favourites, Watch later), Pinned and Folders (Needs attention removed for now, Dec 4). The lists behind them are static in `data.ts` (`favourites`, `watchLater`, `pinned`).
- `src/Library.tsx`: library grid and list, folders, filters, sort, selection bar, Move dialog, Trash, Finish screen, card ··· menus.
- `src/Watch.tsx`: watch page.
  - Video layout (R1): full-bleed player, title, transcript and comments in the left column. The right column is the 400 px "In this video" panel.
  - Article page (A01).
  - Access gate screens.
- `src/ask.tsx`: Ask Snaplore (Figma "Ask Snaplore · final" 1009:88231). `AskBox` = top bar field + dropdown (typing results, answer, clip answer, no answer; video pages scope it to This video; the answer stays in the dropdown, no Ask tab in the side panel). `AnswerPins` = answer moments on the scrubber. `AskPage` = rail Ask page (route `ask`, `q`, `n`) with source picker and threads. Answers are canned for the demo questions, transcript search otherwise. Review panel group "Ask Snaplore" jumps to each state via `store.askDemo`.
- `src/Share.tsx`: Share popover v2 (main view, Embed view, QR poster view).
- `src/ui.tsx`: shared building blocks (Btn, IconBtn, Toggle, Checkbox, Avatar, Menu, Dialog, toasts, Badge, `useOutside`, `useKey`, `fmt`).
  - `useOutside` swallows the click on a popover's own trigger, so a second click closes the popover instead of reopening it.

## Demo path (Dec 9): record → video → chapters → guide → move → find
- Every recording opens the **Video page** for its owner (`vp` in `Watch.tsx`). Recipients keep the shared-link page; `?classic` shows the old watch page.
- **Make a guide** (`store.makeGuide`) keeps the video and creates a new Guide item next to it (`Item.from` = the video's id, same space and folder), then opens it. The video always keeps the Make a guide button (Ihor Dec 10: no "Open guide").
- Where things live: `Item.space` + `Item.sfolder` (space folder) or `Item.folder` (a Personal library folder). `spaceContent.ts` is the one source for space pages, folder pages and the sidebar tree: `spaceItems` = directly in the space, `folderItems` / `folderContents` = inside a folder. Sample spaces only pad with items nobody placed.
- Personal lists the library folders (same ones the Move dialog shows under Personal). **New folder** on a space page really creates the folder.

## Product rules (from Ihor; don't break)
- Naming (Dec 10): a standalone written item (`kind: 'article'`) is called a **Document** everywhere in the UI. Inside a Guide the format is still **Article** (format switch, share chips, generating states).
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
