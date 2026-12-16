# Prototype QA · missed states and broken functionality

Dec 15 · main `ef0c846` · live ihorbilyi.github.io/snaplore-proto
`[B]` = reproduced in the browser · `[C]` = read in the code
Out of scope: real backend, empty states (covered Dec 15)

## Fixed during this pass
- [x] Leaving any video or guide page white-screened the app (hook after early return, `Watch.tsx`). Pushed `ef0c846`, verified on live.

## Critical · breaks a demo path or loses things
- [ ] [B] Move a folder into itself: Move dialog lets you pick the folder being moved; it vanishes from Private
- [ ] [B] Two folders with the same name share one slug, so both show the same contents (New folder on a folder page)
- [ ] [B] New folder on a folder page makes a sibling in Private, nothing appears where you are (no sub-folders)
- [ ] [B] Record pressed while a recording runs opens the start popup again; Start recording resets the running one
- [ ] [B] No recording indicator in the app tab while recording (bar only on the host tab)
- [ ] [B] Home Inbox "Video changed, check chapters 3–4" is hard-coded to the first guide: shows on a guide made seconds ago, can't be dismissed, Review shows nothing changed
- [ ] [B] Free limits bypassed: Duplicate (5 guides of 3), Guide from a file, Record on first-time Home; 5 min length limit never enforced
- [ ] [B] Free and Pro: Library still lists 10 teammates' items, Shared 8, Inbox sheet shows requests to join spaces
- [ ] [B] Trash "Deleted forever in N days" hits 0 and negative from the 11th row
- [ ] [C] Delete space says "can't undo" but its items land in Trash and restore into a space that no longer exists

## High · permissions (nothing checks who you are)
- [ ] [B] Other people's documents are fully editable (title + body), e.g. Sofia's "How billing works"
- [ ] [B] Other people's videos: Rename, Trim, Find chapters again, Move, Trash, Share all available
- [ ] [C] Space role "Can view" changes nothing on items; only Space settings' approvals toggle respects it
- [ ] [C] Space settings: name, description, visibility editable and saved by non-admins
- [ ] [C] Archived space is "read-only" by banner only: cards keep Rename, Move, Trash; video pages keep comments and edit
- [ ] [B] "View as someone else" only affects the video page; Library menus keep Rename, Move, Trash
- [ ] [B] Author can approve own document ("Sent for approval by you" + Approve)
- [ ] [C] Move dialog offers spaces where you can only view; Create menu too
- [ ] [C] Settings: any member can change workspace retention, roles (incl. own Owner), integrations
- [ ] [C] Private space gets Space settings (rename "Private", Members tab)
- [ ] [C] Bulk select in Shared: trash or move other people's items

## High · missing states
**Video page**
- [ ] [C] Item not found = bare "Not found" text; no page for deleted, expired or moved
- [ ] [B] Item in Trash opens as a normal page: no "In trash" banner, no Restore
- [ ] [C] Side panel Transcript has no loading state after stop (lines show while `transcribing`); no failed state; "Try again" is a toast
- [ ] [C] Player: loading, failed, still processing not simulated (HANDOFF P03–P05)
- [ ] [B] Make a guide: no cancel, no failure state, allowed while the video is still processing
- [ ] [C] Find chapters / Find the rest: no failure state, no cancel
- [ ] [C] Upload a video: toast only everywhere (no dialog, progress, failed, wrong file type, too large)
- [ ] [C] Expired recording (retention reached 0): no state; nothing ever expires
- [ ] [B] Guide whose source video is trashed or deleted: no notice

**Documents**
- [ ] [C] No Published / Approved badge, no approver or date; no Unpublish; no withdraw from review
- [ ] [B] Editing an approved document keeps it approved (no re-review)
- [ ] [C] Request changes: no reason field, author sees only "Draft"
- [ ] [C] Share on a draft copies a link that opens "isn't published yet"; no warning
- [ ] [C] No saving / saved / offline indicator while typing
- [ ] [C] Editor gaps: no bold, links, numbered list, block reorder, cross-block selection; multi-line paste collapses to one line
- [ ] [C] AI writer: no failure state; no videos = empty "Pick a video" menu; not plan-gated (Ask is Pro)
- [ ] [C] Image upload is fake (always the same image), no progress or error
- [ ] [C] Moving a document into an approvals space silently turns Published into Draft

**Share**
- [ ] [B] Plain video (no article): Article chip is on by default
- [ ] [B] Offline: Try again turns the link "ready" while still offline; Embed and QR ignore offline
- [ ] [C] Access level and invited people reset every time the popover opens; they don't drive what the recipient sees
- [ ] [C] Invite: any text accepted, duplicates allowed, no roles, no pending state
- [ ] [C] No way to turn a link off, though recipients have a "Link no longer works" screen
- [ ] [B] Folder Share… (list view) opens the video popover with Video / Article / Slides chips
- [ ] [C] QR: Print enabled with no format picked (Download is disabled)
- [ ] [C] No warning when sharing something that sits in Private or a private space

