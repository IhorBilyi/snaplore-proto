import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { AppNav, MoveToSpaceDialog, type NavActive } from './nav'
import { AllSpaces, SettingsPage, SpaceFolders } from './pages'
import { ChevronDown, RotateCcw, SlidersHorizontal, Wifi } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { BrowserWindow, HostPage } from './browser'
import { ChromePicker, Countdown, RecordingBar, StartPopup } from './ext'
import { ChapterManager } from './ChapterManager'
import { Library } from './Library'
import { Watch } from './Watch'
import { AskPage } from './ask'
import { IMG } from './data'
import { chaptersFromMarkers, finishRecording, get, go, navDemo, reset, set, setSim, setSimple, startRecord, useStore, type Gate, type LibView, type State } from './store'
import { Ic, T, Toggle, ToastHost, cx, useKey, useToast } from './ui'

export default function App() {
  const app = useStore((s) => s.activeTab === 'app')
  return (
    <MotionConfig transition={T.ui} reducedMotion="user">
    <div className={cx('absolute inset-0 bg-[#d9d8d8]', !app && 'p-3')}>
      <div id="app-root" className={cx('relative size-full overflow-hidden', !app && 'rounded-[12px] shadow-[0_0_0_1px_rgba(0,0,0,0.12),0_20px_60px_rgba(0,0,0,0.18)]')}>
        <ToastHost>
          <BrowserWindow hostContent={<Host />}>
            <AppTab />
          </BrowserWindow>
          <Overlays />
        </ToastHost>
      </div>
      <ReviewPanel />
    </div>
    </MotionConfig>
  )
}

function Host() {
  const phase = useStore((s) => s.phase)
  const activeTab = useStore((s) => s.activeTab)
  const showBar = ['countdown', 'recording', 'paused', 'saving'].includes(phase) && activeTab === 'host'
  return (
    <>
      <HostPage />
      <AnimatePresence>{phase === 'countdown' && <Countdown key="cd" />}</AnimatePresence>
      <AnimatePresence>{showBar && <RecordingBar key="bar" />}</AnimatePresence>
      <RecChapterWindow />
    </>
  )
}

function RecChapterWindow() {
  const open = useStore((s) => s.chapterWindow)
  const toast = useToast()
  return (
    <AnimatePresence>
      {open && (() => {
        const s = get()
        const chapters = chaptersFromMarkers(s.markers).map((c, i) => ({ ...c, title: s.titles[i] || c.title }))
        return (
          <ChapterManager key={`cm-${s.markers.join("-")}-${s.time}`} title="Billing settings walkthrough" duration={Math.max(2, s.time)} chapters={chapters}
            images={[IMG.stripeFull, IMG.stripeReporting, IMG.stripeInvoicing, IMG.stripeCheckout, IMG.desktop]}
            onClose={() => set({ chapterWindow: false })}
            onSave={(r) => {
              set({ chapterWindow: false, time: r.duration, markers: r.chapters.slice(1).map((c) => c.start), titles: r.chapters.map((c) => c.title) })
              toast({ text: 'Changes saved. Press play to continue recording.' })
            }}
            onRerecord={(i) => set({ chapterWindow: false, rerecord: i, phase: 'countdown', countdown: 3 })} />
        )
      })()}
    </AnimatePresence>
  )
}

function Overlays() {
  const popup = useStore((s) => s.popup)
  const phase = useStore((s) => s.phase)
  const offline = useStore((s) => s.sim.offline)
  const toast = useToast()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (offline) toast({ text: 'Upload paused. You’re offline.', kind: 'error', action: { label: 'Retry', onClick: () => setSim('offline', false) } })
    else toast({ text: 'Back online. Upload resumed.', icon: Wifi })
  }, [offline, toast])
  return (
    <>
      <AnimatePresence>{popup && <StartPopup key="pop" />}</AnimatePresence>
      <AnimatePresence>{phase === 'picker' && <ChromePicker key="pick" />}</AnimatePresence>
    </>
  )
}

