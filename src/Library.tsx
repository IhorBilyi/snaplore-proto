import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowDownUp, ChevronDown, ChevronRight, Clock, Copy, CopyPlus, Download, Eye, FileText, Folder, FolderInput, FolderPlus,
  Globe, LayoutGrid, Link2, List, MessageSquare, MoreHorizontal, Pencil, Play, Plus, Scissors, Search, Share, Sparkles, Trash2, Upload, Users, Video, X, Bell, RotateCcw,
} from 'lucide-react'
import { AlertTriangle as TriangleIcon, Check as CheckIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { me, people, type Item } from './data'
import { Avatar, Badge, Btn, Checkbox, Dialog, Ic, Kbd, Logo, Menu, cx, fmt, useToast, type MenuItem } from './ui'
import { get, go, set, updateItem, useStore } from './store'
import { SharePopover } from './Share'

/* ============ App shell ============ */
export function AppShell({ children, active }: { children: React.ReactNode; active: 'library' | 'shared' | 'trash' }) {
  const [create, setCreate] = useState(false)
  const [newFolder, setNewFolder] = useState(false)
  const toast = useToast()
  const count = useStore((s) => s.items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta').length)
  const record = () => set({ activeTab: 'host', popup: true })
  return (
    <div className="absolute inset-0 flex bg-white">
      <aside className="w-[248px] border-r border-divider flex flex-col p-4 pt-5 shrink-0">
        <div className="px-2 h-6 flex items-center"><Logo height={21} /></div>
        <div className="flex gap-2 mt-5 relative">
          <Btn kind="primary" className="flex-1" onClick={record}>Record a video</Btn>
          <button onClick={() => setCreate(!create)} className={cx('size-10 rounded-[8px] border border-line-strong flex items-center justify-center hover:bg-subtle', create && 'bg-muted')} aria-label="Create"><Ic icon={Plus} /></button>
          <AnimatePresence>{create && (
            <Menu className="right-0 top-12" width={220} onClose={() => setCreate(false)} items={[
              { label: 'Upload video', icon: Upload, onClick: () => toast({ text: 'Upload started · Desktop.mov', action: { label: 'View', onClick: () => {} } }) },
              { label: 'New article', icon: FileText, onClick: () => toast({ text: 'Articles are made from a recording. Open one and switch to the article.' }) },
              { divider: true, label: '' },
              { label: 'New folder', icon: Folder, onClick: () => setNewFolder(true) },
            ]} />
          )}</AnimatePresence>
        </div>
        <nav className="mt-5 flex flex-col gap-1">
          <Nav icon={Folder} label="Library" active={active === 'library'} onClick={() => go({ name: 'library' })} />
          <Nav icon={Users} label="Shared with me" active={active === 'shared'} onClick={() => go({ name: 'library', view: 'shared' })} />
          <Nav icon={Sparkles} label="Ask Snaplore" badge={<Badge tone="pro">Pro</Badge>} onClick={() => toast({ text: 'Ask Snaplore is on Pro' })} />
          <Nav icon={Trash2} label="Trash" active={active === 'trash'} onClick={() => go({ name: 'library', view: 'trash' })} />
        </nav>
        <span className="flex-1" />
        <div className="rounded-[16px] bg-rec p-3.5 text-white">
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-5 gap-[3px] shrink-0">
              {Array.from({ length: 25 }, (_, i) => <span key={i} className={cx('size-[7px] rounded-full', i < count ? 'bg-white' : 'bg-white/30')} />)}
            </div>
            <div className="text-[14px] leading-[20px]"><b className="font-medium">{count} of 25</b><br /><span className="text-white/90 text-[13px]">recordings on Free</span></div>
          </div>
          <button className="mt-3 w-full h-8 rounded-[6px] bg-white text-ink text-[13px] font-medium hover:bg-white/90">Upgrade</button>
        </div>
        <div className="flex items-center gap-2.5 mt-4">
          <Avatar person={me} size={32} />
          <div className="leading-tight"><div className="text-[13px] font-medium">{me.name}</div><div className="text-[12px] text-secondary">Personal</div></div>
        </div>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
      <NewFolderDialog open={newFolder} onClose={() => setNewFolder(false)} />
    </div>
  )
}

function Nav({ icon, label, active, onClick, badge }: { icon: typeof Folder; label: string; active?: boolean; onClick?: () => void; badge?: React.ReactNode }) {
  return (
    <button onClick={onClick} className={cx('h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left', active ? 'bg-muted font-medium' : 'hover:bg-subtle')}>
      <Ic icon={icon} />{label}<span className="flex-1" />{badge}
    </button>
  )
}

export function TopBar({ search, setSearch }: { search?: string; setSearch?: (v: string) => void }) {
  return (
    <div className="h-16 border-b border-divider flex items-center px-8 gap-4 shrink-0">
      <div className="w-[460px] h-10 rounded-[8px] border border-line-strong flex items-center gap-2.5 px-3 focus-within:border-rec-bright">
        <Ic icon={Search} />
        <input value={search ?? ''} onChange={(e) => setSearch?.(e.target.value)} placeholder="Ask Snaplore" className="flex-1 outline-none text-[14px] placeholder:text-secondary" />
        {search ? <button onClick={() => setSearch?.('')}><Ic icon={X} size={14} /></button> : <Kbd>⌘ K</Kbd>}
      </div>
      <span className="flex-1" />
      <Ic icon={Bell} size={18} />
    </div>
  )
}

function NewFolderDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const toast = useToast()
  const create = () => {
    const title = name.trim() || 'Untitled folder'
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    set((s) => ({ items: [{ id: 'f-' + slug + Date.now(), kind: 'folder', title, owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', count: 0, previews: [], slug }, ...s.items] }))
    toast({ text: `Folder “${title}” created` }); setName(''); onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} width={400}>
      <div className="text-[16px] font-semibold">New folder</div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Folder name"
        className="mt-4 w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" />
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={onClose}>Cancel</Btn><Btn kind="accent" onClick={create}>Create folder</Btn></div>
    </Dialog>
  )
}

/* ============ Library ============ */
const sorts = ['Newest first', 'Oldest first', 'Name A–Z', 'Most viewed'] as const

export function Library() {
  const route = useStore((s) => s.route) as { name: 'library'; folder?: string; view?: 'trash' | 'shared' }
  const items = useStore((s) => s.items)
  const sim = useStore((s) => s.sim)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<(typeof sorts)[number]>('Newest first')
  const [sortOpen, setSortOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [booting, setBooting] = useState(true)
  const [dropOn, setDropOn] = useState<string | null>(null)
  const [moveDlg, setMoveDlg] = useState<string[] | null>(null)
  const [filter, setFilter] = useState<Record<string, string | undefined>>({})
  const toast = useToast()
  useEffect(() => { setBooting(true); const t = setTimeout(() => setBooting(false), 650); return () => clearTimeout(t) }, [route.folder, route.view])
  useEffect(() => setSelected([]), [route.folder, route.view, view])

  const folder = route.folder ? items.find((i) => i.kind === 'folder' && i.slug === route.folder) : undefined
  const trash = route.view === 'trash'
  const shared = route.view === 'shared'

  let list = items.filter((i) => (trash ? i.trashed : !i.trashed))
  if (!trash) list = list.filter((i) => (route.folder ? i.folder === route.folder : !i.folder))
  if (shared) list = items.filter((i) => !i.trashed && i.owner !== 'marta' && i.kind !== 'folder')
  if (sim.empty && !route.folder) list = []
  if (filter.Type) list = list.filter((i) => i.kind === 'folder' || (filter.Type === 'Videos' ? i.kind === 'recording' && !i.chapters.length : filter.Type === 'Guides' ? i.chapters.length > 0 : i.kind === 'article'))
  if (filter.Owner) list = list.filter((i) => i.kind === 'folder' || (filter.Owner === 'Me' ? i.owner === 'marta' : i.owner !== 'marta'))
  const q = search.trim().toLowerCase()
  if (q) list = list.filter((i) => i.title.toLowerCase().includes(q) || i.chapters.some((c) => c.title.toLowerCase().includes(q)))
  list = [...list].sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1
    if (b.kind === 'folder' && a.kind !== 'folder') return 1
    if (sort === 'Name A–Z') return a.title.localeCompare(b.title)
    if (sort === 'Most viewed') return b.views - a.views
    if (sort === 'Oldest first') return items.indexOf(b) - items.indexOf(a)
    return items.indexOf(a) - items.indexOf(b)
  })
  const loading = booting || sim.loading
  const selectable = list

  const toggleSel = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const moveTo = (ids: string[], f: Item) => {
    const prev = ids.map((id) => [id, get().items.find((i) => i.id === id)?.folder] as const)
    ids.forEach((id) => updateItem(id, { folder: f.slug }))
    updateItem(f.id, { count: (f.count ?? 0) + ids.length })
    setSelected([])
    toast({ text: <>Moved {ids.length > 1 ? `${ids.length} items` : `“${get().items.find((i) => i.id === ids[0])?.title}”`} to <b className="font-medium">{f.title}</b></>, action: { label: 'Undo', onClick: () => { prev.forEach(([id, fo]) => updateItem(id, { folder: fo })); updateItem(f.id, { count: f.count }) } } })
  }
  const trashItems = (ids: string[]) => {
    ids.forEach((id) => updateItem(id, { trashed: true })); setSelected([])
    toast({ text: ids.length > 1 ? `${ids.length} items moved to trash` : 'Moved to trash', action: { label: 'Undo', onClick: () => ids.forEach((id) => updateItem(id, { trashed: false })) } })
  }

  const title = trash ? 'Trash' : shared ? 'Shared with me' : folder ? folder.title : 'Library'

  return (
    <AppShell active={trash ? 'trash' : shared ? 'shared' : 'library'}>
      <TopBar search={search} setSearch={setSearch} />
      <div className="flex-1 overflow-y-auto thin-scroll" onClick={() => setSelected([])}>
        <div className="px-10 pt-7 pb-16 max-w-[1400px]">
          {folder && (
            <div className="flex items-center gap-1 text-[13px] text-secondary mb-1.5">
              <button className="hover:text-ink" onClick={() => go({ name: 'library' })}>Library</button><Ic icon={ChevronRight} size={14} />
            </div>
          )}
          <div className="flex items-center gap-3 h-10">
            <h1 className="text-[30px] font-semibold tracking-[-0.4px]">{q ? <>Results for “{search}”</> : title}</h1>
            {folder && <MoreBtn items={[{ label: 'Rename', icon: Pencil }, { label: 'Share…', icon: Share }, { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true }]} />}
            <span className="flex-1" />
            {!sim.empty && !trash && (
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setSortOpen(!sortOpen)} className={cx('h-10 px-3.5 rounded-[12px] bg-muted flex items-center gap-2.5 text-[14px] font-medium hover:bg-muted-hover', sortOpen && 'ring-1 ring-rec-bright bg-white')}>
                  <Ic icon={ArrowDownUp} size={16} />{sort}<Ic icon={ChevronDown} size={16} className="ml-4" />
                </button>
                <AnimatePresence>{sortOpen && <Menu className="right-0 top-12" width={200} onClose={() => setSortOpen(false)} items={sorts.map((s) => ({ label: s, checked: s === sort, onClick: () => setSort(s) }))} />}</AnimatePresence>
              </div>
            )}
            <div className="h-10 p-1 rounded-[12px] bg-muted flex gap-1">
              {([['grid', LayoutGrid], ['list', List]] as const).map(([v, I]) => (
                <button key={v} onClick={(e) => { e.stopPropagation(); setView(v) }} aria-label={v}
                  className={cx('w-9 rounded-[8px] flex items-center justify-center', view === v ? 'bg-white shadow-segment' : 'hover:bg-white/60')}><Ic icon={I} /></button>
              ))}
            </div>
          </div>

          {/* Filters or selection bar */}
          {!sim.empty && !trash && (
            <div className="h-10 mt-6 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              {selected.length ? (
                <>
                  <Checkbox state={selected.length === selectable.length ? 'on' : 'mixed'} onClick={() => setSelected(selected.length === selectable.length ? [] : selectable.map((i) => i.id))} />
                  <span className="text-[14px] font-medium ml-1">{selected.length} selected</span>
                  {selected.length < selectable.length && <><span className="text-disabled">·</span><button className="text-[14px] text-link font-medium" onClick={() => setSelected(selectable.map((i) => i.id))}>Select all {selectable.length}</button></>}
                  <span className="flex-1" />
                  <Btn icon={FolderInput} onClick={() => setMoveDlg(selected)}>Move to folder</Btn>
                  <Btn icon={Download} onClick={() => toast({ text: `Downloading ${selected.length} recordings…` })}>Download</Btn>
                  <Btn icon={Trash2} className="text-danger" onClick={() => trashItems(selected)}>Move to trash</Btn>
                  <button onClick={() => setSelected([])} className="size-9 rounded-[8px] hover:bg-muted flex items-center justify-center" aria-label="Clear selection"><Ic icon={X} /></button>
                </>
              ) : (
                <>
                  <FilterChip icon={Video} label="Type" options={['Videos', 'Guides', 'Articles']} value={filter.Type} onChange={(v) => setFilter({ ...filter, Type: v })} />
                  <FilterChip icon={Users} label="Owner" options={['Me', 'Others']} value={filter.Owner} onChange={(v) => setFilter({ ...filter, Owner: v })} />
                  <FilterChip icon={Clock} label="Updated" options={['Today', 'This week', 'This month']} value={filter.Updated} onChange={(v) => setFilter({ ...filter, Updated: v })} />
                  <FilterChip icon={Scissors} label="Length" options={['Under 1 min', '1–5 min', 'Over 5 min']} value={filter.Length} onChange={(v) => setFilter({ ...filter, Length: v })} />
                  <FilterChip icon={Globe} label="Sharing" options={['Anyone with the link', 'Only people at Acme', 'Only invited people']} value={filter.Sharing} onChange={(v) => setFilter({ ...filter, Sharing: v })} />
                  {Object.values(filter).some(Boolean) && <button className="text-[13px] text-secondary hover:text-ink ml-1" onClick={() => setFilter({})}>Clear</button>}
                </>
              )}
            </div>
          )}

          <div className="mt-5">
            {loading ? <Skeleton view={view} /> :
              trash ? <TrashList list={list} /> :
                list.length === 0 ? (q || Object.values(filter).some(Boolean) ? <NoResults q={search} clear={() => { setSearch(''); setFilter({}) }} /> : <Empty folder={!!folder} />) :
                  view === 'grid' ? (
                    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
                      <AnimatePresence initial={false}>
                        {list.map((it) => (
                          <motion.div key={it.id} layout className="h-full" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.2 }}>
                            {it.kind === 'folder'
                              ? <FolderCard it={it} drop={dropOn === it.id} onDragOver={() => setDropOn(it.id)} onDragLeave={() => setDropOn(null)}
                                onDrop={(id) => { setDropOn(null); moveTo((selected.includes(id) ? selected : [id]).filter((x) => x !== it.id), it) }} onTrash={() => trashItems([it.id])}
                                selected={selected.includes(it.id)} selecting={selected.length > 0} onToggle={() => toggleSel(it.id)} />
                              : <ItemCard it={it} selected={selected.includes(it.id)} selecting={selected.length > 0} onToggle={() => toggleSel(it.id)} onTrash={() => trashItems([it.id])} onMove={() => setMoveDlg([it.id])} />}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ) : <ListView list={list} selected={selected} toggle={toggleSel} setSelected={setSelected} onTrash={(id) => trashItems([id])} onMove={(id) => setMoveDlg([id])} />}
          </div>
        </div>
      </div>
      <MoveDialog ids={moveDlg} onClose={() => setMoveDlg(null)} onMove={(f) => { moveTo(moveDlg!, f); setMoveDlg(null) }} />
    </AppShell>
  )
}

function FilterChip({ icon, label, options, value, onChange }: { icon: typeof Video; label: string; options: string[]; value?: string; onChange: (v?: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)}
        className={cx('h-8 pl-2.5 pr-2 rounded-[8px] flex items-center gap-1.5 text-[14px] font-medium transition-colors', value ? 'bg-accent-subtle text-accent' : 'bg-muted hover:bg-muted-hover', open && 'ring-1 ring-rec-bright')}>
        <Ic icon={icon} />{value ?? label}<Ic icon={ChevronDown} size={15} />
      </button>
      <AnimatePresence>{open && (
        <Menu className="top-10 left-0" width={220} onClose={() => setOpen(false)}
          items={[...options.map((o) => ({ label: o, checked: value === o, onClick: () => onChange(value === o ? undefined : o) })), ...(value ? [{ divider: true, label: '' }, { label: 'Clear', onClick: () => onChange(undefined) }] : [])]} />
      )}</AnimatePresence>
    </div>
  )
}

const Chip = ({ children }: { children: React.ReactNode }) => <span className="h-5 px-1.5 rounded-[4px] bg-[#191818cc] text-white font-mono text-[12px] leading-5 tnum">{children}</span>

function MoreBtn({ items, className, bordered }: { items: MenuItem[]; className?: string; bordered?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className?.includes('absolute') ? className : cx('relative', className)} onClick={(e) => e.stopPropagation()}>
      <button onClick={() => setOpen(!open)} aria-label="More"
        className={cx('size-8 rounded-[8px] flex items-center justify-center', bordered ? 'bg-white border border-line-strong hover:bg-subtle' : 'hover:bg-muted', open && 'bg-muted')}>
        <Ic icon={MoreHorizontal} />
      </button>
      <AnimatePresence>{open && <Menu className="right-0 top-10" width={240} onClose={() => setOpen(false)} items={items} />}</AnimatePresence>
    </div>
  )
}

