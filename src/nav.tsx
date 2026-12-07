import { AnimatePresence, motion } from 'motion/react'
import {
  Bell, Check, ChevronRight, Command, Folder, Globe, HelpCircle, LayoutGrid, Link2, Lock, LogOut, MoreHorizontal, PanelLeft, Pin, PinOff,
  Plus, Search, Settings, Sparkles, Trash2, Upload, UserPlus, Users, Video, X, EyeOff, Archive, FolderPlus, type LucideIcon,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { me, people } from './data'
import { Avatar, Btn, Dialog, Ic, Kbd, Menu, Quote, T, Toggle, cx, useKey, useOutside, useToast, type MenuItem } from './ui'
import { get, go, set, useStore } from './store'
import { foldersOf, searchNav, spaceById, type Space } from './spacesData'

/* Ask Snaplore icon (DS Icon/search-ai): ink lens, coral sparkle */
export function SearchAiIcon({ size = 16 }: { size?: number }) {
  const sw = (1.75 * 24) / size
  const st = (cx: number, cy: number, r: number, k = 0.16) =>
    `M${cx} ${cy - r} Q${cx + k * r} ${cy - k * r} ${cx + r} ${cy} Q${cx + k * r} ${cy + k * r} ${cx} ${cy + r} Q${cx - k * r} ${cy + k * r} ${cx - r} ${cy} Q${cx - k * r} ${cy - k * r} ${cx} ${cy - r} Z`
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <circle cx="10.5" cy="10.5" r="8.5" stroke="#191818" strokeWidth={sw} />
      <path d="M21 21l-4.5-4.5" stroke="#191818" strokeWidth={sw} strokeLinecap="round" />
      <path d={st(10.5, 10.5, 6)} fill="#E0503A" />
    </svg>
  )
}

export const focusAsk = () => (document.getElementById('ask-field') as HTMLInputElement | null)?.focus()

/* ============ App nav · N06: one nav at two widths ============
   Sidebar 240 (Record, Library, Shared, Ask, Trash, Spaces with filter / Pinned / Recent, Notifications, account)
   ⇄ rail 76 (pinned spaces as tiles, "···" flyout). On video pages the rail stays and the sidebar opens over the page. */
export type NavActive = { item: 'library' | 'shared' | 'ask' | 'trash' | 'spaces' | 'settings' | null; space?: string; sfolder?: string }

const spaceAvatar = (sp: Space) => ({ initials: sp.letter, color: sp.color })
const usage = () => get().items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta').length