function AppTab() {
  const route = useStore((s) => s.route)
  const recipient = useStore((s) => s.sim.viewer || s.sim.signedOut)
  const lib = route as { folder?: string; view?: LibView; space?: string; sfolder?: string }
  // Persistent shell: the nav never re-mounts. Inside the library, folders, spaces and views swap without re-mounting the page.
  const showNav = route.name !== 'watch' || !recipient
  const active: NavActive =
    route.name === 'ask' ? { item: 'ask' } : route.name === 'watch' ? { item: 'library' } : route.name === 'settings' ? { item: 'settings' }
      : route.name === 'spaces' ? { item: 'spaces' } : route.name === 'space-folders' ? { item: null, space: route.space, sfolder: '*' }
        : lib.space ? { item: null, space: lib.space, sfolder: lib.sfolder }
          : { item: lib.view === 'trash' ? 'trash' : lib.view === 'shared' ? 'shared' : 'library' }
  const key = route.name === 'watch' ? 'watch-' + route.id : route.name === 'library' ? 'library' : route.name
  return (
    <div className="absolute inset-0 flex bg-white">
      {showNav && <AppNav active={active} onVideo={route.name === 'watch'} />}
      <div className="relative flex-1 min-w-0">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={key}
            className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}>
            {route.name === 'watch' ? <Watch /> : route.name === 'ask' ? <AskPage /> : route.name === 'settings' ? <SettingsPage />
              : route.name === 'spaces' ? <AllSpaces /> : route.name === 'space-folders' ? <SpaceFolders /> : <Library />}
          </motion.div>
        </AnimatePresence>
      </div>
      <MoveToSpaceDialog />
    </div>
  )
}