function useItemMenu(it: Item, onTrash: () => void, onMove: () => void, openShare: () => void): MenuItem[] {
  const toast = useToast()
  const open = () => go({ name: 'watch', id: it.id })
  if (it.kind === 'folder') return [
    { label: 'Open', icon: Folder, onClick: () => go({ name: 'library', folder: it.slug }) }, { label: 'Rename', icon: Pencil }, { label: 'Share…', icon: Share, onClick: openShare },
    { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
  if (it.kind === 'article') return [
    { label: 'Open', icon: FileText, onClick: open }, { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) }, { label: 'Share…', icon: Share, onClick: openShare },
    { divider: true, label: '' }, { label: 'Rename', icon: Pencil }, { label: 'Move to folder', icon: FolderInput, onClick: onMove }, { label: 'Duplicate', icon: CopyPlus },
    { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
  return [
    { label: 'Open', icon: Play, onClick: open }, { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) }, { label: 'Share…', icon: Share, onClick: openShare },
    { label: 'Open as article', icon: FileText, onClick: () => go({ name: 'watch', id: it.id, format: 'article' }) },
    { divider: true, label: '' }, { label: 'Rename', icon: Pencil }, { label: 'Move to folder', icon: FolderInput, onClick: onMove }, { label: 'Duplicate', icon: CopyPlus, onClick: () => toast({ text: `Duplicated “${it.title}”` }) },
    { label: 'Download', icon: Download, onClick: () => toast({ text: 'Download started' }) },
    { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
}

function ItemCard({ it, selected, selecting, onToggle, onTrash, onMove }: { it: Item; selected: boolean; selecting: boolean; onToggle: () => void; onTrash: () => void; onMove: () => void }) {
  const [hover, setHover] = useState(false)
  const [share, setShare] = useState(false)
  const menu = useItemMenu(it, onTrash, onMove, () => setShare(true))
  const owner = people[it.owner]
  return (
    <div draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', it.id); e.dataTransfer.effectAllowed = 'move' }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onClick={(e) => { e.stopPropagation(); selecting ? onToggle() : go({ name: 'watch', id: it.id }) }}
      className={cx('relative h-full rounded-[16px] cursor-pointer transition-shadow bg-white', hover && 'shadow-menu', selected && 'ring-2 ring-accent')}>
      <div className="relative h-[146px] rounded-t-[16px] overflow-hidden bg-muted">
        {it.kind === 'article' ? <ArticleThumb it={it} /> : <img src={it.img} className="absolute inset-0 size-full object-cover object-top" draggable={false} />}
        {selected && <div className="absolute inset-0 bg-[#2e5bff1a]" />}
        {it.kind !== 'article' && (
          <div className="absolute right-2 bottom-2 flex gap-1">
            {it.chapters.length > 0 && <Chip>{it.chapters.length} chapters</Chip>}<Chip>{fmt(it.duration)}</Chip>
          </div>
        )}
        {it.fresh && <span className="absolute left-2 bottom-2"><Badge tone="success">New</Badge></span>}
        {(hover || selected || selecting) && <div className="absolute left-2 top-2" onClick={(e) => { e.stopPropagation(); onToggle() }}><Checkbox state={selected ? 'on' : 'off'} /></div>}
        {hover && !selecting && <MoreBtn items={menu} bordered className="absolute right-2 top-2" />}
      </div>
      <div className="px-3 pt-2.5 pb-3">
        <div className="text-[15px] font-semibold truncate">{it.title}</div>
        <div className="flex items-center gap-2 mt-2 text-[13px] text-secondary">
          <Avatar person={owner} size={20} /><span className="flex-1 truncate">{it.date}</span>
          <span className="flex items-center gap-1"><Ic icon={Eye} size={15} />{compact(it.views)}</span>
          <span className="flex items-center gap-1 ml-1.5"><Ic icon={MessageSquare} size={15} />{it.commentCount}</span>
        </div>
      </div>
      {/* stroke sits on top of the thumbnail so the image never covers it */}
      {!selected && <div className="absolute inset-0 rounded-[16px] border border-[#19181828] pointer-events-none" />}
      <AnimatePresence>{share && <SharePopover item={it} onClose={() => setShare(false)} className="right-0 top-12" />}</AnimatePresence>
    </div>
  )
}
const compact = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n))

function ArticleThumb({ it }: { it: Item }) {
  return (
    <div className="absolute inset-0 bg-[#f6f5f5] flex justify-center pt-3.5 px-8">
      <div className="w-full bg-white rounded-t-[8px] shadow-[0_2px_8px_rgba(0,0,0,0.06)] border border-line border-b-0 p-3.5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.6px] text-pro"><span className="size-1.5 rounded-full bg-pro" />ARTICLE</div>
        <div className="text-[16px] font-semibold mt-1.5 leading-tight">{it.title}</div>
        <div className="text-[11px] text-secondary mt-2">{it.readTime} min read</div>
        <div className="h-1.5 rounded bg-muted mt-3" /><div className="h-1.5 w-2/3 rounded bg-muted mt-1.5" />
      </div>
    </div>
  )
}

function FolderCard({ it, drop, onDragOver, onDragLeave, onDrop, onTrash, selected, selecting, onToggle }: { it: Item; drop: boolean; onDragOver: () => void; onDragLeave: () => void; onDrop: (id: string) => void; onTrash: () => void; selected: boolean; selecting: boolean; onToggle: () => void }) {
  const p = it.previews ?? []
  const n = it.count ?? 0
  const [hover, setHover] = useState(false)
  return (
    <div onClick={(e) => { e.stopPropagation(); selecting ? onToggle() : go({ name: 'library', folder: it.slug }) }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onDragOver={(e) => { e.preventDefault(); onDragOver() }} onDragLeave={onDragLeave} onDrop={(e) => { e.preventDefault(); onDrop(e.dataTransfer.getData('text/plain')) }}
      className={cx('relative h-full flex flex-col rounded-[16px] border p-3 pb-2.5 cursor-pointer transition-all bg-white hover:shadow-menu', drop ? 'border-accent ring-2 ring-accent bg-accent-subtle scale-[1.02]' : selected ? 'border-accent ring-2 ring-accent' : 'border-[#19181828]')}>
      {(hover || selected || selecting) && <div className="absolute left-5 top-5 z-10" onClick={(e) => { e.stopPropagation(); onToggle() }}><Checkbox state={selected ? 'on' : 'off'} /></div>}
      <div className="flex-1 min-h-[122px] rounded-[8px] overflow-hidden">
        {n === 0 || !p.length ? (
          <div className="h-full rounded-[8px] border-[1.5px] border-dashed border-line-strong flex items-center justify-center text-[12px] text-secondary">Drop recordings here</div>
        ) : p.length >= 5 ? (
          <div className="grid grid-cols-3 grid-rows-2 gap-1 h-full">
            {p.slice(0, 5).map((src, i) => <Tile key={i} src={src} />)}
            <div className="rounded-[4px] bg-white border border-line flex flex-col items-center justify-center shadow-[2px_2px_0_#eae9e9,4px_4px_0_#f1f0f0]">
              <span className="text-[15px] font-semibold">{Math.max(1, n - 5)}</span><span className="text-[10px] text-secondary">more</span>
            </div>
          </div>
        ) : p.length === 4 ? (
          <div className="grid grid-cols-2 grid-rows-2 gap-1 h-full">{p.map((src, i) => <Tile key={i} src={src} />)}</div>
        ) : p.length === 3 ? (
          <div className="grid grid-cols-[2fr_1fr] grid-rows-2 gap-1 h-full"><div className="row-span-2"><Tile src={p[0]} /></div><Tile src={p[1]} /><Tile src={p[2]} /></div>
        ) : p.length === 2 ? (
          <div className="grid grid-cols-2 gap-1 h-full">{p.map((src, i) => <Tile key={i} src={src} />)}</div>
        ) : <div className="h-full rounded-[4px] bg-cover bg-top" style={{ backgroundImage: `url(${p[0]})` }} />}
      </div>
      <div className="flex items-center gap-2.5 mt-2.5">
        <svg width="28" height="24" viewBox="0 0 28 24"><path d="M2 5a3 3 0 0 1 3-3h5.6c.8 0 1.5.3 2.1.9L14.3 4.5H23a3 3 0 0 1 3 3V19a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5Z" fill="#908d8d" /></svg>
        <div className="flex-1 min-w-0"><div className="text-[15px] font-semibold truncate">{it.title}</div><div className="text-[13px] text-secondary">{n} items</div></div>
        <MoreBtn bordered items={[{ label: 'Open', icon: Folder, onClick: () => go({ name: 'library', folder: it.slug }) }, { label: 'Rename', icon: Pencil }, { label: 'Share…', icon: Share }, { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash }]} />
      </div>
    </div>
  )
}

const Tile = ({ src }: { src: string }) => <div className="size-full rounded-[4px] bg-cover bg-top border border-line" style={{ backgroundImage: `url(${src})` }} />

function ListView({ list, selected, toggle, setSelected, onTrash, onMove }: { list: Item[]; selected: string[]; toggle: (id: string) => void; setSelected: (s: string[]) => void; onTrash: (id: string) => void; onMove: (id: string) => void }) {
  const groups: [string, Item[]][] = []
  const folders = list.filter((i) => i.kind === 'folder')
  if (folders.length) groups.push(['Folders', folders])
  for (const g of ['This week', 'Earlier'] as const) { const l = list.filter((i) => i.kind !== 'folder' && i.group === g); if (l.length) groups.push([g, l]) }
  const all = list
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div className="h-10 flex items-center text-[13px] text-secondary border-b border-line px-0">
        <span className="w-8"><Checkbox state={selected.length === 0 ? 'off' : selected.length === all.length ? 'on' : 'mixed'} onClick={() => setSelected(selected.length ? [] : all.map((i) => i.id))} /></span>
        <span className="w-[440px]">Name</span><span className="w-[76px]">Length</span><span className="w-[84px]">Views</span><span className="w-[100px]">Comments</span><span className="w-[180px]">Owner</span><span>Updated</span>
      </div>
      {groups.map(([g, l]) => (
        <div key={g} className="mt-4">
          <div className="text-[13px] font-medium mb-1">{g} <span className="text-disabled font-normal ml-1">{l.length}</span></div>
          {l.map((it) => <Row key={it.id} it={it} selected={selected.includes(it.id)} toggle={() => toggle(it.id)} onTrash={() => onTrash(it.id)} onMove={() => onMove(it.id)} />)}
        </div>
      ))}
    </div>
  )
}

function Row({ it, selected, toggle, onTrash, onMove }: { it: Item; selected: boolean; toggle: () => void; onTrash: () => void; onMove: () => void }) {
  const [hover, setHover] = useState(false)
  const [share, setShare] = useState(false)
  const menu = useItemMenu(it, onTrash, onMove, () => setShare(true))
  const owner = people[it.owner]
  const folder = it.kind === 'folder'
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onClick={() => (folder ? go({ name: 'library', folder: it.slug }) : go({ name: 'watch', id: it.id }))}
      className={cx('relative h-12 -mx-3 px-3 rounded-[10px] flex items-center text-[14px] cursor-pointer', selected ? 'bg-accent-subtle' : hover && 'bg-subtle')}>
      <span className="w-8" onClick={(e) => { e.stopPropagation(); toggle() }}><Checkbox state={selected ? 'on' : 'off'} /></span>
      <span className="w-[440px] flex items-center gap-3 min-w-0 pr-4">
        <span className="w-12 h-7 rounded-[4px] overflow-hidden bg-muted shrink-0 flex items-center justify-center border border-line">
          {folder ? <Ic icon={Folder} size={16} className="text-secondary" /> : it.kind === 'article' ? <Ic icon={FileText} size={14} className="text-pro" /> : <img src={it.img} className="size-full object-cover object-top" />}
        </span>
        <span className="truncate">{it.title}</span>
        {folder && <span className="text-[13px] text-secondary shrink-0">{it.count} items</span>}
        {it.chapters.length > 0 && <span className="text-[13px] text-secondary shrink-0">{it.chapters.length} chapters</span>}
      </span>
      <span className="w-[76px] font-mono text-[13px] text-secondary tnum">{folder ? '' : it.kind === 'article' ? `${it.readTime} min` : fmt(it.duration)}</span>
      <span className="w-[84px] text-[13px] text-secondary flex items-center gap-1">{!folder && <><Ic icon={Eye} size={15} />{compact(it.views)}</>}</span>
      <span className="w-[100px] text-[13px] text-secondary flex items-center gap-1">{!folder && <><Ic icon={MessageSquare} size={15} />{it.commentCount}</>}</span>
      <span className="w-[180px] flex items-center gap-2 text-[13px] text-secondary"><Avatar person={owner} size={20} />{owner.name}</span>
      <span className="flex-1 text-[13px] text-secondary">{it.date}</span>
      {(hover || selected) && <MoreBtn items={menu} />}
      <AnimatePresence>{share && <SharePopover item={it} onClose={() => setShare(false)} className="right-0 top-12" />}</AnimatePresence>
    </div>
  )
}

function MoveDialog({ ids, onClose, onMove }: { ids: string[] | null; onClose: () => void; onMove: (f: Item) => void }) {
  const all = useStore((s) => s.items)
  const folders = all.filter((i) => i.kind === 'folder' && !i.trashed && !(ids ?? []).includes(i.id))
  return (
    <Dialog open={!!ids} onClose={onClose} width={400}>
      <div className="text-[16px] font-semibold">Move {ids && ids.length > 1 ? `${ids.length} items` : 'to folder'}</div>
      <div className="mt-4 flex flex-col gap-1">
        {folders.map((f) => (
          <button key={f.id} onClick={() => onMove(f)} className="h-11 px-3 rounded-[8px] flex items-center gap-3 hover:bg-muted text-left text-[14px]">
            <Ic icon={Folder} className="text-secondary" />{f.title}<span className="flex-1" /><span className="text-[12px] text-secondary">{f.count} items</span>
          </button>
        ))}
      </div>
      <div className="flex justify-between mt-4"><Btn icon={FolderPlus} kind="ghost">New folder</Btn><Btn onClick={onClose}>Cancel</Btn></div>
    </Dialog>
  )
}

function Skeleton({ view }: { view: 'grid' | 'list' }) {
  if (view === 'list') return <div className="flex flex-col gap-3 mt-2">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-10 rounded-[8px] skeleton" />)}</div>
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="rounded-[16px] border border-line overflow-hidden">
          <div className="h-[146px] skeleton" />
          <div className="p-3"><div className="h-3.5 w-3/4 rounded skeleton" /><div className="h-3 w-1/2 rounded skeleton mt-3" /></div>
        </div>
      ))}
    </div>
  )
}

