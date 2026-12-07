import { useSyncExternalStore } from 'react'
import { initialItems, IMG, mkChapters, type Item } from './data'
import { NOTIFS, SPACES, type Notif, type Space } from './spacesData'

export type Phase = 'idle' | 'starting' | 'picker' | 'countdown' | 'recording' | 'paused' | 'saving'
/* recent / favourites / later are the smart views in the Library panel (Figma P11) */
export type LibView = 'trash' | 'shared' | 'recent' | 'favourites' | 'later'
export type SettingsTab = 'profile' | 'preferences' | 'notifications' | 'general' | 'members' | 'spaces' | 'plan' | 'integrations'
/* Review panel opens a nav popover or dialog directly */
export type NavDemo = null | 'account' | 'notifs' | 'create' | 'space-menu' | 'space-settings' | 'flyout' | 'filter' | 'overlay' | 'more' | 'customize'
export type NavItemId = 'library' | 'shared' | 'ask' | 'trash'
export type Route =
  | { name: 'library'; folder?: string; view?: LibView; space?: string; sfolder?: string }
  | { name: 'settings'; tab?: SettingsTab }
  | { name: 'spaces' }
  | { name: 'space-folders'; space: string }
  | { name: 'watch'; id: string; format?: 'video' | 'article' | 'guide' | 'slides'; t?: number }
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
  /* Sidebar collapse idea being evaluated (Ihor Dec 7): a same rows · b tidy rail · c peek */
  navStyle: 'a' | 'b' | 'c'
  spaces: Space[]
  pinnedSpaces: string[]
  /* Global nav items the user hid via Customize sidebar; they live under ··· More (Confluence logic, Ihor Dec 7) */
  navHidden: NavItemId[]
  recentSpaces: string[]
  notifs: Notif[]
  navDemo: NavDemo
  navDemoN: number
}

const init = (): State => ({
  playStyle: 'u2', ...(typeof location !== 'undefined' && (new URLSearchParams(location.search).has('w03') || new URLSearchParams(location.search).has('tilehover') || new URLSearchParams(location.search).has('transcript')) ? { activeTab: 'app' as const, appTab: true, route: { name: 'watch' as const, id: 'r-export', format: 'guide' as const } } : { activeTab: 'host' as const, appTab: false, route: { name: 'library' as const } }),
  popup: false, phase: 'idle', time: 0, markers: [], countdown: 3, micLost: false,
  chapterWindow: false, rerecord: null,
  source: 'Full screen', camera: true, mic: true, cameraName: 'FaceTime HD Camera', micName: 'MacBook Air Microphone',
  sim: { cameraBlocked: false, noMic: false, offline: false, viewer: false, signedOut: false, empty: false, loading: false, fast: false },
  gate: null,
  items: initialItems, lastId: null, titles: [], review: false,
  askDemo: null, askHistory: ['How do I export the monthly report?', 'Which plan includes SSO?'],
  navOpen: true, navStyle: 'b', spaces: SPACES, pinnedSpaces: ['s0', 's1', 's2'], navHidden: ['trash'], recentSpaces: ['s3', 's4', 's5'], notifs: NOTIFS, navDemo: null, navDemoN: 0,
})

let state = init()
const subs = new Set<() => void>()
export const get = () => state
export const set = (p: Partial<State> | ((s: State) => Partial<State>)) => {
  state = { ...state, ...(typeof p === 'function' ? p(state) : p) }
  subs.forEach((f) => f())
}
export const reset = () => { state = { ...init(), review: state.review }; subs.forEach((f) => f()) }
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => sel(state))
}
export const setSim = (k: keyof State['sim'], v: boolean) => set((s) => ({ sim: { ...s.sim, [k]: v } }))

export const updateItem = (id: string, p: Partial<Item>) =>
  set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }))

/* Chapters from markers made while recording. No markers = no chapters. */
export const chaptersFromMarkers = (markers: number[]) => {
  if (!markers.length) return []
  const starts = [0, ...[...markers].sort((a, b) => a - b).filter((m) => m > 0.5)]
  return starts.map((start, i) => ({ title: `Chapter ${i + 1}`, start }))
}

const imgs = [IMG.stripeFull, IMG.stripeReporting, IMG.stripeInvoicing, IMG.stripeCheckout, IMG.desktop]

/* Called when the user stops recording: creates the new library item */
export function finishRecording() {
  const s = get()
  const duration = Math.max(1, Math.round(s.time))
  const draft = chaptersFromMarkers(s.markers).map((c, i) => ({ ...c, title: s.titles[i] || c.title }))
  const isPlaceholder = (t: string) => /^Chapter \d+$/.test(t)
  const id = `r-new-${Date.now()}`
  const item: Item = {
    id, kind: 'recording', title: 'Billing settings walkthrough', owner: 'marta', duration,
    img: IMG.stripeFull,
    chapters: mkChapters(draft.map((c) => [c.title, Math.min(c.start, duration - 0.5)] as [string, number]), imgs).map((c) => ({ ...c, unnamed: isPlaceholder(c.title) })),
    views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', slug: 'billing-8f2k', fresh: true,
    intro: 'A quick walkthrough of the billing settings in Acme.',
  }
  set((st) => ({
    items: [item, ...st.items.filter((i) => !i.fresh)],
    lastId: id, phase: 'idle', appTab: true, activeTab: 'app', route: { name: 'watch', id },
    chapterWindow: false, popup: false,
  }))
  startProcessing(id)
}

/* ---------- After stop: transcript, article and chapter names arrive on their own ---------- */
const AI_NAMES = ['Open billing settings', 'Pick the plan', 'Update the card', 'Download invoices', 'Check the receipt', 'Save your changes', 'Invite the team', 'Review the result']
export const aiName = (i: number) => AI_NAMES[i % AI_NAMES.length]
const find = (id: string) => get().items.find((i) => i.id === id)
const pace = (ms: number) => (get().sim.fast ? ms / 3 : ms)
const runs: Record<string, number> = {}

export function startProcessing(id: string) {
  updateItem(id, { transcribing: true, writing: true })
  setTimeout(() => updateItem(id, { transcribing: false }), pace(7000))
  setTimeout(() => updateItem(id, { writing: false }), pace(14000))
  autoName(id) // first time: automatic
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

export const go = (route: Route) => set((s) => {
  const sp = route.name === 'library' ? route.space : route.name === 'space-folders' ? route.space : undefined
  const recentSpaces = sp && !s.pinnedSpaces.includes(sp) ? [sp, ...s.recentSpaces.filter((x) => x !== sp)].slice(0, 3) : s.recentSpaces
  return { route, activeTab: 'app', appTab: true, recentSpaces }
})
export const navDemo = (d: NavDemo) => set((s) => ({ navDemo: d, navDemoN: s.navDemoN + 1 }))