/* ============ Review panel: jump to any state, simulate edge cases ============ */
const jumps: { group: string; items: [string, () => void][] }[] = [
  {
    group: 'Extension', items: [
      ['Start: page before recording', () => reset()],
      ['Popup open', () => { reset(); set({ popup: true }) }],
      ['Chrome share picker', () => { reset(); set({ phase: 'picker' }) }],
      ['Countdown', () => { reset(); set({ phase: 'countdown', countdown: 3 }) }],
      ['Recording, 3 chapters marked', () => { reset(); set({ phase: 'recording', time: 78, markers: [21, 44, 63] }) }],
      ['Paused', () => { reset(); set({ phase: 'paused', time: 78, markers: [21, 44, 63] }) }],
      ['Chapters window · 4 chapters', () => { reset(); set({ phase: 'paused', time: 167, markers: [41, 78, 125], titles: ['Open billing settings', 'Chapter 2', 'Chapter 3', 'Download invoices'], chapterWindow: true }) }],
      ['Chapters window · no chapters', () => { reset(); set({ phase: 'paused', time: 167, markers: [], chapterWindow: true }) }],
    ],
  },
  {
    group: 'After recording', items: [
      ['Stop → video page (naming chapters)', () => { reset(); set({ time: 167, markers: [41, 78, 125], titles: ['Open billing settings'] }); import('./store').then((m) => m.finishRecording()) }],
      ['Naming stopped → Auto-name chapters', () => {
        reset(); set({ time: 167, markers: [41, 78, 125], titles: ['Open billing settings'] })
        import('./store').then((m) => {
          m.finishRecording(); const id = get().lastId!; m.stopNaming(id)
          const it = get().items.find((i) => i.id === id)!
          m.updateItem(id, { transcribing: false, writing: false, chapters: it.chapters.map((c, k) => (k === 1 ? { ...c, title: m.aiName(1), unnamed: false } : c)) })
        })
      }],
      ['Library', () => { set({ phase: 'idle', popup: false }); go({ name: 'library' }) }],
      ['Folder (nested)', () => go({ name: 'library', folder: 'onboarding' })],
      ['Trash', () => go({ name: 'library', view: 'trash' })],
    ],
  },
  {
    /* Ihor Dec 8: record → plain video → generate chapters (guide) → article → new space → move */
    group: 'Record → space flow', items: [
      ['0 · Simple workspace: Library = all videos', () => { reset(); setSimple(); set({ navOpen: true, review: true }); go({ name: 'library' }) }],
      ['1 · Record (saves to Personal)', () => { reset(); setSimple(); set({ navOpen: true }); go({ name: 'library' }); startRecord() }],
      ['2 · Stopped, no chapters → plain video', () => { const r = get().review; reset(); setSimple(); set({ review: r, time: 94, markers: [] }); finishRecording() }],
      ['3 · Plain video · Article to generate', () => { plainVideo(); go({ name: 'watch', id: get().lastId!, format: 'article' }) }],
      ['4 · Plain video · Slides to generate', () => { plainVideo(); go({ name: 'watch', id: get().lastId!, format: 'slides' }) }],
      ['5 · Move to space', () => { plainVideo(); set({ moveFor: get().lastId }) }],
      ['Library · many spaces = list of spaces', () => { reset(); set({ navOpen: true, review: true }); go({ name: 'library' }) }],
      ['Personal space', () => { set({ navOpen: true, phase: 'idle', popup: false }); go({ name: 'library', space: 'me' }) }],
      ['Record from inside a space (Product)', () => { reset(); set({ navOpen: true }); go({ name: 'library', space: 's0' }); startRecord() }],
    ],
  },
  {
    group: 'Navigation · spaces (N06)', items: [
      ['Library · sidebar open', () => { set({ navOpen: true, phase: 'idle', popup: false }); go({ name: 'library' }) }],
      ['Library · rail (collapsed)', () => { set({ navOpen: false }); go({ name: 'library' }) }],
      ['Space · Product', () => { set({ navOpen: true }); go({ name: 'library', space: 's0' }) }],
      ['Folder · Product / Release notes', () => { set({ navOpen: true }); go({ name: 'library', space: 's0', sfolder: 's0-f0' }) }],
      ['Space · all 300 folders', () => { set({ navOpen: true }); go({ name: 'space-folders', space: 's0' }) }],
      ['All spaces (300)', () => { set({ navOpen: true }); go({ name: 'spaces' }) }],
      ['Create a space', () => { set({ navOpen: true }); go({ name: 'library' }); navDemo('create') }],
      ['Space menu (···)', () => { set({ navOpen: true }); go({ name: 'library', space: 's0' }); navDemo('space-menu') }],
      ['Space settings', () => { set({ navOpen: true }); go({ name: 'library', space: 's0' }); navDemo('space-settings') }],
      ['Search or ask (⌘K) · library', () => { set({ navOpen: true }); go({ name: 'library' }); navDemo('ask') }],
      ['Search or ask (⌘K) · rail', () => { set({ navOpen: false }); go({ name: 'library' }); navDemo('ask') }],
      ['Search or ask (⌘K) · video page', () => { watchAs('r-export'); navDemo('ask') }],
      ['Account menu · sidebar', () => { set({ navOpen: true }); go({ name: 'library' }); navDemo('account') }],
      ['Account menu · rail', () => { set({ navOpen: false }); go({ name: 'library' }); navDemo('account') }],
      ['Notifications', () => { set({ navOpen: true }); go({ name: 'library' }); navDemo('notifs') }],
      ['Settings · Profile', () => go({ name: 'settings', tab: 'profile' })],
      ['Settings · Members', () => go({ name: 'settings', tab: 'members' })],
      ['Settings · Plan and billing', () => go({ name: 'settings', tab: 'plan' })],
      ['Video page · sidebar over the page', () => { watchAs('r-export'); navDemo('overlay') }],
    ],
  },
  {
    group: 'Watch page', items: [
      ['Guide · 4 chapters', () => watchAs('r-export')],
      ['Guide · 20 chapters', () => watchAs('r-close')],
      ['Guide · long description + copy', () => watchAs('r-export-long', { t: 40 })],
      ['Video · no chapters (default)', () => watchAs('r-billing')],
      ['Guide · no chapters (Generate chapters)', () => watchAs('r-billing', { format: 'guide' })],
      ['Video · centred, no panel', () => watchAs('r-export', { format: 'video' })],
      ['Video · chapter end (press play, Auto-continue off)', () => watchAs('r-export', { t: 70.5 })],
      ['Slides · 4 chapters', () => watchAs('r-export', { format: 'slides', t: 40 })],
      ['Slides · 20 chapters', () => watchAs('r-close', { format: 'slides' })],
      ['Slides · no chapters', () => watchAs('r-billing', { format: 'slides' })],
      ['Article · 4 chapters', () => watchAs('r-export', { format: 'article' })],
      ['Article · no chapters', () => watchAs('r-billing', { format: 'article' })],
    ],
  },
  {
    group: 'Ask Snaplore', items: [
      ['Ask page · empty', () => go({ name: 'ask', n: Date.now() })],
      ['Ask page · answer', () => go({ name: 'ask', q: 'What did we tell new hires about expenses?', n: Date.now() })],
    ],
  },
  {
    group: 'Playing chapter look', items: [
      ['U2 · coral tile, grey card', () => set({ playStyle: 'u2' })],
      ['Before · coral card', () => set({ playStyle: 'card' })],
    ],
  },
  {
    group: 'Shared link · recipient', items: [
      ['Video and article shared', () => watchAs('r-export', { viewer: true, share: { video: true, article: true } })],
      ['Video only shared', () => watchAs('r-export', { viewer: true, share: { video: true, article: false } })],
      ['Article only shared', () => watchAs('r-export', { viewer: true, share: { video: false, article: true }, format: 'article' })],
      ['Signed out', () => watchAs('r-export', { signedOut: true, share: { video: true, article: true } })],
      ['Sign in to view (Acme only)', () => watchAs('r-export', { gate: 'signin' })],
      ['No access (invited only)', () => watchAs('r-export', { gate: 'noaccess' })],
      ['Link no longer works', () => watchAs('r-export', { gate: 'off' })],
    ],
  },
  {
    group: 'Playground', items: [
      ['A · Same rows (nothing moves vertically)', () => { set({ navStyle: 'a', navOpen: false }); go({ name: 'library', space: 's0', sfolder: 's0-f1' }) }],
      ['B · Tidy rail (folders fold away)', () => { set({ navStyle: 'b', navOpen: false }); go({ name: 'library', space: 's0', sfolder: 's0-f1' }) }],
      ['C · Peek (rest on the rail to peek)', () => { set({ navStyle: 'c', navOpen: false }); go({ name: 'library', space: 's0', sfolder: 's0-f1' }) }],
      ['Toggle sidebar (animated)', () => set((s) => ({ navOpen: !s.navOpen }))],
      ['Video page · H1 (title in header, side panel)', () => { location.href = `${location.pathname}?vpanel` }],
      ['Guide page · H2 (title + format icons in header)', () => { location.href = `${location.pathname}?vpanel=guide` }],
    ],
  },
]

