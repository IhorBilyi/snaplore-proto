# Prototype design QA · Dec 22

main `8cabf4d` · run locally in Chrome at 1280, 1440 and 1920 wide
`[B]` = reproduced in the browser · `[C]` = read in the code · ✔ = re-checked by the orchestrator after the area pass
Scope: front end only. Things HANDOFF section 2 lists as knowingly fake are left out.
Method: 8 area passes (Opus) + orchestrator check of the top items. Report only, nothing was changed in the repo.
Screenshots for P0 and P1: `shots/<area>/` next to this file.

## Totals
- [ ] 374 raw findings: 5 P0 · 50 P1 · 208 P2 · 111 P3 (a few P1 repeat across areas; merged below)
- [ ] 132 Dec 15 items re-checked: about 15 fixed, the rest still open (per area below)
- [ ] P0 = crash, lost work or a blocker on the demo path · P1 = broken feature or clearly wrong on a main screen · P2 = missing state, inconsistency, rule broken · P3 = polish

## Fix first · P0
- [ ] ✔ [B] Trim modal and chapters window › Undo white-screens the app. Video with no chapters → Trim → S → ⌘Z. During a recording it takes the recording with it.
- [ ] [B] Chapters window › Re-record → Esc in the countdown ends the whole recording, nothing saved, no warning.
- [ ] [B] Record pressed while a recording runs → Start recording → Cancel in the picker throws the running recording away (open since Dec 15).
- [ ] [B] Document editor › ⌘Z after deleting a block or pressing Enter does not bring it back and empties another line.
- [ ] [B] Comments › Edit deletes the comment at once and puts its text in the composer; leave the page and it is gone.

## Then · P1, merged across areas
**Demo path (record → video → Find chapters → Make a guide → move → find)**
- [ ] ✔ [B] Grid card ··· menu is cut off by the thumbnail in Library, Home and spaces: only Open, Copy link and half of Share… show. Rename, Move to…, Duplicate, Archive, Move to trash can't be reached. Shot: `shots/library/cardmenu-Export.jpg`
- [ ] ✔ [B] Player › Full screen (F): the picture disappears, only the control bar is left; header, nav and side panel stay. Owner and visitor, video, guide, `?vpanel`. Cause: `relative` + `absolute` on the player root (Watch.tsx:617).
- [ ] [B] Make a guide › Article tab says "No article yet" + Generate article for the first ~3 s while its tab icon spins.
- [ ] [B] Auto-naming after stop: no Stop control, and no button to name chapters left unnamed (decided rule; the line exists but the current side panel skips it).
- [ ] [B] Chapter end card: Play, Space and K do nothing; only Play next or Replay get you out.
- [ ] [B] App tab while recording: no recording sign at all, and the clock silently stops.
- [ ] [B] ⌥⇧S works only with the popup already open, though Create › Record a video advertises it.
- [ ] [B] Make a guide from a teammate's video: the guide belongs to the teammate, not to you.

**Menus and dialogs that run off the screen**
- [ ] [B] Sidebar › + on Private or a lower space: Create menu runs off the bottom even at 1440×900 (Guide, Document, Folder, Space unreachable).
- [ ] [B] Sidebar › space ···: Archive and Delete cut off for lower spaces.
- [ ] [B] Guide ··· menu at 1280×700: no scroll, Archive and Move to trash unreachable.
- [ ] [B] Space settings dialog: no max height or scroll. Cut at 1280×700; the 24-member space overflows at 1440×900.
- [ ] [B] Share… from a first-column grid card opens under the sidebar; left third of the popover is lost.
- [ ] [B] Members › deactivated row ···: menu is see-through under the next row (row uses 60% opacity); Reactivate mostly can't be clicked.

**Says it worked, didn't**
- [ ] [B] Space folder card › Move to trash: toast, folder stays.
- [ ] [B] Private folder › Move to a space: toast "Moved to Sales", folder stays in Private, never shows in Sales.
- [ ] [B] Folder can be moved into itself (Dec 15, still open).
- [ ] [B] New folder on a folder page lands in Private; a duplicate name shows the other folder's items (Dec 15, still open).
- [ ] [B] Create space / pin a 7th space: toast "created and pinned", never shows in the sidebar (list stops at 6).
- [ ] [B] Library filters Updated, Length, Sharing turn active and change nothing (Dec 15, still open).
- [ ] [B] Archive in Private: toast points to "Show archived", which Private doesn't have.
- [ ] [B] Header ··· › Rename does nothing in Article, Slides, Skill; the field pops up later on Video.
- [ ] [B] Languages › Edit scripts from Article: nothing opens.
- [ ] [B] Side panel › Comments › Reply: no handler (Watch.tsx:1674).
- [ ] [B] Trim › Re-record from a video promises "Your other chapters stay" but makes a separate new video; while recording, Re-record just continues the same recording.

**Wrong content or state**
- [ ] ✔ [B] Opening Share on an unshared team-space draft publishes it ("Published just now · 7 people notified"), nothing confirmed. In an approvals space this skips Send for approval, even for an empty document. Ihor to confirm what first Share should do; the notify and the approvals bypass are wrong either way.
- [ ] [B] Documents in first review say "Published today" in the header while the badge says Waiting for review.
- [ ] [B] Trim › Save: a renamed chapter loses its description; deleting a "Chapter N" shifts descriptions onto the wrong chapters (matched by title).
- [ ] [B] Archived guide says read-only but chapter edit and Add chapter still save.
- [ ] [B] "The link opens" chips do nothing on plain videos; preview bar says "Shows Article" over a video.
- [ ] [B] Version history › Restore dialog: Esc closes the panel behind it, leaves the dialog, and Restore then does nothing.
- [ ] [B] Signed-out document › Sign up does nothing, then the sign-up dialog pops up by itself on the next video.
- [ ] [B] Gate screens from the Review panel show Acme's full nav next to "signed in as sam@gmail.com".

**Layout at 1280**
- [ ] [B] All spaces: Name column about 70–110 px ("Events · …", "Growth · …" twice) while other columns have room.
- [ ] [B] Settings › Members: Name column collapses (deactivated member has no name, "N…", "J…"), Groups column mostly empty.
- [ ] [B] Space page: a long space name wraps and prints over the description.

**Plans**
- [ ] [B] Free limits bypassed by Duplicate, Guide from a file, Start recording in the extension popup (Dec 15, still open).
- [ ] [B] Free still shows spaces: join requests in Inbox, "Suggested space" in Drafts › From agents.
- [ ] [B] Members › Invite accepts the same address twice; the duplicate rows then stick under "No members match" and multiply.

