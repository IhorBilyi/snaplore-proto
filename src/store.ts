import { useSyncExternalStore } from 'react'
import { initialItems, IMG, mkChapters, type GuideLang, type Item } from './data'
import { ARCHIVED, NOTIFS, PERSONAL, SPACES, type Notif, type Space } from './spacesData'
import { SEED_GROUPS, descendantIds, type DocGroup } from './tree'
import { SEED_CONNECTIONS, seedSourceDocs, type Connection } from './sourcesData'
import { GROUPS, ITEM_GROUPS, USERS, seedSpaceGroups, type GroupAccess, type UserGroup, type WsUser } from './usersData'

export type Phase = 'idle' | 'starting' | 'picker' | 'countdown' | 'recording' | 'paused' | 'saving'
/* recent / favourites / later are the smart views in the Library panel (Figma P11) */
export type LibView = 'trash' | 'shared' | 'recent' | 'favourites' | 'later'
export type SettingsTab = 'profile' | 'preferences' | 'notifications' | 'sessions' | 'ai-clients' | 'general' | 'members' | 'spaces' | 'plan' | 'integrations' | 'retention' | 'groups' | 'security'
/* Review panel opens a nav popover or dialog directly */
export type NavDemo = null | 'account' | 'notifs' | 'create' | 'space-menu' | 'space-settings' | 'flyout' | 'filter' | 'overlay' | 'ask'
export type NavItemId = 'home' | 'library' | 'drafts' | 'shared' | 'ask' | 'trash'
export type Route =
  | { name: 'library'; folder?: string; view?: LibView; space?: string; sfolder?: string }
  | { name: 'settings'; tab?: SettingsTab }
  | { name: 'home' }
  /* Drafts (Ihor Dec 18, doc S4): every document that isn't published yet, with search + Space / Creator / Type filters */
  | { name: 'drafts'; tab?: 'all' | 'agents' }
  | { name: 'spaces' }
  | { name: 'space-folders'; space: string }
  | { name: 'watch'; id: string; format?: 'video' | 'article' | 'guide' | 'slides' | 'skill'; t?: number }
  | { name: 'ask'; q?: string; n?: number }

/* Review panel jumps into an Ask state: prefill (and optionally submit) the field */
export type AskDemo = { where: 'library' | 'video'; q?: string; submit?: boolean }

/* What a recipient hits when the link is limited or off */
export type Gate = null | 'signin' | 'noaccess' | 'off'