function Empty({ folder }: { folder: boolean }) {
  return (
    <div className="flex flex-col items-center text-center pt-28">
      <div className="size-14 rounded-[12px] bg-muted flex items-center justify-center"><Ic icon={folder ? Folder : Video} size={20} /></div>
      <div className="text-[18px] font-semibold mt-5">{folder ? 'This folder is empty' : 'Your library is empty'}</div>
      <div className="text-[13px] text-secondary mt-1.5">{folder ? 'Drag recordings here, or record a new one' : 'Record your screen or upload a video'}</div>
      <div className="flex gap-2 mt-5">
        <Btn kind="primary" onClick={() => set({ activeTab: 'host', popup: true })}>Record a video</Btn>
        <Btn icon={Upload}>Upload video</Btn>
      </div>
    </div>
  )
}

function NoResults({ q, clear }: { q: string; clear: () => void }) {
  return (
    <div className="flex flex-col items-center text-center pt-28">
      <div className="size-14 rounded-[12px] bg-muted flex items-center justify-center"><Ic icon={Search} size={20} /></div>
      <div className="text-[18px] font-semibold mt-5">Nothing found{q && <> for “{q}”</>}</div>
      <div className="text-[13px] text-secondary mt-1.5">Search looks at titles and chapter names. Try another word.</div>
      <Btn className="mt-5" onClick={clear}>Clear search</Btn>
    </div>
  )
}