**Review tools (affect Ihor's own review, not the product)**
- [ ] [B] `?tour=final`: Space settings from S11 stays over S12–S20; ⌘K palette stays over G1–G2; Agent permissions dialog over G6–G8; Embed and Export steps land on the Share tab.
- [ ] [B] Review › Sign-in page jumps: the consent page covers every later jump and Esc doesn't close it.
- [ ] [B] Review › Guide page leaves `?vpanel=guide` in the URL, so later jumps show plain videos as guides.

## Patterns worth one fix each
- [ ] Esc: 28 of 31 dialogs ignore it (Dec 15, still open). Space / K / F / M still drive the player behind a dialog.
- [ ] Menus and popovers never flip or scroll when they don't fit (sidebar, guide ···, role menus, Share from a card).
- [ ] Menu rows are 36 px / medium / 16 px icons almost everywhere; the rule is 40 / semibold / 18. One change in `Menu` (ui.tsx).
- [ ] Dialog titles: 18 in 16 dialogs, 16 in 14, 20 in one.
- [ ] Tabs: side panel (Chapters / Transcript / Comments) and Spaces (All / Joined / Pinned) are still pills; the rest are underlined.
- [ ] Disabled by opacity (Profile Save, Delete space, Toggle and more), against the solid-token rule.
- [ ] Sidebar names are cut mid-letter with no "…" (`.nav-label` overrides truncate) (Dec 15, still open).
- [ ] Black or blue where coral is the rule: Archive space, Connect in AI clients, Security 30 days chip, Members filter, the blue Acme tile on the AI client sign-in page.
- [ ] Old words still on screen: "Personal" in ⌘K results, "Workspace" in Settings and ⌘K, gate pages call a video a "guide".
- [ ] Numbers that contradict: members 12 vs 24, seats 3 of 5 vs 14 of 15, Owner vs Admin, Inbox 5 vs 8, card comment counts vs empty pages.
- [ ] Permissions: still nothing checks who you are (Dec 15 list unchanged; HANDOFF section 11 needs the matrix).

---
# Full findings by area


## Recording, chapters window, trim

**Coverage**
- Opened and exercised (1440×900): popup (all three menus, camera/mic off, camera blocked, no mic, starting), ⌥⇧S, picker, countdown + Esc, recording bar (timer, pause/resume, mark, undo by button and Backspace, hover Chapters, stop, saving), microphone disconnect, offline on/off, fast clock, chapters window while recording (with and without chapters), stop → video with/without chapters, auto-naming, recording from the Support space, Record while recording, Free plan over the limit from the extension.
- Trim modal from a video with chapters and with none: S, C, split, undo/redo, trim handle, row menu, rename, move, drag reorder, merge, delete, discard confirm, save. Create menu entries: Record, Upload, Record on your phone.
- 1280 wide: bar, popup, chapters window (1280×720, one-hour recording), Trim with a long title and 16 chapters (1280×800).
- Some starting states were set through the store (a recording at 1:18 with 3 marks, the hour-long one, long titles, stopped naming, 26 recordings on Free); the actions reported were then real clicks/keys.
- Could not reach / not tested: a separate "simple vs expanded" popup view (I found only one popup layout in the code); dragging the bar; Trim opened from a Guide; Stop control for auto-naming (it is not on screen, see below).
- Checked and fine: bar has only timer, pause, mark, stop plus Chapters on hover; solid icons; chapter icon is a solid bookmark without a number; coral record colour; no "Saved to…" toast; recording lands in Private or in the space it was started from; renamed chapters keep their name through AI naming; Split alone never made a chapter.

**P0**
- [ ] [P0] [B] Trim modal / chapters window › Undo: the whole app goes white (`Cannot read properties of undefined (reading 't0')`, ChapterManager reads the selected part before the selection is corrected) when Undo removes the last part while it is selected. In the chapters window it takes the running recording with it. Repro: video with no chapters → Trim → S (or C) → ⌘Z; or with chapters, click in the last chapter → S → Undo. Shot: none (blank page)
- [ ] [P0] [B] Chapters window › Re-record: Esc / Cancel in the re-record countdown ends the entire recording (phase goes to idle, nothing is saved, no warning) instead of returning to it. Repro: recording with chapters → E → Re-record → Esc. Shot: 35-rerecord-cancelled.jpg
- [ ] [P0] [B] Record while a recording runs: the start popup opens over the running recording; Start recording drops into the picker, and cancelling the picker leaves no recording, nothing saved. Repro: record → "+" tab → Record → Start recording → Cancel. Shot: 31-record-while-recording.jpg

**P1**
- [ ] [P1] [B] App tab while recording: no timer, bar or any recording sign, no tab strip to go back, and the clock silently stops (3.00 s before and after a 3 s wait) while the state still says recording. Repro: record → "+" tab. Shot: 30-app-tab-while-recording.jpg
- [ ] [P1] [B] Trim › Save after a rename: the renamed chapter loses its description (chapters are matched back by title; code shows copy fields and callouts go the same way). Repro: Export the monthly report → Trim → rename chapter 2 → Save. Shot: 64-saved.jpg
- [ ] [P1] [B] Trim › Save after deleting a "Chapter N": descriptions slide onto the wrong chapters (deleting chapter 1 leaves its description on the new Chapter 1). Same title matching. Repro: unnamed chapters with descriptions → Trim → delete chapter 1 → Save.
- [ ] [P1] [B] Video page › auto-naming: no Stop while Snaplore names chapters, and no button to name chapters left unnamed; only the small rings show. The line with both controls exists but is skipped in the current side panel. Rule: the user can stop it, unnamed chapters show a button. Repro: record with 4 marks → stop. Shots: 21-video-naming.jpg, 70-unnamed.jpg
- [ ] [P1] [B] Trim › Re-record from a video: toast promises "Your other chapters stay", but the result is a separate new video "Welcome to Snaplore" in Private; the original chapter is untouched. Repro: Export the monthly report → Trim → Re-record → record → stop. Shot: 82-rerecord-from-video.jpg
- [ ] [P1] [B] Re-record while recording: it just continues the same recording (timer carries on from 1:18, marks unchanged) under the tip "Re-recording chapter 2"; chapter 2 is not replaced. Shot: 34-rerecording.jpg
- [ ] [P1] [B] ⌥⇧S works only when the popup is already open: with it closed, and in the app where Create › Record a video advertises it, nothing happens. Repro: ?start=extension → ⌥⇧S. Shot: 91-create-menu.jpg

**P2**
- [ ] [P2] [B] Chapters window: saving with one chapter left drops it. Named "Intro", Save says "Changes saved", but the finished video has no chapters. Repro: 1 mark → E → rename chapter 1 → Merge with next → Save → Stop.
- [ ] [P2] [B] Next recording after a re-record opens with the tip "Re-recording chapter 2" at 0:00; the flag is never cleared. Shot: 36-next-recording-tip.jpg
- [ ] [P2] [B] Space target sticks: Record in Support → close the popup → open the extension from the toolbar: the recording still targets Support, and the popup never says where it will save. Shot: 37-popup-from-space.jpg
- [ ] [P2] [B] Free plan: the 25-recording limit is skipped when starting from the extension popup (goes straight to the picker). Repro: Free with 26+ recordings → extension → Start recording. Shot: 42-free-popup.jpg
- [ ] [P2] [B] Video side panel › Delete chapter: default names don't renumber (Chapter 1, Chapter 3, Chapter 4 at positions 1–3). Trim does renumber. Shot: 73-after-delete.jpg
- [ ] [P2] [B] Trim › Delete on the only remaining chapter does nothing: item enabled, no feedback. Repro: delete all chapters one by one. Shot: 69-delete-last.jpg
- [ ] [P2] [B] Chapters window on a one-hour recording: time labels print on top of each other, chapter labels run together ("1 2 3 4"), the preview's time wraps. Shot: 86-window-1280.jpg
- [ ] [P2] [B] Trim opens with chapter 2 selected but the playhead 12 s further on; when chapter 2 is shorter than that, preview and playhead sit in another chapter. Repro: marks at 5, 10, 11 s → E. Shot: 15-chapters-window.jpg
- [ ] [P2] [B] Trim › T opens Detect text on the player behind the modal; it is there when the modal closes. Shot: 81-T-then-close.jpg
- [ ] [P2] [B] Microphone disconnected: Mark chapter is disabled but S still adds a mark, unseen until Resume, when "Chapter 5 marked" pops up. Shots: 17b-mic-lost-S.jpg, 18-offline.jpg
- [ ] [P2] [B] Offline while recording: "Upload paused" shows although nothing is uploading; after reconnecting it stays on screen next to "Back online. Upload resumed." Shot: 20-video-page.jpg
- [ ] [P2] [B] Esc gaps: "Record on your phone" and "Discard changes?" ignore Esc; the share picker ignores it too. Shots: 93-phone.jpg, 53-discard-confirm.jpg
- [ ] [P2] [B] Trim header: a long video title wraps to two lines and fills the 52 px bar edge to edge instead of truncating with "…". Shot: 75-long-1280.jpg
- [ ] [P2] [B] After Stop the sidebar opens over the new video, because the cursor is resting where the rail appears. Shot: 20-video-page.jpg
- [ ] [P2] [C] Popup and bar use layer opacity for disabled rows, close button and bar buttons (`opacity-50` / `opacity-60`, ext.tsx); the rule is solid tokens. Visible in 06-starting.jpg, 19-saving.jpg

**P3**
- [ ] [P3] [B] Popup: Esc in an open screen/camera/mic menu closes the whole popup, not just the menu.
- [ ] [P3] [B] Trim: a plain click on a trim handle, with no drag, enables Undo, so closing asks to discard changes that don't exist.
- [ ] [P3] [B] Trim: adding the first chapters to a video and saving leaves the side panel on Transcript, so the new chapters aren't seen. Shot: 55-saved.jpg
- [ ] [P3] [B] Create › Upload a video: the toast's View button does nothing (the upload itself is a known stand-in). Shot: 92-upload.jpg
- [ ] [P3] [B] Countdown hint lists "S Mark chapter", but S does nothing until recording starts. Shot: 08-countdown.jpg
- [ ] [P3] [B] "Discard changes?" title is 14 medium; dialog titles are 18 semibold. Shot: 53-discard-confirm.jpg
- [ ] [P3] [B] Trim footer says "Discard changes" even when nothing was changed. Shot: 60-trim.jpg
- [ ] [P3] [B] Popup "Current tab · Billing settings" vs the tab and picker "Billing · Acme". Shot: 05-popup-errors.jpg
- [ ] [P3] [B] Console: React duplicate-key errors (keys 0 and 1) in the two runs that started from an app page and went through a full recording; source not traced.

**Dec 15 items re-checked**
- Record while recording reopens the popup and resets the running one: still open
- No recording indicator in the app tab: still open (the clock also stops)
- Free limits bypassed: still open for the extension popup; Record in the app is gated in code [C]. 5 min limit still not enforced (listed as fake in HANDOFF)
- No discard / restart, only Stop and save: still open
- Offline while recording = toast only, "Upload paused" with nothing uploading: still open
- No state for Chrome's "Stop sharing", closed tab, long recording: still open [C]; hour-long timelines also break visually
- Re-record a chapter from the video page just reopens the extension: still open (creates a separate video)
- After Stop the sidebar peeks over the new video: still open
- Upload a video is a toast only: still open (known stand-in)
- Transcript has no loading state after stop: still open (lines were already there about 2.5 s after Stop, while the item was still transcribing by its timer). Shot: 41-video-nochapters.jpg
- Fake Chrome avatar "M" while the user is Ihor: still open


## Video and Guide pages

**Coverage**
- Opened at 1280×800 and 1440×900 (menus also at 1280×700): Stripe export, billing, close (20 chapters), blank, SSO, archived tour, expiring videos; Monthly report, SSO (out of date) and agent-recorded guides; ?vpanel and ?vpanel=guide with full screen; Just recorded · no chapters / naming chapters.
- Exercised: player (play, scrub, tooltips, chapter end, finished, speed, cog menu, read-along, full transcript, full screen, detect text, K/Space/F/M); side panel (chapters, chapter editor, Find chapters, Find the rest, transcript, comments, views); Make a guide; Article (On this page, Listen); Slides (keys, thumbs, present, Play clip); Languages (add, limit, voices, narration, scripts, remove); Skill; agent approval; agent permissions; out of date; archive; expiring; duplicate; reader view; trash; Library and back.
- Works well: leaving to Library and back, detect text, long titles, 20 chapters with sticky Add chapter, agent approval with Undo, permissions Set all, Listen bar, On this page, slide keys, out-of-date dialog with Undo, Keep with Undo, remove skill.
- Not covered: Move dialog contents, Trim modal and Share popover (other agents); real files for Download, PDF and Print; expired, failed and loading player states (they do not exist in the prototype); the skill's "Chapters changed" card (cannot be reached, see below).

**P1**
- [ ] [P1] [B] Player › Full screen: the picture disappears; only the control bar shows at the top of the column, the title sticks to the left edge and the side panel stays. It should fill the screen. Same on video, guide and ?vpanel. Cause: `relative` beats `absolute` at Watch.tsx:617. Repro: open any video › Full screen. Shot: full-1440.jpg, vpanel-full.jpg
- [ ] [P1] [B] Player › chapter end card: Play, Space and K do nothing, playback re-pauses at once and the card stays. Should continue to the next chapter. Repro: Auto-continue off, play to the end of chapter 1, press Space.
- [ ] [P1] [B] Make a guide › Article tab: for the first ~3 s it says "No article yet" with a Generate article button while the tab icon spins. Should show the article being written. Repro: video without chapters › Make a guide › Article. Shot: mk1-article.jpg
- [ ] [P1] [B] Header ··· › Rename in Article, Slides and Skill: nothing happens; the rename field pops up later when you switch to Video. Repro: guide › Article › ··· › Rename.
- [ ] [P1] [B] Guide ··· menu at 1280×700: the menu runs off the window and does not scroll, so Archive and Move to trash cannot be reached. Repro: 700px high window › guide › ···. Shot: menu-1280x700.jpg
- [ ] [P1] [B] Languages › Edit scripts from Article: menu closes and no Scripts panel opens, not even after switching to Video. Repro: guide › Article › Languages › Provide a script › Edit scripts. Shot: scripts-article-clean.jpg
- [ ] [P1] [B] Archived guide: the banner says "Unarchive to edit it again", but chapter pencils and Add chapter still work and save. Should be read-only. Repro: archive a guide › edit chapter 2 › Save. Shot: archived-edited.jpg
- [ ] [P1] [B] Side panel › Comments › Reply: the button does nothing (no onClick, Watch.tsx:1674). Repro: Comments › Reply.

**P2**
- [ ] [P2] [B] Archived video: still offers Make a guide, and the new guide is itself archived from the start. Repro: open Product tour (2025 layout) › Make a guide. Shot: guide-from-archived.jpg
- [ ] [P2] [B] Archived guide: the banner shows only on Video; Article and Slides have none. Repro: archive a guide › Article.
- [ ] [P2] [B] Out-of-date guide › Slides: no banner, while Video and Article have it. Shot: outdated-slides.jpg
- [ ] [P2] [B] Agent-recorded guide: the Approve / Discard bar shows only on Video, not on Article, Slides or Skill. Repro: agent guide › Article. Shot: agent-Article.jpg
- [ ] [P2] [B] Side panel › Chapters while naming: only a spinner per row; the "Naming chapters n of n · Stop" line is missing, so naming cannot be stopped. Also no Auto-name for unnamed chapters. Hidden by `bare` in Watch.tsx:1026. Shot: naming.jpg
- [ ] [P2] [B] Chapter editor: unsaved edits are lost without a warning when you switch tab or open another chapter. Repro: edit chapter 3 title › Transcript › Chapters.
- [ ] [P2] [B] Languages menu › Add language, narration source and voice lists open inside the menu and are cut to 2–3 rows. Repro: Languages › Add language. Shot: lang-add.jpg, narr-sources.jpg, voice-picker.jpg
- [ ] [P2] [B] Article and Slides in Ukrainian: the title stays English and there is no "translated from… Show original" line, while Video has both. Repro: Languages › Ukrainian › Article. Shot: article-ukr.jpg, slides-ukr.jpg
- [ ] [P2] [B] Free and Pro video: the header Language menu asks to upgrade for German, but player ⚙ › Language gives German for free. Repro: plan Free › any video › ⚙ › Language › German. Shot: header-free.jpg
- [ ] [P2] [B] Upgrade dialog (from Languages): Esc does not close it, it closes the Languages menu behind it. Repro: 3 languages on Team › Add language › Esc.
- [ ] [P2] [B] Agent permissions: Esc on the open Set all menu closes the whole dialog and drops the changes. Repro: ··· › Agent permissions… › Set all › Esc.
- [ ] [P2] [B] Player shortcuts: ⌘F puts the player in full screen and ⌘K starts playback.
- [ ] [P2] [B] Player shortcuts still work behind an open dialog (Space, F). Shot: dialog-keys.jpg
- [ ] [P2] [B] Finished video: K and Space do nothing; should replay from the start. Repro: play to the end › K. Shot: ended.jpg
- [ ] [P2] [B] Full-screen transcript at 1280: lines are cut on the right and the time handle is off view. Shot: transcript-full-1280.jpg
- [ ] [P2] [C] Full-screen transcript says "Scroll the page to scrub", but there is no scroll handler.
- [ ] [P2] [B] Make a guide and Regenerate screenshots: the Slides icon stays a dashed "waiting" circle while slides are being made, never a spinner. Shot: mk3-slidesphase.jpg, regen-slides.jpg
- [ ] [P2] [B] ··· › Regenerate screenshots: Article also gets a "done" check although nothing in it was remade. Shot: regen-slides.jpg
- [ ] [P2] [B] ··· › Find chapters again from Article: ~3 s without progress, and the article collapses to "This recording has no chapters". Shot: findagain-article.jpg
- [ ] [P2] [B] Skill tab on a guide without chapters: "Snaplore turns the 0 chapters into a skill file". Shot: mk1-skill.jpg
- [ ] [P2] [B] Skill edited after approval: the toast says "Agents keep the approved skill until you approve again", the card says "Agents can't use this skill until you approve it". Repro: Skill › Approve › Walk-through. Shot: skill-menu.jpg
- [ ] [P2] [C] Skill › "Chapters changed" card (Regenerate / Keep as is) can never appear: nothing sets `changed: true`. Editing chapters after approval shows no notice.
- [ ] [P2] [B] Transcript right after recording: full transcript shows while the video is still being transcribed; there is no loading state. Repro: Review › Just recorded · no chapters › Transcript. Shot: jr-none-tr.jpg
- [ ] [P2] [B] Transcript none › Try again: only a toast, the panel does not change.
- [ ] [P2] [B] Comments: your own comment has no edit or delete in the side panel (the Article comments do), and there is no send button.
- [ ] [P2] [B] Reactions: More reactions does nothing, and a reaction is gone after you leave the page.
- [ ] [P2] [B] Comments empty state › Mention a teammate only types "@"; no list of people opens.
- [ ] [P2] [B] Trashed video opened again looks like a normal page: no "In trash" banner, no Restore. Reproduced by opening the item directly after Move to trash. Shot: trashed-open.jpg
- [ ] [P2] [B] Missing item: a bare "Not found" in the corner, no explanation or way back. Shot: notfound.jpg
- [ ] [P2] [B] Make a guide: nothing to stop it once started.

**P3**
- [ ] [P3] [B] Agent approval › Publish to: at 1280×800 the list runs below the window, so the last spaces are cut. Shot: approve-pick.jpg
- [ ] [P3] [B] Slides › Present: the left nav stays visible beside the presentation. Shot: present-1440.jpg
- [ ] [P3] [B] ··· menu rows are ~36px medium; the rule is 40px semibold.
- [ ] [P3] [B] Chapter end and finished cards: the caption stays visible behind them. Shot: ended.jpg
- [ ] [P3] [B] Read-along strip is a square grey block against the rounded player. Shot: readalong.jpg
- [ ] [P3] [B] Languages › a language still translating shows a "Watch in Polish" tooltip although it is disabled, and it covers Add language.
- [ ] [P3] [B] Comments empty state: Mention, then Ask a question leaves a stray "@".
- [ ] [P3] [B] Watching stats: Esc does not close it.
- [ ] [P3] [B] Frame picture jumps to a different app once chapters are found. Repro: Billing settings walkthrough › Find chapters.
- [ ] [P3] [B] Skill tab uses the heading "Steps"; the rule is "chapters". Shot: skill-approved.jpg
- [ ] [P3] [C] Narration page in the cog menu dims disabled rows with opacity (voiceover.tsx), as do the slide arrows (Watch.tsx:2215, 2246); the rule is no layer opacity.

**Dec 15 items re-checked**
- White screen when leaving the page: fixed
- Languages limit on Team (3): fixed, enforced; the player ⚙ skips the plan check on videos
- Archived is read-only by banner only: changed; rename and trim are locked, chapters are not
- Reply dead: still open
- Own comment edit, delete and send button in the side panel: still open
- Reactions reset, More reactions dead: still open
- Player keys behind a dialog: still open
- Esc on the Upgrade dialog: still open
- Transcript loading state: still open
- Transcript Try again is only a toast: still open
- Make a guide has no cancel or failure: still open
- Find chapters has no cancel or failure: still open
- "Not found" as bare text: still open
- Trashed item opens as a normal page: still open
- Owner tools on other people's videos (Rename, Trim on Oleh's video): still open
- Show all viewers is a toast: still open
- Player loading, failed and processing states: still open