export type State = {
  activeTab: 'host' | 'app'
  appTab: boolean
  route: Route
  popup: boolean
  phase: Phase
  time: number
  markers: number[]
  countdown: number
  micLost: boolean
  chapterWindow: boolean
  rerecord: number | null
  source: 'Full screen' | 'Window' | 'Current tab'
  camera: boolean
  mic: boolean
  cameraName: string
  micName: string
  sim: { cameraBlocked: boolean; noMic: boolean; offline: boolean; viewer: boolean; signedOut: boolean; empty: boolean; loading: boolean; fast: boolean }
  gate: Gate
  items: Item[]
  lastId: string | null
  titles: string[]
  review: boolean
  /* Playing-chapter look being evaluated (Ihor Dec 3): 'u2' = coral tile outline always, details in a 1px grey card; 'card' = coral-bordered card */
  playStyle: 'u2' | 'card'
  askDemo: AskDemo | null
  askHistory: string[]
  /* N06 nav: sidebar (240) ⇄ rail (76). Video pages always show the rail; expanding there opens the sidebar over the page. */
  navOpen: boolean
  /** Video/Guide pages keep their own pin: collapsed by default; pinned = full width, takes layout space (Ihor Dec 9) */
  navVideoOpen: boolean
  /* Sidebar collapse idea being evaluated (Ihor Dec 7): a same rows · b tidy rail · c peek */
  navStyle: 'a' | 'b' | 'c'
  spaces: Space[]
  /* Archived spaces (M04/M12): out of the sidebar, read-only, back via Unarchive */
  archivedSpaces: Space[]
  /* Archive (M10) / Delete (M11) confirmation open for a space */
  spaceConfirm: null | { kind: 'archive' | 'delete'; id: string }
  pinnedSpaces: string[]
  recentSpaces: string[]
  notifs: Notif[]
  navDemo: NavDemo
  navDemoN: number
  /* Space the next recording saves to: set when Record is pressed inside a space. null = personal space. */
  recordSpace: string | null
  /* Folder the next recording saves into: set when Record is pressed on an empty folder's starter card */
  recordFolder: { folder?: string; sfolder?: string } | null
  /* Item whose "Move to space" dialog is open */
  moveFor: string[] | null
  /* Nested documents (doc S6): groups in a space's sidebar tree, and the document whose Merge into… dialog is open */
  docGroups: DocGroup[]
  mergeFor: string | null
  /* Context menu dialogs (menuActions.tsx): Rename, New folder in a space ('me' = Private), Create a space */
  renameFor: string | null
  /* Archive (doc S7, archive.tsx): the item whose Archive dialog is open, and the space pages' Show archived switch */
  archiveFor: string | null
  showArchived: boolean
  /* Mark as out of date dialog (doc G4, outdated.tsx) */
  staleFor: string | null
  /* Approve a guide an AI agent recorded (doc G5, agentrec.tsx) */
  agentApproveFor: string | null
  newFolderIn: string | null
  newSpace: boolean
  /* View as reader (Version B): the owner previews their guide as a teammate who can only view it */
  readerPreview: boolean
  /* Share › Preview (Ihor Dec 16): the owner sees the shared link the way a recipient does.
     as = who they look at it as; back = where Exit preview returns (the Share popover reopens there); was = sim before */
  sharePreview: null | { id: string; as: 'link' | 'teammate'; back: Route; was: { viewer: boolean; signedOut: boolean } }
  /* Reopen the Share popover for this item (after Exit preview) */
  shareOpenFor: string | null
  /* Settings › Retention: how long recordings are kept ('forever' | '2y' | '1y' | '90d') */
  retention: 'forever' | '2y' | '1y' | '90d'
  /* Settings › Retention › Trash (doc G11, Figma R1): days things stay in Trash before they are deleted forever. Team and up; Free/Pro = 30 */
  trashDays: 7 | 14 | 30 | 60 | 90
  /* Open the Library with the Expiring filter on (Settings › Retention link) */
  libExpiring: boolean
  /* Record on your phone (Version B): the QR dialog, open for this space ('me' = Private) */
  phoneFor: string | null
  /* Plan (Version B): Free / Pro / Team / Enterprise, switched in the Review panel. Team = the full demo. */
  plan: 'free' | 'pro' | 'team' | 'enterprise'
  /* Subscription (doc S19, billing.tsx): billing cycle and a cancel that takes effect at the end of the period */
  billing: { cycle: 'monthly' | 'yearly'; cancelled: boolean }
  /* Upgrade moment open (plans.tsx); then = what it interrupted, carried on after Switch */
  upgrade: null | { reason: 'recordings' | 'guides' | 'length' | 'ask' | 'spaces' | 'qr' | 'languages' | 'languagesAll' | 'branding' | 'mark'; then?: () => void }
  /* Signed-out visitor: the sign-up dialog (Figma VP/Sign-up dialog 1305:23917). 'comment' = opened from the comment field */
  signup: null | 'comment' | 'header'
  /* Languages (doc G2): the visitor's browser language, simulated by the Review panel (a shared guide opens in it) */
  readerLang: string | null
  /* "Was this helpful?" (doc G9): a reader's rating of a guide, by item id. Readers only, never shown to the author */
  helpful: Record<string, { vote: 'up' | 'down'; reasons?: string[]; note?: string; sent?: boolean }>
  /* Settings › Profile (doc S13): personal details, sign-in email (with a pending change until the link is
     confirmed; the old email keeps working and the change can be cancelled) and when the password was last changed */
  /* Connected sources (doc S11): GitHub / Bitbucket / Google Docs / Confluence connections per space, see sources.tsx */
  connections: Connection[]
  profile: { first: string; last: string; org: string; title: string; birth: string; email: string; pendingEmail: string | null; pwChanged: string }
  /* Doc S17: everyone in the workspace, with role + status (Settings › Members) */
  users: WsUser[]
  /* Settings › Security (doc G10): company-wide two-factor rule and session timeout in days */
  security: { require2FA: boolean; timeoutDays: number }
  /* Settings › Members opens with the Two-factor filter on Off (from Security's "See in Members") */
  membersNo2FA: boolean
  /* Doc S18: user groups (Settings › Groups), the spaces each group is in (same data as a space's Members tab),
     and the videos / guides / documents shared with a group */
  groups: UserGroup[]
  spaceGroups: Record<string, GroupAccess[]>
  itemGroups: Record<string, string[]>
}

