import { SharePreviewBar } from './Share'
import { HomePage } from './home'
import { DraftsPage } from './drafts'
import { TooltipLayer } from './tooltip'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { AppNav, type NavActive } from './nav'
import { MoveDialog } from './MoveDialog'
import { MergeDialog } from './subdocs'
import { MenuHosts } from './menuActions'
import { PLAN_LABELS, PLAN_ORDER, PlanHosts, setPlan } from './plans'
import { NavTuner, openNavTuner } from './navTuner'
import { AllSpaces, SettingsPage, SpaceFolders } from './pages'
import { ChevronDown, RotateCcw, SlidersHorizontal, Wifi } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { BrowserWindow, HostPage } from './browser'
import { ChromePicker, Countdown, RecordingBar, StartPopup } from './ext'
import { ChapterManager } from './ChapterManager'
import { Library } from './Library'
import { Watch } from './Watch'
import { AskPage } from './ask'
import { IMG } from './data'
import { createDocument, demoUnpublished, saveDraft } from './docs'
import { chaptersFromMarkers, finishRecording, get, go, navDemo, reset, set, setEmptyAccount, setSim, setSimple, useStore, type Gate, type LibView, type Route, type State, updateItem } from './store'
import { Ic, T, Toggle, ToastHost, cx, useKey, useToast } from './ui'
import { CompaniesHost } from './companies'
import { ConsentHost, openConsent, resetMcp } from './integrations'
import { replayEntrances } from './empty'
import { TOUR_CHANGES, TOUR_FINAL, TOUR_ON, TourHost, TourList, useTourKey } from './tour'
import { MOTION_ON, MOTION_ROOM, MotionHost } from './motionTour'