/* A fresh plain video (no chapters, no article) in Personal, for the flow jumps */
function plainVideo() {
  const s = get()
  if (s.lastId && s.items.find((i) => i.id === s.lastId && i.fresh)) return
  reset(); setSimple(); set({ review: true, time: 94, markers: [] }); finishRecording()
}

/* Open a watch page as owner, recipient or signed-out visitor */
function watchAs(id: string, o: { t?: number; format?: 'video' | 'article' | 'guide' | 'slides'; viewer?: boolean; signedOut?: boolean; gate?: Gate; share?: { video: boolean; article: boolean } } = {}) {
  set((s) => ({
    gate: o.gate ?? null,
    sim: { ...s.sim, viewer: !!o.viewer || !!o.gate, signedOut: !!o.signedOut },
    items: o.share ? s.items.map((i) => (i.id === id ? { ...i, share: o.share } : i)) : s.items,
  }))
  go({ name: 'watch', id, format: o.format, t: o.t })
}

const sims: [keyof State['sim'], string][] = [
  ['fast', 'Fast recording clock (5×)'],
  ['cameraBlocked', 'Camera blocked'], ['noMic', 'No microphone found'], ['offline', 'Offline (upload pauses)'],
  ['viewer', 'View as someone else'], ['signedOut', 'Signed out visitor'], ['empty', 'Empty library'], ['loading', 'Library keeps loading'],
]