## Documents

**Coverage**
- Opened in the browser at 1440x900 and 1280x800: new document, private, team-space and approval-space (Support) documents, sub-documents, synced, archived, trashed parent, other people's, very long, long-titled and empty documents; viewer, signed-out and not-shared screens; Free plan; offline.
- Editor: Enter/Backspace, paste, all 20 "/" items, "No blocks match", markdown shortcuts, ":" emoji, + / grip / drag / Duplicate / Delete, bubble (10 Turn into types, styles, colour, highlight, link, Comment, Ask AI presets, tones, languages, free prompt), keyboard shortcuts.
- Flows: publish, save as draft, publish without notifying, preview published, discard, approvals (send / request changes / approve), presence and cursors, version history (select, highlight, copy, restore, undo), ··· menu, merge, archive / unarchive, trash.
- Works as intended: block insertion and markdown shortcuts, drag reorder, coral links, publish-changes flow, no toasts seen on publish or approve, AI menu flips up near the bottom, trashed-video embed state, reader view of an archived document with and without a newer one.
- Not tested: naming a version (no such UI exists); completing a Move (dialog only opened); result of Undo after trash; paused-sync and snapshot source bars; Write document dialog on a video page (code read only); sidebar tree drag/groups. Shortcuts ran as Ctrl on Linux, not on a Mac.
- Shots are in /home/user/qa/shots/documents/.

**P0**
- [ ] [P0] [B] Editor › undo: after deleting a block or pressing Enter, undo doesn't bring the block back and wipes text in another line instead. Repro: type Alpha / Beta / Gamma on three lines, delete Beta from the grip menu, press ⌘Z: Beta stays gone and Gamma is emptied. Shot: block-deleted, block-delete-undo
- [ ] [P0] [B] Comments › Edit: Edit deletes the comment at once and moves its text into the composer; leaving the page without re-posting loses it. Should edit in place, with Cancel. Repro: own comment ··· › Edit, go to Library, come back. Shot: comment-menu, comment-edit

**P1**
- [ ] [P1] [B] Share: just opening Share on an unshared team-space draft publishes it and says "Published just now · 7 people notified", with nothing confirmed. Repro: open "Release notes: December" (Product, "Only you · Saved"), click Share, press Esc.
- [ ] [P1] [B] Approvals: in a space that requires approval, Share or ··· › Copy link publishes a new draft without review, even an empty one; the page never offers Send for approval. Repro: new document in Support, click Share. Shot: appr-new, appr-share, copylink
- [ ] [P1] [B] Header status: a document in its first review says "Published today/yesterday" while the badge and bar say Waiting for review. Repro: open "Your first week at Acme" or "Refund a card payment". Shot: weekone, refund
- [ ] [P1] [B] Version history › Restore dialog: Esc closes the history panel behind and leaves the dialog open; "Restore version" then does nothing. Repro: history, pick a version, Restore, Esc, Restore version. Shot: restore-esc

**P2**
- [ ] [P2] [B] Merge, Archive and Discard dialogs: Esc doesn't close them. Repro: ··· › Archive, Esc.
- [ ] [P2] [B] Archive › "Pick a document": the menu runs 107px below the window at 1440x900 and can't scroll, so the last options are cut off. Repro: "Payments help center" ··· › Archive › Pick a document. Shot: arch-pick
- [ ] [P2] [B] Editor › paste: several pasted lines collapse into one line; should become separate blocks.
- [ ] [P2] [B] Editor › selection: dragging or ⌘A never goes past one block, so two paragraphs can't be selected, copied or deleted together. Shot: cross-select
- [ ] [P2] [B] Ask AI: the rewrite replaces the text immediately, with no accept, discard or try again. When a preset changes nothing (e.g. Professional) there is no message at all. Shot: ai-result
- [ ] [P2] [B] Ask AI › Translate / Simplify: ordinary text comes out half translated ("En order a purchase un plan, abre teh Configuración…") or broken ("to buying a plan"). Looks bad in a demo.
- [ ] [P2] [B] Block › Delete: no Undo toast, and ⌘Z doesn't restore it (see P0).
- [ ] [P2] [B] Comments › Delete: the yellow highlight stays in the text. Shot: comment-deleted
- [ ] [P2] [B] Comments › replies: a reply disappears after leaving the document and coming back.
- [ ] [P2] [B] Comments › Mention a teammate: only types "@", no people list. Shot: comment-mention2
- [ ] [P2] [B] Other people's documents: fully editable with every owner action. Repro: open Sofia's "How billing works". Shot: billing, billing-menu
- [ ] [P2] [B] "How billing works": page is blank but says "3 min read". Shot: billing
- [ ] [P2] [B] Library cards: several documents (Your first week, Release notes, Close the books) show the same wrong preview, "How plans are billed…". Shot: create-menu
- [ ] [P2] [B] Library cards: comment count doesn't match the page ("How to invite your team" 3 vs 0; "Close the books" 2 vs 0).
- [ ] [P2] [B] Presence: an unshared document says "Only you · Saved" beside teammates' avatars and live cursors. Repro: open "Release notes: December". Shot: relnotes, appr-new, sub-new
- [ ] [P2] [B] Presence: read-only synced documents say teammates are "Editing". Shot: sync-presence
- [ ] [P2] [B] Version history: a brand new private document lists versions from Dec 11-16, one of them edited by a teammate. Shot: vh-empty
- [ ] [P2] [B] Version history › Highlight changes: an edited paragraph shows as a whole new block above the whole old one, 3 edits read as "6 changes", and headings lose their top spacing. Shot: vh-pub-1440, vh-nohl
- [ ] [P2] [B] Unpublished marker: pink dot in the header and badge, coral dot in Share. Shot: pub-changes, pub-exit-preview
- [ ] [P2] [B] Changed-block bar: the coral bar sits on top of the grip handle on hover. Shot: appr-changes, bubble-scrolled-1280
- [ ] [P2] [B] Approvals: a document can still be edited while waiting for review, and approving publishes the changed text without telling the reviewer.
- [ ] [P2] [B] Approvals › Request changes: no reason field; the author only sees "Unpublished changes".
- [ ] [P2] [B] Approvals: the author can approve their own document. Shot: appr-waiting
- [ ] [P2] [B] Archived sub-document: the bar says to move it out of the parent first, but ··· has no Move to…. Shot: arch-sub-menu
- [ ] [P2] [B] Duplicate toast: a long title makes the toast about 1200px wide on one line at 1280, and its action ends up under the Review pill. Shot: toast-long
- [ ] [P2] [B] Disabled Write, Generate and Comment buttons are faded with 50% opacity, against the no-opacity rule. Shot: pick-generate, comment-field
- [ ] [P2] [B] Offline: the header still says "Saved", and the toast talks about "Upload paused" on a document. There is no Saving… state while typing either. Shot: offline
- [ ] [P2] [B] Signed-out document: no Log in or Sign up in the header, only in comments; a public link to a parent also hides its sub-documents. Shot: so-doc, so-sub

**P3**
- [ ] [P3] [B] Version history: the prototype's Review pill covers most of "Restore this version" and takes the click at 1440. Shot: vh-v2-1440
- [ ] [P3] [B] Discard dialog has double padding. Shot: discard
- [ ] [P3] [B] + handle: Esc or a click outside leaves an empty line behind. Shot: plus-slash
- [ ] [P3] [B] Text typed after inline code stays in code style.
- [ ] [P3] [B] Link field accepts invalid text ("https://not a url !!").
- [ ] [P3] [B] The selected text loses its highlight while a link or comment is being typed. Shot: link-empty, comment-field
- [ ] [P3] [B] Tab in a list jumps to the comment box instead of indenting.
- [ ] [P3] [B] Write with AI › From: opens a menu but has no chevron. Shot: pick-write, ai-src-menu
- [ ] [P3] [B] AI boxes are white; the code intends a coral tint that `bg-white` overrides. Shot: pick-write
- [ ] [P3] [B] Merge dialog: long names cut off the "into…" part of the title. Shot: merge-long
- [ ] [P3] [B] Private document: Publish and notify results in "no one notified". Shot: published
- [ ] [P3] [B] ··· , "/" and bubble menu rows are 36px at weight 500; the rule is 40px semibold.
- [ ] [P3] [B] Sub-document list: "1 min" is in Geist Mono (rule: timers only), and rows don't show draft or waiting status. Shot: sub-parent
- [ ] [P3] [B] Trashing a parent from Support lands in Library, not the space; its open sub-document keeps the parent in breadcrumbs but loses "Part of". Shot: parent-trash, sub-of-trashed
- [ ] [P3] [B] Move dialog on a sub-document says only "Currently in Support", not that it will leave its parent. Shot: move
- [ ] [P3] [B] "Not shared yet" screen: second logo bar beside the rail, blue lock tile, and it says the author is "still working on it" when the document is waiting for approval. Shot: viewer-private, viewer-waiting
- [ ] [P3] [B] Version history: a Dec 16 version is labelled "Published today", and header Publish stays active while an old version is open.
- [ ] [P3] [B] Breadcrumbs at 1280 with the sidebar open: space name shrinks to "S…" on a second-level sub-document. Shot: nav-open-1280
- [ ] [P3] [B] Reviewer bar says "Once approved, everyone … can see it" on a document that is already published. Shot: appr-waiting
- [ ] [P3] [B] File attachments use the blue Document tile, so they look like documents.
- [ ] [P3] [B] Share shows "Creating link…" on a document that is already shared. Shot: pub-exit-preview
- [ ] [P3] [B] Console: opening "Release notes: November" (d-relnotes-nov) as a viewer after an archive and unarchive logs React's "two children with the same key" error (key 3); nothing visibly wrong, source not found. Script: /home/user/qa/scripts/documents/16.mjs