/* ?start=library (Ihor Dec 11): open straight on the signed-in Library, skipping the extension start page.
   Only for the first load (and reloads of that link); Review panel resets still go back to the normal start. */
const startParam = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('start') : null
const startLibrary = startParam === 'library'
/* Ihor Dec 15: the bare URL opens on the signed-in Home. ?start=extension keeps the old extension start page. */
const startHome = startParam !== 'extension'
const init = (first = false): State => ({
  playStyle: 'u2', ...(typeof location !== 'undefined' && (new URLSearchParams(location.search).has('w03') || new URLSearchParams(location.search).has('vpanel') || new URLSearchParams(location.search).has('tilehover') || new URLSearchParams(location.search).has('transcript')) ? { activeTab: 'app' as const, appTab: true, route: { name: 'watch' as const, id: 'r-export', format: 'guide' as const } } : first && startLibrary ? { activeTab: 'app' as const, appTab: true, route: { name: 'library' as const } } : first && startHome ? { activeTab: 'app' as const, appTab: true, route: { name: 'home' as const } } : { activeTab: 'host' as const, appTab: false, route: { name: 'library' as const } }),
  popup: false, phase: 'idle', time: 0, markers: [], countdown: 3, micLost: false,
  chapterWindow: false, rerecord: null,
  source: 'Full screen', camera: true, mic: true, cameraName: 'FaceTime HD Camera', micName: 'MacBook Air Microphone',
  sim: { cameraBlocked: false, noMic: false, offline: false, viewer: false, signedOut: false, empty: false, loading: false, fast: false },
  gate: null,
  signup: null, readerLang: null, helpful: {},
  items: [...initialItems, ...seedSourceDocs()], connections: SEED_CONNECTIONS.map((c) => ({ ...c, pending: c.pending && [...c.pending] })), lastId: null, titles: [], review: false,
  askDemo: null, askHistory: ['How do I export the monthly report?', 'Which plan includes SSO?'],
  navOpen: true, navVideoOpen: false, navStyle: 'c', spaces: SPACES, archivedSpaces: ARCHIVED, spaceConfirm: null, pinnedSpaces: ['me', 's0', 's1', 's2', 's3', 's4', 's5'], recentSpaces: ['s6', 's7'], notifs: NOTIFS, navDemo: null, navDemoN: 0,
  recordSpace: null, recordFolder: null, moveFor: null, docGroups: SEED_GROUPS, mergeFor: null, renameFor: null, archiveFor: null, showArchived: false, staleFor: null, agentApproveFor: null, newFolderIn: null, newSpace: false, readerPreview: false, sharePreview: null, shareOpenFor: null, retention: '1y', trashDays: 30, libExpiring: false, phoneFor: null, plan: 'team', billing: { cycle: 'monthly', cancelled: false }, upgrade: null,
  profile: { first: 'Ihor', last: 'Bilyi', org: 'Acme', title: 'Product designer', birth: '1992-04-17', email: 'ihor@acme.com', pendingEmail: null, pwChanged: '3 months ago' },
  users: USERS, security: { require2FA: false, timeoutDays: 30 }, membersNo2FA: false, groups: GROUPS, spaceGroups: seedSpaceGroups(SPACES), itemGroups: ITEM_GROUPS,
})

let state = init(true)
const subs = new Set<() => void>()
export const get = () => state
export const set = (p: Partial<State> | ((s: State) => Partial<State>)) => {
  state = { ...state, ...(typeof p === 'function' ? p(state) : p) }
  subs.forEach((f) => f())
}
export const reset = () => { state = { ...init(), review: state.review, plan: state.plan }; teamWorkspace = null; if (!hasSpaces(state.plan)) stripSpaces(); subs.forEach((f) => f()) }
/* Plans (Ihor Dec 15): Free and Pro have no spaces at all. Switching below Team keeps the workspace aside and moves
   everything into Private (space folders go away, their items sit loose in Private); switching back to Team or
   Enterprise puts every space and item back where it was. Anything made meanwhile stays in Private. */