export function AppNav({ active, onVideo }: { active: NavActive; onVideo: boolean }) {
  const navOpen = useStore((s) => s.navOpen)
  const demo = useStore((s) => s.navDemoN)
  const [overlay, setOverlay] = useState(false)
  const [pop, setPop] = useState<null | 'account' | 'notifs' | 'flyout'>(null)
  const [flyTop, setFlyTop] = useState(200)
  const [create, setCreate] = useState(false)
  const [settingsFor, setSettingsFor] = useState<string | null>(null)
  const [menuFor, setMenuFor] = useState<{ id: string; top: number } | null>(null)
  const [filter, setFilter] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const expanded = onVideo ? overlay : navOpen

  useEffect(() => { setOverlay(false) }, [onVideo])
  // Review panel: open a state directly
  useEffect(() => {
    const d = get().navDemo
    if (!d) return
    setPop(null); setMenuFor(null); setFilter('')
    if (d === 'account') setPop('account')
    if (d === 'notifs') setPop('notifs')
    if (d === 'create') setCreate(true)
    if (d === 'space-settings') setSettingsFor('s0')
    if (d === 'space-menu') setTimeout(() => openMenu('s0'), 50)
    if (d === 'filter') setFilter('release')
    if (d === 'overlay') setOverlay(true)
    if (d === 'flyout') setTimeout(() => openFlyout(), 50)
    set({ navDemo: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo])

  const openMenu = (id: string) => {
    const row = box.current?.querySelector(`[data-space-row="${id}"]`) as HTMLElement | null
    const top = row && box.current ? row.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 4 : 240
    setMenuFor({ id, top })
  }
  const openFlyout = () => {
    const b = box.current?.querySelector('[data-more-spaces]') as HTMLElement | null
    const top = b && box.current ? b.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 40 : 200
    setFlyTop(Math.max(12, Math.min(top, (box.current?.clientHeight ?? 800) - 470)))
    setPop('flyout')
  }

  // "/" focuses the filter (sidebar) or opens the spaces flyout (rail)
  useKey((e) => {
    const t = e.target as HTMLElement
    if (e.key !== '/' || t.closest('input, textarea, [contenteditable="true"]')) return
    e.preventDefault()
    if (expanded) (box.current?.querySelector('[data-nav-filter]') as HTMLInputElement | null)?.focus()
    else openFlyout()
  })

  const left = expanded ? 248 : 84
  return (
    <motion.div ref={box} className="relative shrink-0 z-30 h-full" initial={false} animate={{ width: onVideo ? 76 : navOpen ? 240 : 76 }} transition={T.move}>
      {expanded ? (
        <motion.aside key="side" initial={onVideo ? { x: -12, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={T.ui}
          className={cx('absolute inset-y-0 left-0 w-[240px] bg-white border-r border-divider flex flex-col px-3 pt-2 pb-3', onVideo && 'shadow-popup')}>
          <Sidebar active={active} filter={filter} setFilter={setFilter} pop={pop} setPop={setPop} onCreate={() => setCreate(true)} onMenu={openMenu} menuFor={menuFor?.id}
            onCollapse={() => (onVideo ? setOverlay(false) : set({ navOpen: false }))} />
        </motion.aside>
      ) : (
        <RailBar active={active} pop={pop} setPop={setPop} onFlyout={openFlyout} onExpand={() => (onVideo ? setOverlay(true) : set({ navOpen: true }))} />
      )}
      {onVideo && overlay && <div className="fixed inset-0 -z-10" onClick={() => setOverlay(false)} />}

      <AnimatePresence>
        {pop === 'account' && <Pop key="acc" className="bottom-3" style={{ left }} width={280} onClose={() => setPop(null)}><AccountMenu close={() => setPop(null)} /></Pop>}
        {pop === 'notifs' && <Pop key="ntf" className="bottom-3" style={{ left }} width={380} onClose={() => setPop(null)}><NotificationsPanel close={() => setPop(null)} /></Pop>}
        {pop === 'flyout' && (
          <Pop key="fly" style={{ left: 84, top: flyTop }} width={264} onClose={() => { setPop(null); setFilter('') }}>
            <div className="p-1.5"><SpacesBrowser mode="flyout" active={active} filter={filter} setFilter={setFilter} onCreate={() => { setPop(null); setCreate(true) }} onDone={() => { setPop(null); setFilter('') }} /></div>
          </Pop>
        )}
        {menuFor && (
          <SpaceMenu key="sm" id={menuFor.id} top={menuFor.top} onClose={() => setMenuFor(null)} openSettings={() => setSettingsFor(menuFor.id)} />
        )}
      </AnimatePresence>
      <CreateSpaceDialog open={create} onClose={() => setCreate(false)} />
      <SpaceSettingsDialog id={settingsFor} onClose={() => setSettingsFor(null)} />
    </motion.div>
  )
}

/* ---------- Expanded sidebar (S01, G01, G10, G11, G12) ---------- */
function Sidebar({ active, filter, setFilter, pop, setPop, onCreate, onMenu, menuFor, onCollapse }: {
  active: NavActive; filter: string; setFilter: (v: string) => void; pop: string | null; setPop: (p: null | 'account' | 'notifs') => void
  onCreate: () => void; onMenu: (id: string) => void; menuFor?: string; onCollapse: () => void
}) {
  const libCount = useStore((s) => s.items.filter((i) => !i.trashed && i.kind !== 'folder' && i.folder !== '_states').length)
  const sharedCount = useStore((s) => s.items.filter((i) => !i.trashed && i.owner !== 'marta' && i.kind !== 'folder').length)
  const unread = useStore((s) => s.notifs.filter((n) => n.unread).length)
  return (
    <>
      <div className="h-[46px] flex items-center pl-2 shrink-0">
        <button onClick={() => go({ name: 'library' })} title="Library" className="h-5 flex items-center"><Quote size={22} /></button>
      </div>
      <RecordButton wide />
      <span className="h-2.5 shrink-0" />
      <NavRow icon={Folder} label="Library" count={libCount} active={active.item === 'library'} onClick={() => go({ name: 'library' })} />
      <NavRow icon={Users} label="Shared" count={sharedCount} active={active.item === 'shared'} onClick={() => go({ name: 'library', view: 'shared' })} />
      <NavRow label="Ask" active={active.item === 'ask'} onClick={() => go({ name: 'ask' })}><SearchAiIcon size={16} /></NavRow>
      <NavRow icon={Trash2} label="Trash" active={active.item === 'trash'} onClick={() => go({ name: 'library', view: 'trash' })} />
      <span className="h-2.5 shrink-0" />
      <div className="flex-1 min-h-0 flex flex-col">
        <SpacesBrowser mode="sidebar" active={active} filter={filter} setFilter={setFilter} onCreate={onCreate} onMenu={onMenu} menuFor={menuFor} />
      </div>
      <span className="h-2 shrink-0" />
      <NavRow icon={Bell} label="Notifications" count={unread || undefined} dot={unread > 0} active={pop === 'notifs'} onClick={() => setPop(pop === 'notifs' ? null : 'notifs')} />
      <span className="h-px bg-divider my-2 shrink-0" />
      <button onClick={() => setPop(pop === 'account' ? null : 'account')}
        className={cx('h-[46px] px-1.5 rounded-[10px] flex items-center gap-2.5 text-left shrink-0', pop === 'account' ? 'bg-muted' : 'hover:bg-subtle')}>
        <Avatar person={me} size={32} />
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] font-medium truncate">{me.name}</span>
          <span className="block text-[12px] text-secondary leading-4">Free plan</span>
        </span>
        <PlanBadge />
      </button>
      {/* Collapse sits bottom-left, exactly where Expand sits on the rail (Ihor Dec 7: the toggle must not jump) */}
      <span className="h-1 shrink-0" />
      <div className="h-8 pl-[10px] flex items-center shrink-0"><SideToggle onClick={onCollapse} label="Collapse sidebar" /></div>
    </>
  )
}

function PlanBadge() {
  const n = useStore(() => usage())
  return <span title={`${n} of 25 recordings on Free`} className="h-[22px] px-1.5 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center shrink-0">{n}/25</span>
}

function RecordButton({ wide }: { wide?: boolean }) {
  const [open, setOpen] = useState(false)
  const toast = useToast()
  return (
    <div className="relative shrink-0">
      <button onClick={() => setOpen(!open)} aria-label="Record or upload" title="Record or upload"
        className={cx('rounded-[10px] flex items-center justify-center gap-2.5 text-white text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-rec-bright focus-visible:ring-offset-1',
          wide ? 'h-10 w-full' : 'size-10 rounded-[11px]',
          open ? 'bg-rec ring-2 ring-rec-bright ring-offset-1' : 'bg-rec hover:bg-rec-hover')}>
        <span className="size-2.5 rounded-full bg-white" />{wide && 'Record'}
      </button>
      <AnimatePresence>{open && (
        <Menu className={wide ? 'left-0 top-12' : 'left-[64px] top-0'} width={220} onClose={() => setOpen(false)} items={[
          { label: 'Record a video', icon: Video, onClick: () => set({ activeTab: 'host', popup: true }) },
          { label: 'Upload a video', icon: Upload, onClick: () => toast({ text: 'Upload started · Desktop.mov', icon: Upload, action: { label: 'View', onClick: () => {} } }) },
        ]} />
      )}</AnimatePresence>
    </div>
  )
}

function NavRow({ icon, label, count, active, dot, onClick, children }: { icon?: LucideIcon; label: string; count?: number | string; active?: boolean; dot?: boolean; onClick: () => void; children?: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx('h-8 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <span className="relative flex">{children ?? (icon && <Ic icon={icon} />)}{dot && <span className="absolute -top-0.5 -right-0.5 size-[7px] rounded-full bg-rec-bright ring-2 ring-white" />}</span>
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && <span className="text-[12px] text-secondary font-normal">{count}</span>}
    </button>
  )
}

/* ---------- Spaces: filter + Pinned + Recent + All spaces (G11), results while typing (G12) ---------- */
function SpacesBrowser({ mode, active, filter, setFilter, onCreate, onMenu, menuFor, onDone }: {
  mode: 'sidebar' | 'flyout'; active: NavActive; filter: string; setFilter: (v: string) => void; onCreate: () => void
  onMenu?: (id: string) => void; menuFor?: string; onDone?: () => void
}) {
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const recent = useStore((s) => s.recentSpaces)
  const [open, setOpen] = useState<string[]>(() => [active.space ?? pinned[0]].filter(Boolean) as string[])
  useEffect(() => { if (active.space) setOpen((o) => (o.includes(active.space!) ? o : [...o, active.space!])) }, [active.space])
  const byId = (id: string) => spaces.find((s) => s.id === id)
  const pins = pinned.map(byId).filter((s): s is Space => !!s)
  const recents = recent.filter((id) => !pinned.includes(id)).map(byId).filter((s): s is Space => !!s).slice(0, mode === 'flyout' ? 4 : 3)
  const joined = spaces.filter((s) => s.access !== 'private' || pinned.includes(s.id))
  const res = filter.trim() ? searchNav(filter, joined) : null
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const pick = (r: Parameters<typeof go>[0]) => { go(r); setFilter(''); onDone?.() }
  const first = res ? (res.spaces[0] ? { name: 'library' as const, space: res.spaces[0].id } : res.folders[0] ? { name: 'library' as const, space: res.folders[0].sp.id, sfolder: res.folders[0].f.id } : null) : null
  const flyout = mode === 'flyout'
  const spaceRow = (sp: Space, caret: boolean) => (
    <SpaceRow key={sp.id} sp={sp} caret={caret && !flyout} open={open.includes(sp.id)} active={active.space === sp.id && !active.sfolder} menuOpen={menuFor === sp.id}
      onToggle={() => toggle(sp.id)} onOpen={() => pick({ name: 'library', space: sp.id })} onMenu={onMenu && (() => onMenu(sp.id))} />
  )
  const tree = (sp: Space) => {
    const rows = [spaceRow(sp, true)]
    if (!flyout && open.includes(sp.id)) {
      const fs = foldersOf(sp.id).slice(0, 5)
      const act = active.sfolder && active.space === sp.id && !fs.some((f) => f.id === active.sfolder) ? foldersOf(sp.id).find((f) => f.id === active.sfolder) : undefined
      for (const f of act ? [...fs, act] : fs) rows.push(<FolderRow key={f.id} name={f.name} right={f.count} active={active.sfolder === f.id} onClick={() => pick({ name: 'library', space: sp.id, sfolder: f.id })} />)
      rows.push(<LinkRow key={sp.id + '-all'} label={`All ${sp.folderCount} folders`} active={active.item === null && active.space === sp.id && active.sfolder === '*'} onClick={() => pick({ name: 'space-folders', space: sp.id })} />)
    }
    return rows
  }
  return (
    <>
      {!flyout && (
        <div className="h-6 pl-2 flex items-center text-[12px] font-medium text-secondary shrink-0">
          <span className="flex-1">Spaces</span>
          <button onClick={onCreate} title="Create a space" aria-label="Create a space" className="size-6 rounded-[6px] flex items-center justify-center hover:bg-muted hover:text-ink"><Ic icon={Plus} size={14} /></button>
        </div>
      )}
      <FilterField value={filter} onChange={setFilter} autoFocus={flyout} onEnter={() => first && pick(first)} />
      <div className={cx('mt-2 flex flex-col', !flyout && 'flex-1 min-h-0 overflow-y-auto thin-scroll -mx-1 px-1')}>
        {res ? (
          <>
            {res.spaces.length > 0 && <><Label>Spaces · {res.spacesTotal}</Label>{res.spaces.map((sp) => spaceRow(sp, false))}</>}
            {res.folders.length > 0 && <><Label>Folders · {res.foldersTotal}</Label>
              {res.folders.map(({ f, sp }) => <FolderRow key={f.id} flat name={f.name} right={sp.name} active={active.sfolder === f.id} onClick={() => pick({ name: 'library', space: sp.id, sfolder: f.id })} />)}
              {res.more > 0 && <div className="h-8 px-2 flex items-center text-[13px] text-secondary">{res.more} more matches</div>}
            </>}
            {!res.spaces.length && !res.folders.length && <div className="px-2 py-3 text-[13px] text-secondary">No spaces or folders match “{filter}”.</div>}
          </>
        ) : (
          <>
            <Label>Pinned</Label>
            {pins.flatMap(tree)}
            {recents.length > 0 && <><Label>Recent</Label>{recents.flatMap(tree)}</>}
            {flyout && <span className="h-px bg-line my-1.5 mx-1" />}
            <NavRow icon={LayoutGrid} label="All spaces" count={spaces.length} active={active.item === 'spaces'} onClick={() => pick({ name: 'spaces' })} />
          </>
        )}
      </div>
    </>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="h-6 px-2 mt-1.5 flex items-center text-[12px] font-medium text-secondary shrink-0">{children}</div>
}

function FilterField({ value, onChange, autoFocus, onEnter }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; onEnter: () => void }) {
  return (
    <label className="h-8 px-2.5 rounded-[8px] border border-line-strong bg-white flex items-center gap-2 shrink-0 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright cursor-text">
      <Ic icon={Search} className="text-secondary" />
      <input data-nav-filter value={value} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} placeholder="Find a space or folder"
        onKeyDown={(e) => { if (e.key === 'Enter') onEnter(); if (e.key === 'Escape') { onChange(''); (e.target as HTMLInputElement).blur() } }}
        className="flex-1 min-w-0 text-[13px] outline-none placeholder:text-secondary bg-transparent" />
      {value ? <button onClick={() => onChange('')} aria-label="Clear" className="text-secondary hover:text-ink"><Ic icon={X} size={14} /></button> : <span className="text-[12px] text-disabled">/</span>}
    </label>
  )
}

function SpaceRow({ sp, caret, open, active, menuOpen, onToggle, onOpen, onMenu }: { sp: Space; caret: boolean; open: boolean; active: boolean; menuOpen?: boolean; onToggle: () => void; onOpen: () => void; onMenu?: () => void }) {
  return (
    <div data-space-row={sp.id} className={cx('group h-8 pr-1 rounded-[8px] flex items-center gap-1.5 text-[14px] shrink-0 cursor-pointer', caret ? 'pl-0.5' : 'pl-2', active ? 'bg-muted font-medium' : 'hover:bg-subtle', menuOpen && 'bg-subtle')} onClick={onOpen}>
      {caret && (
        <button onClick={(e) => { e.stopPropagation(); onToggle() }} aria-label={open ? 'Collapse' : 'Expand'} className="size-5 rounded-[5px] flex items-center justify-center text-secondary hover:bg-muted-hover">
          <Ic icon={ChevronRight} size={14} className={cx('transition-transform duration-150', open && 'rotate-90')} />
        </button>
      )}
      <Avatar person={spaceAvatar(sp)} size={20} />
      <span className="flex-1 truncate ml-0.5">{sp.name}</span>
      {sp.access === 'private' && <Ic icon={Lock} size={12} className="text-secondary" />}
      <span className={cx('text-[12px] text-secondary font-normal pr-1', onMenu && 'group-hover:hidden', menuOpen && 'hidden')}>{sp.count}</span>
      {onMenu && (
        <button onClick={(e) => { e.stopPropagation(); onMenu() }} aria-label="Space menu" title="Space menu"
          className={cx('size-6 rounded-[6px] items-center justify-center hover:bg-muted-hover', menuOpen ? 'flex bg-muted-hover' : 'hidden group-hover:flex')}><Ic icon={MoreHorizontal} /></button>
      )}
    </div>
  )
}

function FolderRow({ name, right, active, flat, onClick }: { name: string; right: string | number; active?: boolean; flat?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('h-8 pr-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0', flat ? 'pl-2' : 'pl-[34px]', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <Ic icon={Folder} className="shrink-0" />
      <span className="flex-1 truncate">{name}</span>
      <span className="text-[12px] text-secondary font-normal truncate max-w-[80px]">{right}</span>
    </button>
  )
}

function LinkRow({ label, active, onClick }: { label: string; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('h-8 pl-[34px] pr-2 rounded-[8px] flex items-center text-[13px] text-left shrink-0', active ? 'bg-muted text-ink font-medium' : 'text-secondary hover:bg-subtle hover:text-ink')}>
      <span className="flex-1">{label}</span><Ic icon={ChevronRight} size={14} />
    </button>
  )
}

/* ---------- Collapsed rail (S02, G02, G14) ---------- */
function RailBar({ active, pop, setPop, onFlyout, onExpand }: { active: NavActive; pop: string | null; setPop: (p: null | 'account' | 'notifs') => void; onFlyout: () => void; onExpand: () => void }) {
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const unread = useStore((s) => s.notifs.some((n) => n.unread))
  const pins = pinned.map((id) => spaces.find((s) => s.id === id)).filter((s): s is Space => !!s)
  const inOther = !!active.space && !pinned.includes(active.space)
  return (
    <aside className="absolute inset-y-0 left-0 w-[76px] border-r border-divider bg-white flex flex-col items-center px-1.5 pt-4 pb-3 gap-0.5">
      <button onClick={() => go({ name: 'library' })} title="Library" className="h-5 flex items-center"><Quote size={25} /></button>
      <span className="h-3" />
      <RecordButton />
      <span className="h-1.5" /><span className="w-7 h-px bg-divider" /><span className="h-1.5" />
      <RailItem icon={Folder} label="Library" active={active.item === 'library'} onClick={() => go({ name: 'library' })} />
      <RailItem icon={Users} label="Shared" active={active.item === 'shared'} onClick={() => go({ name: 'library', view: 'shared' })} />
      <RailItem label="Ask" active={active.item === 'ask'} onClick={() => go({ name: 'ask' })}><SearchAiIcon size={20} /></RailItem>
      <RailItem icon={Trash2} label="Trash" active={active.item === 'trash'} onClick={() => go({ name: 'library', view: 'trash' })} />
      <span className="h-1.5" /><span className="w-7 h-px bg-divider" /><span className="h-1.5" />
      {pins.map((sp) => (
        <button key={sp.id} title={sp.name} onClick={() => go({ name: 'library', space: sp.id })}
          className={cx('size-[42px] rounded-[10px] flex items-center justify-center', active.space === sp.id ? 'bg-muted' : 'hover:bg-subtle')}>
          <Avatar person={spaceAvatar(sp)} size={32} />
        </button>
      ))}
      <button data-more-spaces title="All spaces ( / )" aria-label="More spaces" onClick={onFlyout}
        className={cx('w-[42px] h-8 rounded-[8px] flex items-center justify-center text-secondary', pop === 'flyout' || inOther || active.item === 'spaces' ? 'bg-muted text-ink' : 'hover:bg-subtle hover:text-ink')}><Ic icon={MoreHorizontal} /></button>
      <span className="flex-1" />
      <button onClick={() => setPop(pop === 'notifs' ? null : 'notifs')} className={cx('relative size-10 rounded-[10px] flex items-center justify-center', pop === 'notifs' ? 'bg-muted text-ink' : 'text-secondary hover:bg-subtle hover:text-ink')} aria-label="Notifications" title="Notifications">
        <Ic icon={Bell} size={20} />{unread && <span className="absolute top-2 right-2 size-2 rounded-full bg-rec-bright ring-2 ring-white" />}
      </button>
      <span className="h-1" />
      <button onClick={() => setPop('account')}><PlanBadge /></button>
      <span className="h-2" />
      <button onClick={() => setPop(pop === 'account' ? null : 'account')} className={cx('rounded-[10px] p-0.5', pop === 'account' && 'ring-2 ring-rec-bright')} aria-label="Account"><Avatar person={me} size={32} /></button>
      <span className="h-1 shrink-0" />
      <SideToggle onClick={onExpand} label="Expand sidebar" />
    </aside>
  )
}

function SideToggle({ onClick, label }: { onClick: () => void; label: string }) {
  return <button onClick={onClick} title={label} aria-label={label} className="size-8 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink shrink-0"><Ic icon={PanelLeft} /></button>
}

function RailItem({ icon, label, active, onClick, children }: { icon?: LucideIcon; label: string; active?: boolean; onClick?: () => void; children?: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx('w-16 h-14 rounded-[10px] flex flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors shrink-0',
      active ? 'bg-muted text-ink' : 'text-secondary hover:bg-subtle hover:text-ink')}>
      {children ?? (icon && <Ic icon={icon} size={20} />)}
      <span className="leading-4">{label}</span>
    </button>
  )
}

/* ---------- Popover shell ---------- */
function Pop({ children, className, style, width, onClose }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; width: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98, transition: T.exit }} transition={T.pop}
      className={cx('absolute z-50 bg-white rounded-[14px] shadow-popup border border-line max-h-[calc(100%-24px)] overflow-y-auto thin-scroll', className)}
      style={{ width, transformOrigin: 'bottom left', ...style }}>
      {children}
    </motion.div>
  )
}