**Dec 15 items re-checked**
- Other people's documents fully editable: still open
- Author can approve own document: still open
- No Published/Approved badge, approver, Unpublish or withdraw: changed (Published and date now shown; still no approver, Unpublish or withdraw)
- Editing an approved document keeps it approved: fixed (edits become unpublished changes that need approval)
- Request changes has no reason and author sees only "Draft": still open (now "Unpublished changes")
- Share on a draft copies a link that opens "isn't published yet": changed (Share now publishes at once, see P1)
- No saving / saved / offline indicator: changed ("Saved" exists; no Saving or offline state)
- Editor gaps: mostly fixed (bold, links, numbered lists, reorder); cross-block selection and multi-line paste still open
- AI writer has no failure state: still open (code read only); missing videos and plan gating not re-tested
- Image upload fake, no progress or error: still open (listed as fake in HANDOFF)
- Moving a document into an approvals space turns Published into Draft: appears fixed (code read only)
- Signed-out document only offers Sign up: still open


## Home, Library, Drafts, Trash, search, Inbox

**Coverage**
- Opened at 1280 and 1440 on Team: Home, Library grid and list, Private files, Drafts (both tabs), Shared, Trash, folder pages, space folder page, Product space, Inbox sheet, search palette, Ask page. Free and Pro: the same main pages at 1280 (Private files there only caught while loading; its list was read from the sidebar).
- Exercised: card and row menus (rename, duplicate, copy link, download, share, keep, mark out of date, archive, unarchive, trash, undo), Move dialog, drag onto a folder, bulk select / move / trash, every filter chip, sort, Trash restore / delete forever / retention link, new folder, folder rename / move / trash, Home and Inbox actions, search results of every type, company switch, Ask answers and "none", Drafts filters / discard / approve.
- States: empty account on every page (Team, and Home on Free), no-match states, loading grid / list / trash, Trash with 7-day retention, long titles, all 28 steps of `?motion`. All rendered; the last motion steps and controls work.
- No page skeleton plays between Library, Shared and Trash.
- Playwright can click clipped menu items a person cannot, so "works" for the grid card menu items means the action works, not that it is reachable (see first finding).
- Not tested: phone widths, real Safari / Firefox, dark mode, an error state (none exists in the Library code), actually moving or trashing teammates' items from Shared, Archive from Private on Free/Pro in the browser.

**P1**
- [ ] [P1] [B] Library, Home, spaces › grid card ··· menu: the menu is cut off by the thumbnail; only Open, Copy link and half of Share… show. Rename, Move to…, Duplicate, Download, Archive, Move to trash (and Unarchive) can't be seen or clicked. Move still works from list view and the bulk bar. Repro: Library grid, hover a card, ···. Shot: cardmenu-Export.jpg, cardmenu-doc.jpg, home-cardmenu.jpg, archived-card-menu.jpg
- [ ] [P1] [B] Library › Share from a first-column grid card: the popover runs left under the sidebar, so tabs, invite field and chips are lost. Repro: Library grid, first card ··· › Share…. Shot: card-share.jpg
- [ ] [P1] [B] Space › folder card ··· › Move to trash: toast says "Moved to trash" but the folder stays. Repro: Product, any folder card. Shot: space-folder-trashed.jpg
- [ ] [P1] [B] Private › move a folder to a space: toast "Moved to Sales", but the folder still shows in Private and never appears in Sales. Repro: folder page ··· › Move to… › Sales. Shot: sales-after-folder-move.jpg, private-after-folder-move.jpg
- [ ] [P1] [B] Move dialog › a folder can be moved into itself and then shows inside itself. Repro: Desktop test ··· › Move to… › Desktop test. Shot: move-folder-into-self-done.jpg
- [ ] [P1] [B] Folder page › New folder: creates a sibling in Private, nothing appears where you are. With an existing name ("Onboarding") both folders show the same 2 items. Shot: nf-in-folder.jpg, nf-in-folder-private.jpg
- [ ] [P1] [B] Private › Archive an item: toast says "Find it with the space's ··· › Show archived", but Private's ··· has no Show archived, so the item can only be found through ⌘K. Shot: archived-private-toast.jpg, private-more.jpg
- [ ] [P1] [B] Library › Updated, Length and Sharing filters: the chip turns active but the list never changes (37 of 37 for every option). Repro: Library › Length › any option.

**P2**
- [ ] [P2] [B] Free and Pro › Library lists 23 teammates' items of 37, Shared lists teammates' space content, and the Inbox sheet shows "asked to join Design / Sales" and space names, though these plans have no spaces. Shot: free-library.jpg, free-shared.jpg, free-inbox.jpg, pro-library.jpg
- [ ] [P2] [B] Free and Pro › sidebar Private lists videos owned by Tom and Oleh ("Onboard a new teammate", "Export the monthly report") under "Only you can see these". Shot: free-library.jpg, free-private.jpg
- [ ] [P2] [B] Free and Pro › Private files says "Move one to a space to share it with your team", but there are no spaces on these plans. Shot: free-private.jpg
- [ ] [P2] [B] Shared › bulk select: teammates' items can be selected and the bar offers Move to… and Move to trash for them. Repro: Shared, tick a card. Shot: shared-bulk.jpg
- [ ] [P2] [B] Move, Archive, New folder (Private page) and Delete forever dialogs don't close on Esc; Rename does.
- [ ] [P2] [B] Drafts at 1280: agent rows don't line up with the column headers and "4 min ago" wraps to 3 lines. Fine at 1440. Shot: drafts-1280.jpg, drafts-agents-1280.jpg
- [ ] [P2] [B] Drafts › subtitle says "Only visible to you" but the list includes Tom's and Priya's documents waiting for review (Team). Shot: drafts-1440.jpg
- [ ] [P2] [B] Drafts › From agents › search does nothing; "okta" still lists both rows. Shot: drafts-agents-search.jpg
- [ ] [P2] [B] Library list at 1280: Updated is cut to "2 days…", "Yester…", and to "T…" on hover. Shot: lib-list-1280.jpg, list-hover.jpg
- [ ] [P2] [B] Library › list view is forgotten: going Home and back returns to grid and replays the 650 ms skeleton. Shot: lib-return.jpg
- [ ] [P2] [B] Library › "Newest first" isn't by date: Dec 2 and Nov 18 items come before Today items. Shot: lib-grid.jpg
- [ ] [P2] [B] Home › Jump back in cards show a checkbox on hover that does nothing. Shot: home-checkbox.jpg
- [ ] [P2] [B] Trash shows a grid/list switch that changes nothing; rows have no kind icon and a trashed folder has an empty grey thumbnail. Shot: trash-1280.jpg, trash-with-folder.jpg
- [ ] [P2] [B] Trashing a Private folder leaves its items live in Library but gone from Private, with no warning. Shot: folder-trashed.jpg
- [ ] [P2] [B] Folder menus differ by place: card has Open, Rename, Trash; list row adds Share…; folder page has Move to…; a space folder page has no ··· at all. Shot: folder-menu.jpg, space-folder-page.jpg
- [ ] [P2] [B] Folder › Share… (list row) opens the video popover with Video / Article / Slides. Shot: folder-share-list.jpg
- [ ] [P2] [B] Search results say "Personal" where the rest of the app says "Private". Shot: search-okta.jpg, free-search.jpg
- [ ] [P2] [B] Search counts are wrong: "Engineering handbook · 0 videos" (page has 6 items), "Release notes · 3 videos" (5 items), "Private · Space · joined · 0 videos". Shot: search-folder.jpg, search-private.jpg
- [ ] [P2] [B] Search doesn't find Private folders ("desktop test" gives no folder). Shot: search-privfolder.jpg
- [ ] [P2] [B] Ask palette and Ask page give opposite answers to one question: "what is the lunch menu on mars?" is "none" in the palette but "covered" by an API key guide on the page. Shot: ask-none.jpg, askpage-none.jpg
- [ ] [P2] [B] Search › archived footer › Show adds the results below the visible area, so nothing seems to happen. Shot: search-archived-shown.jpg
- [ ] [P2] [B] Home document rows have a coral tile behind the blue icon; Library cards use a blue tile. Shot: home-1440.jpg
- [ ] [P2] [B] Archive dialog › "newer" picker runs off the bottom of a 900 px window, with a toast over it. Shot: archive-picker.jpg
- [ ] [P2] [B] Library list › ··· on a row near the bottom opens below the window instead of flipping up. Shot: list-menu-last.jpg
- [ ] [P2] [B] Product › synced folder cards: the source logo covers the first letters of the document title ("ploying to production", "ssword reset reply"). Shot: product.jpg
- [ ] [P2] [B] Sidebar Inbox says 5, Home Inbox says 8, with different contents; agent approvals are only in the sheet. Shot: home-1440.jpg, inbox-all.jpg
- [ ] [P2] [C] Menu rows are 36px, medium weight, 16px icons; the project rule is 40px, semibold 14, 18px icons (src/ui.tsx, Menu).
- [ ] [P2] [B] Sidebar › private item and folder names are cut mid-letter with no "…" ("Billing settings walkthroug"). Shot: shared-bulk.jpg

**P3**
- [ ] [P3] [B] Empty account (Team) › Ask page and palette still show recent and suggested questions about videos that don't exist ("How do I export the monthly report?"). Shot: empty-ask.jpg, empty-search.jpg
- [ ] [P3] [B] Trash "Delete forever" and the bulk bar's "Move to trash" are meant to be red (text-danger in code) but render ink. Shot: trash-1280.jpg, shared-bulk.jpg
- [ ] [P3] [B] Rename, New folder, Mark as out of date and Delete forever dialog titles are 16px; the rule is 18. Shot: rename.jpg
- [ ] [P3] [B] Bulk download toast says "Downloading N recordings…" for documents and guides too; an empty folder card says "Drop recordings here".
- [ ] [P3] [B] New folder with an empty name silently becomes "Untitled folder"; duplicate names are accepted. Shot: newfolder-empty-name.jpg
- [ ] [P3] [B] Inbox › Reply field's top edge is covered by the hovered row above. Shot: inbox-reply.jpg
- [ ] [P3] [B] Document previews show "How plans are billed" text on unrelated documents (Your first week at Acme, Release notes). Shot: shared-bulk.jpg
- [ ] [P3] [B] Folder card titles sit lower than item card titles in the same grid row. Shot: private-1280.jpg
- [ ] [P3] [B] Ask › "Which plan includes SSO?" (a recent question) answers how to set up SSO and suggests itself again. Shot: askpage-answer.jpg
- [ ] [P3] [B] Ask › numbers disagree: scope menu "All videos 40" vs "Searched 15 videos"; also "Read 1 moments in 1 video". Shot: askpage-sources.jpg
- [ ] [P3] [B] Ask page › opening the sources menu logs a React error: a button nested in a button.
- [ ] [P3] [B] Card meta cuts off: "Dec 12 · 3 sub-…" (Payments help center). Shot: shared-bulk.jpg
- [ ] [P3] [C] Bulk move › "Currently in" reads only the first selected item (src/MoveDialog.tsx).

**Dec 15 items re-checked**
- Move a folder into itself: still open
- Same-name folders share contents: changed (still open from a folder page, fixed from the Private page)
- New folder on a folder page makes a sibling: still open
- Trashing a folder leaves its contents live: still open
- Empty and duplicate folder names: still open
- Folder Share… opens the video popover: still open
- Library filters Updated / Length / Sharing: still open
- Free/Pro Library and Shared list teammates' items: still open
- Free/Pro Inbox join requests: changed (gone from Home, still in the sheet)
- Trash "Deleted forever in" negative days: fixed (7-day retention shows "today", "in 4 days"). Shot: trash-7days.jpg
- Trash has no Empty trash, bulk restore, kind icon or sort: still open
- Selection bar says "recordings": still open
- Bulk select in Shared acts on other people's items: still open (selectable and offered; the action itself not run)
- Skeleton only in Library: still open (Home shows none with "keeps loading")
- Library error state: still open (none in code)
- Home Inbox "Video changed" row can't be dismissed: still open
- Two Inboxes with different content: still open (5 vs 8)
- Home Approve doesn't add the member, no Undo: still open
- Reply in the Inbox sheet never reaches comments: still open (code)
- Mention › Reply opens the video on Chapters, not the comment: still open
- Home card Move to trash has no Undo: still open (code)
- Inbox has no mark unread or dismiss: still open
- Inbox space names don't match the item: still open (SSO with Okta says Product, its card says Support)
- Esc doesn't close Move: still open
- Sidebar names clip: still open
- Share chips cut off in the list popover: fixed
- Duplicate-key warnings after Duplicate: fixed (none seen)