const hasSpaces = (p: State['plan']) => p === 'team' || p === 'enterprise'
type Where = Pick<Item, 'space' | 'sfolder' | 'folder' | 'state'>
let teamWorkspace: (Pick<State, 'spaces' | 'archivedSpaces' | 'pinnedSpaces' | 'recentSpaces'> & { where: Map<string, Where> }) | null = null
const spaceRoute = (r: Route) => r.name === 'spaces' || r.name === 'space-folders' || (r.name === 'library' && !!r.space && r.space !== 'me')
function stripSpaces() {
  const s = state
  teamWorkspace = {
    spaces: s.spaces, archivedSpaces: s.archivedSpaces, pinnedSpaces: s.pinnedSpaces, recentSpaces: s.recentSpaces,
    where: new Map(s.items.map((i) => [i.id, { space: i.space, sfolder: i.sfolder, folder: i.folder, state: i.state }])),
  }
  state = {
    ...s, spaces: [PERSONAL], archivedSpaces: [], pinnedSpaces: ['me'], recentSpaces: [], recordSpace: 'me',
    // Approvals are Team-only too: anything waiting for review counts as published in Private
    items: s.items.map((i) => (i.kind !== 'folder' && i.space !== 'me' ? { ...i, space: 'me', sfolder: undefined, state: i.state === 'waiting' || i.state === 'approved' ? undefined : i.state } : i)),
    ...(spaceRoute(s.route) ? { route: { name: 'library' as const } } : {}),
  }
}
export const setPlan = (plan: State['plan']) => {
  const was = hasSpaces(state.plan), now = hasSpaces(plan)
  if (was && !now) stripSpaces()
  else if (!was && now && teamWorkspace) {
    const t = teamWorkspace; teamWorkspace = null
    state = { ...state, spaces: t.spaces, archivedSpaces: t.archivedSpaces, pinnedSpaces: t.pinnedSpaces, recentSpaces: t.recentSpaces,
      items: state.items.map((i) => { const w = t.where.get(i.id); return w && i.space === 'me' && w.space !== 'me' ? { ...i, ...w } : i }) }
  }
  state = { ...state, plan, billing: { ...state.billing, cancelled: false } }
  subs.forEach((f) => f())
}
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => sel(state))
}
/* "New account" (was "Empty library"): a real empty workspace, so every screen shows its own empty state:
   no videos, guides, documents or folders, empty Notifications, no spaces but Private. Switching it off puts everything back. */
let beforeEmpty: Partial<State> | null = null
export const setEmptyAccount = (v: boolean) => {
  if (v === state.sim.empty) return
  if (v) {
    const s = state
    beforeEmpty = { items: s.items, notifs: s.notifs, spaces: s.spaces, archivedSpaces: s.archivedSpaces, pinnedSpaces: s.pinnedSpaces, recentSpaces: s.recentSpaces }
    set((st) => ({
      items: st.items.filter((i) => i.folder === '_states'), notifs: [], spaces: [PERSONAL], archivedSpaces: [], pinnedSpaces: ['me'], recentSpaces: [],
      sim: { ...st.sim, empty: true }, ...(st.route.name === 'watch' || st.route.name === 'space-folders' || (st.route.name === 'library' && (st.route.space || st.route.folder)) ? { route: { name: 'home' as const } } : {}),
    }))
  } else { const b = beforeEmpty ?? {}; beforeEmpty = null; set((st) => ({ ...b, sim: { ...st.sim, empty: false } })) }
}
export const setSim = (k: keyof State['sim'], v: boolean) => (k === 'empty' ? setEmptyAccount(v) : set((s) => ({ sim: { ...s.sim, [k]: v } })))

export const updateItem = (id: string, p: Partial<Item>) =>
  set((s) => ({ items: s.items.map((i) => (i.id === id ? staleLangs(i, { ...i, ...p }) : i)) }))
/* Languages (doc G2): changing a guide's chapters re-translates the changed chapters on its own (Ihor Dec 21: everything
   auto-updates, so there is no "out of date" translation state). languages.tsx registers the runner. */
let langRunner: ((id: string, names: string[], count: number) => void) | null = null
export const setLangRunner = (f: typeof langRunner) => { langRunner = f }
export function autoTranslate(it: Item, ids: string[]): GuideLang[] | undefined {
  if (!it.langs?.length || !ids.length) return it.langs
  const names = it.langs.filter((l) => l.state !== 'translating').map((l) => l.name)
  if (names.length) setTimeout(() => langRunner?.(it.id, names, ids.length), 0)
  return it.langs.map((l) => (names.includes(l.name) ? { ...l, state: 'translating' as const, done: 0, changed: ids } : l))
}
function staleLangs(was: Item, now0: Item): Item {
  const now = staleSkill(was, now0)
  if (!now.langs?.length || !('chapters' in now) || was.chapters === now.chapters) return now
  const changed = now.chapters.filter((c) => { const o = was.chapters.find((x) => x.id === c.id); return !o || o.title !== c.title || o.desc !== c.desc || o.start !== c.start }).map((c) => c.id)
  const gone = was.chapters.some((c) => !now.chapters.find((x) => x.id === c.id))
  if (!changed.length && !gone) return now
  return { ...now, langs: autoTranslate(now, changed.length ? changed : now.chapters.map((c) => c.id)) }
}