/* ---------- Account menu (G01 / G02): settings live behind the account row ---------- */
function AccountMenu({ close }: { close: () => void }) {
  const toast = useToast()
  const n = useStore(() => usage())
  const row = (label: string, icon: LucideIcon, fn: () => void, extra?: React.ReactNode) => (
    <button onClick={() => { fn(); close() }} className="w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] font-medium hover:bg-muted text-left">
      <Ic icon={icon} /><span className="flex-1">{label}</span>{extra}
    </button>
  )
  return (
    <div className="p-1.5">
      <div className="flex items-center gap-2.5 p-2">
        <Avatar person={me} size={32} />
        <div className="min-w-0"><div className="text-[14px] font-medium truncate">{me.name}</div><div className="text-[12px] text-secondary truncate">{me.email}</div></div>
      </div>
      <div className="h-px bg-line my-1 mx-1" />
      <div className="px-2 py-2.5">
        <div className="flex items-center text-[13px]"><span className="flex-1 font-medium">Free plan</span><span className="text-[12px] text-secondary">{n} of 25 videos</span></div>
        <div className="h-1.5 rounded-full bg-muted mt-2 overflow-hidden"><div className="h-full rounded-full bg-rec-bright" style={{ width: `${Math.min(100, (n / 25) * 100)}%` }} /></div>
        <Btn kind="primary" size="sm" icon={Sparkles} className="w-full mt-3" onClick={() => { go({ name: 'settings', tab: 'plan' }); close() }}>Upgrade to Pro</Btn>
      </div>
      <div className="h-px bg-line my-1 mx-1" />
      {row('Settings', Settings, () => go({ name: 'settings', tab: 'profile' }))}
      {row('Invite teammates', UserPlus, () => go({ name: 'settings', tab: 'members' }))}
      {row('Keyboard shortcuts', Command, () => toast({ text: '/ find a space · ⌥ ⇧ S record · ⌘K Ask' }), <Kbd>?</Kbd>)}
      {row('Help and feedback', HelpCircle, () => toast({ text: 'Help centre opens in a new tab' }))}
      {row('What’s new', Sparkles, () => toast({ text: 'Spaces are here. Pin the ones you use.' }))}
      <div className="h-px bg-line my-1 mx-1" />
      <div className="h-6 px-2.5 flex items-center text-[12px] text-secondary">Workspace</div>
      {row('Acme', Check, () => {}, <Check size={16} className="text-rec-bright" />)}
      {row('Create or join a workspace', Plus, () => toast({ text: 'Workspaces: coming later in the prototype' }))}
      <div className="h-px bg-line my-1 mx-1" />
      {row('Log out', LogOut, () => toast({ text: 'Logged out (prototype)' }))}
    </div>
  )
}