function ReviewPanel() {
  const open = useStore((s) => s.review)
  const sim = useStore((s) => s.sim)
  const phase = useStore((s) => s.phase)
  useKey((e) => { if (e.key === '`') set({ review: !get().review }) })
  const box = useRef<HTMLDivElement>(null)
  // close on any click outside the panel
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) set({ review: false }) }
    document.addEventListener('pointerdown', down, true)
    return () => document.removeEventListener('pointerdown', down, true)
  }, [open])
  return (
    <div ref={box} className="absolute right-6 bottom-6 z-[100]">
      <AnimatePresence initial={false} mode="popLayout">
        {open ? (
          <motion.div data-review key="open" initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.12 } }} style={{ transformOrigin: 'bottom right' }}
            className="w-[300px] max-h-[calc(100vh-140px)] overflow-y-auto thin-scroll bg-[#191818f2] text-white rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] p-3 backdrop-blur text-[13px]">
            <div className="flex items-center gap-2 px-1 pb-2">
              <Ic icon={SlidersHorizontal} size={15} /><span className="font-semibold flex-1">Prototype review</span>
              <button onClick={() => reset()} className="h-6 px-1.5 rounded-[6px] hover:bg-white/10 flex items-center gap-1 text-white/70 text-[12px]"><Ic icon={RotateCcw} size={12} />Restart</button>
              <button onClick={() => set({ review: false })} className="size-6 rounded-[6px] hover:bg-white/10 flex items-center justify-center" title="Hide ( ` )"><Ic icon={ChevronDown} size={15} /></button>
            </div>
            {jumps.map((g) => (
              <div key={g.group} className="mt-1.5">
                <div className="px-1 text-[11px] uppercase tracking-[0.6px] text-white/45 mb-0.5">{g.group}</div>
                {g.items.map(([l, fn]) => (
                  <button key={l} onClick={fn} className="w-full text-left h-7 px-2 rounded-[6px] hover:bg-white/10 text-white/90 truncate">{l}</button>
                ))}
              </div>
            ))}
            <div className="mt-2 pt-2 border-t border-white/10">
              <div className="px-1 text-[11px] uppercase tracking-[0.6px] text-white/45 mb-1">Simulate</div>
              {sims.map(([k, l]) => (
                <label key={k} className="flex items-center h-7 px-2 rounded-[6px] hover:bg-white/5 cursor-pointer">
                  <span className="flex-1 text-white/90">{l}</span><Toggle on={sim[k]} onChange={(v) => setSim(k, v)} />
                </label>
              ))}
              <button disabled={!['recording', 'paused'].includes(phase)} onClick={() => set({ phase: 'paused', micLost: true })}
                className={cx('w-full text-left h-7 px-2 rounded-[6px] text-white/90', ['recording', 'paused'].includes(phase) ? 'hover:bg-white/10' : 'opacity-40')}>Microphone disconnects (while recording)</button>
            </div>
            <div className="px-1 pt-2 text-[11px] text-white/45 leading-[15px]">Shortcuts: ⌥ ⇧ S start · S mark chapter · E chapters · Esc cancel countdown · Space play. Press ` to hide this panel.</div>
          </motion.div>
        ) : (
          <motion.button key="closed" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.1 } }}
            data-review-pill onClick={() => set({ review: true })} className="h-9 px-3 rounded-full bg-[#191818f2] text-white text-[13px] font-medium flex items-center gap-2 shadow-[0_8px_24px_rgba(0,0,0,0.3)]">
            <Ic icon={SlidersHorizontal} size={15} />Review
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