**Library, folders, trash**
- [ ] [B] Filters Updated, Length, Sharing do nothing (15 of 15 after each)
- [ ] [C] Trash: no Empty trash, no bulk restore, no kind icon, no sort; shows other people's items
- [ ] [C] Trashing a folder leaves its contents live but folderless
- [ ] [C] Selection bar Download says "recordings" for folders and documents; toast only
- [ ] [C] Loading skeleton only in Library; Home, Spaces, video page, Inbox have none
- [ ] [C] No error state anywhere for a failed load
- [ ] [C] New folder / New space: empty name silently becomes "Untitled…", duplicates allowed

**Spaces**
- [ ] [C] Space settings: member roles and notification toggles reset on reopen; closing with unsaved changes has no prompt
- [ ] [C] Members list shows 7 at most (a 24-member space has no full list or search)
- [ ] [C] Invite people = "link copied" toast; Settings › Invite members the same
- [ ] [C] Requested access: no cancel; Leave space on a private space has no confirm
- [ ] [C] Visibility to Public: no confirmation
- [ ] [C] Missing space says "This space was archived" for deleted ones too
- [ ] [B] An open space lists all 300 folders in the sidebar, pushing Private off screen

**Inbox and Home**
- [ ] [B] Two different Inboxes: sidebar 4 (comments, shares, ready), Home 7 (reviews, expiring, requests, mentions)
- [ ] [C] Approve in Home doesn't add the member; in the sheet it does; no Undo in either
- [ ] [C] Reply in the Inbox sheet never reaches the video's comments
- [ ] [C] No mark unread, dismiss or delete; no long-list state
- [ ] [C] Home card ··· → Move to trash has no Undo toast (Library has)
- [ ] [C] Mention "Reply" opens the video, not the comment

**Plans**
- [ ] [C] Upgrade only steps to the next tier (Free can't pick Team); no downgrade; Enterprise has no contact step
- [ ] [C] No billing: card, invoices, seats ("3 of 5 seats" static)
- [ ] [C] Team "3 languages" not enforced (all 5 selectable); `analytics`, `approvals`, `branding` gates unused (stats open on Free)
- [ ] [C] Over-limit after a downgrade: no state beyond the usage line
- [ ] [B] Create menu "Space" row has no Team tag on Free
- [ ] [B] Free Library holds an 18:40 video (limit 5 min)

**Recording**
- [ ] [C] No discard / restart; only Stop and save
- [ ] [C] Offline while recording = toast only; "Upload paused" toast also fires when nothing uploads
- [ ] [C] No state for Chrome's "Stop sharing", closed tab, long recording
- [ ] [C] Re-record a chapter from the video page just reopens the extension

## Medium · dead or toast-only controls
- [ ] [C] Video side panel comments: Reply does nothing; no edit / delete on your own comment; no send button
- [ ] [C] Reactions: local only, reset on leaving; More reactions dead
- [ ] [C] Profile: Change photo dead; Email and Workspace URL look editable but aren't; name / language / workspace name save nowhere
- [ ] [C] Preferences and Notifications toggles reset on tab switch and drive nothing
- [ ] [C] Preference "Open new recordings as a guide" contradicts Video ≠ Guide
- [ ] [C] Account menu: Keyboard shortcuts, Help, What's new, Create or join workspace, Log out = toasts
- [ ] [C] Create menu: Guide from existing videos just opens the space (no pick mode)
- [ ] [C] Copy link, Download, Download PDF, Print, Show all viewers, Regenerate = toasts
- [ ] [C] Language switch changes the label only
- [ ] [C] Retention period (90 days / 1 year / 2 years) doesn't change what expires; no confirm when shortening

## Medium · interaction
- [ ] [B] Esc doesn't close Create space, Move, Upgrade (only when an input has focus)
- [ ] [B] Space / K / F / M still drive the player behind an open dialog
- [ ] [C] No focus trap in dialogs; cards and rows aren't keyboard reachable
- [ ] [B] 1100 px window: Plan table and Upgrade button cut off, no scroll
- [ ] [B] Sidebar names clip without "…" (spaces, private files)
- [ ] [B] Share popover from the list view: "Artic…" chip truncated
- [ ] [B] After Stop the sidebar peeks over the new video (cursor rests on the rail)
- [ ] [B] Signed-out document: only Sign up (video page has Log in + Sign up free)

## Low · data and copy
- [ ] [B] Inbox says "Set up SSO with Okta · Product"; the video is in Support (same for Export the monthly report)
- [ ] [C] Card comment counts (27) don't match the comments shown (3)
- [ ] [B] Fake Chrome avatar is "M", user is Ihor
- [ ] [B] React duplicate-key warnings after Duplicate
- [ ] [C] `Library.tsx` has a search state with no field; routes recent / favourites / later unreachable
- [ ] [C] Plan badge hard-codes "of 25"