/* ---------- Notifications panel (G10) ---------- */
function NotificationsPanel({ close }: { close: () => void }) {
  const notifs = useStore((s) => s.notifs)
  const [tab, setTab] = useState<'all' | 'mention' | 'comment'>('all')
  const list = notifs.filter((n) => tab === 'all' || n.kind === tab)
  const read = (id?: string) => set((s) => ({ notifs: s.notifs.map((n) => (!id || n.id === id ? { ...n, unread: false } : n)) }))
  return (
    <div className="p-2">
      <div className="flex items-center pl-2 pr-1 pt-1">
        <span className="flex-1 text-[16px] font-semibold">Notifications</span>
        <Btn kind="ghost" size="sm" icon={Check} onClick={() => read()}>Mark all as read</Btn>
      </div>
      <div className="flex gap-1 px-1 pt-2 pb-1">
        {([['all', 'All'], ['mention', 'Mentions'], ['comment', 'Comments']] as const).map(([k, l]) => (
          <Btn key={k} kind={tab === k ? 'neutral' : 'ghost'} size="sm" onClick={() => setTab(k)}>{l}</Btn>
        ))}
      </div>
      {list.length === 0 && <div className="px-3 py-8 text-center text-[13px] text-secondary">Nothing here yet.</div>}
      {list.map((n) => {
        const p = people[n.who]
        return (
          <button key={n.id} onClick={() => { read(n.id); if (n.to) go({ name: 'watch', id: n.to }); close() }}
            className="w-full flex items-start gap-3 p-2.5 rounded-[10px] hover:bg-subtle text-left">
            <Avatar person={p} size={32} />
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] leading-[18px]"><b className="font-semibold">{p.name}</b> {n.text}</span>
              <span className="block text-[12px] text-secondary mt-0.5">{n.meta}</span>
            </span>
            {n.unread && <span className="size-2 rounded-full bg-rec-bright mt-1.5 shrink-0" />}
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Space menu (G07) ---------- */
function SpaceMenu({ id, top, onClose, openSettings }: { id: string; top: number; onClose: () => void; openSettings: () => void }) {
  const items = useSpaceMenu(id, openSettings)
  return <Menu className="left-[244px]" style={{ top }} width={240} onClose={onClose} items={items} />
}
export function useSpaceMenu(id: string, openSettings: () => void): MenuItem[] {
  const toast = useToast()
  const pinned = useStore((s) => s.pinnedSpaces.includes(id))
  const sp = useStore((s) => s.spaces.find((x) => x.id === id))
  if (!sp) return []
  const hide = () => {
    const prev = { pinnedSpaces: get().pinnedSpaces, recentSpaces: get().recentSpaces }
    set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id) }))
    return () => set(prev)
  }
  return [
    { label: 'Space settings', icon: Settings, onClick: openSettings },
    { label: 'Invite members', icon: UserPlus, onClick: () => toast({ text: `Invite link to ${sp.name} copied` }) },
    { label: 'New folder', icon: FolderPlus, onClick: () => toast({ text: `Folder created in ${sp.name}`, icon: Folder }) },
    { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
    pinned
      ? { label: 'Unpin', icon: PinOff, onClick: () => set((s) => ({ pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: [id, ...s.recentSpaces.filter((x) => x !== id)] })) }
      : { label: 'Pin to top', icon: Pin, onClick: () => set((s) => ({ pinnedSpaces: [...s.pinnedSpaces, id], recentSpaces: s.recentSpaces.filter((x) => x !== id) })) },
    { divider: true, label: '' },
    { label: 'Hide from sidebar', icon: EyeOff, onClick: () => { const undo = hide(); toast({ text: `${sp.name} hidden. Find it under All spaces.`, icon: EyeOff, action: { label: 'Undo', onClick: undo } }) } },
    { label: 'Leave space', icon: LogOut, onClick: () => { const undo = hide(); set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, access: 'open' } : x)) })); toast({ text: `You left ${sp.name}`, action: { label: 'Undo', onClick: () => { undo(); set((s) => ({ spaces: s.spaces.map((x) => (x.id === id ? { ...x, access: 'joined' } : x)) })) } } }) } },
    { label: 'Archive space', icon: Archive, danger: true, onClick: () => archive(id, toast) },
  ]
}

