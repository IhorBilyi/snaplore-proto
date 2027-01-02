# Snaplore prototype · handoff

For the team (and their AI agents) rebuilding the real Snaplore app to follow this prototype.
Updated Dec 22, 2026 · covers main up to `8b6d196`

- Live: https://ihorbilyi.github.io/snaplore-proto/
- Repo: `IhorBilyi/snaplore-proto`, branch `main` only
- Figma: https://www.figma.com/design/C3VenqQ1BEAmu9zBMB3WxU ("[Snaplore] Redesign")
- Design owner: Ihor
- Known issues: [docs/qa-findings-dec22.md](docs/qa-findings-dec22.md) (Dec 22, current) · [docs/qa-findings.md](docs/qa-findings.md) (Dec 15)

## 0. Read this first
- [ ] This is a design prototype, not a codebase to fork. Copy the look, behaviour, copy and tokens. Do not copy the data model, the store or the component structure.
- [ ] Nothing is real: no backend, no auth, no recording, no video file, no AI. Every result is seeded or on a timer.
- [ ] Reload = everything resets. Nothing is saved.
- [ ] Desktop only (about 1280 px and up). No tablet or mobile layouts exist.
- [ ] Not built for accessibility: no focus traps, cards and rows not keyboard reachable. Do not treat it as the a11y spec.
- [ ] Sections 5 and 6 say what is decided and what is not. If something is not listed as decided, ask before building it as final.
- [ ] Section 11 lists what only Ihor can answer. Get those answers before planning.
- [ ] The prototype has known bugs (section 12: 374 findings on Dec 22, none fixed). Follow the intended behaviour written here, not a bug you can reproduce.

## 1. How to look at it
- [ ] Bare URL opens signed-in Home. `?start=library` = Library. `?start=extension` = fake browser with the extension (recording flow starts here).
- [ ] Review panel: "Review" pill bottom right, or the backtick key. It is a test tool, not product UI.
  - [ ] Plan switch: Free / Pro / Team / Enterprise (default Team = full demo)
  - [ ] Jumps: Start, Video and Guide, Shared link · recipient, Documents · publish, Documents · co-editing, Settings · Plan and billing / Security / AI clients, Empty states, Playground
  - [ ] Simulate: camera blocked, no mic, offline, viewer, signed out, new account (empty), loading, fast clock
- [ ] Main demo path: record → video page → Find chapters → Make a guide → move to a space → find both in the space and in Library
- [ ] `?tour` = Dec 18 review tour: Review panel lists doc items S1–S20, G1–G12 + Share with jumps and embedded Figma ideas; bottom bar steps through ( [ and ] keys). Data in `src/tour.tsx`. `?tour=final` = the same items as prototype screens only, approved ones marked. `?tour=changes` = every Dec 21–22 change (C1–C20, the features worked on, not their refinements), one step each, no Approve. Each step remounts the app, so dialogs and menus never carry over to the next step.
- [ ] `?motion` = click-through of every empty-state animation on the real screens (Ihor Dec 22). 28 steps in 4 groups: Start here, Example, Dead ends, In place. Bottom bar: Next / Previous ( ] and [ keys), Replay ( R ), slow motion 0.5× / 0.25× / 0.1×, a list of all steps. `?motion=<step id>` opens on one step. Test tool, not product UI; it adds no animation of its own. Steps in `src/motionTour.tsx`.
- [ ] Dev flags (ignore for product): `?vpanel`, `?vpanel=guide`, `?classic` (old watch page), `?w03`, `?tilehover`, `?transcript`
- [ ] Run locally: `npm ci` · `npm run dev` · `npm run build`. Push to `main` deploys to GitHub Pages (cached about 10 min, hard refresh).

## 2. Prototype-only (do not port)
- [ ] `src/store.ts`: one in-memory global store. Not an API shape.
- [ ] `src/data.ts`, `src/spacesData.ts`: seeded people, items, spaces ("Acme"). Current user has id `marta` but shows as Ihor.
- [ ] Sample padding: spaces show generated folders (up to 300) and filler items. Counts on a few seeded folder cards are fake.
- [ ] `src/browser.tsx`, `src/ext.tsx`: fake Chrome window, fake extension popup, fake share picker. The real extension has real Chrome constraints.
- [ ] "Video" = screenshots plus a 100 ms timer. No media element, no buffering, no real captions.
- [ ] AI is canned: chapter finding, chapter names, article, slides, Ask answers, AI document writer, transcript. Timings are invented.
- [ ] Translation and the language menu change a label only (a Guide also swaps its title for a canned translation). Translating, voices, Listen and Regenerate are timers.
- [ ] Upgrade dialog button "Switch to X · Prototype" stands in for checkout. No billing exists.
- [ ] Image upload in documents always inserts the same image.
- [ ] Permissions: nothing checks who you are. "Viewer" is a simulate switch that only affects the video page.
- [ ] Toasts standing in for real features (need real design + build):
  - [ ] Upload a video
  - [ ] Download, Download PDF, Print
  - [ ] Invite people (space ··· menu)
  - [ ] Account menu: Keyboard shortcuts, Help, What's new, Log out
  - [ ] Show all viewers, Regenerate
  - [ ] Guide from existing videos (just opens the space)
- [ ] Settings (profile, preferences, notifications, retention period, member roles) save nowhere and drive nothing.