/* Agent skill (doc G5): its Steps are the chapters, so chapter edits update the skill on their own (Ihor Dec 21: everything
   auto-updates, no "out of date" state). */
function staleSkill(was: Item, now: Item): Item {
  if (!now.skill || now.skill.state === 'making' || was.chapters === now.chapters) return now
  const same = was.chapters.length === now.chapters.length && now.chapters.every((c, i) => { const o = was.chapters[i]; return o.id === c.id && o.title === c.title && o.desc === c.desc && o.agent === c.agent })
  return same ? now : { ...now, skill: { ...now.skill, changed: false, at: 'just now' } }
}

/* Chapters from markers made while recording. No markers = no chapters. */
export const chaptersFromMarkers = (markers: number[]) => {
  if (!markers.length) return []
  const starts = [0, ...[...markers].sort((a, b) => a - b).filter((m) => m > 0.5)]
  return starts.map((start, i) => ({ title: `Chapter ${i + 1}`, start }))
}

const imgs = [IMG.stripeFull, IMG.stripeReporting, IMG.stripeInvoicing, IMG.stripeCheckout, IMG.desktop]

/* Simple workspace (Ihor Dec 8): only the Personal space, so every video lives there and Library lays them all out.
   Once there's a second space, Library becomes the list of your spaces. */
export const setSimple = () => set((s) => ({
  spaces: [PERSONAL], archivedSpaces: [], pinnedSpaces: ['me'], recentSpaces: [],
  items: s.items.map((i) => (i.kind !== 'folder' && !i.space ? { ...i, space: 'me' } : i)),
}))
/* Your spaces: the ones in the sidebar plus every space you've joined */
export const mySpaces = (s: State) => {
  const ids = [...s.pinnedSpaces, ...s.recentSpaces, ...s.spaces.filter((x) => x.access === 'joined').map((x) => x.id)]
  return ids.filter((x, i) => ids.indexOf(x) === i).map((id) => s.spaces.find((x) => x.id === id)).filter((x): x is Space => !!x)
}

/* Record from the app: inside a space, the recording saves to that space (Ihor Dec 8) */
/* The space you're in: a space page, its folders, or the space of the video you're watching. Personal ('me') otherwise. */
export const currentSpace = (s: State): string => {
  const r = s.route
  if (r.name === 'library' && r.space) return r.space
  if (r.name === 'space-folders') return r.space
  if (r.name === 'watch') return s.items.find((i) => i.id === r.id)?.space ?? 'me'
  return 'me'
}
export const startRecord = (spaceId?: unknown, at?: { folder?: string; sfolder?: string }) => set((s) => {
  // below Team there are no spaces: everything is recorded into Private
  const space = s.plan === 'free' || s.plan === 'pro' ? 'me' : typeof spaceId === 'string' ? spaceId : currentSpace(s)
  return { activeTab: 'host', popup: true, recordSpace: space, recordFolder: at?.folder || at?.sfolder ? { folder: at.folder, sfolder: at.sfolder } : null }
})

/* Called when the user stops recording: creates the new library item.
   No chapters marked = only the video. Chapters, article and slides are generated later from placeholders. */
export function finishRecording() {
  const s = get()
  const duration = Math.max(1, Math.round(s.time))
  const draft = chaptersFromMarkers(s.markers).map((c, i) => ({ ...c, title: s.titles[i] || c.title }))
  const isPlaceholder = (t: string) => /^Chapter \d+$/.test(t)
  const id = `r-new-${Date.now()}`
  const item: Item = {
    id, kind: 'recording', title: 'Welcome to Snaplore', owner: 'marta', duration,
    img: IMG.stripeFull,
    chapters: mkChapters(draft.map((c) => [c.title, Math.min(c.start, duration - 0.5)] as [string, number]), imgs).map((c) => ({ ...c, unnamed: isPlaceholder(c.title) })),
    views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', slug: 'welcome-8f2k', fresh: true,
    intro: 'A quick walkthrough to get you started.',
    space: s.recordSpace ?? 'me', ...(s.recordFolder ?? {}), article: draft.length ? undefined : false, scanned: false,
  }
  set((st) => ({
    // earlier recordings stay; only the newest one carries the New badge
    items: [item, ...st.items.map((i) => (i.fresh ? { ...i, fresh: false } : i))],
    lastId: id, phase: 'idle', appTab: true, activeTab: 'app', route: { name: 'watch', id },
    chapterWindow: false, popup: false, recordSpace: null, recordFolder: null,
  }))
  startProcessing(id)
}