## Navigation and spaces

**Coverage**
- Opened and exercised in the browser (1280×800, 1280×700, 1440×900, 1440×700): sidebar, rail, peek, toggle and ⌃\, rail on a video page and docked sidebar there, all nav rows and active states, Inbox and Ask open/Esc, Create menu (every row except starting a recording; space picker; rail version; phone dialog), space rows (hover, chevron, ···, +), tree (folders, documents, groups, rename, ungroup-by-removal, move up, merge dialog, copy link, add sub-document, drag before/inside), Private group, account menu (every item), company switch, ⌃1–3, Create company (validation, taken URL, wrong file, logo, long name), All spaces (All/Joined/Pinned, Visibility and Created by popovers, archived, no match, empty account, join, request, pin), space page and ··· menu, private no-access page, not-joined space, folders page, archived space, Create space, Space settings (all tabs, viewer role, 24-member space, invites, roles), Sources (all four kinds: sign-in, pick, import, sync, pause/resume, interval, change, reconnect, disconnect keep/remove), archive / unarchive / delete, leave, Free and Pro, nav tuner open/close.
- OK, no finding: no arrows on space rows by default, no search in the tree, no all-caps headings, Trash in the top nav, sidebar ⇄ rail switch to a video page is instant, no fade between library folders, every rail button has a tooltip title, no spaces in the Free/Pro nav or Create menu, company badge on the rail avatar.
- Not tested: pressing Record itself (recording area), Group ··· › Ungroup, confirming a merge, "Move to <group>", list view of a space, ⌃4–9, All spaces column sorting, results after applying Visibility / Created by, real macOS key handling. Some screens were reached through the store (route jumps); the actions reported as [B] were real clicks unless noted.

**P1**
- [ ] [P1] [B] Sidebar › + on a space or on Private: the Create menu opens downward with no flip, max height or scroll and runs off the screen (menu 551 px; from Private at 1440×900 it ends at y=1203, so everything from "Guide" down, incl. Document, Folder, Space, is unreachable). Repro: hover Private or Marketing › +. Shot: create-in-private-1440x900.jpg, create-in-marketing-1280x700.jpg
- [ ] [P1] [B] Sidebar › space ···: same problem for lower spaces. Marketing's menu ends at y=959 on a 900 screen (Archive space cut, Delete space off screen); at 700 high every space's menu is cut. Repro: hover Marketing › ···. Shot: spacemenu-Marketing-1440x900.jpg
- [ ] [P1] [B] Create space / pin a space: a new or newly pinned space never shows in the sidebar, because 6 spaces are already pinned and the list stops at 6, yet the toast says "created and pinned" and the pin icon turns on. Nothing explains why. Repro: Spaces › + › name › Create space; or All spaces › pin QA · DACH. Shot: space-created-1280x700.jpg, seventh-pin.jpg
- [ ] [P1] [B] Space settings dialog has no max height or scroll. At 1280×700 General runs from −33 to 734, so the top and the Save row are cut; at 1440×900 the 24-member space's Members tab passes the screen after one invite, and the last person's role menu (incl. Remove from space) opens below the screen edge. Create a space also just overflows at 700 (−3 to 703). Shot: new-space-settings-general.jpg, role-menu-last.jpg
- [ ] [P1] [B] Space page › long name: the title wraps to two lines inside a 40 px header and prints over the description line. Repro: create "Customer success and enablement for the whole EMEA region 2027" at 1280. Shot: space-created-1280x700.jpg
- [ ] [P1] [B] All spaces at 1280: the Name column shrinks to about 110 px incl. the tile, so names read "Events · …", "Growth · …", "Enterpris…" and rows can't be told apart. Shot: allspaces-1280.jpg
- [ ] [P1] [B] (pointer, Library area) Card ··· menu in Library and spaces is clipped by the thumbnail: only Open, Copy link and half of Share show; Rename, Move to…, Archive, Trash can't be reached. Repro: Library grid › hover a video card › ···. Shot: card-menu-library.jpg, archived-item-menu.jpg