function archive(id: string, toast: ReturnType<typeof useToast>) {
  const s0 = get()
  const sp = s0.spaces.find((x) => x.id === id)
  if (!sp) return
  const prev = { spaces: s0.spaces, pinnedSpaces: s0.pinnedSpaces, recentSpaces: s0.recentSpaces }
  set((s) => ({ spaces: s.spaces.filter((x) => x.id !== id), pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id) }))
  const r = get().route
  if ((r.name === 'library' && r.space === id) || (r.name === 'space-folders' && r.space === id)) go({ name: 'library' })
  toast({ text: `${sp.name} archived`, icon: Archive, action: { label: 'Undo', onClick: () => set(prev) } })
}

/* ---------- Dialog parts ---------- */
export function Field({ label, value, onChange, placeholder, autoFocus }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium mb-1.5">{label}</span>
      <input autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px]" />
    </label>
  )
}

function Choice({ icon, title, desc, on, onClick }: { icon: LucideIcon; title: string; desc: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('flex-1 flex items-start gap-2.5 p-3 rounded-[12px] border text-left', on ? 'border-rec-bright ring-1 ring-rec-bright' : 'border-line-strong hover:bg-subtle')}>
      <Ic icon={icon} className="mt-0.5" />
      <span><span className="block text-[14px] font-medium">{title}</span><span className="block text-[12px] text-secondary mt-0.5">{desc}</span></span>
    </button>
  )
}