/* ---------- After stop: transcript, article and chapter names arrive on their own ---------- */
const AI_NAMES = ['Open billing settings', 'Pick the plan', 'Update the card', 'Download invoices', 'Check the receipt', 'Save your changes', 'Invite the team', 'Review the result']
export const aiName = (i: number) => AI_NAMES[i % AI_NAMES.length]
const AI_DESCS = ['In the sidebar, open Settings and choose Billing.', 'Compare the plans and pick the one that fits your team.', 'Click Update card, enter the new card details and save.', 'Open Invoices and download the ones you need as PDFs.']
const find = (id: string) => get().items.find((i) => i.id === id)
const pace = (ms: number) => (get().sim.fast ? ms / 3 : ms)
const runs: Record<string, number> = {}

export function startProcessing(id: string) {
  const withArticle = find(id)?.article !== false
  updateItem(id, { transcribing: true, writing: withArticle })
  setTimeout(() => updateItem(id, { transcribing: false }), pace(7000))
  if (withArticle) setTimeout(() => updateItem(id, { writing: false }), pace(14000))
  autoName(id) // first time: automatic
}

/* Generate chapters (placeholder CTA on Guide and Slides): AI finds the chapters, then names them one by one (A2) */
export function generateChapters(id: string) {
  const it = find(id)
  if (!it || it.chapters.length || it.chaptering) return
  updateItem(id, { chaptering: true })
  setTimeout(() => {
    const cur = find(id)
    if (!cur) return
    const d = cur.duration, k = d < 40 ? 2 : d < 90 ? 3 : 4
    const starts = Array.from({ length: k }, (_, i) => Math.round((d / k) * i))
    const chapters = mkChapters(starts.map((st, i) => [`Chapter ${i + 1}`, st] as [string, number]), imgs).map((c, i) => ({ ...c, unnamed: true, desc: AI_DESCS[i % AI_DESCS.length] }))
    updateItem(id, { chaptering: false, chapters, scanned: true, findNote: undefined })
    autoName(id)
  }, pace(2600))
}

/* ··· → Find chapters again (Ihor Dec 10): Snaplore looks through the video from scratch and replaces the chapters.
   Calls back with the list before, for Undo. */
export function refindChapters(id: string, done: (before: Item['chapters']) => void) {
  const it = find(id)
  if (!it || it.chaptering || it.finding) return
  const before = it.chapters
  updateItem(id, { chapters: [], findNote: undefined })
  generateChapters(id)
  const wait = () => { const cur = find(id); if (cur && !cur.chaptering) done(before); else setTimeout(wait, 200) }
  setTimeout(wait, 200)
}

/* Add chapter (Ihor Dec 10, C02/C17): a new chapter starts at the playhead and runs to the next one, so adding inside a
   chapter splits it. Returns the new chapter's id (it opens in the editor with fresh: true), or null when a chapter
   already starts at that second. */
export const chapterStartsAt = (it: Item, t: number) => it.chapters.some((c) => Math.round(c.start) === Math.round(t))
export function addChapterAt(id: string, t: number): string | null {
  const it = find(id)
  if (!it || chapterStartsAt(it, t)) return null
  const start = Math.max(0, Math.min(Math.round(t), Math.floor(it.duration) - 1))
  const [c] = mkChapters([['', start]], [imgs[it.chapters.length % imgs.length]])
  const chapters = [...it.chapters, { ...c, fresh: true }].sort((a, b) => a.start - b.start)
  updateItem(id, { chapters, findNote: undefined, ...(it.scanned === undefined && !it.chapters.length ? { scanned: false } : {}) })
  return c.id
}
export const dropChapter = (id: string, cid: string) => { const it = find(id); if (it) updateItem(id, { chapters: it.chapters.filter((c) => c.id !== cid) }) }