function TrashList({ list }: { list: Item[] }) {
  const [confirm, setConfirm] = useState<Item | null>(null)
  const toast = useToast()
  if (!list.length) return (
    <div className="flex flex-col items-center text-center pt-28">
      <div className="size-14 rounded-[12px] bg-muted flex items-center justify-center"><Ic icon={Trash2} size={20} /></div>
      <div className="text-[18px] font-semibold mt-5">Trash is empty</div>
      <div className="text-[13px] text-secondary mt-1.5">Items you delete stay here for 30 days.</div>
    </div>
  )
  return (
    <div>
      <div className="text-[13px] text-secondary mb-3">Items are deleted forever after 30 days.</div>
      {list.map((it, i) => (
        <div key={it.id} className="h-14 flex items-center gap-3 border-b border-line text-[14px]">
          <span className="w-14 h-8 rounded-[4px] bg-cover bg-top bg-muted border border-line" style={{ backgroundImage: it.img ? `url(${it.img})` : undefined }} />
          <span className="flex-1 truncate">{it.title}</span>
          <span className="text-[13px] text-secondary w-40">Deleted forever in {30 - i * 3} days</span>
          <Btn size="sm" icon={RotateCcw} onClick={() => { updateItem(it.id, { trashed: false }); toast({ text: `Restored “${it.title}”` }) }}>Restore</Btn>
          <Btn size="sm" kind="ghost" className="text-danger" onClick={() => setConfirm(it)}>Delete forever</Btn>
        </div>
      ))}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <div className="text-[16px] font-semibold">Delete forever?</div>
        <div className="text-[13px] text-secondary mt-2">“{confirm?.title}” and its comments will be gone. This can’t be undone.</div>
        <div className="flex justify-end gap-2 mt-5"><Btn onClick={() => setConfirm(null)}>Cancel</Btn><Btn kind="danger" onClick={() => { set((s) => ({ items: s.items.filter((x) => x.id !== confirm!.id) })); setConfirm(null) }}>Delete forever</Btn></div>
      </Dialog>
    </div>
  )
}

