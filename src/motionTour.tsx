/* Motion click-through (Ihor Dec 22): a standalone way to click through every empty-state animation.
   Opens with ?motion (?motion=<step id> opens on one step). A bar at the bottom walks the real screens: Next and
   Previous ( ] and [ ), Replay ( R ), slow motion, and a list of every step. Each step sets the prototype up the way
   the Review jumps do, so what plays is the product's own motion: nothing here adds or changes an animation.
   Without ?motion the prototype behaves exactly as before.

   Three things only this file does:
   · Replay restarts the entrance in place (the CSS animations in index.css under "Empty states").
   · Slow motion slows those same animations, and the starter cards' hover answers, through their playback rate.
     Page fades, sheets and the Find chapters spinner swap stay at full speed.
   · A step that lands on a state already on screen (same page, nothing re-made) restarts it, so every step shows
     its entrance. Steps in "In place" then ask you to move around by hand: the same look replays nothing, a tab brings only what changed into focus. */
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, List, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Item } from './data'
import { createDocument } from './docs'
import { replayEntrances } from './empty'
import type { Space } from './spacesData'
import { get, go, navDemo, reset, set, setEmptyAccount, setPlan, updateItem, type Route, type State } from './store'
import { Ic, T, cx, useKey } from './ui'

export const MOTION_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('motion')
/* A short window has no room for the bar under the states (Home's panels end about 620px down, the bar takes up to 117px
   with its margin), so there the page ends above the bar instead of running under it. App.tsx puts this on the root. */
export const MOTION_ROOM = '[@media(max-height:759px)]:pb-[110px]'