/* Find the rest (C10–C12): Snaplore adds the chapters you haven't marked; yours stay exactly as they are.
   New ones go in the gaps (at least 20s away from any chapter you have). Calls back with the list before, for Undo. */
export function findRestChapters(id: string, done: (added: number, before: Item['chapters']) => void) {
  const it = find(id)
  if (!it || it.finding) return
  updateItem(id, { finding: true, findNote: undefined })
  setTimeout(() => {
    const cur = find(id); if (!cur) return
    const before = cur.chapters, d = cur.duration
    const slots = Array.from({ length: 6 }, (_, i) => Math.round((d / 6) * i))
    const starts = slots.filter((t) => before.every((c) => Math.abs(c.start - t) >= 20) && t < d - 8)
    const found = mkChapters(starts.map((t, i) => [aiName(before.length + i), t, AI_DESCS[(before.length + i) % AI_DESCS.length]] as [string, number, string]), imgs)
    const chapters = [...before, ...found].sort((a, b) => a.start - b.start)
    updateItem(id, { finding: false, scanned: true, chapters, findNote: found.length ? undefined : 'none' })
    done(found.length, before)
  }, pace(3200))
}

/* Make a guide (Ihor Dec 9, P01 + P06/P07 + P10): the video stays as it is and a Guide is created next to it
   (same space and folder). The guide page opens at once and its switch carries the progress.
   No chapters → find them first (side panel rows load, P08), then write the article one section per chapter,
   then make one slide per chapter. When done, the new formats get a coral check until opened.
   Returns the guide's id. The video always keeps its Make a guide button (Ihor Dec 10: no "Open guide"). */
export function makeGuide(videoId: string): string | undefined {
  const v = find(videoId)
  if (!v) return
  const id = `g-${Date.now()}`
  const guide: Item = {
    ...v, id, entity: 'guide', from: videoId, fresh: false, slug: `${v.slug}-guide`, share: undefined,
    views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week',
    chapters: [], scanned: false, // the guide's chapters are always found from scratch, never copied from the video (Ihor Dec 10)
    transcribing: false, writing: false, naming: false, chaptering: false, guideGen: undefined, guideNew: undefined,
  }
  // right after its video: the video keeps its place in the Library and in the space, the guide sits next to it (Ihor Dec 10)
  set((s) => { const at = s.items.findIndex((i) => i.id === videoId) + 1; return { items: [...s.items.slice(0, at), guide, ...s.items.slice(at)] } })
  const writeArticle = () => {
    updateItem(id, { guideGen: { phase: 'article', done: 0 }, article: true })
    const step = () => {
      const cur = find(id); if (!cur?.guideGen) return
      const done = cur.guideGen.done + 1
      if (done < cur.chapters.length) { updateItem(id, { guideGen: { phase: 'article', done } }); setTimeout(step, pace(2600)) }
      else makeSlides()
    }
    setTimeout(step, pace(2600))
  }
  const makeSlides = () => {
    updateItem(id, { guideGen: { phase: 'slides', done: 0 } })
    const step = () => {
      const cur = find(id); if (!cur?.guideGen) return
      const done = cur.guideGen.done + 1
      if (done < cur.chapters.length) { updateItem(id, { guideGen: { phase: 'slides', done } }); setTimeout(step, pace(1200)) }
      else updateItem(id, { guideGen: undefined, guideNew: ['article', 'slides'] })
    }
    setTimeout(step, pace(1200))
  }
  updateItem(id, { guideGen: { phase: 'chapters', done: 0 }, chaptering: true })
  setTimeout(() => {
    const cur = find(id); if (!cur) return
    const d = cur.duration, k = d < 40 ? 2 : d < 90 ? 3 : 4
    const chapters = mkChapters(Array.from({ length: k }, (_, i) => [aiName(i), Math.round((d / k) * i), AI_DESCS[i % AI_DESCS.length]] as [string, number, string]), imgs)
    updateItem(id, { chaptering: false, chapters, scanned: true })
    writeArticle()
  }, pace(3200))
  return id
}

/* Regenerate screenshots (Version B guide ···): the slide pictures are made again, one per chapter, with the Slides progress */
export function remakeSlides(id: string) {
  const it = find(id)
  if (!it || it.guideGen || !it.chapters.length) return
  updateItem(id, { guideGen: { phase: 'slides', done: 0 } })
  const step = () => {
    const cur = find(id); if (!cur?.guideGen) return
    const done = cur.guideGen.done + 1
    if (done < cur.chapters.length) { updateItem(id, { guideGen: { phase: 'slides', done } }); setTimeout(step, pace(1200)) }
    else updateItem(id, { guideGen: undefined })
  }
  setTimeout(step, pace(1200))
}