## 3. Product model and naming
- [ ] **Video**: a recording. Page = video + side panel (Chapters, Transcript, Comments).
- [ ] **Skill**: a Guide's agent skill file. Owner only, 4th item of the Guide format switch.
- [ ] **Guide**: made from a video. Formats: Video, Article, Slides. Its own item, sits next to its video.
- [ ] **Document**: standalone written item. Called Document everywhere. Inside a Guide the format is still called **Article**.
- [ ] **Chapters**: never "steps" or "paragraphs". Users mark them while recording and can rearrange later.
- [ ] Chapter verb is **Find**: Find chapters, Find the rest, Find chapters again. Never "Generate chapters".
- [ ] **Spaces**: shared areas (the old app's "workspaces"). Visibility: Private / Everyone in Acme / Public. Roles: Admin / Can edit / Can view.
- [ ] **Private**: the user's own area (was "Personal", then "My drafts"). Code id `me`.
- [ ] **Notifications** (Ihor Dec 22, reverses the Dec 15 rename to Inbox): the name for the nav item, its sheet and the Home panel, with a bell icon. Same word as Settings › Notifications.
- [ ] **Library**, **Trash**: top nav. Trash stays in the top nav, not at the sidebar bottom. There is no Shared item or "Shared with me" page (Ihor, Jan 2): what teammates share is in Library.
- [ ] Kind colours: Video coral, Guide teal, Document blue (`--color-kind-*` in `src/index.css`). Grid cards show the kind icon on a 20 px tinted kind tile; "Add document" in the Linked list uses the same blue Document tile (Ihor Dec 22).

## 4. Product rules (decided by Ihor)
**Recording**
- [ ] Controls: timer, pause, mark chapter, stop. No mic or camera toggles on the bar.
- [ ] Start shortcut ⌥ ⇧ S. Record colour is coral everywhere.
- [ ] Chapters exist only if the user marks them or asks Snaplore to find them. Always handle the no-chapters case.
- [ ] After stop: no "Saved to…" toast. The video opens on its page. New recordings go to Private, or to the space you recorded from.
- [ ] Chapters marked while recording get AI names automatically the first time; the user can stop it. Unnamed chapters show a button to name them.
- [ ] Default chapter names are "Chapter N" by position and renumber; a renamed chapter keeps its name.
- [ ] Split (trim tool) cuts the video. It never creates a chapter.

**Video and Guide pages**
- [ ] Top bar 52 px. Header = space icon + path only. Title sits under the video (bold 24, max 2 lines).
- [ ] Top bar order: ···, Language, Trim, Share.
- [ ] Guide format switch: centred pill with full labels (Video / Article / Slides, plus Skill for the owner). No format switch on a plain Video.
- [ ] No counters anywhere in the side panel.
- [ ] Side panel header (Chapters / Transcript / Comments): a large heading (18/23 semibold) names the open tab on the left, icon-only tabs with tooltips on the right, 24 px on both sides (Ihor Dec 28; replaces the labelled full-width tabs).
- [ ] Video with no chapters opens the side panel on Transcript.
- [ ] Make a guide: the video stays untouched, a new Guide is created next to it and opens. Guide chapters are found from scratch, never copied from the video.
- [ ] The video keeps saying "Make a guide" even when a guide exists. No "Open guide". Each press makes another guide.
- [ ] No toasts for guide creation. Coral checks on the format switch are the only "ready" signal.
- [ ] Ask lives in the nav ("Search or ask", ⌘K) and answers in a dropdown. No Ask tab in the side panel.
- [ ] Search or ask palette (`src/searchPalette.tsx`, look refined Jan 1, hover colours Jan 2), one grid for ⌘K, Home's inline card and the video scope:
  - [ ] 32px lead column 16px from the card edge, text column 12px after it. The field's icon sits in the lead column, so the query lines up with result titles. Trailing tag / shortcut / time end 16px from the right edge.
  - [ ] Results: 52px rows, 32px tile. Video, guide, document = kind glyph on its kind tint. Chapter and line said = their own glyph on the video (coral) tint, document section = its glyph on the document (blue) tint. Folder, settings, invite, new company = grey tile. People = round avatar, spaces = letter tile.
  - [ ] Recent and suggested questions: 40px rows, bare 16px icon, no tile.
  - [ ] Highlighted row (hover and arrow keys) is never grey under something coloured (Ihor Jan 2). Each row takes one hue from what it opens:
    - [ ] Video, chapter, line said, Ask, Record: coral wash `kind-video-hover`. Guide: teal wash. Document, document section: blue wash.
    - [ ] Space, person, company: 5% of their own colour on white (`spaceTint`). Ink company tile stays neutral.
    - [ ] Folder, recent search, settings, invite, new company: `bg-subtle`.
    - [ ] Follow-up and suggestion chips (Ask mark) hover coral too, palette and Ask page.
  - [ ] No per-row ↵ hint; the footer says what Enter does (Open or Ask).
  - [ ] Kind tag only where a group mixes kinds; none inside "Documents". Guide tag = teal, Document tag = blue, never grey. Status tag (Current, Archived) = grey, and takes the row's tint (kind tint, or 10% of the row colour) when the row is highlighted. Time = coral mono chip.
  - [ ] One key chip style (esc, ⌃1, footer keys). Header 56px in ⌘K (16px text), 47px inline on Home (14px text, icon and text stay exactly where the closed field has them). Footer 40px.
  - [ ] Answer: no inner card and no repeated question. Ask mark in the lead column, 15/24 text in the text column, then source chips, Play the moment + Ask a follow-up, follow-up chips under a divider, Related rows. "Asking" pill shows while typing a question and while it thinks, not after.
  - [ ] Nothing found: grey icon tile + title + what was searched, then "Try instead" rows.
- [ ] Breadcrumbs never end with a chevron.
- [ ] Detect text (doc S10, src/detectText.tsx): player control (scan icon, T) pauses and lays the frame's recognised text over it as line boxes. Click a line, drag to select several (Shift/⌘ adds), ⌘A, ⌘C or Copy; "All text" opens the frame's text as plain selectable text. Play, another frame or Esc closes it. Prototype boxes come from a one-off OCR of public/img (src/ocrData.ts); the real app runs OCR on the paused frame. Awaiting Ihor's review.

**Comments** (Ihor Dec 22, Figma `1636:3683`, `CommentsAside` / `CommentsToggle` in `src/Watch.tsx`)
- [ ] Comments live in a 400 px right side panel everywhere: Video page (Comments tab), Documents, Guide › Article, Guide › Slides, Guide › Skill. Never under the content.
- [ ] Documents, Article, Slides and Skill: a comment icon button, first in the header button group, opens and closes the panel. The choice is remembered.
- [ ] Same list on every page. The chip on a comment says where it points: a time (Video, Article), a slide (Slides), a Skill chip that opens Skill (Skill), nothing (Document).
- [ ] Comments left on Skill are hidden from viewers and signed-out readers, since they can't open Skill. Not confirmed by Ihor.
- [ ] Open and close is animated on Documents, Article, Slides and Skill: the panel's width animates and the page glides with it. `cubic-bezier(0.4, 0, 0.1, 1)`, 450 ms open, 360 ms close, reversible mid-way. No motion on page load, on a format switch, when Version history takes over, or with reduced motion (`CommentsAside` / `CommentsDrawer`).
- [ ] Gap: Figma highlights the commented text in the content. The prototype does not yet. Build the highlight as in Figma.

**Navigation**
- [ ] Sidebar (240) ⇄ icon rail. Video pages use the rail. Toggle fixed bottom left.
- [ ] Rail space tiles (Ihor, Dec 22): same 20px tiles at the same x and y as in the open sidebar, nothing moves when it opens. No All spaces icon and no divider lines on the rail (Dec 28; the open sidebar keeps its line above the account). Opening from the rail starts with every space closed; going to a space with the sidebar open still unfolds it.
- [ ] Sidebar: Spaces and Private as two groups. Max 5 spaces and 5 recent private items (12 private on Free/Pro).
- [ ] No arrows on space rows, no search inside the nav tree, no all caps headings.
- [ ] Navigation must not blink: shell persists, no animation between folders, sidebar switch between library and video is instant.
- [ ] No top bar on library pages.

**Share** (B · Tabs, Ihor picked Dec 18, Figma `1597:4525`. Awaiting Ihor's review.)
- [ ] One 440 popover with tabs Share · Embed · Export. Same width on every tab.
- [ ] Share tab: invite field (people, groups or emails) → "Who has access": owner, groups, people (each with a role menu + Remove access), then "Anyone with the link" / "Only people at Acme" / "Only invited people" as the last row with its own role.
- [ ] Roles: Can view / Can review (default) / Can edit. Can edit is off for "Anyone with the link" (falls back to Can review). Can view recipients see comments but can't post or reply.
- [ ] "The link opens": three checkbox chips Video, Article, Slides. No Guide chip. Documents have no chips.
- [ ] Guides: "Open in the reader's language" row = the same langAuto switch as the Languages menu. Off when the guide has no translations ("Add a language" opens the Languages menu).
- [ ] Footer: Preview (shows the link as a recipient) + ··· (Turn link off / on, Reset link…) on the left; the primary follows the tab: Copy link · Copy code · Download PDF.
- [ ] Link off: the access row says "Link is off · Nobody can open it. People above still can." with Turn on; Copy link disabled; visitors get "This link no longer works".
- [ ] Reset link asks first in a dialog (old link, embeds and printed QR posters stop working), then gives a new address.
- [ ] Embed tab: chips, preview (⤢ opens a larger preview on a sample page), Size Responsive | Fixed (W × H), Show chapters, code. Free plan line about the Snaplore watermark + Upgrade.
- [ ] Export tab: QR poster preview, "QR code poster" Print (Team plan), documents add "Print the document". Download PDF = poster, or the document for documents.
- [ ] Documents with unpublished edits: the note with Publish sits on top of the Share tab.
- [ ] Share button is a split: Share opens the popover, link icon copies at once.

**Documents**
- [ ] Create → Document opens "Untitled document" with the title focused. No starter buttons, only the "/" hint.
- [ ] States: Draft → Published. In spaces with approvals on: Draft → Waiting for review → Approved.
- [ ] No toasts on publish or approve.
- [ ] Publish is a split button (Figma A2, Dec 18): the main half publishes and notifies; the chevron opens Publish and notify, Publish without notifying, Save as draft. Plain items, no description lines. With approvals on: Send for approval, Save as draft.
- [ ] Rich text (Figma `1540:3876`, B): no toolbar on the page. Selecting text shows a bubble: Turn into · Bold Italic Underline Strikethrough Code · Colour (8 text colours, 8 highlights, Clear formatting) · Link · Comment · Ask AI. Shortcuts ⌘B ⌘I ⌘U ⌘⇧X ⌘E ⌘K ⌘\. Code: `src/rte.tsx`.
- [ ] "/" menu grouped Text / Media / More / AI: Heading 1–3, Bulleted, Numbered, To-do, Quote, Code block, Divider, Image, Video, Guide, File attachment, Table, Callout, Copy field, Emoji, Write with AI. Markdown on an empty line does the same (`#`, `-`, `1.`, `[]`, `>`, ` ``` `, `---`); `:` opens emoji.
- [ ] Every block has a hover handle: + opens the "/" menu below it, the grip drags it or opens Duplicate / Delete.
- [ ] A comment from the bubble marks the text and shows it quoted above the comment.
- [ ] AI on text (doc S2): bubble › Ask AI has a free prompt plus Improve writing, Fix spelling and grammar, Make shorter, Make longer, Simplify language, Change tone › (Professional, Friendly, Casual, Confident, Direct), Emojify, Translate › (6 languages), Summarize, Continue writing. "/" › AI: Write with AI, Continue writing (also ⌘J at the caret), Generate image (prompt + style: Illustration, Flat icons, Diagram, Sketch, 3D, Photo-like; two takes, Try again). Prototype rewrites are prepared, no model: `src/aiText.ts`.

**Nested documents** (doc S6, Ihor Dec 18: keep sub-documents as documents, not chapters; code `src/tree.ts`, `src/docs.ts` bottom, `src/subdocs.tsx`, nav `TreeItems`)
- [ ] A document can have sub-documents, two levels deep (sub-document, then its own). Each keeps its own link, sharing, publish state, history and comments.
- [ ] Sub-documents don't show on Library or space pages, only under their parent: the space tree in the sidebar, the "Sub-documents" list under the text, and the breadcrumbs. Library cards say "· N sub-docs".
- [ ] Sidebar ··· on a document: Add sub-document, Create group / Move to <group> / Remove from group, Move up, Move down, Merge into…, Copy link. Group ···: Rename, Ungroup (documents stay where they are).
- [ ] Drag a document in the tree: top or bottom half of a row = before or after it, middle of a document = inside it. The depth limit is enforced; a drop that would go deeper is refused.
- [ ] Sibling order = order of the items list, so the sidebar and the space page always agree.
- [ ] Merge into… (sidebar or document ···): pick a document in the same space. Its text goes to the end of that one under its title (Heading 1), its sub-documents move there, it goes to Trash. Undo in the toast.
- [ ] Moving a document moves its sub-documents too. Moving a sub-document on its own makes it top-level where it lands. Trashing a parent hides its sub-documents with it.
- [ ] Sub-document page (Ihor Dec 21, Figma page `1611:3683`): a "Part of <parent>" line above the title, for readers too. In the header path, parent documents sit together in one grey pill with ›.

**Archive** (doc S7, Dec 18, Figma page "Document · Archive · full flow" `1587:3678` AR01–AR23, code `src/archive.tsx`, awaiting Ihor's review)
- [ ] Archive = keep but hide. Delete = Trash (the link dies). Every kind can be archived: videos, guides, documents. Folders can't.
- [ ] Where: ··· on a Library card or list row, on the video/guide page and on the document page, above Move to trash. Opens a dialog with an optional "Send readers to a newer <kind>" picker (same kind, not archived or trashed), Cancel / Archive. No explainer text in the dialog (Ihor Dec 21). Toast with Undo points to the space ··· › Show archived.
- [ ] Archived items leave their space page, the sidebar tree, Library, Home, Drafts, search and Ask Snaplore. Nothing is deleted: link, comments and history stay.
- [ ] Show archived lives in the space ··· menu, checked when on (Ihor Dec 21, as in the old workspace menu). No switch on the space page. On: archived items join the grid/list at the end, greyed, with an Archived badge and "Archived <date> by <name>"; list rows show Unarchive on hover. ··· on an archived item = Open, Copy link, Unarchive, Move to trash.
- [ ] Opening an archived item: read-only for everyone (no edit, trim, publish or approve), with a banner above the title. Author (Ihor Dec 21): "Unarchive to edit it again." + Unarchive only, no "Open the newer one". Reader with a newer one: "This document is archived" + Open the newer one. Reader without: "may be out of date, ask <owner>".
- [ ] A document with sub-documents: "Archive "X" and N sub-documents?" lists them, button "Archive all N+1". They come back with it. An archived sub-document's banner says "Archived with "parent"" + Open the parent; it can't be unarchived on its own.
- [ ] Guides (Ihor): archiving turns the agent skill off (Skill tab shows "Off · agents can't find or use it"); unarchiving turns it back on in its previous state.
- [ ] Unarchive (Ihor: same as any unarchive): back in its space and folder; if that folder is gone, at the top of the space. No extra step. Toast ""X" is back in <space>." + Undo.
- [ ] Search (⌘K): archived items are left out; a footer "N archived items also match · Show" lists them under an "Archived" group (Hide). Ask Snaplore never answers from them and says "Left out N archived items: …".
- [ ] Seeds: Product space has "Release notes: November" (archived, newer = December) and "Product tour (2025 layout)" (archived by Daniel).
- [ ] Private has no Show archived yet, though the archive toast points to it (QA Dec 22). Undecided.

**Connected sources** (doc S11, Figma `1555:76076` C01–C10, code `src/sources.tsx` + `src/sourcesData.ts`)
- [ ] Space settings › Sources tab, admins only. Also space ··· → Connect a source. GitHub, Bitbucket, Google Docs, Confluence.
- [ ] Connect: sign in to the source, then pick what to import (Confluence spaces / Drive folders, or repo + branch + folder), where it lands and how often it syncs (default every hour).
- [ ] Each connection lands as one folder; its items are Documents. The folder card shows the source logo.
- [ ] Synced documents are read-only here, edited in the source; a bar under the byline says so, with Open in <source>.
- [ ] Row states: importing (n of N), synced, syncing, error (Reconnect, red), paused. ··· = Sync now, Change what's imported, interval, Pause, Open in source, Disconnect.
- [ ] Disconnect: keep as snapshots (default: stop syncing, become editable, keep a link to the original) or remove (to Trash).

**Companies** (doc S20 + S16, Dec 18, `src/companies.tsx`)
- [ ] Companies (doc S20, Ihor Dec 18, Figma W2 + O1): the account row shows the current company under your name; the account menu lists every company you belong to (role, members, check on the current one, "Extension" chip on the company extension recordings go to) + Create company (name, URL, optional logo; you become the owner). Switching lands on that company's Home. ⌘K lists companies for "switch", "company" or a name; ⌃1–⌃9 switch directly. Collapsed rail: small company badge on the avatar.
- [ ] Company logo (doc S16): Settings › General edits the current company: logo (upload, drop on the tile, replace, remove with Undo; PNG/JPG/SVG/WebP up to 2 MB, applies at once), name and URL (Save; taken URL blocked; old links keep working). Owners and admins only, members and viewers see it read-only. The logo replaces the letter tile everywhere: account menu, collapsed-rail badge, ⌘K, switching cover, Settings sidebar. Create company's logo field uploads for real too.
- [ ] Prototype only: every company shows the same sample library (src/companies.tsx)

**Counts and data**
- [ ] Spaces and folders always show the real number of items inside.

**Guide languages + narration** (doc G2 + G3, Ihor Dec 21, Figma "A · assembled in context" 1628:4558, `src/langmenu.tsx`, `src/languages.tsx`, `src/voiceover.tsx`)
- [ ] One place: the header Languages button (translate icon) opens the Languages menu. Guide ··· › Languages… and Share › link language open the same menu. No Narration bar on the Chapters panel, no separate Languages dialog.
- [ ] Owner menu: Languages › Watch in (original + translations, Translating n of N or Ready, check on the one on screen) · Add language (searchable, plan limit shown "2 of 3 on Team") · row ··· = voice (Ava · warm, Leo · calm, Mia · bright) + Remove (Undo toast).
- [ ] Narration in <language>: source = Original recording · Redub with an AI voice · Provide a script · No narration. Redub/Script show a voice picker + preview; a translation shows its own voice.
- [ ] Redub = an AI voice says the words from the transcript ("Edit what is said"). Provide a script = one script per chapter ("Edit scripts"). Both open in the side panel with Done; an edit is re-voiced and re-translated on its own.
- [ ] No narration = silent in every language; captions, article and slides stay; readers get no Narration choice; Article has no Listen.
- [ ] Switch "Open in reader's language" (default on).
- [ ] Everything updates on its own: statuses are only Translating and Ready.
- [ ] Reader menu: Language list (not still translating) + Narration = <voice> · AI voice or Original recording (greyed "English only" in a translation). Player ⚙ › Narration stays as a shortcut.
- [ ] Limit: Free/Pro original only (→ Team), Team 3 per guide not counting the original (→ Enterprise), Enterprise all.
- [ ] Article: Listen on every chapter heading; a slim bar plays the chapter with the current voice and moves on to the next.

**"Was this helpful?" rating** (doc G9, Dec 18, `src/helpful.tsx`, code only, awaiting Ihor's review)
- [ ] Readers only (view-only teammates and shared-link visitors, signed in or not). The author and editors never see it.
- [ ] Guides only. Shown under the title column, at the end of the Article, and on the player's completion screen ("You finished the guide") when a reader reaches the end.
- [ ] Yes / No thumbs. No asks "What was missing?": reason chips (A step is missing, Steps were unclear, It's out of date, Didn't solve my problem, Too long) + optional note to the author, Send or Skip. Tap the same thumb again to take the rating back. One rating per reader per guide, shared across formats.

**Mark as out of date** (doc G4, Dec 18, `src/outdated.tsx`, Figma O1 1569:4934 on page 1569:4929, Ihor picked O1)
- [ ] Owner: guide ··· (page and Library card) › Mark as out of date… asks "What changed?" (optional). Flagged guides offer Mark up to date and Edit out-of-date note….
- [ ] Everyone who opens it (owner, teammates, shared link) sees a coral banner (Ihor Dec 21, was amber) above the title: "Out of date · Oleh Bondar, Dec 12: "note"". The guide still plays. Also above the title in Article.
- [ ] Owner gets Mark up to date on the banner. Both actions toast with Undo.
- [ ] Library grid card and list row show a red "Out of date" status chip (section 8). Seed: "Set up SSO with Okta guide" (Private), flagged by Oleh.
- [ ] Only the manual flag exists. Nothing goes out of date on its own (Ihor Dec 21): chapter edits re-translate translations, edited scripts are re-voiced, and the agent skill follows chapter edits, all automatically.

**Empty states** (Ihor Dec 21, `src/empty.tsx`. Figma page `1634:165150`, final column: components `1654:3746`, every state with its art, copy and action `1658:3942`. Awaiting Ihor's review of the build.)
- [ ] No illustrations. Three kinds, picked by what the person can do next.
- [ ] **Start here (D9)** where the screen can promote its first actions.
  - [ ] Pages: three starter cards, Record a video / Upload a video / Write a document (`Starter`, `StarterCards`). Home first time, Library, Private files, a space or folder you can add to.
  - [ ] Home first time with nothing in Notifications and nothing new in your spaces: only Start here, the two panels are not shown (Ihor Dec 22). They come back as soon as either has something.
  - [ ] Prompt rows: the icon is centred vertically in the row, also when the row has a second line (Ihor Dec 22).
  - [ ] Gap between a heading and the cards or prompts it introduces (Ihor Dec 22, each 4 px tighter): Home section heading 8 px, page starter text to cards 20 px, panel text to prompts 12 px, the line to the prompts under a document 6 px.
  - [ ] Panels: prompt rows (`Prompts`). Chapters, owner: Find chapters (Snaplore marks and names them) + Add a chapter at m:ss. Comments: Ask a question / Leave a note at m:ss (Suggest a change on documents and articles) / Mention a teammate; each one focuses the comment field. Signed out: Sign up to comment.
- [ ] **Example (D8)** where nothing is here yet and there is no first action to promote: one finished item exactly as it will look, tagged "Example", on a ghost of the next one (`Example`, 16 kinds).
  - [ ] Trash, Notifications (sheet + Home panels), Drafts (both tabs), All spaces (none / joined / pinned / archived), Space folders, read-only space or folder, Nothing expiring, No views, Groups, chapters and comments for people who can only view.
  - [ ] Examples can't be clicked and are hidden from screen readers.
- [ ] **Icon tile** for dead ends, where an example would mislead: no search results, no filter match, Nothing unread, No transcript (the owner gets Try again), settings lists with no match.
- [ ] Copy: title says what is missing, one line says when it fills up, at most one button. Library drops sort, filters and the grid/list toggle when a page has nothing at all.
- [ ] **Motion** (Ihor Dec 21, retuned Dec 22: "straight to the point, but not abrupt", with a little spice; keyframes `es-*` in `src/index.css`, classes set in `src/empty.tsx`). Each state comes in once, when it shows up, in reading order.
  - [ ] Two clocks per piece, so nothing switches on: opacity 300 ms on a plain ease-out, movement about 500 ms on `cubic-bezier(0.23, 1, 0.32, 1)` (most of the way at once, then a long settle). Each piece starts with a little blur (3 px lines, 5 px cards) and comes into focus. Only transform, opacity and filter.
  - [ ] Example (D8): the card rises 16 px from 95.5% (600 ms). The ghost card slides out from under it, 30% past its tilt, and settles (620 ms, starts 130 ms later). The coral "Example" tag is stamped on last: from 145%, down to 94%, then 100% (400 ms, starts 340 ms later). Title, text and button follow the card, rising 10 px, one step apart.
  - [ ] Start here (D9): title, text, then the three cards one after another (rise 16 px, 580 ms). As each card lands, its art makes its small move once: the record dot pops to 116% and settles, the upload arrow rises in, the document's last line writes on with its caret (440 ms, 260 ms after the card starts). Prompt rows come after their title and text (rise 8 px, 460 ms).
  - [ ] Step between pieces: 70 ms on pages, 55 ms in panels, 50 ms on dead ends. A whole state is in within about 0.8 s and readable after about 0.3 s.
  - [ ] Dead ends (icon tile) are quieter, not silent: the tile grows from 80% to 104.5% and settles (460 ms), the lines rise 5 px (400 ms). A search that finds nothing shows this once and does not replay while typing. Home's "You're all caught up" line only fades (you can meet it many times a day).
  - [ ] Nothing replays while a state stays up: not while typing, not while the video time in a prompt ticks.
  - [ ] A tab that changes what a state says (Notifications, Drafts, All spaces): only the piece that changed comes back into focus where it stands (fade + 3 px blur, 240 ms). No travel, no stagger, and the entrance does not play again.
  - [ ] Moving between Library places keeps the no-blink rule: an empty state that replaces one with the same look (Library → Private files) does not come in again. A different look (Library → Trash) does.
  - [ ] Starter cards answer the pointer (hover-capable devices only): the record dot grows to 120% and the upload arrow lifts 3 px on a soft spring (340 ms, `cubic-bezier(0.34, 1.4, 0.64, 1)`); the document's last line writes on and the caret moves with it (380 ms).
  - [ ] Find chapters: icon and spinner cross-fade with the shared `Swap` (blur 2 px, 160 ms); the rows don't move.
  - [ ] Reduced motion: the fades stay; movement, blur, overshoot and the hover answers are dropped.
  - [ ] No exit animation: what replaces an empty state just replaces it.
- [ ] Left as they were: the Linked line, sidebar sections, Guide "No article yet" / "No slides yet".

## 5. Plans and gating
Table copied from the parallel prototype ("Version B"). Numbers are not confirmed pricing, see section 11.

| | Free | Pro | Team | Enterprise |
|---|---|---|---|---|
| Recordings | 25, up to 5 min | Unlimited | Unlimited | Unlimited |
| Guides | 3 | Unlimited | Unlimited | Unlimited |
| Ask | No | Own content | All spaces you can open | Same |
| Spaces, members, approvals | No | No | Yes | Yes |
| QR codes, analytics | No | No | Yes | Yes |
| Languages | Original | Original | 3 | All |
| Branding, custom domain, SSO | No | No | No | Yes |
| "Made with Snaplore" mark | Yes | No | No | No |

- [ ] **No spaces at all on Free and Pro** (Ihor, Dec 15). No teaser rows, no Space in the Create menu, no space bylines. Everything lives in Private; Home is Notifications only.
- [ ] Upgrade moment = dialog showing your plan vs the needed plan, then carries on with what was interrupted.
- [ ] Source: `src/plans.tsx` (`PLAN_TABLE`, `PLAN_LIMITS`, `UPGRADE` copy per reason).
- [ ] Not enforced in the prototype: 5 min length limit, analytics / branding gates, downgrade and over-limit states.
- [ ] The prototype hides spaces by moving items into Private when the plan drops. That is a demo trick, not the real downgrade behaviour (undefined).

**Retention**
- [ ] Workspace setting: Forever / 2 years / 1 year / 90 days (soft delete: the recording goes to Trash).
- [ ] Trash: "Delete forever after" 7 / 14 / 30 / 60 / 90 days, default 30 (hard delete, doc G11, Figma R1 1574:4040). Choosing fewer days than some items have already spent in Trash asks first, then deletes those forever. Trash page, its empty state and Remove-member copy use the set days.
- [ ] Free and Pro: no retention controls (Team badge). Recordings never expire, Trash is fixed at 30 days.
- [ ] Owner sees expiry in the last 14 days: page banner, card badge, Library "Expiring" filter, Home Notifications row, "Keep for the long term".
- [ ] Prototype expiry dates are seeded and never change with the setting. Nothing actually expires. No expired state is designed.
- [ ] Per space: "Keep videos for the long term" (space Settings › General) overrides the workspace setting for that space. Settings › Retention lists those spaces.

**Space roles and groups** (doc S12)
- [ ] Space roles: Owner, Admin, Can edit, Can view. Set per person and per user group in space Settings › Members.
- [ ] A group's role applies to everyone in it. Someone with their own role and a group role gets the higher one (row says "Gets Can edit from Design team").
- [ ] Groups live in the store (`groups`, `spaceGroups`, `itemGroups`; seeds in `src/usersData.ts`). A group's space roles are one piece of data: Settings › Groups › Access and the space's Members tab edit the same thing.

**Workspace members** (doc S17, Settings › Members, `src/users.tsx`)
- [ ] Add members: Invite by email (they pick a password) or Create a user (admin sets email + password, can generate one; "set a new password at first sign-in" and "email them their sign-in details" switches). Both can add the person to groups.
- [ ] Filters: search, Status (Active / Invited / Deactivated), Role, Group. Workspace roles are separate from space roles.
- [ ] Company roles (doc G12): Owner, Admin, User manager, Moderator, Member, Viewer. Permissions in `WS_PERMS` (`src/usersData.ts`), shown in Members › "What each role can do"; role picker shows a one-line description per role.
- [ ] Old role mapping (no permission lost): Snaplore Owner → Owner; Snaplore Administrator + Guides Admin → Admin; Snaplore User Manager → User manager; Guides Moderator → Moderator; Snaplore Team Member + Guides User → Member; Guides space Editor → space role Can edit. Someone with a role in both old apps gets the higher one. Viewer is new.
- [ ] Row ··· by status. Active: Send password reset, Recover account, Deactivate (can't sign in, work stays), Remove from Acme. Invited: Resend, Copy invite link, Cancel invite. Deactivated: Reactivate, Remove.
- [ ] Remove from Acme: give their videos, guides and documents to another member (default: you), or move them to Trash. They also leave their groups.
- [ ] Recover account (lost both email and two-factor): admin confirms identity (video call or in person), sets a new sign-in email; old email stops working, two-factor is turned off, devices signed out, a 24-hour set-up link goes to the new email.

**User groups** (doc S18, Settings › Groups)
- [ ] Create a group (name, description, people). Open a group: Members (add/remove), Access (spaces + role, items shared with it), General (rename, delete).
- [ ] Share › Only invited people takes groups too; those items show in the group's Access tab.
- [ ] Delete group (with Undo): people lose only the access they got through it.

**AI clients / MCP** (doc S15, `src/integrations.tsx`)
- [ ] Settings › Account › AI clients: server address (copy), Claude Code, Claude Desktop, GitHub Copilot rows with status, last use, companies and permissions. Connect opens per-client setup steps; Disconnect confirms and revokes the client's sign-in.
- [ ] Connecting ends on the OAuth consent page: pick companies (at least one), "Search and read" always on, Ask / Create drafts / Comment optional. It can't change sharing or delete anything.
- [ ] Plans: Free sees an upgrade card. Pro reads your own content, Team and up every space you can open (plan table "Ask Snaplore and MCP").
- [ ] Prototype only: the server address, the second company (Northwind Studio) and connections are seeded; "Open sign-in page (demo)" stands in for the client opening the browser.

## 6. Decided vs not decided
**Decided (build as shown)**
- [ ] Everything in sections 3 and 4
- [ ] Sidebar ⇄ rail nav with Spaces + Private
- [ ] Video page and Guide page layout (Figma `1290:43162`)
- [ ] Chapter creation states C01–C25 (`1300:15115`)
- [ ] Chapter end overlay (scrubber callout + dim)
- [ ] Share popover B · Tabs (`1597:4525`): Share / Embed / Export tabs, who has access list, footer primary follows the tab
- [ ] View-only teammate and signed-out link pages (`1305:23011`)
- [ ] Space management M01–M16 (`1344:38427`)
- [ ] Connected sources C01–C10 (`1555:76076`)
- [ ] Tabs: underline style
- [ ] Toast with coral timer bar
- [ ] Library card: preview first, title below, kind icon tile in the footer
- [ ] Home (first-time or quiet Home shows only Start here, section 4 Empty states): cards + Notifications + In your spaces (`1484:5023`)
- [ ] Recording bar, extension popup, trim modal states
- [ ] Empty states: Start here cards and prompts (D9), Example previews (D8), icon tile for dead ends (section 4, Figma `1658:3942`)
- [ ] Comments side panel on every page (`1636:3683`)
- [ ] Languages menu with narration (`1628:4558`), built from the final Figma frames Dec 21 (`src/langmenu.tsx`)
- [ ] Status chip colours (`1616:3683`, tuned `1617:3683`)
- [ ] Name "Notifications" with the bell (Dec 22). "Inbox" is gone.
- [ ] Coral is the one primary colour (Dec 21)
- [ ] Sub-document indicator (`1611:3683`), Show archived in the space ··· menu

**"For now" (works, expect changes)**
- [ ] Side panel content and layout
- [ ] "Search or ask" field and its collapsed tile
- [ ] Home page
- [ ] Create menu

**Built in code first; Figma may be missing or behind (treat as behaviour sketches unless a node id is given in section 4)**
- [ ] Documents: block editor, "/" menu, AI writer, approvals
- [ ] Plans, upgrade dialog, Plan and billing settings
- [ ] Retention
- [ ] Context menu actions (rename, duplicate, reader view, regenerate screenshots)
- [ ] Record on your phone (QR dialog)
- [ ] Agent permission per chapter on Guides (doc G6, `src/agents.tsx`): Auto / Ask first / Never in the chapter editor (Ihor Jan 2: no "On its own"), a quiet mark on non-Auto rows, ··· › Agent permissions… for all chapters. Chapters that delete, pay, send or submit always ask first (`acts` on the chapter, keyword fallback). Owner only. Awaiting Ihor's review
- [ ] Agent skill on Guides (doc G5, `src/skill.tsx`, `Item.skill`): 4th item of the top format switch, Video · Article · Slides · Skill, owner only (Ihor Dec 21). Reworked Jan 2 as a page on the Article's grid (awaiting Ihor's review):
  - [ ] Status bar stays on top while scrolling: Draft (Approve) → Approved → Changed (edited after approval: agents keep the approved version, `skill.live`, until Approve changes or ··· › Discard changes). ··· also has Rewrite from chapters (Undo toast, Stop brings the old skill back), Copy / Download SKILL.md, Turn off for agents, Remove skill (confirm + Undo)
  - [ ] Under the bar: skill name (mono, click to rename, kept lowercase-with-hyphens) and a Preview | SKILL.md switch; then the guide title and the description (click to edit)
  - [ ] Sections: How an agent uses it (On screen / Walk-through), Before you start, Steps, Check it worked, Never do. Click a line to edit, × on hover deletes, Add adds
  - [ ] Steps = the guide's chapters: number, title, start time chip (plays that chapter in Video), description, and the chapter's agent permission (Auto / Ask first / Never, same control and lock rule as the chapter editor). Walk-through hides the permissions, since the agent only guides a person. Edit chapters goes to Video › Chapters. It follows chapter edits on its own (Ihor Dec 21, no Out of date state)
  - [ ] Left gutter (where the Article has On this page): Connected agents from Settings › AI clients + Manage AI clients
  - [ ] SKILL.md follows the Agent Skills format (agentskills.io): `name` + `description`, source and mode under `metadata`, then a one-line instruction for the mode, Before you start, Steps (with video time and the Ask first / Never note), Check it worked, Never do
  - [ ] No skill yet = same placeholder as No article yet, Make agent skill. Also ··· › Agent skill on the guide. Seed: g-export has a draft
- [ ] Guides recorded by AI agents over MCP (rest of doc G5, `src/agentrec.tsx`, `Item.agentRec`): land in Private as "Needs approval" (Library badge), skill off. Approval bar above the player (Discard / Review skill / Approve), Drafts › From agents tab (also listed in All drafts), Notifications entry with Approve / Review. Approve opens a check (chapters named, skill drafted, chapters that always ask first, personal data blurred) + Publish to space (suggested by the agent) → moved to that space, skill approved, Undo. Discard → Trash with Undo. Seeds g-agent-stripe (Claude Code, Finance) and g-agent-apikey (Claude Desktop, Engineering)

**Figma ahead of the prototype (build from Figma)**
- [ ] Highlight of the commented text in Documents, Article and Slides (`1636:3683`)

**Open, awaiting Ihor's pick (do not build as final)**
- [ ] Telling a Guide from a plain Video in lists (`1256:40211`)
- [ ] Kind marks for Video / Guide / Document (`1489:6284`)
- [ ] Notifications surface: popover vs drawer vs page (`1361:51687`)
- [ ] AI search mixed results (`1391:60845`)
- [ ] Space description on the space page (`1338:35288`)
- [ ] Whether comments left on Skill stay hidden from viewers and signed-out readers
- [ ] What a video shows once it has a guide; link from a guide back to its video
- [ ] Which Dec 22 QA fixes get made in the prototype (none approved yet, section 12)
- [ ] Ihor's to-do list: tooltips polish, guide/video/document differentiation, "all spaces" access, clearer "Make a guide" CTA (ideas on `1423:50859`)

## 7. Figma vs prototype
- [ ] Proposed rule, Ihor to confirm: Figma wins for visuals (tokens, type, spacing, component states). Prototype `main` wins for flows and behaviour, and for anything changed after Dec 8.
- [ ] Figma is behind the prototype for: plans, retention, context menus, record on phone, "Was this helpful?", agent permissions, parts of Documents. Section 4 gives a node id wherever a Figma design exists.
- [ ] Tokens in `src/index.css` mirror Figma variables one to one. Use either.

**Figma map** (node ids)
- [ ] Design system: page `109:2`
- [ ] Extension, recording bar, trim, old watch page: page `44:2`
  - [ ] Extension popup `44:3` · recording bar states `145:797` · trim modal `442:17618`
  - [ ] Share states `660:32528` · recipient views `665:30225` · Ask final `1009:88231`
- [ ] Video + Guide pages: page `1112:47169`
  - [ ] Current screens `1290:43162` · chapter creation `1300:15115` · components `1113:2960` · viewer / signed out / share preview `1305:23011`
- [ ] Navigation, spaces, settings: page `1043:2960`
  - [ ] Sidebar `1068:13394` · space management `1344:38427` · tabs `1354:48653`
- [ ] Sidebar Spaces + Private: page `1462:3624`
- [ ] Home: `1484:5023`
- [ ] Library card: page `1504:3624`, picked version `1515:8515`
- [ ] Empty states: page `1634:165150`, final column on the right
  - [ ] Components (`ES/…`) `1654:3746` · every empty state `1658:3942` · prototype screenshots `1658:5807`
- [ ] Share popover B · Tabs `1597:4525` · Archive flow page `1587:3678` · Connected sources `1555:76076`
- [ ] Documents rich text `1540:3876` · sub-document indicator page `1611:3683` · comments side panel `1636:3683`
- [ ] Status chips `1616:3683`, tuned `1617:3683` · Languages + narration `1628:4558` · Out of date `1569:4934` · Trash retention `1574:4040`
- [ ] Original app reference (old workspace screens): page `1336:3591`
- [ ] Ignore: "🗑 Trash" page `83:126` and anything labelled with idea codes that is not listed above

## 8. Visual rules
- [ ] Font: Geist only (Geist Mono for timers and time chips)
- [ ] Icons: Lucide, 1.75 px stroke. Solid icons only for recording controls. Chapter icon = solid bookmark, no number.
- [ ] Coral (`rec` #CF432D, `rec-bright` #E0503A) is the one primary colour (Ihor Dec 21): record, primary action, links, selection, current item, focus, AI actions. The `accent` and `link` tokens are coral too.
- [ ] Blue #2E5BFF only for the Document kind mark and as a text colour option in documents. Never for buttons, links or focus. Ink #191818.
- [ ] Danger (`danger` #C8281D in code) only for irreversible actions. It sits close to coral; Ihor asked for a more aggressive red (not done in code).
- [ ] Page background is white. Greys are very faint warm neutrals anchored on #F1F0F0. No tinted or orange greys.
- [ ] Never use layer opacity for colour or disabled states. Use the solid tokens.
- [ ] Hover shows only on hover. Default screens show no hover styling.
- [ ] Menu rows 40 px, semibold 14, 18 px icons. Dialog titles 18 semibold.
- [ ] Every icon-only button has a tooltip (`src/tooltip.tsx` shows one for any `title`, `data-tip` or `aria-label`).
- [ ] Status chips (Ihor Dec 21, `STATUS_HUES` + `Badge` in `src/ui.tsx`): one hue per status. No blue or teal (those are kind colours).
  - [ ] New, Approved = green · Needs approval = indigo-violet · Waiting for review, Invited = amber · Expires, Out of date = red
  - [ ] Unpublished, Saved as draft, Changed = fuchsia · Draft = ink · Archived, Not shared yet, Paused, Deactivated = grey
  - [ ] Over a card preview in the grid: ink chip with a colour dot. Everywhere else: soft tint with dark text of the same hue.
- [ ] Dialogs dim the whole app, side nav included.

## 9. Motion
Tokens in `src/ui.tsx`:
- [ ] `EASE_OUT` cubic-bezier(0.23, 1, 0.32, 1) · `EASE_IN_OUT` cubic-bezier(0.77, 0, 0.175, 1)
- [ ] `ui` 200 ms · `pop` 160 ms (menus, popovers) · `exit` 100 ms · `move` 240 ms · `modal` spring 320 ms, no bounce
- [ ] Press: scale 0.97 on `:active` (`.press`)
- [ ] Toast: enter 280 ms, exit 140 ms
- [ ] Comments side panel: 450 ms open, 360 ms close, `cubic-bezier(0.4, 0, 0.1, 1)` (section 4, Comments)
- [ ] Respect reduced motion
- [ ] No page fades, no folder-to-folder animation (see Navigation rules)
- [ ] Empty states come in once, in reading order, 50–70 ms apart, and stay still when one replaces another that looks the same (section 4, Empty states › Motion). CSS keyframes, not JS: the entrance is set in advance and keeps `transition` free for hover and press.
- [ ] See them all one by one, with Replay and slow motion: `?motion` (section 1).

## 10. Branches
- [ ] `main`: the prototype. The only branch to follow.
- [ ] `gh-pages`: build output. Ignore.
- [ ] `motion-version-b`: Version B animations. **Do not merge, do not use** (Ihor, Dec 15).
- [ ] `library-card-i03`: superseded card idea. Ignore.
- [ ] `ds-alignment`, `record-to-space-flow`, `video-side-panel-s2`: old work branches. Ignore.

## 11. Ihor to fill in (not in the repo or Figma)
- [ ] Mapping to the current app: which existing entities become Video / Guide / Document / Space / Private, and what happens to existing user content
- [ ] Scope and order: what ships first, what is out of scope for v1
- [ ] How close "closely followed" is: pixel match, or behaviour match on the existing component library
- [ ] Confirm the Figma vs prototype rule in section 7
- [ ] Plans: are the limits and tiers real, or placeholders from Version B
- [ ] Permission matrix: role (Admin / Can edit / Can view / owner / recipient) × action. The prototype checks nothing.
- [ ] Which AI features exist today and which are aspirational (find chapters, naming, article, slides, Ask, AI writer, translation, translated voice-over)
- [ ] Extension: is the redesigned popup and recording bar in scope, and any Chrome limits already known
- [ ] Targets: browsers, minimum width, mobile, accessibility level, languages
- [ ] Picks for the open items in section 6
- [ ] Version B: which of its ideas are still wanted beyond what is ported here
- [ ] Is the UI copy final, and who owns it
- [ ] How design changes after handoff reach the team, and who answers questions
- [ ] Dec 22 QA: which findings to fix in the prototype before handoff, and which to pass on as notes

## 12. Known issues
- [ ] Current: [docs/qa-findings-dec22.md](docs/qa-findings-dec22.md). Dec 22 design QA at main `8cabf4d`, 1280 / 1440 / 1920 wide. 374 findings: 5 P0, 50 P1, 208 P2, 111 P3. Nothing fixed or approved yet.
- [ ] Earlier: [docs/qa-findings.md](docs/qa-findings.md) (Dec 15). About 15 of its 132 items are fixed, the rest are carried in the Dec 22 list.
- [ ] P0 (do not copy): Undo in the trim modal and chapters window white-screens the app · Esc in a re-record countdown ends the recording · Record during a recording can throw it away · ⌘Z in the document editor loses lines · Edit on a comment deletes it
- [ ] Big P1 groups: card ··· menu cut off by the thumbnail · full screen shows only the control bar · menus and dialogs running off the screen · actions that toast success and do nothing · no permission checks
- [ ] Use both files as an edge-case checklist for the real app: most "missing states" there have no design yet
- [ ] The Dec 22 file was written before the last Dec 22 commits (comments side panel, Notifications rename, Home empty state); a few of its lines still say Inbox

## 13. If you edit this repo
- [ ] Stack: Vite 8, React 19, TypeScript, Tailwind v4 (`@theme` tokens in `src/index.css`), `motion/react`, `lucide-react`. No tests.
- [ ] Use the `Ic` icon wrapper and the `T` motion presets from `src/ui.tsx`
- [ ] `src/Watch.tsx` (about 2,400 lines): keep every hook above the early returns, or leaving the page white-screens the app
- [ ] Tailwind v4: `relative` beats `absolute` when both are on one element
- [ ] Popovers close through `useOutside`; put a menu in a `relative` wrapper next to its trigger
- [ ] Dialogs portal into `#app-root`
- [ ] Files: `App.tsx` shell + Review panel · `nav.tsx` sidebar, spaces dialogs · `Library.tsx` · `Watch.tsx` video, guide, recipient pages · `Doc.tsx` + `docs.ts` documents · `Share.tsx` · `home.tsx` · `pages.tsx` spaces, settings · `plans.tsx` · `retention.ts` · `ask.tsx`, `searchPalette.tsx`, `search.ts` · `ChapterManager.tsx`, `ChapterEditor.tsx` · `ext.tsx`, `browser.tsx` · `menuActions.tsx` · `empty.tsx` · `tooltip.tsx` · `tour.tsx`, `motionTour.tsx` click-throughs (`?tour`, `?motion`) · `rte.tsx`, `aiText.ts` rich text + AI on text · `subdocs.tsx`, `tree.ts` nested documents · `archive.tsx` · `VersionHistory.tsx`, `versions.ts` · `coedit.tsx` · `drafts.tsx` · `langmenu.tsx`, `languages.tsx`, `voiceover.tsx` · `skill.tsx`, `agents.tsx`, `agentrec.tsx` · `outdated.tsx`, `helpful.tsx` · `detectText.tsx` · `sources.tsx` · `companies.tsx`, `users.tsx`, `security.tsx`, `sessions.tsx`, `billing.tsx`, `integrations.tsx` settings · `tour.tsx`, `motionTour.tsx` review tools