export default function App() {
  const app = useStore((s) => s.activeTab === 'app')
  const tourKey = useTourKey()
  return (
    <MotionConfig transition={T.ui} reducedMotion="user">
    <div className={cx('absolute inset-0 bg-[#d9d8d8]', !app && 'p-3', MOTION_ON && MOTION_ROOM)}>
      <div id="app-root" className={cx('relative size-full overflow-hidden', !app && 'rounded-[12px] shadow-[0_0_0_1px_rgba(0,0,0,0.12),0_20px_60px_rgba(0,0,0,0.18)]')}>
        <ToastHost key={tourKey}>
          <BrowserWindow hostContent={<Host />}>
            <AppTab />
          </BrowserWindow>
          <Overlays />
          <CompaniesHost />
        </ToastHost>
      </div>
      <ReviewPanel />
      {MOTION_ON ? <MotionHost /> : TOUR_ON && <TourHost />}
      <TooltipLayer />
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
          <ChapterManager key={`cm-${s.markers.join("-")}-${s.time}`} title="Welcome to Snaplore" duration={Math.max(2, s.time)} chapters={chapters}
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
  const was = useRef(offline)
  useEffect(() => {
    if (was.current === offline) return // only when the connection really changes (never on load)
    was.current = offline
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
  const signedOutV = useStore((s) => s.sim.signedOut)
  const lib = route as { folder?: string; view?: LibView; space?: string; sfolder?: string }
  // Persistent shell: the nav never re-mounts. Inside the library, folders, spaces and views swap without re-mounting the page.
  /* Dec 10: view-only teammates keep the app nav; only a signed-out visitor loses it (Figma U1) */
  const showNav = route.name !== 'watch' || !signedOutV
  const active: NavActive =
    route.name === 'home' ? { item: 'home' } : route.name === 'drafts' ? { item: 'drafts' } : route.name === 'ask' ? { item: 'ask' } : route.name === 'watch' ? { item: 'library' } : route.name === 'settings' ? { item: 'settings' }
      : route.name === 'spaces' ? { item: 'spaces' } : route.name === 'space-folders' ? { item: null, space: route.space, sfolder: '*' }
        : lib.space ? { item: lib.space === 'me' ? 'private' : null, space: lib.space, sfolder: lib.sfolder }
          : lib.folder ? { item: 'private', space: 'me', sfolder: lib.folder }
          : { item: lib.view === 'trash' ? 'trash' : lib.view === 'shared' ? 'shared' : 'library' }
  const key = route.name === 'watch' ? 'watch-' + route.id : route.name === 'library' ? 'library' : route.name
  return (
    <div className="absolute inset-0 flex flex-col bg-white">
    {/* Share › Preview (Ihor Dec 16): a bar on top while the owner looks at a shared link as a recipient */}
    <SharePreviewBar />
    <div className="relative flex-1 min-h-0 flex">
      {showNav && <AppNav active={active} onVideo={route.name === 'watch'} />}
      <div className="relative flex-1 min-w-0">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={key}
            className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}>
            {route.name === 'watch' ? <Watch /> : route.name === 'ask' ? <AskPage /> : route.name === 'settings' ? <SettingsPage />
              : route.name === 'home' ? <HomePage /> : route.name === 'drafts' ? <DraftsPage /> : route.name === 'spaces' ? <AllSpaces /> : route.name === 'space-folders' ? <SpaceFolders /> : <Library />}
          </motion.div>
        </AnimatePresence>
      </div>
      <MoveDialog />
      <MergeDialog />
      <MenuHosts />
      <PlanHosts />
      <ConsentHost />
      <NavTuner />
    </div>
    </div>
  )
}

/* ============ Review panel: jump to any state, simulate edge cases ============ */
const jumps: { group: string; items: [string, () => void][] }[] = [
  /* Ihor Dec 8: keep this list to general entry points. Anything a few clicks away in the prototype stays out. */
  {
    group: 'Start', items: [
      ['Page before recording (extension)', () => reset()],
      ['Recording · 3 chapters marked', () => { reset(); set({ phase: 'recording', time: 78, markers: [21, 44, 63] }) }],
      ['Library · Private only', () => { reset(); setSimple(); set({ navOpen: true }); go({ name: 'library' }) }],
      ['Library · many spaces', () => { reset(); set({ navOpen: true }); go({ name: 'library' }) }],
    ],
  },
  {
    group: 'Video and Guide', items: [
      ['Video page', () => { location.href = `${location.pathname}?vpanel` }],
      ['Guide page', () => { location.href = `${location.pathname}?vpanel=guide` }],
      ['Just recorded · no chapters', () => { const r = get().review; reset(); setSimple(); set({ review: r, time: 94, markers: [] }); finishRecording() }],
      ['Guide recorded by an AI agent · needs approval', () => { reset(); set({ navOpen: true }); go({ name: 'watch', id: 'g-agent-stripe' }) }],
      ['Drafts · From agents', () => { reset(); set({ navOpen: true }); go({ name: 'drafts', tab: 'agents' }) }],
      ['Just recorded · naming chapters', () => { reset(); set({ time: 167, markers: [41, 78, 125], titles: ['Open billing settings'] }); finishRecording() }],
    ],
  },
  {
    group: 'Shared link · recipient', items: [
      ['Teammate · view only (Video)', () => watchAs('r-export', { viewer: true, share: { video: true, article: true } })],
      ['Teammate · view only (Guide)', () => watchAs('g-export', { viewer: true })],
      ['Signed out visitor', () => watchAs('r-export', { signedOut: true, share: { video: true, article: true } })],
      /* Languages (doc G2): the guide's link opens in the visitor's browser language when the guide has it */
      ['Signed out · guide in their language (German)', () => watchAs('g-export', { signedOut: true, readerLang: 'German' })],
      ['Sign in to view (Acme only)', () => watchAs('r-export', { gate: 'signin' })],
      ['No access (invited only)', () => watchAs('r-export', { gate: 'noaccess' })],
      ['Link no longer works', () => watchAs('r-export', { gate: 'off' })],
    ],
  },
  {
    /* Publish changes (Ihor Dec 16, Figma 1527:3630): Publish shows up only once a document is shared and edited */
    group: 'Documents · publish', items: [
      ['Not shared yet · just Share', () => { reset(); set({ navOpen: true }); go({ name: 'library' }); createDocument('me') }],
      ['Shared · unpublished changes', () => { reset(); set({ navOpen: true }); demoUnpublished('a-invite'); go({ name: 'watch', id: 'a-invite' }) }],
      ['Shared · saved as draft', () => { reset(); set({ navOpen: true }); demoUnpublished('a-invite'); saveDraft('a-invite'); go({ name: 'watch', id: 'a-invite' }) }],
      ['Recipient · still sees the published version', () => { reset(); demoUnpublished('a-invite'); go({ name: 'watch', id: 'a-invite' }); watchAs('a-invite', { signedOut: true }) }],
    ],
  },
  {
    /* Co-editing A (Ihor Dec 18, Figma 1545:5644): avatar stack in the header, named cursors in the text. Teammates show up
       in any document in a team space; Private documents are yours alone. */
    group: 'Documents · co-editing', items: [
      ['Others editing (team space)', () => { reset(); set({ navOpen: true }); updateItem('a-invite', { space: 's2', shared: true }); go({ name: 'watch', id: 'a-invite' }) }],
      ['Only you (Private)', () => { reset(); set({ navOpen: true }); go({ name: 'watch', id: 'a-invite' }) }],
    ],
  },
  {
    /* Plan and billing (doc S19): plan details, usage, invoices, cancel at period end + resume */
    group: 'Settings · Plan and billing', items: [
      ['Team · plan and billing', () => { reset(); setPlan('team'); set({ navOpen: true }); go({ name: 'settings', tab: 'plan' }) }],
      ['Pro · plan and billing', () => { reset(); setPlan('pro'); set({ navOpen: true }); go({ name: 'settings', tab: 'plan' }) }],
      ['Free · usage', () => { reset(); setPlan('free'); set({ navOpen: true }); go({ name: 'settings', tab: 'plan' }) }],
      ['Subscription cancelled', () => { reset(); setPlan('team'); set((s) => ({ navOpen: true, billing: { ...s.billing, cancelled: true } })); go({ name: 'settings', tab: 'plan' }) }],
    ],
  },
  {
    /* Security (doc G10): company-wide two-factor rule + session timeout; your own two-factor in Profile */
    group: 'Settings · Security', items: [
      ['Security page', () => { reset(); setPlan('team'); set({ navOpen: true }); go({ name: 'settings', tab: 'security' }) }],
      ['Two-factor required', () => { reset(); setPlan('team'); set((s) => ({ navOpen: true, security: { ...s.security, require2FA: true } })); go({ name: 'settings', tab: 'security' }) }],
      ['You have no two-factor yet', () => { reset(); setPlan('team'); set((s) => ({ navOpen: true, users: s.users.map((u) => (u.id === 'marta' ? { ...u, twoFA: false } : u)) })); go({ name: 'settings', tab: 'security' }) }],
      ['Members without two-factor', () => { reset(); setPlan('team'); set({ navOpen: true, membersNo2FA: true }); go({ name: 'settings', tab: 'members' }) }],
    ],
  },
  {
    /* AI clients (doc S15): connect Claude Code / Claude Desktop / GitHub Copilot over MCP, OAuth consent page */
    group: 'Settings · AI clients', items: [
      ['AI clients page', () => { reset(); resetMcp(true); set({ navOpen: true }); go({ name: 'settings', tab: 'ai-clients' }) }],
      ['Sign-in page · Claude Desktop', () => { reset(); resetMcp(true); set({ navOpen: true }); go({ name: 'settings', tab: 'ai-clients' }); openConsent('claude-desktop') }],
      ['Sign-in page · GitHub Copilot', () => { reset(); resetMcp(true); set({ navOpen: true }); go({ name: 'settings', tab: 'ai-clients' }); openConsent('copilot') }],
    ],
  },
  {
    /* Dec 15: every empty state, one jump each. "New account" = nothing recorded, no spaces, empty Notifications (also a Simulate switch). */
    group: 'Empty states', items: [
      ['Home · first time', () => emptyAt({ name: 'home' })],
      ['Library', () => emptyAt({ name: 'library' })],
      ['Private files', () => emptyAt({ name: 'library', space: 'me' })],
      ['Shared with me', () => emptyAt({ name: 'library', view: 'shared' })],
      ['Trash', () => emptyAt({ name: 'library', view: 'trash' })],
      ['Notifications', () => { emptyAt({ name: 'home' }); set({ review: false }); navDemo('notifs') }],
      ['All spaces', () => emptyAt({ name: 'spaces' })],
      ['Space · just created', () => { reset(); const id = 'n-empty'; set((s) => ({ navOpen: true, spaces: [{ id, name: 'Customer success', color: 'teal', letter: 'C', count: 0, desc: '', access: 'joined', vis: 'org', role: 'owner', createdBy: 'marta', created: Date.now(), activity: Date.now(), members: 1, folderCount: 0 }, ...s.spaces], pinnedSpaces: [...s.pinnedSpaces, id] })); go({ name: 'library', space: id }) }],
      ['Folder', () => { reset(); set((s) => ({ navOpen: true, items: [{ id: 'f-empty', kind: 'folder', title: 'Release notes', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', count: 0, previews: [], slug: 'release-notes' }, ...s.items] })); go({ name: 'library', folder: 'release-notes' }) }],
      ['Search · nothing found', () => { reset(); set({ navOpen: true }); go({ name: 'home' }); set({ review: false, askDemo: { where: 'library', q: 'quarterly tax filing' } }); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true })), 120) }],
      ['Video · no chapters, comments, transcript, views', () => { reset(); watchAs('r-blank') }],
    ],
  },
  {
    /* Ihor Dec 7: ideas / tuning go in Playground, always the LAST group */
    group: 'Playground', items: [
      ['Nav motion · timing and easing sliders', () => { if (get().route.name === 'watch' || get().activeTab !== 'app' || !get().navOpen) { set({ navOpen: true }); go({ name: 'library' }) } set({ review: false }); openNavTuner() }],
    ],
  },
]

/* A new account (nothing recorded, no spaces, empty Notifications), opened on one page */
function emptyAt(route: Route) { reset(); setEmptyAccount(true); set({ navOpen: true }); go(route) }

/* Open a watch page as owner, recipient or signed-out visitor */
function watchAs(id: string, o: { t?: number; format?: 'video' | 'article' | 'guide' | 'slides'; viewer?: boolean; signedOut?: boolean; gate?: Gate; share?: { video: boolean; article: boolean }; readerLang?: string } = {}) {
  set((s) => ({
    gate: o.gate ?? null, readerLang: o.readerLang ?? null,
    sim: { ...s.sim, viewer: !!o.viewer || !!o.gate, signedOut: !!o.signedOut },
    items: o.share ? s.items.map((i) => (i.id === id ? { ...i, share: o.share } : i)) : s.items,
  }))
  go({ name: 'watch', id, format: o.format, t: o.t })
}

const sims: [keyof State['sim'], string][] = [
  ['fast', 'Fast recording clock (5×)'],
  ['cameraBlocked', 'Camera blocked'], ['noMic', 'No microphone found'], ['offline', 'Offline (upload pauses)'],
  ['viewer', 'View as someone else'], ['signedOut', 'Signed out visitor'], ['empty', 'New account (everything empty)'], ['loading', 'Library keeps loading'],
]

function ReviewPanel() {
  const open = useStore((s) => s.review)
  const sim = useStore((s) => s.sim)
  const phase = useStore((s) => s.phase)
  const plan = useStore((s) => s.plan)
  const [more, setMore] = useState(false)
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
            className="w-[340px] max-h-[calc(100vh-140px)] overflow-y-auto thin-scroll bg-[#191818f2] text-white rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] p-3 backdrop-blur text-[13px]">
            <div className="flex items-center gap-2 px-1 pb-2">
              <Ic icon={SlidersHorizontal} size={15} /><span className="font-semibold flex-1">{TOUR_CHANGES ? 'Dec 21–22 changes' : TOUR_FINAL ? 'Dec 18 prototype' : TOUR_ON ? 'Dec 18 review' : 'Prototype review'}</span>
              <button onClick={() => reset()} className="h-6 px-1.5 rounded-[6px] hover:bg-white/10 flex items-center gap-1 text-white/70 text-[12px]"><Ic icon={RotateCcw} size={12} />Restart</button>
              <button onClick={() => set({ review: false })} className="size-6 rounded-[6px] hover:bg-white/10 flex items-center justify-center" title="Hide ( ` )"><Ic icon={ChevronDown} size={15} /></button>
            </div>
            {/* Version B: plan switcher. Team is the full demo; Free and Pro hide spaces and show the limits and upgrade moments */}
            <div className="px-1 text-[11px] uppercase tracking-[0.6px] text-white/45 mb-1">Plan</div>
            <div className="mx-1 mb-1 p-0.5 rounded-[8px] bg-white/10 grid grid-cols-4 gap-0.5">
              {PLAN_ORDER.map((p) => (
                <button key={p} onClick={() => setPlan(p)} className={cx('h-7 rounded-[6px] text-[12px] font-medium', plan === p ? 'bg-white text-ink' : 'text-white/80 hover:bg-white/10')}>{PLAN_LABELS[p]}</button>
              ))}
            </div>
            {TOUR_ON && <TourList />}
            {TOUR_ON && <button onClick={() => setMore(!more)} className="mt-2 w-full text-left h-7 px-1 flex items-center gap-1 text-[11px] uppercase tracking-[0.6px] text-white/45 hover:text-white/70"><Ic icon={ChevronDown} size={12} className={cx('transition-transform', more && 'rotate-180')} />Other jumps</button>}
            {(!TOUR_ON || more) && jumps.map((g) => (
              <div key={g.group} className="mt-1.5">
                <div className="px-1 text-[11px] uppercase tracking-[0.6px] text-white/45 mb-0.5">{g.group}</div>
                {g.items.map(([l, fn]) => (
                  <button key={l} onClick={() => { replayEntrances(); fn() }} className="w-full text-left h-7 px-2 rounded-[6px] hover:bg-white/10 text-white/90 truncate">{l}</button>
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