/* Generate article (placeholder CTA on Article): reuses the "Writing the article" state */
export function generateArticle(id: string) {
  updateItem(id, { article: true, writing: true })
  setTimeout(() => updateItem(id, { writing: false }), pace(5000))
}

/* Move a video to another space. Returns undo. */
export function moveToSpace(id: string, space: string) {
  return moveItems([id], { space })
}
/* Where a move lands (Move dialog A1): a space, or a folder inside it.
   sfolder = a space folder (spacesData), folder = a library folder slug (Personal). */
export type MoveDest = { space: string; sfolder?: string; folder?: string; folderName?: string }
/* A document's state once it moves: Private has no approvals, so Waiting for review falls back to plain edits.
   Publishing (Ihor Dec 16) doesn't change with the space: what the link shows stays as it was. */
function stateAfterMove(it: Item | undefined, to: string): Partial<Item> {
  if (!it || it.kind !== 'article' || it.space === to) return {}
  const st = it.state
  if (to === 'me' && (st === 'waiting' || st === 'approved')) return { state: undefined }
  return {}
}
export function moveItems(ids: string[], d: MoveDest) {
  /* Nested documents (doc S6): sub-documents go with their parent. A sub-document moved on its own leaves its parent
     (and its group) and becomes a top-level document where it lands. */
  const family = [...new Set(ids.flatMap((id) => [id, ...descendantIds(get().items, id)]))]
  const prev = family.map((id) => { const it = find(id); return [id, { space: it?.space, sfolder: it?.sfolder, folder: it?.folder, state: it?.state, parent: it?.parent, dgroup: it?.dgroup }] as const })
  const libFolder = d.folder ? get().items.find((i) => i.kind === 'folder' && i.slug === d.folder) : undefined
  family.forEach((id) => updateItem(id, { space: d.space, sfolder: d.sfolder, folder: d.folder, ...stateAfterMove(find(id), d.space),
    ...(ids.includes(id) && !ids.includes(find(id)?.parent ?? '') ? { parent: undefined, dgroup: undefined } : {}) }))
  if (libFolder) updateItem(libFolder.id, { count: (libFolder.count ?? 0) + ids.length })
  return () => {
    prev.forEach(([id, p]) => updateItem(id, p))
    if (libFolder) updateItem(libFolder.id, { count: libFolder.count })
  }
}

/* Names unnamed chapters one by one. Stop keeps the rest as “Chapter N”; Auto-name runs it again. */
export function autoName(id: string) {
  if (!find(id)?.chapters.some((c) => c.unnamed)) return
  const run = (runs[id] = (runs[id] ?? 0) + 1)
  updateItem(id, { naming: true })
  const step = () => {
    const it = find(id)
    if (!it?.naming || runs[id] !== run) return
    const i = it.chapters.findIndex((c) => c.unnamed)
    if (i < 0) { updateItem(id, { naming: false }); return }
    const chapters = it.chapters.map((c, k) => (k === i ? { ...c, title: aiName(k), unnamed: false } : c))
    const left = chapters.some((c) => c.unnamed)
    updateItem(id, { chapters, naming: left })
    if (left) setTimeout(step, pace(1500))
  }
  setTimeout(step, pace(1800))
}
export const stopNaming = (id: string) => { runs[id] = (runs[id] ?? 0) + 1; updateItem(id, { naming: false }) }

export const go = (to: Route) => set((s) => {
  // Free and Pro have no spaces: a space page lands on Library (all of Private)
  const route: Route = !hasSpaces(s.plan) && spaceRoute(to) ? { name: 'library' } : to
  const sp = route.name === 'library' ? route.space : route.name === 'space-folders' ? route.space : undefined
  // Archived spaces and private spaces you're not in never land in the sidebar's recents
  const live = s.spaces.find((x) => x.id === sp)
  const recentSpaces = sp && live && (live.access !== 'private' || live.role) && !s.pinnedSpaces.includes(sp) ? [sp, ...s.recentSpaces.filter((x) => x !== sp)].slice(0, 3) : s.recentSpaces
  return { route, activeTab: 'app', appTab: true, recentSpaces }
})
export const navDemo = (d: NavDemo) => set((s) => ({ navDemo: d, navDemoN: s.navDemoN + 1 }))
