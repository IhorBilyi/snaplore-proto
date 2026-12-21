import { AnimatePresence } from 'motion/react'
import {
  Archive, ArchiveRestore, ArrowDown, ArrowUp, MoreHorizontal, Pin, Plus,
  ArrowDownUp, Bell, Check, Eye, EyeOff, KeyRound, Mail, ChevronDown, Folder, FolderPlus, Globe, Link2, Plug, Search, Settings, SlidersHorizontal, Upload, Users, BarChart3, LayoutGrid, Hourglass, MonitorSmartphone, Bot, Shield, UsersRound, Trash2, type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { me, people } from './data'
import { Avatar, Btn, Dialog, Ic, Menu, Toggle, cx, useOutside, useToast } from './ui'
import { go, set, useStore, type SettingsTab } from './store'
import { VIS_LABEL, addFolder, canManage, fmtAgo, fmtDate, foldersOf, visOf, type Space, type Visibility } from './spacesData'
import { VIS_ICON, unarchiveSpace } from './spaces'
import { folderItems } from './spaceContent'
import { RETENTION, EXPIRY_NOTICE_DAYS, TRASH_DAYS, isExpiring, overdueIn, setRetention, setTrashDays, type TrashDays } from './retention'
import { PlanSettings, PlanTag, openUpgrade, planAtLeast, useTeam } from './plans'
import { CreateSpaceDialog, Field, SpaceSettingsDialog, spaceAvatar, useSpaceMenu } from './nav'
import { EmptyNote, EmptyState } from './empty'
import { openNewFolder } from './menuActions'
import { ActiveSessions } from './sessions'
import { SecuritySettings, TwoFactorRow } from './security'
import { CompanyTile, LOGO_ACCEPT, readLogo, updateCompany, urlTaken, useCurrentCompany } from './companies'
const CurrentCompanyName = () => { const c = useCurrentCompany(); return <span className="inline-flex items-center gap-1.5 ml-1 min-w-0"><CompanyTile c={c} size={14} /><span className="truncate">{c.name}</span></span> }
import { AiClients } from './integrations'
import { AddMembersBtn, CreateGroupBtn, GroupsSettings, MembersSettings } from './users'

/* ============ Space header bits, shared by the space page (Library) and the folders list ============ */
export function SpaceActions({ sp }: { sp: Space }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  /* The folder is really created (same New folder dialog as the Library), so it shows on the page, in the sidebar and in Move to… */
  const create = () => {
    const title = name.trim() || 'Untitled folder'
    if (sp.id === 'me') {
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
      set((s) => ({ items: [{ id: 'f-' + slug, kind: 'folder', title, owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', count: 0, previews: [], slug }, ...s.items] }))
    } else {
      addFolder(sp.id, title)
      set((s) => ({ items: [...s.items] })) // the page and the sidebar tree re-read the space
    }
    toast({ text: `Folder “${title}” created in ${sp.name}`, icon: Folder }); setName(''); setOpen(false)
  }
  return (<>
    <Btn kind="primary" icon={FolderPlus} onClick={() => setOpen(true)}>New folder</Btn>
    <Dialog open={open} onClose={() => setOpen(false)} width={400}>
      <div className="text-[16px] font-semibold">New folder</div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Folder name"
        className="mt-4 w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" />
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={() => setOpen(false)}>Cancel</Btn><Btn kind="accent" onClick={create}>Create folder</Btn></div>
    </Dialog>
  </>)
}

/* Lazy list: renders 50 rows and adds more near the bottom */
function useMore(reset: unknown) {
  const [n, setN] = useState(50)
  useEffect(() => setN(50), [reset])
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 300) setN((x) => x + 50)
  }
  return [n, onScroll] as const
}

/* ============ G13 · All folders of a space ============ */
const fSorts = ['Recently updated', 'Name A–Z', 'Most videos'] as const
export function SpaceFolders() {
  const route = useStore((s) => s.route) as { name: 'space-folders'; space: string }
  const sp = useStore((s) => s.spaces.find((x) => x.id === route.space))
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<(typeof fSorts)[number]>('Recently updated')
  const [sortOpen, setSortOpen] = useState(false)
  const [n, onScroll] = useMore(route.space + q + sort)
  if (!sp) return <Missing />
  let list = foldersOf(sp.id)
  const s = q.trim().toLowerCase()
  if (s) list = list.filter((f) => f.name.toLowerCase().includes(s))
  if (sort === 'Name A–Z') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'Most videos') list = [...list].sort((a, b) => folderItems(b.id).length - folderItems(a.id).length)
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll" onScroll={onScroll}>
      <div className="px-14 pt-12 pb-16 max-w-[1200px]">
        <div className="flex items-center gap-3">
          <Avatar person={spaceAvatar(sp)} size={32} />
          <h1 data-tip={sp.name} className="text-[28px] font-bold tracking-[-0.28px] flex-1 truncate">{sp.name}</h1>
          <SpaceActions sp={sp} />
        </div>
        <div className="flex items-center gap-2 mt-5">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${foldersOf(sp.id).length} folders`} />
          <span className="flex-1" />
          <div className="relative">
            <Btn size="sm" icon={ArrowDownUp} onClick={() => setSortOpen(!sortOpen)}>{sort}<Ic icon={ChevronDown} size={14} /></Btn>
            <AnimatePresence>{sortOpen && <Menu className="right-0 top-10" width={200} onClose={() => setSortOpen(false)} items={fSorts.map((x) => ({ label: x, checked: x === sort, onClick: () => setSort(x) }))} />}</AnimatePresence>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center px-2 pb-2 text-[12px] font-medium text-secondary"><span className="flex-1">Name</span><span className="w-20">Videos</span><span className="w-28">Updated</span></div>
          {list.slice(0, n).map((f) => (
            <button key={f.id} onClick={() => go({ name: 'library', space: sp.id, sfolder: f.id })} className="w-full flex items-center gap-2.5 px-2 h-11 border-t border-divider text-left hover:bg-subtle rounded-[2px]">
              <Ic icon={Folder} /><span data-tip={f.name} className="flex-1 text-[14px] font-medium truncate">{f.name}</span>
              <span className="w-20 text-[14px] text-secondary">{folderItems(f.id).length}</span><span className="w-28 text-[14px] text-secondary">{f.updated}</span>
            </button>
          ))}
          {list.length === 0 && (s
            ? <EmptyNote icon={Search} title={<>No folders match “{q.trim()}”</>} text="Try another name."><Btn size="sm" onClick={() => setQ('')}>Clear search</Btn></EmptyNote>
            : <EmptyState example="folder" className="pt-12" title="No folders yet" text={`Folders keep ${sp.name} tidy as it grows. Make the first one and move videos into it.`}><Btn icon={FolderPlus} onClick={() => openNewFolder(sp.id)}>New folder</Btn></EmptyState>)}
          {list.length > 0 && <div className="pt-3 text-[12px] text-secondary">Showing {Math.min(n, list.length)} of {list.length}{n < list.length && ' · more load as you scroll'}</div>}
        </div>
      </div>
    </div>
  )
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <label className={cx(className ?? 'w-[360px]', 'h-10 px-3 rounded-[8px] border border-line-strong flex items-center gap-2 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright')}>
      <Ic icon={Search} className="text-secondary" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="flex-1 outline-none text-[14px] placeholder:text-secondary" />
    </label>
  )
}

function Missing() {
  return <div className="absolute inset-0 flex items-center justify-center text-[14px] text-secondary">This space was archived. <button className="ml-1 text-link" onClick={() => go({ name: 'spaces' })}>See all spaces</button></div>
}

/* ============ G09 → M01–M06 · All spaces: table with filters (Ihor approved Dec 11) ============ */
type SortKey = 'created' | 'activity'
const COLS = 'grid grid-cols-[36px_minmax(0,1fr)_170px_128px_128px_168px_128px] items-center gap-x-3'
export function AllSpaces() {
  const spaces = useStore((s) => s.spaces)
  const archived = useStore((s) => s.archivedSpaces)
  const [q, setQ] = useState('')
  const [vis, setVis] = useState<Visibility[]>([])
  const [by, setBy] = useState<string[]>([])
  const [status, setStatus] = useState<'active' | 'archived'>('active')
  /* Version B (Ihor Dec 15): All / Joined / Pinned. Pinned = what the sidebar shows */
  const [show, setShow] = useState<'all' | 'joined' | 'pinned'>('all')
  const pinnedIds = useStore((s) => s.pinnedSpaces)
  const [sort, setSort] = useState<{ k: SortKey; desc: boolean }>({ k: 'activity', desc: true })
  const [create, setCreate] = useState(false)
  const [settingsFor, setSettingsFor] = useState<string | null>(null)
  const [n, onScroll] = useMore(show + q + vis.join() + by.join() + status + sort.k + sort.desc)
  let list = (status === 'archived' ? archived : spaces.filter((x) => x.id !== 'me'))
  if (show === 'joined') list = list.filter((x) => x.access === 'joined')
  if (show === 'pinned') list = list.filter((x) => pinnedIds.includes(x.id))
  if (vis.length) list = list.filter((x) => vis.includes(visOf(x)))
  if (by.length) list = list.filter((x) => by.includes(x.createdBy ?? ''))
  const s = q.trim().toLowerCase()
  if (s) list = list.filter((x) => x.name.toLowerCase().includes(s) || x.desc.toLowerCase().includes(s))
  list = [...list].sort((a, b) => ((a[sort.k] ?? 0) - (b[sort.k] ?? 0)) * (sort.desc ? -1 : 1))
  const filtered = !!(s || vis.length || by.length)
  const clear = () => { setQ(''); setVis([]); setBy([]) }
  const head = (k: SortKey, label: string) => (
    <button onClick={() => setSort(sort.k === k ? { k, desc: !sort.desc } : { k, desc: true })} className={cx('flex items-center gap-1 hover:text-ink', sort.k === k && 'text-ink font-medium')}>
      {label}<Ic icon={sort.k === k && !sort.desc ? ArrowUp : ArrowDown} size={14} className={sort.k === k ? '' : 'text-disabled'} />
    </button>
  )
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll" onScroll={onScroll}>
      <div className="px-10 pt-7 pb-16 max-w-[1240px]">
        <div className="flex items-center gap-3 h-10">
          <h1 className="text-[28px] font-bold tracking-[-0.28px] flex-1">Spaces</h1>
          <Btn kind="primary" icon={Plus} onClick={() => setCreate(true)}>New space</Btn>
        </div>
        <div className="flex items-center gap-2 mt-6">
          <SearchBox value={q} onChange={setQ} placeholder="Search spaces" />
          <span className="w-2" />
          <div className="h-9 p-1 rounded-[10px] bg-muted flex gap-1">
            {([['all', 'All'], ['joined', 'Joined'], ['pinned', 'Pinned']] as const).map(([k, l]) => (
              <button key={k} onClick={() => setShow(k)} className={cx('h-7 px-3 rounded-[7px] text-[13px] font-medium', show === k ? 'bg-white shadow-segment text-ink' : 'text-secondary hover:text-ink')}>{l}</button>
            ))}
          </div>
          <PickChip icon={Globe} label="Visibility" multi value={vis} onChange={(v) => setVis(v as Visibility[])}
            options={(['private', 'org', 'public'] as const).map((v) => ({ value: v, label: VIS_LABEL[v], glyph: <Ic icon={VIS_ICON[v]} className="text-secondary" /> }))} />
          <PickChip icon={Users} label="Created by" multi search value={by} onChange={setBy}
            options={Object.values(people).map((p) => ({ value: p.id, label: p.id === 'marta' ? `${p.name} (you)` : p.name, glyph: <Avatar person={p} size={20} /> }))} />
          <PickChip icon={Archive} label="Status" value={[status]} onChange={(v) => setStatus((v[0] as 'active' | 'archived') ?? 'active')}
            options={[{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} />
        </div>
        <div className="mt-5">
          <div className={cx(COLS, 'h-10 px-2 text-[13px] text-secondary border-b border-divider')}>
            <span /><span>Name</span><span>Created by</span>{head('created', 'Created')}{head('activity', 'Last activity')}<span>Visibility</span><span />
          </div>
          {list.slice(0, n).map((sp) => <SpaceTableRow key={sp.id} sp={sp} onSettings={() => setSettingsFor(sp.id)} />)}
          {list.length === 0 && (filtered
            ? <EmptyState icon={Search} className="pt-14" title="No spaces match" text="Try another name, or clear the filters."><Btn onClick={clear}>Clear filters</Btn></EmptyState>
            : status === 'archived'
              ? <EmptyState example="archived" className="pt-12" title="No archived spaces" text="Archived spaces show up here, read-only, until someone unarchives them."><Btn onClick={() => setStatus('active')}>Show active spaces</Btn></EmptyState>
              : show === 'pinned'
                ? <EmptyState example="pinned" className="pt-12" title="No pinned spaces" text="Pin a space from its row and it stays in your sidebar."><Btn onClick={() => setShow('all')}>Show all spaces</Btn></EmptyState>
                : show === 'joined'
                  ? <EmptyState example="space" className="pt-12" title="You haven’t joined a space yet" text="Join a space to add videos to it and hear about what’s new."><Btn onClick={() => setShow('all')}>Show all spaces</Btn></EmptyState>
                  : <EmptyState example="space" className="pt-12" title="No spaces yet" text="A space is where a team keeps its videos, guides and documents. Create the first one and invite your teammates."><Btn kind="primary" icon={Plus} onClick={() => setCreate(true)}>New space</Btn></EmptyState>)}
          {list.length > 0 && <div className="pt-3 px-2 text-[12px] text-secondary">{list.length > n ? `Showing ${n} of ${list.length}` : `${list.length} ${list.length === 1 ? 'space' : 'spaces'}`}</div>}
        </div>
      </div>
      <CreateSpaceDialog open={create} onClose={() => setCreate(false)} />
      <SpaceSettingsDialog id={settingsFor} onClose={() => setSettingsFor(null)} />
    </div>
  )
}

function SpaceTableRow({ sp, onSettings }: { sp: Space; onSettings: () => void }) {
  const pinned = useStore((s) => s.pinnedSpaces.includes(sp.id))
  const items = useSpaceMenu(sp.id, onSettings)
  const [menu, setMenu] = useState(false)
  const toast = useToast()
  const creator = people[sp.createdBy ?? 'marta']
  const member = sp.access === 'joined' && !sp.archived
  const v = visOf(sp)
  const join = () => {
    set((st) => ({ spaces: st.spaces.map((x) => (x.id === sp.id ? { ...x, access: 'joined', role: 'edit' } : x)), recentSpaces: [sp.id, ...st.recentSpaces.filter((y) => y !== sp.id)].slice(0, 3) }))
    toast({ text: `You joined ${sp.name}`, action: { label: 'Pin', onClick: () => set((st) => ({ pinnedSpaces: [...st.pinnedSpaces, sp.id] })) } })
  }
  const request = () => { set((st) => ({ spaces: st.spaces.map((x) => (x.id === sp.id ? { ...x, requested: true } : x)) })); toast({ text: `Request sent to ${creator?.name ?? 'the space admin'}` }) }
  const pin = () => set((st) => pinned
    ? { pinnedSpaces: st.pinnedSpaces.filter((x) => x !== sp.id) }
    : { pinnedSpaces: [...st.pinnedSpaces, sp.id], recentSpaces: st.recentSpaces.filter((x) => x !== sp.id) })
  return (
    <div className={cx(COLS, 'group min-h-[58px] px-2 py-2 border-b border-divider hover:bg-subtle')}>
      <span className="flex justify-center">
        {member && <button onClick={pin} aria-label={pinned ? 'Unpin' : 'Pin to sidebar'} title={pinned ? 'Unpin' : 'Pin to sidebar'}
          className={cx('size-7 rounded-[6px] flex items-center justify-center hover:bg-muted', pinned ? 'text-ink' : 'text-disabled hover:text-ink')}><Ic icon={Pin} /></button>}
      </span>
      <button className="flex items-center gap-3 min-w-0 text-left" onClick={() => go({ name: 'library', space: sp.id })}>
        <Avatar person={sp.archived ? { initials: sp.letter, color: 'grey' } : spaceAvatar(sp)} size={32} />
        <span className="min-w-0">
          <span className={cx('flex items-center gap-2 text-[14px] font-medium', sp.archived && 'text-secondary')}><span data-tip={sp.name} className="truncate">{sp.name}</span></span>
          <span className="block text-[12px] text-secondary truncate">{sp.desc}</span>
        </span>
      </button>
      <span className="flex items-center gap-2 min-w-0 text-[13px]">{creator && <><Avatar person={creator} size={20} /><span className="truncate">{creator.id === 'marta' ? 'You' : creator.name}</span></>}</span>
      <span className="text-[13px] text-secondary">{sp.created ? fmtDate(sp.created) : '—'}</span>
      <span className="text-[13px] text-secondary">{sp.archived ? `Archived ${fmtAgo(sp.archived.at)}` : sp.activity ? fmtAgo(sp.activity) : '—'}</span>
      <span className="flex items-center gap-1.5 text-[13px] text-secondary"><Ic icon={VIS_ICON[v]} />{VIS_LABEL[v]}</span>
      <span className="flex justify-end relative">
        {sp.archived ? (canManage(sp) ? <Btn size="sm" icon={ArchiveRestore} onClick={() => unarchiveSpace(sp.id, toast)}>Unarchive</Btn> : <span className="text-[13px] text-secondary">Archived</span>)
          : member ? <>
            <button onClick={() => setMenu(!menu)} aria-label="More" className={cx('size-8 rounded-[8px] flex items-center justify-center hover:bg-muted', menu && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
            <AnimatePresence>{menu && <Menu className="right-0 top-9" width={240} onClose={() => setMenu(false)} items={items} />}</AnimatePresence>
          </>
          : sp.access === 'open' ? <Btn size="sm" onClick={join}>Join</Btn>
            : sp.requested ? <span className="h-8 px-2 flex items-center gap-1.5 text-[13px] text-secondary"><Ic icon={Check} size={15} />Requested</span>
              : <Btn size="sm" onClick={request}>Request access</Btn>}
      </span>
    </div>
  )
}

/* Filter chip with a checklist popover (M02 Visibility, M03 Created by with search, M04 Status) */
export function PickChip({ icon, label, options, value, onChange, multi, search, tall }: {
  icon: LucideIcon; label: string; options: { value: string; label: string; glyph?: React.ReactNode }[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean; search?: boolean
  /* tall = 40px, same height as SearchBox (Ihor Dec 21) */
  tall?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const on = multi ? value.length > 0 : value[0] !== options[0].value
  const text = multi ? (value.length === 0 ? label : value.length === 1 ? options.find((o) => o.value === value[0])?.label.replace(' (you)', '') : `${label} · ${value.length}`) : options.find((o) => o.value === value[0])?.label ?? label
  const shown = options.filter((o) => !q.trim() || o.label.toLowerCase().includes(q.trim().toLowerCase()))
  const pick = (v: string) => { if (multi) onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]); else { onChange([v]); setOpen(false) } }
  return (
    <div className="relative">
      <button onClick={() => { setOpen(!open); setQ('') }}
        className={cx(tall ? 'h-10 pl-3 pr-2.5 text-[14px] shrink-0 whitespace-nowrap' : 'h-8 pl-2.5 pr-2 text-[13px]', 'rounded-[8px] flex items-center gap-1.5 font-medium transition-colors', on ? 'bg-ink text-white' : 'bg-muted hover:bg-muted-hover', open && !on && 'ring-1 ring-rec-bright')}>
        <Ic icon={icon} />{multi || on ? text : label}<Ic icon={ChevronDown} size={15} />
      </button>
      {open && (
        <Outside onClose={() => setOpen(false)} className={cx('absolute z-50 left-0 w-[248px]', tall ? 'top-12' : 'top-10', 'bg-white rounded-[12px] shadow-menu border border-line p-1')}>
          {search && <div className="p-1 pb-1.5"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" className="w-full h-8 rounded-[8px] border border-line-strong px-2.5 outline-none focus:border-rec-bright text-[13px]" /></div>}
          <div className="max-h-[280px] overflow-y-auto thin-scroll">
            {shown.map((o) => {
              const c = value.includes(o.value)
              return (
                <button key={o.value} onClick={() => pick(o.value)} className="w-full flex items-center gap-2.5 px-2.5 h-9 rounded-[8px] text-left text-[14px] font-medium hover:bg-muted">
                  {multi && <span className={cx('size-4 rounded-[4px] flex items-center justify-center shrink-0', c ? 'bg-rec-bright text-white' : 'border-[1.5px] border-line-hover')}>{c && <Check size={12} strokeWidth={2.5} />}</span>}
                  {o.glyph}<span data-tip={o.label} className="flex-1 truncate">{o.label}</span>
                  {!multi && c && <Ic icon={Check} className="text-rec-bright" />}
                </button>
              )
            })}
            {shown.length === 0 && <div className="px-2.5 py-3 text-[13px] text-secondary">No one matches “{q}”.</div>}
          </div>
          {multi && value.length > 0 && <><div className="h-px bg-line my-1 mx-1" /><button onClick={() => onChange([])} className="w-full px-2.5 h-9 rounded-[8px] text-left text-[14px] font-medium hover:bg-muted">Clear</button></>}
        </Outside>
      )}
    </div>
  )
}
function Outside({ onClose, className, children }: { onClose: () => void; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return <div ref={ref} className={className}>{children}</div>
}

/* ============ G03–G05 · Settings: rail stays, a settings panel replaces the library panel ============ */
const ACCOUNT: [SettingsTab, string, LucideIcon][] = [['profile', 'Profile', Users], ['preferences', 'Preferences', SlidersHorizontal], ['notifications', 'Notifications', Bell], ['sessions', 'Active sessions', MonitorSmartphone], ['ai-clients', 'AI clients', Bot]]
const WORKSPACE: [SettingsTab, string, LucideIcon][] = [['general', 'General', Settings], ['security', 'Security', Shield], ['members', 'Members', Users], ['groups', 'Groups', UsersRound], ['spaces', 'Spaces', Globe], ['plan', 'Plan and billing', BarChart3], ['integrations', 'Integrations', Link2], ['retention', 'Retention', Hourglass]]

export function SettingsPage() {
  const team = useTeam()
  const route = useStore((s) => s.route) as { name: 'settings'; tab?: SettingsTab }
  const tab = route.tab ?? 'profile'
  const title = [...ACCOUNT, ...WORKSPACE].find((x) => x[0] === tab)![1]
  const row = ([k, l, I]: [SettingsTab, string, LucideIcon]) => (
    <button key={k} onClick={() => go({ name: 'settings', tab: k })} className={cx('h-8 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left', tab === k ? 'bg-muted font-medium' : 'hover:bg-subtle')}><Ic icon={I} />{l}</button>
  )
  return (
    <div className="absolute inset-0 flex">
      <aside className="w-[232px] shrink-0 border-r border-divider px-3 pt-4 flex flex-col gap-0.5">
        <div className="px-2 pb-3 text-[16px] font-semibold">Settings</div>
        <div className="h-6 px-2 flex items-center text-[12px] font-medium text-secondary">Account</div>
        {ACCOUNT.map(row)}
        <div className="h-6 px-2 mt-2.5 flex items-center text-[12px] font-medium text-secondary">Workspace ·<CurrentCompanyName /></div>
        {WORKSPACE.filter((w) => team || (w[0] !== 'spaces' && w[0] !== 'groups')).map(row)}
      </aside>
      <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
        <div className="px-14 pt-12 pb-16 max-w-[900px]">
          <div className="flex items-center gap-3"><h1 className="text-[28px] font-bold tracking-[-0.28px] flex-1">{title}</h1>{team && tab === 'members' && <AddMembersBtn />}{team && tab === 'groups' && <CreateGroupBtn />}</div>
          <div className="mt-6">
            {tab === 'profile' && <Profile />}
            {tab === 'preferences' && <Toggles rows={[['Name chapters automatically after recording', true], ['Auto-continue to the next chapter', false], ['Open new recordings as a guide', true]]} />}
            {tab === 'notifications' && <Toggles rows={[['Comments on my videos', true], ['Mentions', true], ['Someone joins a space I own', true], ['Weekly views digest', false]]} />}
            {tab === 'sessions' && <ActiveSessions />}
            {tab === 'ai-clients' && <AiClients />}
            {tab === 'general' && <General />}
            {tab === 'security' && (team ? <SecuritySettings /> : <WaitsForTeam />)}
            {tab === 'members' && (team ? <MembersSettings /> : <WaitsForTeam />)}
            {tab === 'groups' && (team ? <GroupsSettings /> : <WaitsForTeam />)}
            {tab === 'spaces' && (team ? <SpacesSettings /> : <WaitsForTeam />)}
            {tab === 'plan' && <PlanSettings />}
            {tab === 'integrations' && <Integrations />}
            {tab === 'retention' && <RetentionSettings />}
          </div>
        </div>
      </div>
    </div>
  )
}


/* Settings › Profile (doc S13, parity with today's app): photo, first/last name, organisation, job title, birth date,
   language; then Sign-in: change sign-in email (pending until the link is opened, old email keeps working, cancel link)
   and change password. All of it lives in store.profile so it survives tab switches; Review resets it. */
const inputCls = 'w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px] bg-white'
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

function Profile() {
  const p = useStore((s) => s.profile)
  const [f, setF] = useState({ first: p.first, last: p.last, org: p.org, title: p.title, birth: p.birth })
  const [lang, setLang] = useState('English')
  const [emailOpen, setEmailOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const toast = useToast()
  const dirty = (Object.keys(f) as (keyof typeof f)[]).some((k) => f[k] !== p[k])
  const upd = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v })
  const save = () => {
    const first = f.first.trim(), last = f.last.trim()
    if (!first) { toast({ text: 'Add your first name', kind: 'error' }); return }
    me.name = [first, last].filter(Boolean).join(' '); me.initials = first[0].toUpperCase()
    set((s) => ({ profile: { ...s.profile, ...f, first, last }, items: [...s.items] })) // avatar + name re-read everywhere
    toast({ text: 'Profile saved' })
  }
  const cancelChange = () => { const to = p.pendingEmail; set((s) => ({ profile: { ...s.profile, pendingEmail: null } })); toast({ text: `Change to ${to} cancelled. Keep signing in with ${p.email}` }) }
  const confirmChange = () => { const to = p.pendingEmail!; me.email = to; set((s) => ({ profile: { ...s.profile, email: to, pendingEmail: null } })); toast({ text: `You now sign in with ${to}`, icon: Check }) }
  return (
    <div className="w-[560px]">
      <div className="flex items-center gap-4"><Avatar person={me} size={64} /><div><Btn size="sm" icon={Upload}>Change photo</Btn><div className="text-[12px] text-secondary mt-1.5">JPG or PNG, up to 2 MB</div></div></div>
      <div className="mt-6 grid grid-cols-2 gap-4">
        <Field label="First name" value={f.first} onChange={upd('first')} />
        <Field label="Last name" value={f.last} onChange={upd('last')} />
        <Field label="Organisation" value={f.org} onChange={upd('org')} placeholder="Where you work" />
        <Field label="Job title" value={f.title} onChange={upd('title')} placeholder="e.g. Support lead" />
        <label className="block"><span className="block text-[13px] font-medium mb-1.5">Birth date</span>
          <input type="date" value={f.birth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => upd('birth')(e.target.value)} className={inputCls} />
        </label>
        <label className="block"><span className="block text-[13px] font-medium mb-1.5">Language</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)} className={cx(inputCls, 'px-2.5')}>
            {['English', 'Українська', 'Deutsch', 'Español'].map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-5"><Btn kind="primary" disabled={!dirty} className={cx(!dirty && 'opacity-50 pointer-events-none')} onClick={save}>Save changes</Btn></div>

      <div className="mt-12 text-[16px] font-semibold">Sign-in</div>
      <div className="mt-2 border-t border-divider">
        <div className="flex items-center gap-4 py-3.5 border-b border-divider">
          <span className="flex-1 min-w-0"><span className="block text-[14px]">Sign-in email</span><span className="block text-[13px] text-secondary mt-0.5 truncate">{p.email}</span></span>
          {!p.pendingEmail && <Btn size="sm" icon={Mail} onClick={() => setEmailOpen(true)}>Change email</Btn>}
        </div>
        {p.pendingEmail && (
          <div className="my-3 rounded-[12px] bg-subtle p-4 text-[14px]">
            <div className="font-medium">Confirm {p.pendingEmail}</div>
            <div className="text-secondary mt-1">We sent a link to {p.pendingEmail}. Until you open it, keep signing in with {p.email}.</div>
            <div className="mt-3 flex items-center gap-4 text-[13px] font-medium">
              <button className="text-accent hover:underline underline-offset-2" onClick={() => toast({ text: `Link sent again to ${p.pendingEmail}`, icon: Mail })}>Resend link</button>
              <button className="text-accent hover:underline underline-offset-2" onClick={cancelChange}>Cancel change</button>
              <span className="flex-1" />
              <button title="Prototype only: what opening the emailed link does" className="text-secondary hover:text-ink hover:underline underline-offset-2" onClick={confirmChange}>Open the link (demo)</button>
            </div>
          </div>
        )}
        <div className="flex items-center gap-4 py-3.5 border-b border-divider">
          <span className="flex-1 min-w-0"><span className="block text-[14px]">Password</span><span className="block text-[13px] text-secondary mt-0.5">Last changed {p.pwChanged}</span></span>
          <Btn size="sm" icon={KeyRound} onClick={() => setPwOpen(true)}>Change password</Btn>
        </div>
        <TwoFactorRow />
      </div>
      <ChangeEmailDialog open={emailOpen} onClose={() => setEmailOpen(false)} current={p.email} />
      <ChangePasswordDialog open={pwOpen} onClose={() => setPwOpen(false)} email={p.email} />
    </div>
  )
}

function PwField({ label, value, onChange, error, hint, autoFocus }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; autoFocus?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <label className="block">
      <span className="block text-[13px] font-medium mb-1.5">{label}</span>
      <span className="relative block">
        <input autoFocus={autoFocus} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, 'pr-10', error && 'border-danger focus:border-danger focus:ring-danger')} />
        <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={(e) => { e.preventDefault(); setShow(!show) }} className="absolute right-1.5 top-1.5 size-7 rounded-[6px] flex items-center justify-center text-secondary hover:bg-subtle hover:text-ink"><Ic icon={show ? EyeOff : Eye} size={16} /></button>
      </span>
      {(error || hint) && <span className={cx('block text-[12px] mt-1.5', error ? 'text-danger' : 'text-secondary')}>{error || hint}</span>}
    </label>
  )
}

function ChangeEmailDialog({ open, onClose, current }: { open: boolean; onClose: () => void; current: string }) {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (open) { setEmail(''); setPw(''); setTried(false) } }, [open])
  const emailErr = !isEmail(email) ? 'Enter an email address like name@company.com' : email.trim().toLowerCase() === current.toLowerCase() ? 'This is already your sign-in email' : ''
  const pwErr = !pw ? 'Enter your current password' : ''
  const send = () => {
    setTried(true)
    if (emailErr || pwErr) return
    const to = email.trim()
    set((s) => ({ profile: { ...s.profile, pendingEmail: to } }))
    toast({ text: `Confirmation link sent to ${to}`, icon: Mail }); onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} width={420}>
      <div className="text-[16px] font-semibold">Change sign-in email</div>
      <div className="text-[14px] text-secondary mt-1">We’ll send a link to the new address. {current} keeps working until you open it.</div>
      <div className="mt-5 flex flex-col gap-4" onKeyDown={(e) => e.key === 'Enter' && send()}>
        <label className="block"><span className="block text-[13px] font-medium mb-1.5">New email</span>
          <input autoFocus type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" className={cx(inputCls, tried && emailErr && 'border-danger focus:border-danger focus:ring-danger')} />
          {tried && emailErr && <span className="block text-[12px] mt-1.5 text-danger">{emailErr}</span>}
        </label>
        <PwField label="Current password" value={pw} onChange={setPw} error={tried ? pwErr : ''} />
      </div>
      <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={send}>Send link</Btn></div>
    </Dialog>
  )
}

function ChangePasswordDialog({ open, onClose, email }: { open: boolean; onClose: () => void; email: string }) {
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (open) { setCur(''); setNext(''); setAgain(''); setTried(false) } }, [open])
  const curErr = !cur ? 'Enter your current password' : ''
  const nextErr = next.length < 8 ? 'Use at least 8 characters' : next === cur ? 'Pick a password you haven’t used here' : ''
  const againErr = again !== next || !again ? 'Passwords don’t match' : ''
  const change = () => {
    setTried(true)
    if (curErr || nextErr || againErr) return
    set((s) => ({ profile: { ...s.profile, pwChanged: 'just now' } }))
    toast({ text: 'Password changed', icon: KeyRound }); onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} width={420}>
      <div className="text-[16px] font-semibold">Change password</div>
      <div className="mt-5 flex flex-col gap-4" onKeyDown={(e) => e.key === 'Enter' && change()}>
        <div>
          <PwField autoFocus label="Current password" value={cur} onChange={setCur} error={tried ? curErr : ''} />
          <button className="mt-1.5 text-[12px] font-medium text-accent hover:underline underline-offset-2" onClick={() => toast({ text: `Reset link sent to ${email}`, icon: Mail })}>Forgot your password?</button>
        </div>
        <PwField label="New password" value={next} onChange={setNext} error={tried ? nextErr : ''} hint="At least 8 characters" />
        <PwField label="Confirm new password" value={again} onChange={setAgain} error={tried ? againErr : ''} />
      </div>
      <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={change}>Change password</Btn></div>
    </Dialog>
  )
}

function Toggles({ rows }: { rows: [string, boolean][] }) {
  const [v, setV] = useState(rows.map((r) => r[1]))
  return (
    <div className="w-[560px]">{rows.map(([l], i) => (
      <label key={l} className="flex items-center h-12 border-t border-divider first:border-t-0 text-[14px]"><span className="flex-1">{l}</span><Toggle on={v[i]} onChange={(x) => setV(v.map((y, k) => (k === i ? x : y)))} /></label>
    ))}</div>
  )
}

/* Settings › Retention (Version B + doc G11, Figma R1 1574:4040): how long the workspace keeps recordings (soft delete)
   and how long Trash keeps things (hard delete). Expiring ones (within two weeks) are in Library › Expiring, where the
   owner can keep them. Forever = nothing expires. Free and Pro: fixed (recordings never expire, Trash 30 days). */
const RET_DAYS: Record<string, number> = { '2y': 730, '1y': 365, '90d': 90 }
const fmtDay = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
function RetentionSettings() {
  const keep = useStore((s) => s.retention)
  const tDays = useStore((s) => s.trashDays)
  const on = useStore((s) => planAtLeast(s.plan, 'team'))
  const keepLong = useStore((s) => s.spaces).filter((x) => x.keepLong && !x.archived)
  const expiring = useStore((s) => s.items.filter((i) => isExpiring(i, s.retention)).length)
  const toast = useToast()
  const [open, setOpen] = useState<'keep' | 'trash' | null>(null)
  const [shorten, setShorten] = useState<{ days: TrashDays; count: number } | null>(null)
  const keepLabel = on ? RETENTION.find((r) => r[0] === keep)![1] : 'Forever'
  const trash = on ? tDays : 30
  const pickTrash = (d: TrashDays) => {
    const count = overdueIn(d).length
    if (count) { setShorten({ days: d, count }); return }
    setTrashDays(d); toast({ text: `Trash keeps things for ${d} days` })
  }
  const today = new Date()
  const toTrash = on && keep !== 'forever' ? new Date(today.getTime() + RET_DAYS[keep] * 864e5) : null
  const gone = toTrash ? new Date(toTrash.getTime() + trash * 864e5) : null
  const row = (title: string, helper: string, control: React.ReactNode, last = false) => (
    <div className={cx('flex items-center gap-6 py-3.5', !last && 'border-b border-divider')}>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 text-[14px] font-medium">{title}{!on && <PlanTag plan="Team" />}</span>
        <span className="block text-[13px] text-secondary mt-0.5">{helper}</span>
      </span>
      {control}
    </div>
  )
  const pick = (k: 'keep' | 'trash', label: string, items: { label: string; checked: boolean; onClick: () => void }[]) => (
    <div className="relative shrink-0">
      <button disabled={!on} onClick={() => setOpen(open === k ? null : k)}
        className={cx('w-[168px] h-9 px-3 rounded-[8px] border flex items-center justify-between gap-2 text-[14px] font-medium',
          !on ? 'border-line text-disabled bg-subtle cursor-not-allowed' : open === k ? 'border-rec bg-white' : 'border-line-strong hover:bg-subtle')}>
        {label}<Ic icon={ChevronDown} size={15} />
      </button>
      <AnimatePresence>{open === k && <Menu className="right-0 top-10" width={168} onClose={() => setOpen(null)} items={items} />}</AnimatePresence>
    </div>
  )
  return (
    <div className="w-[600px]">
      <p className="text-[14px] text-secondary">How long Acme keeps things before they are deleted. Admins and the owner can change this.{on && expiring > 0 && <> The recordings about to go are in <button className="text-accent hover:underline underline-offset-2" onClick={() => { set({ libExpiring: true }); go({ name: 'library' }) }}>Library, Expiring</button> ({expiring}).</>}</p>
      <div className="mt-6 text-[14px] font-semibold">Recordings</div>
      {row('Keep recordings for', on ? `From the day they were made. The owner hears ${EXPIRY_NOTICE_DAYS} days before and can keep one for the long term.` : 'On Free and Pro, recordings never expire.',
        pick('keep', keepLabel, RETENTION.map(([k, l]) => ({ label: l, checked: k === keep, onClick: () => { setRetention(k); toast({ text: `Recordings are kept ${k === 'forever' ? 'forever' : `for ${l.toLowerCase()}`}` }) } }))))}
      {/* Doc S12: spaces that keep their videos for the long term (set in each space's settings) */}
      {on && keepLong.length > 0 && keep !== 'forever' && row('Spaces that keep videos for good', 'Set in each space’s settings',
        <span className="text-[14px] font-medium text-secondary truncate max-w-[220px]">{keepLong.map((x) => x.name).join(', ')}</span>)}
      <div className="mt-8 text-[14px] font-semibold">Trash</div>
      {row('Delete forever after', on ? 'Videos, guides and documents in Trash can be restored until then. Counts from the day they were deleted.' : 'On Free and Pro, Trash keeps things for 30 days. Team lets admins choose.',
        pick('trash', `${trash} days`, TRASH_DAYS.map((d) => ({ label: `${d} days`, checked: d === trash, onClick: () => pickTrash(d) }))))}
      <div className="mt-6 rounded-[12px] bg-subtle px-4 py-3.5">
        <div className="text-[13px] font-medium text-secondary">A video made today</div>
        <div className="text-[14px] font-medium mt-1">{toTrash && gone ? `Goes to Trash on ${fmtDay(toTrash)} · deleted forever on ${fmtDay(gone)}` : `Never goes to Trash on its own · if deleted, gone after ${trash} days`}</div>
      </div>
      {/* Figma R1b: a shorter Trash time deletes what has been there longer, so confirm first */}
      <Dialog open={!!shorten} onClose={() => setShorten(null)}>
        <div className="text-[16px] font-semibold">Delete {shorten?.count} {shorten?.count === 1 ? 'item' : 'items'} forever now?</div>
        <div className="text-[13px] text-secondary mt-2">Trash will keep things for {shorten?.days} days. {shorten?.count} {shorten?.count === 1 ? 'item has' : 'items have'} been there longer, so {shorten?.count === 1 ? 'it is' : 'they are'} deleted forever as soon as you save. Their owners get an email.</div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn onClick={() => setShorten(null)}>Cancel</Btn>
          <Btn kind="danger" onClick={() => { const { days } = shorten!; const n = setTrashDays(days); setShorten(null); toast({ text: `Trash keeps things for ${days} days. ${n} deleted forever`, icon: Trash2 }) }}>Delete {shorten?.count} {shorten?.count === 1 ? 'item' : 'items'}</Btn>
        </div>
      </Dialog>
    </div>
  )
}

/* Version B: the workspace's people and spaces come with Team */
function WaitsForTeam() {
  return (
    <div className="w-[560px] rounded-[12px] border border-line p-5">
      <div className="flex items-center gap-2 text-[14px] font-semibold">On Team <PlanTag plan="Team" /></div>
      <div className="text-[14px] text-secondary mt-1">Invite your colleagues, give them roles and share spaces. Viewers are always free.</div>
      <Btn kind="primary" className="mt-4" onClick={() => openUpgrade('spaces')}>Upgrade</Btn>
    </div>
  )
}

/* Settings › General (doc S16): the current company's logo, name and URL. Logo changes apply straight away
   (upload, drop, replace, remove with Undo); name and URL wait for Save. Only owners and admins can edit. */
function General() {
  const c = useCurrentCompany()
  const toast = useToast()
  const [name, setName] = useState(c.name)
  const [url, setUrl] = useState(c.url)
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => { setName(c.name); setUrl(c.url) }, [c.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const canEdit = c.role === 'Owner' || c.role === 'Admin'
  const slugUrl = url.toLowerCase().replace(/[^a-z0-9-]+/g, '-')
  const taken = urlTaken(slugUrl, c.id)
  const dirty = name.trim() !== c.name || slugUrl !== c.url
  const take = (f?: File) => {
    if (!f || !canEdit) return
    const had = !!c.logo
    readLogo(f).then((logo) => { updateCompany(c.id, { logo }); toast({ text: had ? 'Logo replaced' : 'Logo added', icon: Check }) }, (m) => toast({ text: m, kind: 'error' }))
  }
  const remove = () => {
    const prev = c.logo, id = c.id
    updateCompany(id, { logo: undefined })
    toast({ text: 'Logo removed', action: { label: 'Undo', onClick: () => updateCompany(id, { logo: prev }) } })
  }
  const save = () => {
    if (name.trim().length < 2) { toast({ text: 'Company name needs at least 2 characters', kind: 'error' }); return }
    if (taken || slugUrl.length < 2) return
    updateCompany(c.id, { name: name.trim(), url: slugUrl }); setUrl(slugUrl)
    toast({ text: 'Company settings saved' })
  }
  return (
    <div className="w-[520px] flex flex-col gap-6">
      {!canEdit && <div className="px-3 py-2.5 rounded-[8px] bg-subtle text-[13px] text-secondary">You’re a {c.role.toLowerCase()} in {c.name}. Only owners and admins can change these settings.</div>}
      <div>
        <div className="text-[13px] font-medium mb-2">Company logo</div>
        <div className="flex items-center gap-4">
          <button type="button" disabled={!canEdit} onClick={() => fileRef.current?.click()} aria-label={c.logo ? 'Replace logo' : 'Upload logo'}
            onDragOver={(e) => { if (!canEdit) return; e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files?.[0]) }}
            className={cx('rounded-[18px] transition-shadow', drag && 'ring-2 ring-rec-bright ring-offset-2', canEdit && 'hover:opacity-90')}>
            <CompanyTile c={c} size={64} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Btn size="sm" icon={Upload} disabled={!canEdit} onClick={() => fileRef.current?.click()}>{c.logo ? 'Replace logo' : 'Upload logo'}</Btn>
              {c.logo && <Btn size="sm" icon={Trash2} disabled={!canEdit} onClick={remove}>Remove</Btn>}
            </div>
            <div className="text-[12px] text-secondary mt-1.5">{c.logo ? 'Shows in the account menu, company switcher and ⌘K.' : 'PNG, JPG or SVG, at least 128 px, up to 2 MB. Or drop it on the tile.'}</div>
          </div>
          <input ref={fileRef} type="file" accept={LOGO_ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; take(f) }} />
        </div>
      </div>
      <fieldset disabled={!canEdit} className="flex flex-col gap-4 disabled:opacity-60">
        <Field label="Company name" value={name} onChange={setName} />
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Company URL</span>
          <span className={cx('h-10 px-3 rounded-[8px] border flex items-center text-[14px] focus-within:ring-1', taken ? 'border-danger focus-within:ring-danger' : 'border-line-strong focus-within:border-rec-bright focus-within:ring-rec-bright')}>
            <span className="text-secondary">snaplore.com/</span>
            <input value={url} onChange={(e) => setUrl(e.target.value.toLowerCase())} className="flex-1 min-w-0 outline-none bg-transparent" />
          </span>
          {taken && <span className="text-[12px] text-danger">That URL is taken. Try another.</span>}
          {!taken && slugUrl !== c.url && <span className="text-[12px] text-secondary">Old links to snaplore.com/{c.url} keep working.</span>}
        </label>
      </fieldset>
      {canEdit && <div className="flex gap-2"><Btn kind="primary" disabled={!dirty || taken} onClick={save}>Save changes</Btn>{dirty && <Btn onClick={() => { setName(c.name); setUrl(c.url) }}>Cancel</Btn>}</div>}
    </div>
  )
}

function SpacesSettings() {
  const spaces = useStore((s) => s.spaces)
  return (
    <div className="w-[640px]">
      <div className="text-[14px] text-secondary">{spaces.length} spaces in Acme · {spaces.filter((s) => s.access === 'private').length} private</div>
      <Toggles rows={[['Members can create spaces', true], ['New members join Onboarding automatically', true]]} />
      <div className="mt-4"><Btn icon={LayoutGrid} onClick={() => go({ name: 'spaces' })}>Manage all spaces</Btn></div>
    </div>
  )
}


function Integrations() {
  const toast = useToast()
  const [on, setOn] = useState<string[]>(['Slack'])
  return (
    <div className="w-[640px]">
      {[['Slack', 'Post new videos and comments to a channel'], ['Notion', 'Embed guides and documents'], ['Confluence', 'Embed guides in pages'], ['Google Drive', 'Import videos from Drive']].map(([n, d]) => (
        <div key={n} className="flex items-center gap-3 py-3 border-t border-divider first:border-t-0">
          <span className="size-9 rounded-[8px] bg-muted flex items-center justify-center"><Ic icon={Plug} /></span>
          <span className="flex-1"><span className="block text-[14px] font-medium">{n}</span><span className="block text-[12px] text-secondary">{d}</span></span>
          {on.includes(n) ? <Btn size="sm" icon={Check} onClick={() => setOn(on.filter((x) => x !== n))}>Connected</Btn> : <Btn size="sm" kind="neutral" onClick={() => { setOn([...on, n]); toast({ text: `${n} connected` }) }}>Connect</Btn>}
        </div>
      ))}
      {/* MCP clients sign in as a person, so they live under Account (doc S15) */}
      <div className="mt-4 text-[13px] text-secondary">Looking for Claude or GitHub Copilot? Connect them in <button className="text-ink font-medium hover:underline underline-offset-2" onClick={() => go({ name: 'settings', tab: 'ai-clients' })}>AI clients</button>.</div>
    </div>
  )
}


