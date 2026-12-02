import { AnimatePresence } from 'motion/react'
import { FileText, Folder, LayoutGrid, Plus, Sparkles, Trash2, Upload, Users, Video, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { me } from './data'
import { Avatar, Ic, Menu, Quote, cx, useKey, useToast } from './ui'
import { go, set, useStore } from './store'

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
export function Rail({ active, onNewFolder }: { active: RailActive; onNewFolder?: () => void }) {
  const [create, setCreate] = useState(false)
  const toast = useToast()
  const count = useStore((s) => s.items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta').length)
  return (
    <aside className="w-[76px] shrink-0 border-r border-divider bg-white flex flex-col items-center px-1.5 py-4 gap-0.5 relative z-20">
      <button onClick={() => go({ name: 'library' })} title="Library" className="h-5 flex items-center"><Quote size={25} /></button>
      <span className="h-4" />
      <RailItem label="Record" strong onClick={() => set({ activeTab: 'host', popup: true })}>
        <span className="size-8 rounded-[9px] bg-rec flex items-center justify-center"><span className="size-2.5 rounded-full bg-white" /></span>
      </RailItem>
      <div className="relative">
        <RailItem icon={Plus} label="Create" pressed={create} onClick={() => setCreate(!create)} />
        <AnimatePresence>{create && (
          <Menu className="left-[68px] top-0" width={220} onClose={() => setCreate(false)} items={[
            { label: 'Upload video', icon: Upload, onClick: () => toast({ text: 'Upload started · Desktop.mov', icon: Upload, action: { label: 'View', onClick: () => {} } }) },
            { label: 'New article', icon: FileText, onClick: () => toast({ text: 'Articles are made from a recording. Open one and switch to the article.', icon: FileText }) },
            { divider: true, label: '' },
            { label: 'New folder', icon: Folder, onClick: () => onNewFolder?.() },
          ]} />
        )}</AnimatePresence>
      </div>
      <span className="h-1.5" /><span className="w-7 h-px bg-divider" /><span className="h-1.5" />
      <RailItem icon={Folder} label="Library" active={active === 'library'} onClick={() => go({ name: 'library' })} />
      <RailItem icon={Users} label="Shared" active={active === 'shared'} onClick={() => go({ name: 'library', view: 'shared' })} />
      <RailItem label="Ask" onClick={focusAsk}><SearchAiIcon size={20} /></RailItem>
      <span className="flex-1" />
      <RailItem icon={Trash2} label="Trash" active={active === 'trash'} onClick={() => go({ name: 'library', view: 'trash' })} />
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

/* ---------- Library folders panel (DS Library panel) ---------- */
export function LibraryPanel({ folder, onNewFolder }: { folder?: string; onNewFolder: () => void }) {
  const items = useStore((s) => s.items)
  const folders = items.filter((i) => i.kind === 'folder' && !i.trashed && !i.folder)
  const all = items.filter((i) => !i.trashed && i.kind !== 'folder' && i.folder !== '_states').length
  return (
    <aside className="w-[216px] shrink-0 border-r border-divider bg-white px-3 pt-[18px] pb-4 flex flex-col gap-0.5 overflow-y-auto thin-scroll">
      <div className="flex items-center pl-2 pb-2.5">
        <span className="flex-1 text-[14px] font-semibold">Library</span>
        <button onClick={onNewFolder} title="New folder" className="size-7 rounded-[7px] flex items-center justify-center hover:bg-muted"><Ic icon={Plus} /></button>
      </div>
      <PanelRow icon={LayoutGrid} label="All videos" count={all} active={!folder} onClick={() => go({ name: 'library' })} />
      <span className="h-2" />
      <div className="h-6 px-2 flex items-center text-[12px] font-medium text-secondary">Folders</div>
      {folders.map((f) => <PanelRow key={f.id} icon={Folder} label={f.title} count={f.count ?? 0} active={folder === f.slug} onClick={() => go({ name: 'library', folder: f.slug })} />)}
    </aside>
  )
}

function PanelRow({ icon, label, count, active, onClick }: { icon: LucideIcon; label: string; count: number; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('h-8 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <Ic icon={icon} className={active ? '' : 'text-secondary'} />
      <span className="flex-1 truncate">{label}</span>
      <span className="text-[12px] text-secondary font-normal">{count}</span>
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