const SWATCHES = ['blue', 'teal', 'amber', 'purple', 'pink', 'green', 'coral']

/* ---------- Create a space (G06) ---------- */
export function CreateSpaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [color, setColor] = useState('teal')
  const [priv, setPriv] = useState(false)
  const [members, setMembers] = useState('')
  const toast = useToast()
  useLayoutEffect(() => { if (open) { setName(''); setDesc(''); setColor('teal'); setPriv(false); setMembers('') } }, [open])
  const create = () => {
    const n = name.trim() || 'Untitled space'
    const sp: Space = { id: 's' + Date.now(), name: n, color, letter: n[0].toUpperCase(), count: 0, desc: desc.trim(), access: priv ? 'private' : 'joined', members: 1 + members.split(',').filter((x) => x.trim()).length, folderCount: 300 }
    set((s) => ({ spaces: [sp, ...s.spaces], pinnedSpaces: [...s.pinnedSpaces, sp.id] }))
    go({ name: 'library', space: sp.id })
    toast({ text: `Space “${n}” created and pinned` })
    onClose()
  }
  return createPortal(
    <Dialog open={open} onClose={onClose} width={520}>
      <div className="flex items-center"><span className="flex-1 text-[18px] font-semibold">Create a space</span><button onClick={onClose} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
      <div className="flex flex-col gap-4 mt-4">
        <Field label="Name" value={name} onChange={setName} placeholder="Customer success" autoFocus />
        <div>
          <span className="block text-[13px] font-medium mb-1.5">Colour</span>
          <div className="flex gap-2">{SWATCHES.map((c) => (
            <button key={c} onClick={() => setColor(c)} aria-label={c} className={cx('rounded-[10px] p-0.5 ring-offset-1', color === c ? 'ring-2 ring-rec-bright' : '')}>
              <Avatar person={{ initials: (name.trim() || 'C')[0].toUpperCase(), color: c }} size={32} />
            </button>
          ))}</div>
        </div>
        <Field label="Description" value={desc} onChange={setDesc} placeholder="What goes in this space?" />
        <div>
          <span className="block text-[13px] font-medium mb-1.5">Who can see it</span>
          <div className="flex gap-3">
            <Choice icon={Globe} title="Open" desc="Anyone in Acme can find and join" on={!priv} onClick={() => setPriv(false)} />
            <Choice icon={Lock} title="Private" desc="Only people you invite" on={priv} onClick={() => setPriv(true)} />
          </div>
        </div>
        <Field label="Add members" value={members} onChange={setMembers} placeholder="Names or emails, separated by commas" />
      </div>
      <div className="flex justify-end gap-2 mt-6"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={create}>Create space</Btn></div>
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

/* ---------- Space settings (G08): a dialog, not a page ---------- */
export function SpaceSettingsDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const sp = useStore((s) => s.spaces.find((x) => x.id === id))
  const [tab, setTab] = useState<'general' | 'members' | 'notifications'>('general')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [priv, setPriv] = useState(false)
  const [nt, setNt] = useState({ uploads: true, comments: true, digest: false })
  const toast = useToast()
  useLayoutEffect(() => { if (sp) { setTab('general'); setName(sp.name); setDesc(sp.desc); setPriv(sp.access === 'private') } }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!sp) return
    set((s) => ({ spaces: s.spaces.map((x) => (x.id === sp.id ? { ...x, name: name.trim() || x.name, letter: (name.trim() || x.name)[0].toUpperCase(), desc, access: priv ? 'private' : x.access === 'private' ? 'joined' : x.access } : x)) }))
    toast({ text: 'Space settings saved' }); onClose()
  }
  const members = Object.values(people).slice(0, Math.min(8, sp?.members ?? 8))
  return createPortal(
    <Dialog open={!!sp} onClose={onClose} width={560}>
      {sp && <>
        <div className="flex items-center gap-2.5"><Avatar person={spaceAvatar(sp)} size={32} /><span className="flex-1 text-[18px] font-semibold truncate">{sp.name}</span><button onClick={onClose} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
        <div className="flex gap-1 mt-4">
          {([['general', 'General'], ['members', `Members · ${sp.members}`], ['notifications', 'Notifications']] as const).map(([k, l]) => (
            <Btn key={k} size="sm" kind={tab === k ? 'neutral' : 'ghost'} onClick={() => setTab(k)}>{l}</Btn>
          ))}
        </div>
        <div className="mt-4 min-h-[260px]">
          {tab === 'general' && <div className="flex flex-col gap-4">
            <Field label="Name" value={name} onChange={setName} />
            <Field label="Description" value={desc} onChange={setDesc} />
            <div>
              <span className="block text-[13px] font-medium mb-1.5">Who can see it</span>
              <div className="flex gap-3">
                <Choice icon={Globe} title="Open" desc="Anyone in Acme can find and join" on={!priv} onClick={() => setPriv(false)} />
                <Choice icon={Lock} title="Private" desc="Only people you invite" on={priv} onClick={() => setPriv(true)} />
              </div>
            </div>
          </div>}
          {tab === 'members' && <div>
            <div className="flex gap-2"><input placeholder="Add people by name or email" className="flex-1 h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" /><Btn kind="primary" icon={UserPlus} onClick={() => toast({ text: 'Invite sent' })}>Invite</Btn></div>
            <div className="mt-3 max-h-[220px] overflow-y-auto thin-scroll">
              {members.map((p, i) => (
                <div key={p.id} className="flex items-center gap-2.5 py-2 border-t border-divider first:border-t-0">
                  <Avatar person={p} size={32} />
                  <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium">{p.name}</span><span className="block text-[12px] text-secondary">{p.email}</span></span>
                  <span className="text-[13px] text-secondary">{i === 0 ? 'Owner' : 'Member'}</span>
                </div>
              ))}
            </div>
          </div>}
          {tab === 'notifications' && <div className="flex flex-col">
            {([['uploads', 'New videos in this space'], ['comments', 'Comments on videos in this space'], ['digest', 'Weekly digest']] as const).map(([k, l]) => (
              <label key={k} className="flex items-center h-11 border-t border-divider first:border-t-0 text-[14px]"><span className="flex-1">{l}</span><Toggle on={nt[k]} onChange={(v) => setNt({ ...nt, [k]: v })} /></label>
            ))}
          </div>}
        </div>
        <div className="flex items-center gap-2 mt-5">
          <Btn kind="danger" icon={Archive} onClick={() => { onClose(); archive(sp.id, toast) }}>Archive space</Btn>
          <span className="flex-1" /><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={save}>Save</Btn>
        </div>
      </>}
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

export { spaceAvatar, spaceById }