**P2**
- [ ] [P2] [B] Rail › peek: gets stuck open over the page. Repro: collapse, rest on the rail, open a space's ···, move out, click the page to close the menu; the 240 px sidebar still covers the page 3 s later, until Esc or hovering it again. Shot: peek-stuck.jpg
- [ ] [P2] [B] Esc doesn't close: Create a space, Space settings (all tabs and source steps), Archive space, Delete space, Create company, Record on your phone, New folder from the page header. In Merge into… Esc also leaves the dialog open. It does close New folder opened from a menu.
- [ ] [P2] [B] Free and Pro › Private files: page says "Move one to a space to share it with your team", ··· has "Space settings". Breaks "no spaces anywhere". Repro: Review › Free › All private files. Shot: free-private.jpg
- [ ] [P2] [B] Private files ··· (all plans): "Space settings" lets you rename Private (saved name shows in settings, page title and sidebar don't change) and offers a Members tab; Unpin / Pin to top has no visible effect. Shot: settings-private.jpg, private-members.jpg
- [ ] [P2] [B] Space you haven't joined (open), or just left: the page looks like a member's page, with New folder, Space settings, Invite people, Leave space, and no Join button. Repro: All spaces › People ops; or Marketing ··· › Leave space. Shot: open-notjoined.jpg, left-more.jpg
- [ ] [P2] [B] Space settings as "Can view" (Mobile · EMEA): name, description and visibility are editable and Save works (space was renamed). Only the two toggles are locked. Shot: settings-viewer.jpg
- [ ] [P2] [B] Create a space › Add members: the names typed are ignored. Typing "tom, dana@acme.com, bob" gives Daniel (Admin), Priya and Tom; Dana and Bob are missing. Shot: new-space-settings-members.jpg
- [ ] [P2] [B] Space settings › Members: the 24-member Onboarding space lists 8 people, with no total, "show all" or search. Shot: members-24.jpg
- [ ] [P2] [B] Space settings › Members › Invite: accepts anything ("not an email!!" becomes not.an.email!!@acme.com) and the same outside email twice (two rows, React duplicate-key error). Shot: invite-garbage.jpg, invite-dup.jpg
- [ ] [P2] [B] Space settings: changed roles and new email invites are gone when the dialog is reopened, though the toast said "Invite sent". Closing General with unsaved edits (outside click, or Members › Done) drops them without a word.
- [ ] [P2] [B] Delete space: dialog says "You can't undo this", but its items go to Trash and restore into the deleted space; the restored document opens with no breadcrumb at all. Repro: delete Product › Trash › Restore "Release notes: December" › open it. Shot: delete-dlg.jpg, restored-doc.jpg
- [ ] [P2] [B] Archived space: banner says "read-only: nobody can add, edit or comment", yet a video card's ··· holds Rename, Move to…, Duplicate, Move to trash, and Rename opens. Shot: archived-item-menu.jpg
- [ ] [P2] [B] Unarchive: toast says "Webinars 2024 is back in your sidebar" but it isn't in the sidebar. Shot: unarchived.jpg
- [ ] [P2] [B] All spaces › Status Archived + Pinned: shows "No archived spaces" while three exist; the All/Joined/Pinned choice isn't mentioned and the only button leaves the archive. Shot: archived+pinned.jpg
- [ ] [P2] [B] Sources: a space can hold only one connection per kind. Once GitHub is connected it leaves "Add a source", so a second repo or Confluence space can't be added, and "Change what's imported" shows only the current one, locked. Shot: src-all-synced.jpg, src-change-repo.jpg
- [ ] [P2] [B] Sidebar names are cut mid-letter with no "…" (Private files, tree folders, documents, groups). Cause: `.nav-label { text-overflow: clip }` in src/index.css overrides truncate. Shot: tree-group-named.jpg
- [ ] [P2] [B] Open space in the sidebar lists all 300+ folders (tree 9,726 px tall in a 457 px area), pushing the other spaces, All spaces and Private far below. Code notes "no cap (Ihor Dec 8)", so this needs Ihor's call. Shot: space-product.jpg
- [ ] [P2] [B] Request access: no way to cancel, in the table ("Requested") or on the private-space page. Shot: noaccess-sent.jpg
- [ ] [P2] [B] Visibility to Public saves at once with only "Space settings saved"; no warning that people outside Acme can watch.
- [ ] [P2] [B] Create company › URL: "!!??" is accepted and Create company is enabled. Shot: company-badurl.jpg
- [ ] [P2] [B] ⌃1–⌃9 switch company behind an open dialog: the Create a space dialog stays up with its input while the company changes. Shot: ctrl1-over-dialog.jpg
- [ ] [P2] [B] Home ⇄ Library (and Trash → Home) cross-fade the whole page for about 180 ms; HANDOFF section 9 says no page fades. Folder-to-folder moves are fine.

**P3**
- [ ] [P3] [B] Sidebar shows 6 spaces; HANDOFF and the QA brief say max 5 (code comment says "at most 6, Ihor Dec 15"). HANDOFF also says the toggle is fixed bottom left; it sits in the top row.
- [ ] [P3] [B] Folders page (folder breadcrumb › Folders): numbers sit 10 px left of their "Videos" header, "Videos" counts documents and guides too, title is just the space name, no row is active in the sidebar, and its margins differ from the space page. Shot: space-folders.jpg
- [ ] [P3] [B] Two New folder dialogs: from the header you stay on the page, from ··· you land in the new folder with an "In <space>" line. Both titles are 16 px, rule is 18. Shot: new-folder-header-esc.jpg, new-folder-dlg.jpg
- [ ] [P3] [B] Space header › "5 members" opens settings on General, not Members. The avatar stack hides most of the middle letter. Shot: design-private.jpg
- [ ] [P3] [B] Empty names: Create a space makes "Untitled space"; clearing the name in settings and saving keeps the old name but toasts "saved". Duplicate space names ("Product") are allowed. Enter in the name field doesn't create.
- [ ] [P3] [B] Sources › "Switch account" does nothing.
- [ ] [P3] [B] Sources ··· › "Sync every hour" reads as a state, but clicking it silently switches to once a day. Disconnect with Keep shows no toast; Remove does.
- [ ] [P3] [B] Selected radio card is outlined in ink in Disconnect and in coral in Visibility. Shot: src-disconnect.jpg, settings-viewer.jpg
- [ ] [P3] [B] Synced folder card: the source logo covers the first letters of the first page's title ("ployment", "ADME"). Shot: space-product.jpg
- [ ] [P3] [B] Counts disagree: Settings › Spaces says 301 spaces, the sidebar says 300 (Settings counts Private). Shot: settings-spaces.jpg
- [ ] [P3] [B] All spaces: spaces "Created by You" offer Join (Growth · EMEA), as if you weren't a member. Seed data.
- [ ] [P3] [B] After switching to Northwind Labs, visibility still says "Everyone in Acme" everywhere. Shot: northwind-spaces.jpg
- [ ] [P3] [B] Document page with the sidebar docked: Library is active; the document's space isn't opened and the document isn't highlighted. Shot: tree-active-subdoc.jpg
- [ ] [P3] [B] Account menu › Keyboard shortcuts shows a "?" key hint, but pressing ? does nothing.
- [ ] [P3] [C] Shared Menu rows are 36 px, medium weight, 16 px icons; the rule is 40 px, semibold, 18 px (src/ui.tsx Menu; account menu rows too).

**Dec 15 items re-checked**
- Delete space "can't undo" but items land in Trash and restore into a missing space: still open
- Space settings editable by non-admins: still open (name, description, visibility)
- Archived space read-only by banner only: still open for card menus (video page comments not re-checked)
- Private gets Space settings (rename, Members tab): still open
- Create menu offers spaces where you can only view: still open [C] (picker doesn't check the role)
- Roles reset on reopen, no prompt on unsaved changes: still open. Notification toggles: changed (kept if you reopen settings on the same page, back to defaults after leaving the page)
- Members list shows 7 at most: still open (owner + 7)
- Invite people = "link copied" toast: still open in space ···, listed as a stand-in in HANDOFF
- Requested access has no cancel: still open. Leave space has no confirm: changed (toast with Undo)
- Visibility to Public without confirmation: still open
- Missing space says "This space was archived": still open on the folders route; an unknown space on the library route shows an empty "Library" page (both reached via the store)
- Open space lists all 300 folders: still open
- Empty name becomes "Untitled…", duplicates allowed: still open for spaces and space folders
- Create menu Space row has no Team tag on Free: fixed (row is gone on Free and Pro)
- Create menu › Guide from existing videos only opens the space: still open
- Account menu toasts: changed (Create company is real; shortcuts, help, what's new, log out are still toasts)
- Esc doesn't close Create space: still open. Move and Upgrade: not re-checked (other areas)
- Sidebar names clip without "…": still open
- Sidebar peeks over the video after Stop: not re-checked


## Settings and plans

**Coverage**
- Every settings tab opened on Team at 1280x800 and 1440x900; Plan, Members, Security, AI clients, Retention, General also on Free; Plan, Members, AI clients on Pro and Enterprise. Dialog heights also checked at 1280x720, plan table at 1100.
- Exercised by clicking: Profile (name save, long/empty name, language, email change + cancel, password validation, 2FA off/on, backup codes), Preferences, Notifications, Active sessions, AI clients (setup, consent, validation, disconnect), General (logo wrong type / too big / add / remove / undo, name, URL taken / empty), Members (invite, create user, all filters, role change, every row menu, recover, remove both ways), Groups (create, members, access, general, empty), Security (require 2FA, self setup, timeout), Plan and billing (all 4 Review jumps, cycle, card, invoice, cancel, resume, switch to Pro), Integrations, Retention (periods, shorten Trash with confirm).
- Gates: guides, recordings (record, upload, phone, extension, duplicate, guide from file), Ask, languages (video, guide, 4th on Team), QR print and PDF, mark, analytics, spaces, branding. Upgrade dialogs carried on correctly with the interrupted action for Make a guide, Record, Ask, Add language (Free and Team) and QR print.
- Over-limit recordings, a missing own 2FA, empty groups, a viewer role and company switch were set through the store or Review jumps, then checked on screen.
- Not tested: real file drop on the logo tile (picker only), Delete group + Undo click-through (dialog read in code), New-person join flows, Open the link (demo) for email change, 5 min limit (HANDOFF: not enforced).
- Checked and fine: plan table fits at 1280 and 1440; usage bars; cancel / resume banner; 2FA flow; Trash shorten confirm; logo validation; group duplicate-name check; consent "pick at least one company".

**P1**
- [ ] [P1] [B] Members › deactivated row ···: the menu is see-through and the next row's controls sit on top of it; the middle of Reactivate hits the role picker below, so it can't be clicked there. Cause: the row uses opacity 60%. Repro: Tom Becker ··· › Deactivate, then his ··· again. Shot: mem-deact-menu2.jpg
- [ ] [P1] [B] Members at 1280: the Name column collapses. Deactivated Elif Demir shows no name at all, invited people show "N…" / "J…", most names and all emails are cut, while the Groups column keeps 240 px mostly empty. Shot: mem-lastmenu-720.jpg, 1280-team-members.jpg
- [ ] [P1] [B] Members › Invite by email: the same address typed twice is accepted, "2 invites sent", two identical rows. Those rows then break the list: they stay on screen under "No members match these filters" and multiply after each filter change. Repro: invite "new.one@x.com, new.one@x.com", then filter. Shot: mem-filters-all.jpg
- [ ] [P1] [B] Make a guide from a teammate's video: the new guide belongs to the teammate (Oleh Bondar), not to you. It also doesn't count toward Free's 3 guides. Repro: Export the monthly report › Make a guide. Shot: up-guides-after.jpg
- [ ] [P1] [B] Free limits can still be bypassed: Duplicate on a video (27 of 25) and on a guide (5 of 3), Create › Guide from a file at the limit, and Start recording in the extension popup at 26 of 25, none opens the upgrade dialog. Shot: free-library.jpg, ext-popup.jpg
- [ ] [P1] [B] Free and Pro must have no spaces, but on Free the Inbox shows requests to join Design and Sales with Approve / Decline and space names under items, and Drafts › From agents has a "Suggested space" column and "publishes the guide to the space you pick". Shot: free-inbox.jpg, free-drafts.jpg

**P2**
- [ ] [P2] [B] All dialogs in Settings and the upgrade dialog ignore Esc, even with an input focused (Change email, Change password, Connect client, upgrade). Only Cancel or a click outside closes them. Shot: profile-email-err.jpg
- [ ] [P2] [B] Invalid fields keep a grey border; only the text under them turns red (red shows only while focused). Affects Change email, Change password, Invite, Create a user, Recover, 2FA code, group name, session timeout. Shot: mem-create-err.jpg
- [ ] [P2] [B] Tall dialogs overflow with no scroll at 1280x720: "What each role can do" loses its title, Close button and last row; Create a user with errors is cut top and bottom. Shot: roles-720.jpg, mem-create-720.jpg
- [ ] [P2] [B] Members › ··· on the last row opens past the bottom of the page and is cut off (Remove half hidden at 1280x720). Shot: mem-lastmenu-720.jpg
- [ ] [P2] [B] Members filter row at 1280 with one filter on: "Clear" sticks out past the column and the search placeholder is cut mid-word under the Status chip; with all four on it also happens at 1440. Shot: sec-members.jpg, mem-filters-all.jpg
- [ ] [P2] [B] Members › Cancel invite › Undo brings the person back without their groups. Repro: invited person in a group, Cancel invite, Undo.
- [ ] [P2] [B] Members › Remove from Acme has no Undo, even when it moves all their work to Trash; Deactivate and Cancel invite have it. Shot: mem-lastmenu.jpg
- [ ] [P2] [B] Profile › Change photo does nothing (no file picker, no toast).
- [ ] [P2] [B] Profile › Save changes: the sidebar keeps the old name and initial until you go to another page or tab. Shot: profile-name-stale.jpg
- [ ] [P2] [B] Profile › Language: changing it doesn't enable Save, and it's back to English after switching tabs.
- [ ] [P2] [B] Unsaved edits are dropped without a warning: Profile fields when switching tab, group name when moving from General to Members and pressing Done.
- [ ] [P2] [B] Preferences and Notifications switches (and Settings › Spaces, same component) reset when you switch tab.
- [ ] [P2] [B] Preferences › "Open new recordings as a guide", on by default, contradicts the rule that a video stays a video and a guide is a separate item. Shot: 1280-team-preferences.jpg
- [ ] [P2] [B] General › Company URL: empty URL leaves Save enabled and pressing it does nothing, with no message; the hint even says old links keep working. "Hello World!!" saves as "hello-world-". Shot: gen-emptyurl.jpg, gen-long.jpg
- [ ] [P2] [B] General › a long company name breaks the settings sidebar heading: "Workspace" wraps and the dot drops to a second line. Shot: gen-long.jpg
- [ ] [P2] [B] Only General has a non-admin view. As Member of Northwind Labs (or with your role set to Viewer) Members, Security, Plan and Retention stay fully editable, against "What each role can do" (billing = Owner only). Shot: nw-general.jpg, nw-members.jpg, viewer-security.jpg
- [ ] [P2] [B] After switching company or renaming it, other tabs still say "Acme" (Security, Invite to Acme, Retention), and Members lists you as Owner while General says "You're a member". Shot: nw-security.jpg
- [ ] [P2] [B] Your role in Acme differs: Members says Owner, the account menu says Admin. Member count too: 24 in the account menu, 12 in Members. Shot: acct2.jpg
- [ ] [P2] [B] Seats contradict: Members says "3 of 5 creator seats used", Plan and billing says "14 of 15 in use". Free and Pro copy also says "Viewers are always free" while the 14 includes viewers. Shot: 1440-team-members.jpg, 1440-team-plan.jpg
- [ ] [P2] [B] AI clients and the consent page list "Northwind Studio" (green) and a blue Acme tile, while the company switcher has Northwind Labs, Bloom Studio and a black Acme tile. Bloom Studio can't be picked, and an uploaded logo won't show there. Shot: ai-consent.jpg
- [ ] [P2] [B] Billing › Save 20% with yearly: the toast says "from your next payment", but the page switches at once, moves the next payment from Jan 1 to Sep 1, 2027 and rewrites past monthly invoices as paid yearly ones. Cancelling then promises Team until Sep 2027. Shot: bill-2.jpg, bill-yearly2.jpg, bill-cancel.jpg
- [ ] [P2] [B] Enterprise billing contradicts itself: cycle "Monthly" and €1,600 on Jan 1, but the history shows yearly invoices and the text below says "yearly contract". Shot: 1280-enterprise-plan.jpg, bill-ent.jpg
- [ ] [P2] [B] Billing › Cancel dialog › Switch to Pro downgrades straight away, no confirm and no word that spaces and members go, though the same dialog promises Team until the end of the period. Shot: bill-topro.jpg
- [ ] [P2] [B] "Update card" only toasts "Card updated": no form, no failed-payment or expired-card state. Not listed among the fakes in HANDOFF section 2.
- [ ] [P2] [B] Upgrade to Enterprise says "Set up your brand, domain and sign-in in Settings", but Settings has no branding, domain or SSO page on Enterprise. Shot: bill-ent.jpg
- [ ] [P2] [B] "Made with Snaplore" mark is missing where it matters: on Free, a signed-out visitor sees no mark on the video or article page, only the small embed preview has it. The upgrade dialog says it "shows on what you share". Shot: free-recipient.jpg
- [ ] [P2] [B] Analytics isn't gated: Free opens full Watching stats from "128 views", with no Team tag, though the plan table says No (known in HANDOFF section 5). Shot: free-stats.jpg
- [ ] [P2] [B] AI isn't gated evenly on Free: Ask needs Pro, but "Write a document with AI" opens normally. Decide and add it to the plan table. Shot: free-writeai.jpg
- [ ] [P2] [B] Pro includes Ask on "your own content", but the first answer after upgrading comes from Oleh's video. Shot: ask-after.jpg
- [ ] [P2] [B] Free and Pro Library and Shared still list teammates' items, and Share still offers "Only people at Acme" and groups, on plans described as "for one person". Shot: free-library.jpg (seeded), free-shared.jpg, free-share-access.jpg
- [ ] [P2] [B] Free is over the guide limit from the start (4 of 3, two of them agent guides you haven't approved), so "You've made N of 3" and the normal usage line never show. Shot: 1280-free-plan.jpg
- [ ] [P2] [B] Settings › Retention on Free and Pro: greyed controls with a Team tag but no way to upgrade; Members, Security and AI clients have an Upgrade button. Shot: 1280-free-retention.jpg
- [ ] [P2] [B] Retention › Keep recordings for: going from 1 year to 90 days applies at once, with no confirm or count of affected recordings, while shortening Trash asks first. Shot: ret-shorten.jpg
- [ ] [P2] [B] Active sessions: the HANDOFF action "sign out everywhere, this device too" has no button; the dialog for it exists in code only. Shot: 1280-team-sessions.jpg
- [ ] [P2] [B] Language list under Add language is cut inside the Languages popover, about 3 languages visible, over the narration field. Shot: team-lang-add.jpg (pointer for the guide area)

**P3**
- [ ] [P3] [B] "Sign out of all other devices" renders black, though the code asks for danger red. Shot: 1280-team-sessions.jpg
- [ ] [P3] [B] Most settings dialog titles are 16, the rule is 18 semibold; "What each role can do" is 20, group and cancel dialogs are 18. Shot: sec-confirm.jpg, roles-720.jpg
- [ ] [P3] [B] Row menus are 36 px, medium weight, 16 px icons; the rule is 40 px, semibold 14, 18 px (shared Menu component, whole app). Shot: mem-rowmenu.jpg
- [ ] [P3] [B] Disabled Save is much paler in Profile than in General (faded twice), and both use opacity, against the rule. Deactivated rows do too. Shot: 1280-team-profile.jpg, 1280-team-general.jpg
- [ ] [P3] [B] Same thing, two names: the sidebar group says "Workspace" while every page under it says "Company"; Embed says "Snaplore watermark" while the plan table says "Made with Snaplore mark". Shot: free-embed.jpg
- [ ] [P3] [B] The locked card reads "On Team [Team]" and has the same "Invite your colleagues" text on Security, where it says nothing about two-factor or session timeout. Shot: 1280-free-security.jpg
- [ ] [P3] [B] Free usage is worded two ways: "4 of 3 guides" in Plan and billing, "4 guides (Free includes 3)" in the sidebar. Shot: 1280-free-plan.jpg
- [ ] [P3] [B] Settings › Spaces says 301 spaces, the sidebar says 300 (it counts Private). Shot: 1280-team-spaces.jpg
- [ ] [P3] [C] Plan table says voice-over for translations is Enterprise only, but Team guides offer AI voices on every translation. Shot: 1440-team-plan.jpg
- [ ] [P3] [B] The language dialog says "Translate guides with Team" when opened from a plain video. Shot: free-lang-video.jpg
- [ ] [P3] [B] Session timeout: an invalid value such as 0 or 366 stays in the field after leaving it, while the old value is still in force. Shot: sec-timeout-err.jpg
- [ ] [P3] [B] Integrations: "Connected" is a button that disconnects at once, no confirm, no toast, no menu; all four services share one plug icon. Shot: int-off.jpg

**Dec 15 items re-checked**
- Free limits bypassed (Duplicate, Guide from a file, Record on first-time Home): still open for Duplicate and Guide from a file; Record on Home is gated in code; 5 min limit still not enforced
- Free and Pro: teammates' items in Library and Shared, join requests in Inbox: still open
- Any member can change retention, roles, integrations: still open (General now has a read-only view; your own Owner role can't be changed any more)
- Upgrade only steps to the next tier, no downgrade, Enterprise has no contact step: changed (Team can switch to Pro in the cancel dialog, Enterprise can contact the account manager; Free still can't pick Team from Plan and billing)
- No billing, card, invoices, seats: changed (all there now; seat numbers contradict, card is a toast)
- Team 3 languages not enforced: fixed on guides; plain videos still offer 5
- Analytics, approvals, branding gates unused: still open for analytics and branding; approvals only run on Team and up
- Over-limit after a downgrade: still open (only the usage line)
- Create menu Space row has no Team tag on Free: fixed (row removed on Free)
- Free Library holds an 18:40 video: still open (seed is still there)
- Plan badge hard-codes "of 25": still open [C], invisible while the limit is 25
- Settings › Invite members was a "link copied" toast: fixed
- Profile: Change photo dead: still open; email and workspace URL now work; name saves, language doesn't
- Preferences and Notifications reset on tab switch: still open
- "Open new recordings as a guide" contradicts Video vs Guide: still open
- Retention period doesn't change what expires, no confirm when shortening: still open (Trash now has a confirm)
- Esc doesn't close Upgrade: still open, same for all settings dialogs
- 1100 px: plan table and Upgrade button cut off: changed (the page now scrolls sideways; fits at 1280)
- Sidebar names clip without "…": still open for private files


## Share and recipient views

**Coverage**
- Share popover opened from: plain video, video with chapters, guide (with / without translations, agent-made), documents (draft, new, published, unpublished edits, waiting for review, archived, draft in an approvals space), Library cards (first / fourth / last), list rows (first / middle / last), folder row, header split button. 1440×900 and 1280×800.
- Share tab (invite, roles, remove, access menu, chips, language row, footer ···, turn off / on, reset, Preview), Embed (chips, sizes, code, larger preview), Export, offline, Free / Pro / Enterprise, Esc, outside click, reopen.
- Recipient: every "Shared link · recipient" jump, View as reader, Share › Preview (both modes), linkOff as a real visitor, Can view / Can review, reader Languages menu, "Was this helpful?" in all 3 places, out-of-date and archived banners, document published / draft / waiting, sign-up dialogs, Free plan.
- Not tested: real clipboard contents, player ⚙ › Narration choice, "Open the parent" on an archived sub-document, Share from Home cards, saved prints/PDFs (known toasts).
- Works as specified: Can edit off for Anyone and fallback to Can review; Pick at least one format; Print the document; unpublished-edits note + Publish; recipient sees the published version; Can view locks comments; German auto-open and langAuto off; No narration hides the Narration choice; rating shared across formats and taken back.

**P1**
- [ ] [P1] [B] Player › Full screen: the picture disappears. The player collapses to a 68px control bar at the top, header, nav and side panel stay, title loses its padding. Should fill the screen. Same for owner and visitor. Cause: `relative` and `absolute` on the same element (Watch.tsx VideoPlayer root), computed position is relative. Repro: any video → press F. Shot: fullscreen-owner.jpg
- [ ] [P1] [B] Library grid › card ··· › Share…: on first-column cards the 440 popover runs under the sidebar; the left third (title, tabs, names, Preview) is cut off. Should flip or stay inside the page. Repro: Library, 1440 wide, first card ··· › Share…. Shot: lib-card-first.jpg
- [ ] [P1] [B] Share on a draft in a space with approvals: just opening the popover publishes it and the header says "Published just now · 10 people notified"; a visitor can then read it. Skips Send for approval, nothing was copied. Repro: new document in Support → Share. Shot: approvals-draft-share.jpg
- [ ] [P1] [B] "The link opens" chips do nothing on plain videos: with only Article or only Slides ticked the recipient still gets the video player, while the preview bar says "Shows Article". With all three ticked there is no way to reach Article or Slides. Guides work. Repro: Billing settings walkthrough → Share → untick Video → Preview. Shot: pv-plain-article.jpg, pvx-r-billing-001.jpg
- [ ] [P1] [B] Signed-out document › "Sign up" (comments): nothing opens (the dialog is only rendered on video pages), and the request stays stuck, so the dialog pops up by itself on the next video. Repro: Signed out visitor on "How to invite your team" → Sign up → open any video. Shot: doc-signup-dead.jpg, signup-leaks.jpg
- [ ] [P1] [B] Gate screens from the Review panel (Sign in to view, You need access, Link no longer works) show Acme's full app rail: spaces, Create, Inbox, Ihor's avatar, next to "You're signed in as sam@gmail.com". Should be logo only. A real visitor to a turned-off link correctly gets no rail. Shot: rec-4.jpg, rec-5-sent.jpg, rec-6.jpg

**P2**
- [ ] [P2] [B] Any draft document: opening Share alone publishes it to "Anyone with the link" with no notice in the popover, and there is no way back to "Only you". Decided that creating the link shares it (Dec 16), but the user hasn't copied anything yet. Repro: Release notes: December → Share → close. Shot: draft-share.jpg
- [ ] [P2] [B] Archived banner as a reader: "You put it away on Dec 18" to teammates and signed-out visitors; should name Ihor Bilyi. Repro: Release notes: November as viewer. Shot: out-d-relnotes-nov.jpg
- [ ] [P2] [B] Archived banner › "Open the newer one" leads readers to "This document isn't shared yet", with no way back on the page. The seed's newer document is an unshared draft; the archive picker allows picking one. Shot: out-newer.jpg
- [ ] [P2] [B] Access level, invited people and all roles are lost when the popover closes. Groups stay, but reopening then silently flips "Anyone with the link" to "Only invited people". Repro: invite Design team as Can view + Oleh → Esc → Share. Shot: invite-many.jpg
- [ ] [P2] [B] Invite accepts anything: "banana", "a@", the same person twice, yourself (already Owner), and "d@x.co, e@x.co" as one person. No invalid or "already has access" state. Shot: invite-many.jpg
- [ ] [P2] [B] "Who has access" has no max height or scroll: with 9 people at 1440×900 the footer (Copy link) is below the window and can't be reached on a video page. Shot: invite-many.jpg
- [ ] [P2] [B] Turned-off link still gets out: the header link icon copies it and says "Link copied"; Copy code, Print and Download PDF stay enabled. Only the popover's Copy link is disabled. Shot: split-copy-while-off.jpg, embed-link-off.jpg
- [ ] [P2] [B] Preview with the link off shows the working page to "Anyone with the link" instead of "This link no longer works". Shot: preview-link-off.jpg
- [ ] [P2] [B] Folder ··· › Share… (list view) opens the video popover with Video / Article / Slides chips. The grid folder card has no Share at all. Repro: Private files → list → Onboarding ··· › Share…. Shot: list-share-folder.jpg
- [ ] [P2] [B] Embed with only Slides ticked: preview and code are the article (`view=article`, "Show contents"). The Slides choice never changes the code. Shot: guide-embed-slides-1280.jpg
- [ ] [P2] [B] Embed › Fixed size has no limits: 0 × 99999999 is accepted, goes into the code, and the larger preview is an empty line. The field shows only "99999". Shot: embed-large-0.jpg
- [ ] [P2] [B] Esc closes the wrong layer: in a role menu, Reset link or the larger embed preview it closes the whole Share popover too; in the QR upgrade dialog it closes Share and leaves the dialog open; the sign-up dialog ignores Esc. Shot: plan-free-qr-upgrade.jpg
- [ ] [P2] [B] Esc on an open menu inside Share › Preview exits the whole preview. Repro: Preview → A teammate → Language menu → Esc. Shot: pv-after-esc.jpg
- [ ] [P2] [B] Preview bar says "nothing you do here is saved", but comments and the helpful rating are saved to the real guide. Repro: Preview → A teammate → comment → Exit. Shot: pv-guide-teammate.jpg
- [ ] [P2] [B] Offline: Try again turns Copy link on while still offline; Copy code, Print and Download PDF ignore offline. Shot: offline-tryagain.jpg
- [ ] [P2] [B] Signed-out header differs: video and guide have Language, Log in, Sign up free; documents have only the logo, no way to log in. Shot: rec-7.jpg vs rec-2.jpg
- [ ] [P2] [B] Gate copy says "guide" for videos and documents too ("Sign in to view this guide" on a video, "or the guide was moved" on a document). Should use the item's kind. Shot: rec-4.jpg, linkoff-a-invite.jpg
- [ ] [P2] [B] "Go to Snaplore" on a dead link drops a signed-out visitor into Acme's Library with all spaces. Shot: go-to-snaplore.jpg
- [ ] [P2] [B] Free plan: what you share carries no "Made with Snaplore" mark on video, guide or document pages; only the embed preview has a watermark. Contradicts the plan table and the upgrade dialog. Shot: free-out-g-export.jpg
- [ ] [P2] [B] Free plan: the invite field offers groups ("Design team") and guides offer Ukrainian / German, though Free has no members and original language only. Shot: free-groups.jpg, plan-free-share.jpg
- [ ] [P2] [B] Reader in the guide's Article: picking Ukrainian or German changes nothing (title stays English, no "translated from… Show original" line). The Video format does both. Shot: reader-uk.jpg
- [ ] [P2] [B] "View as someone else" is still Ihor: Ihor's avatar, breadcrumb "Private" on a shared guide, "Your answer goes to Ihor" to Ihor, comments posted as Ihor Bilyi. Needs a real second person. Shot: rec-1.jpg
- [ ] [P2] [B] Video side panel › Reply does nothing for reviewers; the same Reply in Article and documents opens a field. Shot: rec-0-Comments.jpg
- [ ] [P2] [B] Completion screen at 1280×720: after No, the card touches the top of the player and "Replay from start" is hidden under the control bar. Shot: help-end-1280x720.jpg
- [ ] [P2] [B] "Private files · Only you can see these", yet Share on anything there starts at "Anyone with the link · No sign-in needed" with no warning. Shot: list-share-folder.jpg
- [ ] [P2] [B] Document waiting for review: header says "Published today" next to the "Waiting for review" badge and Approve; Share gives a working Copy link with no note that recipients get "isn't shared yet". Repro: Your first week at Acme. Shot: waiting-before.jpg, host-d-weekone.jpg

**P3**
- [ ] [P3] [B] QR poster always says "Scan for a quick guide", also for plain videos and documents. Shot: doc-export.jpg
- [ ] [P3] [B] Export with no format ticked: Download PDF is disabled but Print works, "opens nothing yet". Shot: none-Export.jpg
- [ ] [P3] [B] Embed with nothing ticked still previews an article and shows code. Shot: none-Embed.jpg
- [ ] [P3] [B] Unpublished changes dot is pink-violet in the header and coral in the Share note. Shot: doc-unpublished.jpg
- [ ] [P3] [B] Embed on a document says "No Snaplore watermark on the player"; documents have no player. Shot: doc-embed.jpg
- [ ] [P3] [B] Copy code uses the link icon; should be the copy icon. Shot: embed-fixed.jpg
- [ ] [P3] [B] "Was this helpful?": No, then No again before Send doesn't take the rating back; Skip still says "Ihor will see what was missing". Shot: help-no.jpg, help-sent.jpg
- [ ] [P3] [B] Completion screen asks the question twice at once (on the player and in the card right below it). Shot: help-end.jpg
- [ ] [P3] [B] "Updated Today" on guides, "Updated today" on documents. Shot: rec-1.jpg, rec-7.jpg
- [ ] [P3] [B] Check marks in the Language menu are black for guides, coral for plain videos; the two menus also differ in layout. Shot: rec-1-lang.jpg, rec-0-lang.jpg
- [ ] [P3] [B] Share popover from low cards and rows opens below the window; Copy link needs a page scroll. Shot: lib-card-last.jpg, list-share-last.jpg

**Dec 15 items re-checked**
- Plain video, Article chip on by default: still open (and the chips have no effect, see P1)
- Offline Try again turns the link ready; Embed and QR ignore offline: still open
- Access level and invited people reset on reopen: still open (groups now persist, but flip the access level)
- Invite accepts any text, duplicates, no roles, no pending state: changed (roles and "Invited · gets an email" added; validation and duplicates still open)
- No way to turn a link off: fixed (gaps while off listed above)
- Folder Share… opens the video popover with chips: still open
- QR Print enabled with no format picked: still open
- No warning sharing something in Private: still open
- Share on a draft copies a link that opens "isn't published yet": changed (Share now publishes the draft; still true for documents waiting for review)
- "Artic…" chip truncated in list view: fixed
- Signed-out document has only Sign up: still open, and that Sign up is now dead
- Video side panel Reply does nothing: still open
- "View as someone else" only affects the video page: changed (documents follow it too; Library menus not re-checked)
- Esc doesn't close Upgrade: still open


## Cross-screen consistency

**Coverage**
- Code search over all of src/ (colours, strokes, opacity, 5,800 extracted strings), then browser checks.
- All 46 Review jumps in sequence, 17 of them again on a clean URL. Simulate: offline, loading, viewer, signed out on Home / Library / video / document where relevant ("New account" via its jumps). All 62 `?tour=final` steps, all `?tour` steps.
- 31 dialogs measured (title, padding, buttons, Esc, outside click, focus). Settings, Trash and document dialogs were opened by clicks; item and space dialogs through the store. 20 menus measured. Icon-only tooltips hovered on 17 screens.
- 12 screens at 1280×800, 1440×900, 1920×1080.
- OK: outside click closes all 31 dialogs; Esc closed every menu measured; every icon-only button has a tooltip (player bar uses its own); Geist only; no scroll leak behind the Archive dialog; toast timer bar coral and Undo inside the toast; no "Generate chapters", no "paragraph", no three-dot "..." in UI copy; no layout break at 1920.
- Not reached: Share › Reset link, embed preview, version restore, skill remove, "Write with AI", member remove/recover, group delete dialogs (code only); card and space ··· menus; player speed menu; form error styles; camera blocked / no mic / fast clock / microphone-disconnect toggles; `?motion`; Figma frames in `?tour` (blocked on purpose).

**P1**
- [ ] [P1] [B] ?tour=final › S11 → S20: Space settings (Sources) stays open on top of S12, S13 … S20 (Profile, Sessions, Members, Groups, Plan, account menu); it only goes away on the Free step, then returns. S12 "Members" shows the Sources tab. Repro: `?tour=final`, press Next from S11. Shot: tour-20.jpg to tour-31.jpg
- [ ] [P1] [B] ?tour=final › S20 → G2: the ⌘K palette stays open over G1 "Sort the library" and G2 "Languages menu". Shot: tour-32.jpg, tour-33.jpg
- [ ] [P1] [B] Review › Sign-in page (Claude Desktop / Copilot): the consent page stays over every later jump, so Home, Trash, Inbox and the rest look broken; Esc doesn't close it, only its own Cancel / Allow, which sit below the fold at 900 px. Repro: jump to Sign-in page, then Trash. Shot: consent-sticks.jpg
- [ ] [P1] [B] Spaces at 1280: the Name column is about 70 px, so spaces can't be told apart ("Events · …", "Growth · …" twice) while other columns have spare room. Shot: r1280-spaces.jpg

**P2**
- [ ] [P2] [B] ?tour=final › G6 → G8: the Agent permissions dialog stays open over "Guide chapters with marks", "Share · link role + language" and "Share › Embed". Shot: tour-45.jpg, tour-46.jpg, tour-48.jpg
- [ ] [P2] [B] ?tour=final › Share: the "Embed tab" and "Export tab" steps both land on the Share tab. Shot: tour-59.jpg, tour-60.jpg
- [ ] [P2] [B] Review › Guide page: leaves `?vpanel=guide` in the URL, so later jumps show plain videos as guides (Video / Article / Slides / Skill switch, "Was this guide helpful?"). Repro: Guide page, then "Just recorded · no chapters". Shot: jump-07.jpg vs clean-01.jpg
- [ ] [P2] [B] Dialogs › Esc: 28 of 31 dialogs ignore Esc, even with a field focused (Archive, Move, Merge, Create space, Upgrade, Invite, Change password, Delete forever, Cancel subscription…). Only Rename, New folder and Mark as out of date close.
- [ ] [P2] [B] Video page › any dialog: Space plays the video behind it. Repro: open Archive, Move or Upgrade on a video, press Space, timer runs. Shot: keys-behind-dialog.jpg
- [ ] [P2] [B] Browser Back leaves the prototype: no screen has its own URL or history entry. Repro: Library → Drafts → Back.
- [ ] [P2] [B] Settings › Members at 1280: names and emails cut ("Ihor …", "Daniel Ok…", "ihor@acme…") while Groups has empty space. Shot: r1280-members.jpg
- [ ] [P2] [B] Sidebar at every width: long names are chopped mid-letter with no "…" ("Billing settings walkthroug", "Engineering handboo"). `.nav-label` in index.css overrides truncate. Shot: r1280-members.jpg
- [ ] [P2] [B] Members and seats: Settings › Members says "12 members" and "3 of 5 creator seats used", Plan says "14 of 15 seats", the account menu says "24 members". Shot: r1280-members.jpg, r1280-plan.jpg, menu-account.jpg
- [ ] [P2] [B] Your role: account menu says "Admin at Acme Inc.", Settings › Members says Owner. Shot: menu-account.jpg
- [ ] [P2] [B] Comment counts: cards promise 27 (Set up SSO), 38 (Slack), 12 (Onboard) and 3 (How to invite your team), but the pages show no comments.
- [ ] [P2] [B] Inbox: sidebar badge says 5, Home's Inbox says 8, with different contents. Shot: r1280-home.jpg
- [ ] [P2] [B] Document cards: most show the same preview text, "How plans are billed", which isn't in the document (Your first week, Release notes, Payments help center). Shot: r1920-library.jpg
- [ ] [P2] [B] Companies: account menu lists Acme Inc., Northwind Labs, Bloom Studio; the AI client sign-in page lists Acme and Northwind Studio. Shot: menu-account.jpg, jump-33.jpg
- [ ] [P2] [B] Menus: rows are 36 px, weight 500, 16 px icons in almost every menu (sort, filters, ···, account), not 40 / 600 / 18. Fix once in `Menu` (ui.tsx), then the account menu and pages.tsx pickers.
- [ ] [P2] [B] Dialog titles: 18 in 16 dialogs, 16 in 14 (Rename, New folder, Out of date, Change email / password, two-factor, Invite, Create user, Disconnect, Delete forever…), 20 in "What each role can do".
- [ ] [P2] [B] AI client sign-in page: the Acme tile is solid blue (#2E5BFF); it is black everywhere else. Shot: jump-33.jpg
- [ ] [P2] [B] Side panel tabs (Chapters / Transcript / Comments) and Spaces (All / Joined / Pinned) are still pills; every other tab set is underlined. Shot: r1280-video.jpg, r1280-spaces.jpg
- [ ] [P2] [B] Black used where coral is the rule: Archive space (item Archive is coral), Connect in AI clients, the selected 30 days chip in Security, the active Members filter. Shot: dlg-spaceArchive.jpg, jump-32.jpg, jump-31.jpg
- [ ] [P2] [B] Disabled buttons use opacity: Save changes in Profile (0.5 on top of the disabled colour), Delete space (0.4). [C] also Toggle in ui.tsx, Doc.tsx 1066 / 1194 / 1236, Watch.tsx 2215-2246, sessions.tsx 53, pages.tsx 636, rte.tsx 386.
- [ ] [P2] [B] ⌘K results say "Personal" for Private items (`search.ts:92`). Shot: cmdk-personal.jpg
- [ ] [P2] [B] "Workspace" is still shown: Settings sidebar heading, the cancelled-plan banner and ⌘K "Workspace members". [C] also the Cancel subscription text and the "How to invite your team" intro. Shot: jump-27.jpg, cmdk-personal.jpg
- [ ] [P2] [B] Gate pages call a plain video a "guide" ("Sign in to view this guide", "You need access to this guide") and show Ihor's full app sidebar, though the visitor is signed out or is sam@gmail.com. Shot: clean-05.jpg, clean-06.jpg
- [ ] [P2] [C] Settings › Preferences: "Open new recordings as a guide" contradicts the rule that a video stays a video.

**P3**
- [ ] [P3] [B] ⌘K opens the palette on top of an open dialog, leaving two stacked layers. Shot: cmdk-over-dialog.jpg
- [ ] [P3] [B] Search · nothing found jump throws "t.closest is not a function".
- [ ] [P3] [B] Archived / read-only document: React duplicate-key error when a list is followed by another block (`Doc.tsx:318-323`). Repro: open "Release notes: November".
- [ ] [P3] [B] Simulate › Offline on, then off: "Upload paused" and "Back online" are on screen together, and both show when nothing is uploading. Shot: sim-loading-home.jpg
- [ ] [P3] [B] Library list at 1280: Updated is cut ("2 days…", "Yester…"). Shot: r1280-list.jpg
- [ ] [P3] [B] 1920: Library, Spaces and space pages stay left-aligned with a wide empty strip on the right, while Home is centred. Shot: r1920-library.jpg, r1920-home.jpg
- [ ] [P3] [B] Space count: sidebar says 300, Settings › Spaces says "301 spaces in Acme" (it counts Private).
- [ ] [P3] [B] Inbox places items in the wrong space: "Set up SSO with Okta · Product" is in Support, "Export the monthly report · Support" is in Sales. "Billing settings walkthrough: Transcript and chapters are done", but it has no chapters. Shot: inbox.jpg
- [ ] [P3] [C] "Today" is fixed at Dec 10 for spaces (`spacesData.ts` NOW), while items carry dates up to Dec 18 and Retention uses the real date.
- [ ] [P3] [B] Spaces list: spaces "Created by You" offer Join as if you were never in them. Shot: r1280-spaces.jpg
- [ ] [P3] [B] Dialog details differ: Agent permissions has 32 px buttons, others 40; the X is on some dialogs with Cancel and not others; Move dialog doesn't focus its search field.
- [ ] [P3] [B] Approve / Decline order flips: Home has Decline then Approve, the Inbox sheet has Approve then Decline. Shot: inbox.jpg
- [ ] [P3] [C] Icon strokes off 1.75: the link / copy icon in the Share split button is 1.5 (`Watch.tsx:1348-1349`), checkbox ticks are 2.5.
- [ ] [P3] [B] Company name: "Acme Inc." in the account row and Settings, "Acme" everywhere else.
- [ ] [P3] [B] Date style: videos and guides say "Updated Today" / "Updated Just now", documents "Updated today"; ages are "4 min ago" on the agent bar and "4m ago" in the Inbox. Shot: r1280-article.jpg, r1280-doc.jpg, inbox.jpg
- [ ] [P3] [C] "Move to trash" / "moved to trash" vs "Trash" / "moved to Trash" (sources, users, drafts).
- [ ] [P3] [C] "Steps" as a heading in the guide's Skill tab (`skill.tsx:213`) and "A step is missing" in the rating reasons. HANDOFF lists both, so Ihor to decide if they stay.
- [ ] [P3] [B] Tour tips are out of date: G3 describes a Narration bar that was removed, G4 says "Amber banner" (it is coral now).

**Dec 15 items re-checked**
- Esc doesn't close Create space, Move, Upgrade: still open (and 25 more)
- Space / K / F / M drive the player behind a dialog: still open for Space; K, F, M not confirmed
- Sidebar names clip without "…": still open
- Two different Inboxes (sidebar 4, Home 7): still open, now 5 and 8
- Card comment counts don't match: still open
- Inbox names the wrong space for Set up SSO: still open
- Fake Chrome avatar "M": still open
- "Upload paused" toast when nothing uploads: still open
- "Open new recordings as a guide" preference: still open
- Signed-out document has only Sign up: still open, and it sits in the comments area; the top bar has no Log in or Sign up
- "3 of 5 seats" static: changed, still there as "creator seats" and now contradicts Plan
- Duplicate-key warnings: changed, one source found in read-only documents; Duplicate itself not retested
- "View as someone else" only affects the video page: changed, documents respond too; Library looks unchanged