/* ============ Finish page (F1–F3) ============ */
export function Finish() {
  const id = useStore((s) => s.lastId)
  const it = useStore((s) => s.items.find((i) => i.id === id))
  const offline = useStore((s) => s.sim.offline)
  const [pct, setPct] = useState(0)
  const [paused, setPaused] = useState(false)
  const [copied, setCopied] = useState(false)
  const toast = useToast()
  const auto = useRef(false)
  useEffect(() => {
    if (paused) return
    const t = setInterval(() => setPct((p) => {
      const n = Math.min(100, p + 3 + Math.random() * 4)
      if (offline && p < 62 && n >= 62) { setPaused(true); return 62 }
      return n
    }), 120)
    return () => clearInterval(t)
  }, [paused, offline])
  const ready = pct >= 100
  useEffect(() => { if (ready && !auto.current) { auto.current = true; setCopied(true) } }, [ready])
  if (!it) return null
  const chapters = it.chapters.length
  const meta = `${fmt(it.duration)}${chapters ? ` · ${chapters} chapters` : ''}`
  return (
    <div className="absolute inset-0 bg-white overflow-auto">
      <div className="h-16 px-6 flex items-center"><Logo height={20} /></div>
      <div className="max-w-[560px] mx-auto pt-16">
        <div className="relative h-[230px] rounded-[16px] bg-subtle overflow-hidden border border-line">
          <img src={it.img} className={cx('absolute inset-0 size-full object-cover object-top transition-all duration-500', ready ? 'opacity-100' : paused ? 'opacity-25 grayscale' : 'opacity-35 blur-[2px]')} />
          <div className="absolute inset-0 flex items-center justify-center">
            {ready ? <button onClick={() => go({ name: 'watch', id: it.id })} className="size-14 rounded-full bg-inverse/90 flex items-center justify-center hover:scale-105 transition-transform"><Play size={22} fill="white" stroke="none" /></button>
              : paused ? <Ic icon={TriangleIcon} size={24} className="text-danger" /> : <span className="size-6 rounded-full border-2 border-n400 border-t-transparent spin" />}
          </div>
          {ready && <span className="absolute right-3 bottom-3"><Chip>{fmt(it.duration)}</Chip></span>}
        </div>
        <div className="mt-5">
          {ready ? (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
              <div className="flex items-center gap-2.5"><div className="text-[20px] font-semibold">{it.title}</div><Badge>Ready</Badge></div>
              <div className="text-[14px] text-secondary mt-1">{meta} · Just now</div>
              <div className="flex gap-2 mt-5">
                <Btn kind="primary" onClick={() => go({ name: 'watch', id: it.id })}>Open recording</Btn>
                <Btn icon={copied ? CheckIcon : Copy} onClick={() => { setCopied(true); toast({ text: 'Link copied' }) }}>{copied ? 'Link copied' : 'Copy link'}</Btn>
                <span className="flex-1" />
                <Btn kind="ghost" onClick={() => go({ name: 'library' })}>Go to library</Btn>
              </div>
            </motion.div>
          ) : (
            <>
              <div className="text-[20px] font-semibold">{paused ? it.title : 'Saving your recording'}</div>
              <div className="text-[14px] text-secondary mt-1">{paused ? meta : `${fmt(it.duration)} · ${it.title}`}</div>
              {paused ? (
                <>
                  <div className="mt-5 rounded-[10px] border border-danger bg-danger-subtle p-3.5 text-danger">
                    <div className="flex items-center gap-2 font-semibold text-[14px]"><Ic icon={TriangleIcon} size={15} />Upload paused, you’re offline</div>
                    <div className="text-[13px] text-danger-secondary mt-1 ml-[23px]">Your recording is saved on this device. It continues when you’re back online.</div>
                  </div>
                  <div className="flex gap-2 mt-5">
                    <Btn kind="neutral" onClick={() => { set((s) => ({ sim: { ...s.sim, offline: false } })); setPaused(false) }}>Try again</Btn>
                    <Btn icon={Download}>Download copy</Btn>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-5 h-1.5 rounded-full bg-muted overflow-hidden"><motion.div className="h-full bg-rec rounded-full" animate={{ width: `${pct}%` }} transition={{ ease: 'linear', duration: 0.12 }} /></div>
                  <div className="flex justify-between text-[12px] text-secondary mt-2.5 tnum"><span>{Math.round(pct)}% uploaded</span><span>About {Math.max(1, Math.round((100 - pct) / 25))} s left</span></div>
                  <div className="flex gap-2 mt-5">
                    <Btn kind="primary" icon={copied ? CheckIcon : undefined} onClick={() => { setCopied(true); toast({ text: 'Link copied. It works as soon as the upload finishes.' }) }}>{copied ? 'Link copied' : 'Copy link'}</Btn>
                    <Btn disabled>Open recording</Btn>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
