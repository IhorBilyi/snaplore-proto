import { AnimatePresence } from 'motion/react'
import { Bell, Clock, FileText, Folder, History, LayoutGrid, MessageSquare, Plus, Share, Sparkles, Star, Trash2, Upload, Users, Video, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { favourites, me, pinned, watchLater } from './data'
import { Avatar, Ic, Menu, Quote, cx, useKey, useToast } from './ui'
import { go, set, useStore, type LibView } from './store'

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

/* ---------- Nav rail (DS Nav rail, S21) ---------- */
export type RailActive = 'library' | 'shared' | 'trash' | null
export function Rail({ active }: { active: RailActive }) {
  const [create, setCreate] = useState(false)
  const toast = useToast()
  const count = useStore((s) => s.items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta').length)
  return (
    <aside className="w-[76px] shrink-0 border-r border-divider bg-white flex flex-col items-center px-1.5 py-4 gap-0.5 relative z-20">
      <button onClick={() => go({ name: 'library' })} title="Library" className="h-5 flex items-center"><Quote size={25} /></button>
      <span className="h-4" />
      <div className="relative">
        <button onClick={() => setCreate(!create)} aria-label="Record or upload" title="Record or upload"
          className={cx('size-10 rounded-[11px] flex items-center justify-center text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-rec-bright focus-visible:ring-offset-1',
            create ? 'bg-rec ring-2 ring-rec-bright ring-offset-1' : 'bg-rec hover:bg-rec-hover active:bg-rec active:ring-2 active:ring-rec-bright active:ring-offset-1')}>
          <span className="size-2.5 rounded-full bg-white" />
        </button>
        <AnimatePresence>{create && (
          <Menu className="left-[64px] top-0" width={220} onClose={() => setCreate(false)} items={[
            { label: 'Record a video', icon: Video, onClick: () => set({ activeTab: 'host', popup: true }) },
            { label: 'Upload a video', icon: Upload, onClick: () => toast({ text: 'Upload started · Desktop.mov', icon: Upload, action: { label: 'View', onClick: () => {} } }) },
          ]} />
        )}</AnimatePresence>
      </div>
      <span className="h-2.5" /><span className="w-7 h-px bg-divider" /><span className="h-2.5" />
      <RailItem icon={Folder} label="Library" active={active === 'library'} onClick={() => go({ name: 'library' })} />
      <RailItem icon={Users} label="Shared" active={active === 'shared'} onClick={() => go({ name: 'library', view: 'shared' })} />
      <RailItem icon={Trash2} label="Trash" active={active === 'trash'} onClick={() => go({ name: 'library', view: 'trash' })} />
      <span className="flex-1" />
      <button className="size-10 rounded-[10px] flex items-center justify-center text-secondary hover:bg-subtle hover:text-ink transition-colors" aria-label="Notifications" title="Notifications"><Ic icon={Bell} size={20} /></button>
      <span className="h-2" />
      <span title={`${count} of 25 recordings on Free`} className="h-[22px] px-1.5 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center">{count}/25</span>
      <span className="h-2" />
      <Avatar person={me} size={32} />
    </aside>
  )
}

function RailItem({ icon, label, active, pressed, strong, onClick, children }: { icon?: LucideIcon; label: string; active?: boolean; pressed?: boolean; strong?: boolean; onClick?: () => void; children?: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx('w-16 h-14 rounded-[10px] flex flex-col items-center justify-center gap-1 text-[12px] font-medium transition-colors',
      active || pressed ? 'bg-muted text-ink' : strong ? 'text-ink hover:bg-subtle' : 'text-secondary hover:bg-subtle hover:text-ink')}>
      {children ?? (icon && <Ic icon={icon} size={20} className={active ? 'text-ink' : ''} />)}
      <span className="leading-4">{label}</span>
    </button>
  )
}

/* ---------- Library panel (DS Library panel, Figma P11): views, pinned, folders, needs attention ---------- */
export function LibraryPanel({ folder, view, onNewFolder }: { folder?: string; view?: LibView; onNewFolder: () => void }) {
  const items = useStore((s) => s.items)
  const live = items.filter((i) => !i.trashed && i.folder !== '_states')
  const folders = live.filter((i) => i.kind === 'folder' && !i.folder)
  const all = live.filter((i) => i.kind !== 'folder').length
  const count = (ids: string[]) => live.filter((i) => ids.includes(i.id)).length
  const pins = pinned.map((id) => live.find((i) => i.id === id)).filter((i) => !!i)
  const unnamed = live.find((i) => i.id === 'r-sso')
  return (
    <aside className="w-[216px] shrink-0 border-r border-divider bg-white px-3 pt-[18px] pb-4 flex flex-col gap-0.5 overflow-y-auto thin-scroll">
      <div className="flex items-center pl-2 pb-2.5">
        <span className="flex-1 text-[14px] font-semibold">Library</span>
        <button onClick={onNewFolder} title="New folder" className="size-7 rounded-[7px] flex items-center justify-center hover:bg-muted"><Ic icon={Plus} /></button>
      </div>
      <PanelRow icon={LayoutGrid} label="All videos" count={all} active={!folder && !view} onClick={() => go({ name: 'library' })} />
      <PanelRow icon={History} label="Recent" active={view === 'recent'} onClick={() => go({ name: 'library', view: 'recent' })} />
      <PanelRow icon={Star} label="Favourites" count={count(favourites)} active={view === 'favourites'} onClick={() => go({ name: 'library', view: 'favourites' })} />
      <PanelRow icon={Clock} label="Watch later" count={count(watchLater)} active={view === 'later'} onClick={() => go({ name: 'library', view: 'later' })} />
      {pins.length > 0 && <>
        <PanelLabel>Pinned</PanelLabel>
        {pins.map((p) => <PanelRow key={p.id} icon={p.kind === 'article' ? FileText : Video} label={p.title} onClick={() => go({ name: 'watch', id: p.id, format: p.kind === 'article' ? 'article' : 'video' })} />)}
      </>}
      <PanelLabel>Folders</PanelLabel>
      {folders.map((f) => <PanelRow key={f.id} icon={Folder} label={f.title} count={f.count ?? 0} active={folder === f.slug} onClick={() => go({ name: 'library', folder: f.slug })} />)}
      <span className="flex-1 min-h-2" />
      <PanelLabel flush>Needs attention</PanelLabel>
      {unnamed && <PanelTask icon={Sparkles} title="Name 3 chapters" sub={unnamed.title} onClick={() => go({ name: 'watch', id: unnamed.id })} />}
      <PanelTask icon={Share} title="4 never shared" sub="Recorded last week" onClick={() => go({ name: 'library', view: 'recent' })} />
      <PanelTask icon={MessageSquare} title="5 comments waiting" sub="On 3 videos" onClick={() => go({ name: 'watch', id: 'r-export' })} />
    </aside>
  )
}

function PanelLabel({ children, flush }: { children: React.ReactNode; flush?: boolean }) {
  return <div className={cx('h-6 px-2 flex items-center text-[12px] font-medium text-secondary shrink-0', !flush && 'mt-2.5')}>{children}</div>
}

function PanelRow({ icon, label, count, active, onClick }: { icon: LucideIcon; label: string; count?: number; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('h-8 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left shrink-0', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <Ic icon={icon} />
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined && <span className="text-[12px] text-secondary font-normal">{count}</span>}
    </button>
  )
}

/* DS Panel task: icon tile + title + helper line */
function PanelTask({ icon, title, sub, onClick }: { icon: LucideIcon; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="px-2 py-1.5 rounded-[8px] flex items-center gap-2.5 text-left shrink-0 hover:bg-subtle">
      <span className="size-7 rounded-[8px] bg-muted flex items-center justify-center shrink-0"><Ic icon={icon} /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-[13px] font-medium leading-[18px] truncate">{title}</span>
        <span className="block text-[12px] text-secondary leading-4 truncate">{sub}</span>
      </span>
    </button>
  )
}

/* ---------- Ask field (DS Ask field), centred in the top bar ---------- */
export function AskField({ value, onChange, scope }: { value?: string; onChange?: (v: string) => void; scope?: 'video' }) {
  const [local, setLocal] = useState('')
  const [scoped, setScoped] = useState(!!scope)
  const toast = useToast()
  const v = value ?? local
  const setV = onChange ?? setLocal
  useKey((e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); focusAsk() } })
  return (
    <div className="absolute left-1/2 top-3 -translate-x-1/2 w-[560px] max-w-[calc(100%-360px)] h-10 rounded-[10px] border border-line-strong bg-white flex items-center gap-2 pl-3 pr-1.5 focus-within:border-rec-bright">
      <SearchAiIcon size={18} />
      {scoped && (
        <span className="h-[26px] pl-2 pr-1 rounded-[7px] bg-muted flex items-center gap-1 text-[12px] font-medium shrink-0">
          <Ic icon={Video} size={14} />This video
          <button onClick={() => setScoped(false)} aria-label="Remove scope" className="text-secondary hover:text-ink"><Ic icon={X} size={14} /></button>
        </span>
      )}
      <input id="ask-field" value={v} onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && v.trim() && !onChange) toast({ text: 'Ask Snaplore is on Pro', icon: Sparkles }) }}
        placeholder={scoped ? 'Ask about this video' : 'Ask Snaplore'} className="flex-1 min-w-0 outline-none text-[14px] placeholder:text-secondary bg-transparent" />
      {v ? <button onClick={() => setV('')} className="size-7 flex items-center justify-center text-secondary hover:text-ink" aria-label="Clear"><Ic icon={X} size={14} /></button>
        : <span className="h-[22px] px-1.5 rounded-[6px] border border-line flex items-center text-[11px] font-medium text-secondary">⌘K</span>}
    </div>
  )
}