/* ---------- finding things on screen ---------- */
const q = (sel: string, root: ParentNode = document) => root.querySelector<HTMLElement>(sel)
const searchField = (placeholder: string) => document.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`)
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)]
const withText = (sel: string, text: string) => all(sel).find((el) => el.textContent?.trim() === text)
const btn = (text: string) => withText('button', text)
const panelTab = (name: string) => withText('[role="tab"]', name)
/* a prompt row by the start of its label ("Find chapters", "Mention a teammate") */
const prompt = (label: string) => all('[data-prompts] button').find((b) => b.textContent?.trim().startsWith(label))
const notifSheet = () => q('[role="dialog"][aria-label="Notifications"]')
/* a React-controlled field takes a new value through the native setter plus an input event */
function type(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

/* ---------- the empty states' own animations ---------- */
const PIECES = '.es-in, .es-card, .es-ghost, .es-tag, .es-tile, .es-acts > :not([data-prompts])'
const HOVER = '.sp-dot, .sp-arrow, .sp-line, .sp-caret'
/* A piece runs two animations: its movement (es-*) and its opacity (show-es). The movement is the one counted. The
   starter cards' art makes a small move of its own (sp-in-*), and a tab swap has its own short one (swap-es). */
const entrance = (a: Animation): a is CSSAnimation => a instanceof CSSAnimation && a.animationName.startsWith('es-')
const entrances = () => document.getAnimations().filter(entrance)
function ours(a: Animation) {
  if (entrance(a)) return true
  if (a instanceof CSSAnimation && /^(show-es|swap-es|sp-in-)/.test(a.animationName)) return true
  const target = a instanceof CSSTransition ? (a.effect as KeyframeEffect | null)?.target : null
  return !!target && target.matches(HOVER)
}

/* ---------- this file's own state ---------- */
const RATES = [1, 0.5, 0.25, 0.1] as const
type MotionState = { i: number; rate: number; list: boolean }
let ms: MotionState = { i: 0, rate: 1, list: false }
const msubs = new Set<() => void>()
const mset = (p: Partial<MotionState>) => { ms = { ...ms, ...p }; msubs.forEach((f) => f()) }
const useMotion = () => useSyncExternalStore((f) => { msubs.add(f); return () => msubs.delete(f) }, () => ms)

/* Slow motion: while the rate isn't 1, every frame hands it to the animations that are ours. A new animation is seen
   before its first paint, so it is slow from its first frame. */
let raf = 0
function pace() {
  for (const a of document.getAnimations()) if (ours(a) && a.playbackRate !== ms.rate) a.playbackRate = ms.rate
}
function keepPace() { pace(); raf = ms.rate === 1 ? 0 : requestAnimationFrame(keepPace) }
function setRate(rate: number) { mset({ rate }); cancelAnimationFrame(raf); keepPace() }

/* Play the entrance of what is on screen again, from the start */
function restart() {
  const els = all(`${PIECES}, [data-starter] :is(${HOVER})`)
  all('.es-still').forEach((el) => el.classList.remove('es-still'))
  all('.es-swap, .es-swapped').forEach((el) => el.classList.remove('es-swap', 'es-swapped'))
  for (const el of els) el.style.animation = 'none'
  void document.body.offsetWidth
  for (const el of els) el.style.animation = ''
  pace()
}

/* ---------- running a step ---------- */
const STOP = Symbol('another step took over')
let token = 0
type Ctx = {
  wait: (ms: number) => Promise<void>
  /* resolves with what `find` returns once it returns something */
  until: <V>(find: () => V | null | undefined | false, ms?: number) => Promise<V>
  /* the same, but gives up quietly */
  maybe: <V>(find: () => V | null | undefined | false, ms: number) => Promise<V | null>
}
function ctx(my: number): Ctx {
  const wait = (t: number) => new Promise<void>((yes, no) => window.setTimeout(() => (my === token ? yes() : no(STOP)), t))
  /* Looks again whenever the page changes, which is before that change is painted: a step that waits for a tab and
     then clicks it never shows the tab it started on. The slow poll is for what no change announces (focus). */
  const until = <V,>(find: () => V | null | undefined | false, t = 5000) => new Promise<V>((yes, no) => {
    let over = false
    const end = () => { over = true; seen.disconnect(); window.clearInterval(poll); window.clearTimeout(limit) }
    const look = () => {
      if (over) return
      if (my !== token) { end(); return no(STOP) }
      const v = find()
      if (v) { end(); yes(v) }
    }
    const seen = new MutationObserver(look)
    const poll = window.setInterval(look, 50)
    const limit = window.setTimeout(() => { if (!over) { end(); no(my === token ? new Error('never showed up') : STOP) } }, t)
    seen.observe(document.documentElement, { subtree: true, childList: true, attributes: true })
    look()
  })
  const maybe = <V,>(find: () => V | null | undefined | false, t: number) => until(find, t).catch((e) => { if (e === STOP) throw e; return null })
  return { wait, until, maybe }
}

/* The page the app keeps mounted for a route (the same rule as AppTab in App.tsx) */
const pageOf = (r: Route) => (r.name === 'watch' ? 'watch-' + r.id : r.name)

/* ---------- setting the prototype up ---------- */
function base(newAccount: boolean) {
  setPlan('team'); reset()
  if (newAccount) setEmptyAccount(true)
  set({ navOpen: true, review: false })
}
/* a new account: nothing recorded, no spaces, empty Notifications */
const fresh = (route: Route) => { base(true); go(route) }
/* the usual account */
const full = (route: Route) => { base(false); go(route) }

const space = (id: string, name: string, extra: Partial<Space> = {}): Space => ({
  id, name, color: 'teal', letter: name[0], count: 0, desc: '', access: 'joined', vis: 'org', role: 'owner', createdBy: 'marta',
  created: Date.now(), activity: Date.now(), members: 1, folderCount: 0, ...extra,
})
/* the usual account plus one space you just made and one you can only look at */
function withNewSpaces(route: Route) {
  base(false)
  set((s) => ({
    spaces: [space('n-empty', 'Customer success'), space('n-read', 'Legal', { access: 'open', role: undefined, createdBy: 'oleh' }), ...s.spaces],
    pinnedSpaces: [...s.pinnedSpaces, 'n-empty'],
  }))
  go(route)
}
const FOLDER: Item = { id: 'f-empty', kind: 'folder', title: 'Release notes', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', count: 0, previews: [], slug: 'release-notes' }

/* r-blank is the hidden video with nothing: no chapters, comments, transcript or views */
function video(sim: Partial<State['sim']> = {}, item: Partial<Item> = {}) {
  base(false)
  set((s) => ({ sim: { ...s.sim, ...sim } }))
  updateItem('r-blank', item)
  go({ name: 'watch', id: 'r-blank' })
}
const asViewer = () => video({ viewer: true }, { shareRole: 'view', share: { video: true, article: false } })
/* The video page stays mounted from step to step, so its panel keeps the tab it was on: close the stats, then pick the tab */
async function panel(c: Ctx, name: 'Chapters' | 'Comments' | 'Transcript') {
  window.dispatchEvent(new Event('snaplore:show-chapters'))
  ;(await c.until(() => panelTab(name))).click()
}
async function openNotifs(c: Ctx) {
  await c.until(() => !notifSheet()) // a sheet left open keeps its tab and switch: let it close first
  navDemo('notifs')
}
/* the Library's filter row, once its first-load skeleton is gone */
const filterRow = () => (!q('.skeleton') && btn('Expiring')) || null
/* the Library keeps its filters while you stay in one place */
const clearFilters = () => [...(btn('Expiring')?.parentElement?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim() === 'Clear')?.click()

/* ---------- the steps ---------- */
const GROUPS = ['Start here', 'Example', 'Dead ends', 'In place'] as const
type Step = {
  id: string; group: (typeof GROUPS)[number]; title: string
  note: string            // what moves
  try?: string            // something to do by hand
  see: () => Element | null | undefined   // the state the step ends on
  run: (c: Ctx) => void | Promise<void>
  on?: string             // an interaction on another step's screen: coming from that step with its state still up, leave it alone
  again?: boolean         // Replay sets the step up again, because trying it changes the screen
  own?: boolean           // the step times its entrance itself
}

const starter = () => q('[data-empty="starter"] [data-starter]')
const state = (kind: string) => () => q(`[data-empty="${kind}"]`)

const STEPS: Step[] = [
  /* D9 · Start here: starter cards on pages, prompts in panels */
  { id: 'home', group: 'Start here', title: 'Home · first time', see: starter, run: () => fresh({ name: 'home' }),
    note: 'With nothing in Notifications or the spaces yet, Home is only Start here: the three cards rise into focus one after another, and each card’s art makes its small move as it lands.' },
  { id: 'library', group: 'Start here', title: 'Library', see: starter, run: () => fresh({ name: 'library' }),
    note: 'The title, the line, then the three cards, 70ms apart. Each is most of the way in at once and settles for half a second. The dot, the arrow and the line move last.' },
  { id: 'hover', group: 'Start here', title: 'Cards on hover', see: starter, run: () => fresh({ name: 'library' }), on: 'library',
    note: 'Each preview answers the pointer: the record dot swells, the arrow lifts, the last line grows.',
    try: 'Move the pointer over each card.' },
  { id: 'space', group: 'Start here', title: 'A new space', see: starter, run: () => withNewSpaces({ name: 'library', space: 'n-empty' }),
    note: 'The same entrance as the Library, on a space you just created.' },
  { id: 'folder', group: 'Start here', title: 'An empty folder', see: starter,
    run: () => { base(false); set((s) => ({ items: [FOLDER, ...s.items] })); go({ name: 'library', folder: 'release-notes' }) },
    note: 'The same entrance again. What you start from these cards is saved in the folder.' },
  { id: 'chapters', group: 'Start here', title: 'Video · Chapters', see: () => prompt('Find chapters'),
    run: async (c) => { video(); await panel(c, 'Chapters') },
    note: 'The title and the line rise into focus, then the two prompts follow, 55ms apart.' },
  { id: 'finding', group: 'Start here', title: 'Find chapters at work', see: () => { const b = prompt('Find chapters'); return b && !(b as HTMLButtonElement).disabled ? b : null },
    run: async (c) => { video(); await panel(c, 'Chapters') }, on: 'chapters', again: true,
    note: 'The icon turns into a spinner through a soft blur. The rows stay where they are, so nothing jumps.',
    try: 'Click Find chapters.' },
  { id: 'comments', group: 'Start here', title: 'Video · Comments', see: () => prompt('Mention a teammate'),
    run: async (c) => { video(); await panel(c, 'Comments') },
    note: 'The same as Chapters, with three prompts.' },
  { id: 'signedout', group: 'Start here', title: 'Comments · signed out', see: () => prompt('Sign up to comment'),
    run: async (c) => { video({ signedOut: true }); await panel(c, 'Comments') },
    note: 'A visitor gets one prompt. It comes in after the title and the line.' },
  { id: 'doc', group: 'Start here', title: 'Document · comments', see: () => q('[data-empty="starter"] [data-prompts]'),
    run: async (c) => {
      base(false)
      go({ name: 'watch', id: createDocument('me') })
      // a new document puts the caret in its title a moment after it opens: hand the keys back to [ ] and R
      ;(await c.maybe(() => (document.activeElement instanceof HTMLTextAreaElement ? document.activeElement : null), 400))?.blur()
    },
    note: 'Under a document the line and its three prompts come in once, when the page opens.' },

  /* D8 · Example preview */
  { id: 'shared', group: 'Example', title: 'Shared with me', see: state('shared'), run: () => fresh({ name: 'library', view: 'shared' }),
    note: 'The card rises into focus, its ghost slides out a little past its tilt and settles, and the Example tag is stamped on last. The text and the button follow the card.' },
  { id: 'expiring', group: 'Example', title: 'Nothing expiring', see: state('expiring'),
    run: async (c) => {
      base(false); set((s) => ({ items: s.items.map((i) => ({ ...i, expiresIn: undefined })) })); go({ name: 'library' })
      const chip = await c.until(filterRow)
      clearFilters()
      await c.wait(400)
      if (chip.getAttribute('aria-pressed') !== 'true') chip.click()
    },
    note: 'The same card, arriving when the Expiring filter leaves nothing to show.' },
  { id: 'readonly', group: 'Example', title: 'Read-only space', see: state('video'), run: () => withNewSpaces({ name: 'library', space: 'n-read' }),
    note: 'The same card in a space you can only look at. No button, so the text is the last thing in.' },
  { id: 'trash', group: 'Example', title: 'Trash', see: state('trash'), run: () => fresh({ name: 'library', view: 'trash' }),
    note: 'A row instead of a card, in the same order.' },
  { id: 'drafts', group: 'Example', title: 'Drafts', see: state('draft'), run: () => fresh({ name: 'drafts' }),
    note: 'A draft row, then the title and the line.' },
  { id: 'spaces', group: 'Example', title: 'All spaces', see: state('space'),
    run: async (c) => {
      fresh({ name: 'spaces' })
      const field = await c.until(() => searchField('Search spaces'))
      if (field.value) type(field, '')
      btn('All')?.click()
    },
    note: 'A space row, then the title, the line and New space.' },
  { id: 'folders', group: 'Example', title: 'Space folders', see: state('folder'), run: () => withNewSpaces({ name: 'space-folders', space: 'n-empty' }),
    note: 'A folder row, then the title, the line and New folder.' },
  { id: 'groups', group: 'Example', title: 'Settings · Groups', see: state('group'),
    run: () => { base(false); set({ groups: [] }); go({ name: 'settings', tab: 'groups' }) },
    note: 'The same example inside a settings page.' },
  { id: 'inbox', group: 'Example', title: 'Notifications', see: () => q('[data-empty="mention"]', notifSheet() ?? undefined),
    run: async (c) => { fresh({ name: 'settings', tab: 'profile' }); await openNotifs(c) }, // Settings has no empty state of its own to play behind the sheet
    note: 'The sheet slides in and the example comes in with it: card, ghost, tag, then the text.' },
  { id: 'views', group: 'Example', title: 'Video · Views', see: state('viewer'),
    run: async (c) => {
      video()
      await c.until(() => all('[role="tab"]').length > 0 || !!q('[data-empty="viewer"]'))
      for (let n = 0; n < 8 && !q('[data-empty="viewer"]'); n++) { window.dispatchEvent(new Event('snaplore:stats')); await c.wait(40) }
    },
    note: 'A viewer row in the stats panel, then the title, the line and Copy link.' },
  { id: 'vchapters', group: 'Example', title: 'Chapters · viewer', see: state('chapter'),
    run: async (c) => { asViewer(); await panel(c, 'Chapters') },
    note: 'A viewer can’t add chapters, so the panel shows a chapter row as an example instead of prompts.' },
  { id: 'vcomments', group: 'Example', title: 'Comments · view only', see: state('comment'),
    run: async (c) => { asViewer(); await panel(c, 'Comments') },
    note: 'The same, with an example comment.' },

  /* Dead ends: nothing to show an example of, so the icon tile and the text only fade */
  { id: 'search', group: 'Dead ends', title: 'Search finds nothing', see: state('none'), own: true,
    run: async (c) => {
      full({ name: 'spaces' })
      const field = await c.until(() => searchField('Search spaces'))
      btn('All')?.click()
      type(field, '')
      await c.wait(500)
      for (const ch of 'payslip') { type(field, field.value + ch); await c.wait(120) } // nothing is left from the fourth letter on
    },
    note: 'A dead end is quieter: the tile grows a hair past its size and settles, the lines rise 5px. It shows up once and doesn’t replay while the typing goes on.',
    try: 'Click into the search and keep typing.' },
  { id: 'filters', group: 'Dead ends', title: 'Filters match nothing', see: state('none'),
    run: async (c) => {
      full({ name: 'library' })
      await c.until(filterRow)
      clearFilters()
      await c.wait(400)
      ;(await c.until(() => btn('Type'))).click()
      const pick = await c.until(() => btn('Documents'))
      await c.wait(220)
      pick.click()
      /* let the grid settle on documents only (cards leave in 140ms, the rest slide up) before the second filter */
      await c.wait(560)
      const chip = btn('Expiring')
      if (chip && chip.getAttribute('aria-pressed') !== 'true') chip.click()
    },
    note: 'The same quiet entrance when two filters leave nothing.' },
  { id: 'unread', group: 'Dead ends', title: 'Notifications · Nothing unread', see: () => q('[data-empty="note"]', notifSheet() ?? undefined),
    run: async (c) => {
      full({ name: 'home' })
      set((s) => ({ notifs: s.notifs.map((n) => ({ ...n, unread: false })) }))
      await openNotifs(c)
      const sw = await c.until(() => q('[role="switch"]', notifSheet() ?? undefined))
      await c.wait(650)
      if (sw.getAttribute('aria-checked') !== 'true') sw.click()
    },
    note: 'Unread only is switched on with everything read: the small tile and its text come in.' },
  { id: 'transcript', group: 'Dead ends', title: 'Video · No transcript', see: () => all('[data-empty="note"].es-panel').find((el) => el.textContent?.includes('No transcript')),
    run: async (c) => { video(); await panel(c, 'Transcript') },
    note: 'The same quiet entrance in a panel.' },

  /* Where it stays still on purpose */
  { id: 'same', group: 'In place', title: 'Same look, no replay', see: starter, run: () => fresh({ name: 'library' }),
    note: 'Library and Private files show the same three cards, so going between them replays nothing (no blinking).',
    try: 'Click All private files, then Library, in the sidebar.' },
  { id: 'tabs', group: 'In place', title: 'Tabs swap in place', see: () => q('[data-empty="mention"]', notifSheet() ?? undefined),
    run: async (c) => { fresh({ name: 'settings', tab: 'profile' }); await openNotifs(c) }, // Settings has no empty state of its own to play behind the sheet
    note: 'A tab changes the example and the words where they stand: only what changed comes back into focus, nothing travels. Drafts and All spaces do the same.',
    try: 'Switch between All, Mentions and Requests.' },
]

/* ---------- moving between steps ---------- */
let screen = '' // the step whose screen is up
async function open(i: number, force = false) {
  const s = STEPS[i]
  const my = ++token
  mset({ i, list: false })
  history.replaceState(null, '', `?motion=${s.id}`)
  if (!force && s.on === screen && s.see()) return
  screen = s.on ?? s.id
  const c = ctx(my)
  try {
    notifSheet()?.querySelector<HTMLElement>('button[aria-label="Close"]')?.click()
    replayEntrances()
    const page = pageOf(get().route), before = new WeakSet(entrances())
    await s.run(c)
    await c.until(s.see)
    // A new page plays its own entrance. On the same page a state can already be up, whole or in part (a tab that
    // only swaps the example): unless every piece has just started, play all of it from the start.
    if (!s.own && page === pageOf(get().route) && entrances().filter((a) => !before.has(a)).length < all(PIECES).length) restart()
  } catch (e) {
    if (e !== STOP) console.warn('[motion]', s.id, e)
  }
}
const step = (d: 1 | -1) => { const n = ms.i + d; if (n >= 0 && n < STEPS.length) void open(n) }
function replay() {
  const s = STEPS[ms.i]
  if (s.again || !s.see() || !q(PIECES)) return void open(ms.i, true)
  restart()
}

/* ---------- the bar ---------- */
const TOOL = 'h-8 rounded-[8px] flex items-center justify-center shrink-0 transition-colors duration-150'

/* First load: the step in the link is set up before the app draws anything, so no other page shows first */
if (MOTION_ON) {
  const id = new URLSearchParams(location.search).get('motion')
  void open(Math.max(0, STEPS.findIndex((x) => x.id === id)))
}

export function MotionHost() {
  const m = useMotion()
  const s = STEPS[m.i]
  const box = useRef<HTMLDivElement>(null)
  useKey((ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    if (ev.key === ']') step(1)
    if (ev.key === '[') step(-1)
    if (ev.key === 'r' || ev.key === 'R') replay()
    if (ev.key === 'Escape' && m.list) mset({ list: false })
  })
  useEffect(() => {
    if (!m.list) return
    const away = (ev: PointerEvent) => { if (!box.current?.contains(ev.target as Node)) mset({ list: false }) }
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [m.list])
  return (
    <div className="absolute left-1/2 -translate-x-1/2 bottom-6 [@media(max-height:759px)]:bottom-2 z-[95] pointer-events-none w-[780px] max-w-[calc(100%-32px)]">
      <div ref={box} data-motion-bar data-tip-side="top" className="pointer-events-auto relative bg-[#191818f2] text-white rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur p-2">
        <AnimatePresence>
          {m.list && (
            <motion.div key="list" initial={{ opacity: 0, transform: 'translateY(6px) scale(0.98)' }} animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
              exit={{ opacity: 0, transition: T.exit }} transition={T.pop} style={{ transformOrigin: '85% 100%' }}
              className="absolute left-0 right-0 bottom-full mb-2 bg-[#191818f2] rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur p-3 grid grid-cols-3 gap-x-3">
              {[GROUPS.slice(0, 1), GROUPS.slice(1, 2), GROUPS.slice(2)].map((col) => (
                <div key={col[0]} className="flex flex-col gap-3 min-w-0">
                  {col.map((g) => (
                    <div key={g}>
                      <div className="px-2 pb-1 font-mono text-[11px] leading-4 text-[#ff8a75]">{g}</div>
                      {STEPS.map((x, k) => x.group === g && (
                        <button key={x.id} onClick={() => void open(k, true)} aria-current={k === m.i || undefined}
                          className={cx('w-full h-7 px-2 rounded-[7px] flex items-center gap-2 text-left text-[13px] transition-colors duration-150', k === m.i ? 'bg-white/15 font-medium' : 'text-white/75 hover:bg-white/10 hover:text-white')}>
                          <span className="w-4 shrink-0 text-right font-mono text-[11px] text-white/35 tnum">{k + 1}</span>
                          <span className="truncate">{x.title}</span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex items-center gap-2">
          <button onClick={() => step(-1)} disabled={m.i === 0} aria-label="Previous" data-tip="Previous" data-kbd="[" className={cx(TOOL, 'press w-8 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent')}><Ic icon={ArrowLeft} size={16} /></button>
          <div className="min-w-0 flex-1 px-1 flex items-baseline gap-2 text-[13px] leading-[18px]">
            <span className="font-mono text-[11px] text-[#ff8a75] shrink-0">{s.group}</span>
            <span className="font-semibold truncate">{s.title}</span>
            <span className="text-white/35 text-[11px] shrink-0 tnum">{m.i + 1} of {STEPS.length}</span>
          </div>
          <button onClick={replay} data-tip="Replay" data-kbd="R" className={cx(TOOL, 'press pl-2 pr-2.5 gap-1.5 bg-white/10 hover:bg-white/20 text-[13px] font-medium')}><Ic icon={RotateCcw} size={14} />Replay</button>
          <div role="group" aria-label="Speed" className="h-8 p-0.5 rounded-[8px] bg-white/10 flex shrink-0">
            {RATES.map((r) => (
              <button key={r} onClick={() => setRate(r)} aria-pressed={m.rate === r} data-tip={r === 1 ? 'Full speed' : `Slow motion, ${r}×`}
                className={cx('h-7 min-w-9 px-1.5 rounded-[6px] text-[12px] font-medium tnum transition-colors duration-150', m.rate === r ? 'bg-white text-ink' : 'text-white/70 hover:text-white')}>{r}×</button>
            ))}
          </div>
          <button onClick={() => mset({ list: !m.list })} aria-label="All steps" aria-expanded={m.list} data-tip="All steps" className={cx(TOOL, 'press w-8', m.list ? 'bg-white/20' : 'hover:bg-white/10')}><Ic icon={List} size={16} /></button>
          <button onClick={() => step(1)} disabled={m.i === STEPS.length - 1} data-tip="Next" data-kbd="]" className={cx(TOOL, 'press pl-3 pr-2.5 gap-1.5 bg-white text-ink text-[13px] font-medium hover:bg-white/90 disabled:opacity-30 disabled:hover:bg-white')}>Next<Ic icon={ArrowRight} size={14} /></button>
        </div>
        <p className="px-3 pt-1.5 pb-1 text-[12px] leading-[17px] text-white/60">
          {s.note}
          {s.try && <span className="text-white"> <span className="font-medium text-[#ff8a75]">Try:</span> {s.try}</span>}
        </p>
      </div>
    </div>
  )
}
