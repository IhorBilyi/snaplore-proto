import { agentPending } from './agentrec'
import { AnimatePresence, motion } from 'motion/react'
import {
  Archive, ArchiveRestore, ArrowDownUp, ChevronDown, Clock, CopyPlus, Download, Eye, FileText, Folder, FolderInput, FolderPlus,
  Globe, Hourglass, LayoutGrid, Link2, List, ListFilter, Lock, MessageSquare, MoreHorizontal, Pencil, Play, Scissors, Search, Share, Trash2, Upload, Users, Video, X, RotateCcw,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { favourites, me, people, watchLater, type Item } from './data'
import { outdatedMenu } from './outdated'
import { Avatar, Badge, Btn, Checkbox, Dialog, Ic, KIND_BG, KIND_TINT, KindIc, Menu, cx, fmt, kindKey, useToast, type MenuItem } from './ui'
import { get, go, set, updateItem, useStore, type LibView } from './store'
import { SharePopover } from './Share'
import { SpaceActions } from './pages'
import { descendantIds, isTopLevel } from './tree'
import { folderContents, folderCount, folderItems, folderRoute, spaceContents, spaceOf } from './spaceContent'
import { VIS_LABEL, canManage, fmtDate, folderById, visOf, type Space } from './spacesData'
import { VIS_ICON, unarchiveSpace } from './spaces'
import { SpaceSettingsDialog, spaceAvatar, useSpaceMenu } from './nav'
import { duplicateItem, openRename, trashFolder } from './menuActions'
import { archivedIn, archivedLine, openArchive, unarchiveItem } from './archive'
import { daysLeft, daysToDelete, deleteText, expiryText, isExpiring, keepItem } from './retention'
import { EmptyState, Starter, starterCards } from './empty'
import { createDocument } from './docs'
import { gateRecording, planAtLeast, record, useTeam } from './plans'
import { FolderSourceBadge } from './sources'

/* ============ App shell: Nav rail + folders panel (S21) ============ */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex bg-white">
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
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
    toast({ text: `Folder “${title}” created`, icon: Folder }); setName(''); onClose()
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

/* M14: a private space you're not in shows a request-access page instead of its contents */
export function Library() {
  const route = useStore((s) => s.route) as { name: 'library'; space?: string }
  const sp = useStore((s) => s.spaces.find((x) => x.id === route.space))
  if (sp && sp.access === 'private' && !sp.role) return <NoAccess sp={sp} />
  return <LibraryView />
}

function NoAccess({ sp }: { sp: Space }) {
  const [note, setNote] = useState('')
  const toast = useToast()
  const admin = people[sp.createdBy ?? 'oleh'] ?? people.oleh
  const ask = () => { set((s) => ({ spaces: s.spaces.map((x) => (x.id === sp.id ? { ...x, requested: true } : x)) })); toast({ text: `Request sent to ${admin.name}` }) }
  return (
    <AppShell>
      <div className="flex-1 flex items-center justify-center px-6">
        <div className="w-[320px] flex flex-col items-center text-center">
          <span className="size-10 rounded-[10px] bg-muted flex items-center justify-center"><Ic icon={Lock} /></span>
          <div className="mt-4 text-[18px] font-semibold">{sp.name} is a private space</div>
          {sp.requested ? <>
            <div className="mt-1.5 text-[14px] text-secondary">Request sent. You’ll get a notification when {admin.name.split(' ')[0]} responds.</div>
            <Btn className="mt-6 w-full" onClick={() => go({ name: 'spaces' })}>Back to all spaces</Btn>
          </> : <>
            <div className="mt-1.5 text-[14px] text-secondary">Ask to join and {admin.name}, its admin, will get your request.</div>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)"
              className="mt-6 w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px]" />
            <Btn kind="primary" className="mt-2.5 w-full" onClick={ask}>Request access</Btn>
          </>}
        </div>
      </div>
    </AppShell>
  )
}

function LibraryView() {
  const route = useStore((s) => s.route) as { name: 'library'; folder?: string; view?: LibView; space?: string; sfolder?: string }
  const space = useStore((s) => s.spaces.find((x) => x.id === route.space) ?? s.archivedSpaces.find((x) => x.id === route.space))
  const arch = !!space?.archived
  const sfolder = folderById(route.sfolder)
  const items = useStore((s) => s.items)
  const sim = useStore((s) => s.sim)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<(typeof sorts)[number]>('Newest first')
  const [sortOpen, setSortOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [booting, setBooting] = useState(true)
  const [dropOn, setDropOn] = useState<string | null>(null)
  const [filter, setFilter] = useState<Record<string, string | undefined>>({})
  const retention = useStore((s) => s.retention)
  const showArchived = useStore((s) => s.showArchived)
  const [newFolder, setNewFolder] = useState(false)
  const toast = useToast()
  useEffect(() => { const t = setTimeout(() => setBooting(false), 650); return () => clearTimeout(t) }, [])
  useEffect(() => setSelected([]), [route.folder, route.view, route.space, route.sfolder, view])
  useEffect(() => { setSearch(''); setFilter({}) }, [route.folder, route.view, route.space, route.sfolder])
  useEffect(() => { if (get().libExpiring) { setFilter({ Expiring: 'on' }); set({ libExpiring: false }) } }, []) // eslint-disable-line

  const folder = route.folder ? items.find((i) => i.kind === 'folder' && i.slug === route.folder) : undefined
  const trash = route.view === 'trash'
  const shared = route.view === 'shared'

  let list = items.filter((i) => (trash ? i.trashed : !i.trashed && !i.archived))
  if (!trash) list = list.filter((i) => (route.folder ? i.folder === route.folder : !i.folder))
  // Library (Ihor Dec 9): just every video and article from all of your spaces, no folders, no spaces list
  const allVideos = !route.folder && !route.view && !route.space
  // F1b byline: space in Library, smart views and Trash; author inside a space and in Shared; nothing in Private
  const cardBy: 'space' | 'author' | 'none' = shared ? 'author' : route.space === 'me' ? 'none' : route.space ? 'author' : 'space'
  if (allVideos) list = items.filter((i) => !i.trashed && !i.archived && i.kind !== 'folder' && i.folder !== '_states')
  if (shared) list = items.filter((i) => !i.trashed && !i.archived && i.owner !== 'marta' && i.kind !== 'folder')
  // Smart views from the Library panel look across folders
  const smart = route.view === 'recent' || route.view === 'favourites' || route.view === 'later' ? route.view : undefined
  if (smart) list = items.filter((i) => !i.trashed && !i.archived && i.kind !== 'folder' && i.folder !== '_states' && (smart === 'recent' || (smart === 'favourites' ? favourites : watchLater).includes(i.id)))
  if (route.space) {
    // Same source as the sidebar tree: a space lists its folders and its own videos/articles; a folder lists what's inside it
    list = route.sfolder ? folderItems(route.sfolder) : spaceContents(route.space)
  }
  /* Nested documents (doc S6): a sub-document lives under its parent (sidebar tree, Sub-documents list), not in Library lists.
     Trash still shows it when it was trashed on its own. */
  if (!trash) list = list.filter((i) => isTopLevel(items, i))
  /* Archive (doc S7, Figma AR09/AR10): space pages have a Show archived switch; archived items join the list, dimmed, with Unarchive */
  const archived = route.space && !route.folder ? archivedIn(route.space, route.sfolder) : []
  if (showArchived && archived.length) list = [...list, ...archived]
  /* Nothing here at all (before any filter): the page drops its sort and filter rows and shows its own empty state */
  const bare = list.length === 0 && archived.length === 0
  if (filter.Type) list = list.filter((i) => i.kind === 'folder' || (filter.Type === 'Videos' ? i.kind === 'recording' && i.entity !== 'guide' : filter.Type === 'Guides' ? i.entity === 'guide' : i.kind === 'article'))
  /* Version B retention: Expiring = recordings that expire within two weeks, soonest first */
  if (filter.Expiring) list = list.filter((i) => isExpiring(i, retention)).sort((a, b) => (a.expiresIn ?? 0) - (b.expiresIn ?? 0))
  if (filter.Owner) list = list.filter((i) => i.kind === 'folder' || (filter.Owner === 'Me' ? i.owner === 'marta' : i.owner !== 'marta'))
  const q = search.trim().toLowerCase()
  if (q) list = list.filter((i) => i.title.toLowerCase().includes(q) || i.chapters.some((c) => c.title.toLowerCase().includes(q)))
  if (!filter.Expiring) list = [...list].sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1
    if (b.kind === 'folder' && a.kind !== 'folder') return 1
    if (!!a.archived !== !!b.archived) return a.archived ? 1 : -1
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
    toast({ text: <>Moved {ids.length > 1 ? `${ids.length} items` : `“${get().items.find((i) => i.id === ids[0])?.title}”`} to <b className="font-semibold">{f.title}</b></>, icon: FolderInput, action: { label: 'Undo', onClick: () => { prev.forEach(([id, fo]) => updateItem(id, { folder: fo })); updateItem(f.id, { count: f.count }) } } })
  }
  const trashItems = (ids: string[]) => {
    ids.forEach((id) => updateItem(id, { trashed: true })); setSelected([])
    toast({ text: ids.length > 1 ? `${ids.length} items moved to trash` : 'Moved to trash', icon: Trash2, action: { label: 'Undo', onClick: () => ids.forEach((id) => updateItem(id, { trashed: false })) } })
  }

  // Library (Ihor Dec 8): with one space it lays out every video; with more, it's the list of your spaces
  const title = trash ? 'Trash' : shared ? 'Shared with me' : smart ? { recent: 'Recent', favourites: 'Favourites', later: 'Watch later' }[smart] : sfolder ? sfolder.name /* Ihor Dec 15: the private space's page is "Private files" (sidebar "All private files") */
    : space ? (space.id === 'me' ? 'Private files' : space.name) : folder ? folder.title : 'Library'

  return (
    <AppShell>
      <div key={(route.folder ?? '') + (route.view ?? '') + (route.space ?? '') + (route.sfolder ?? '')} className="flex-1 overflow-y-auto thin-scroll" onClick={() => setSelected([])}>
        <div className="px-10 pt-7 pb-16 max-w-[1400px]">
          {(folder || sfolder) && (
            <div className="flex items-center gap-1 text-[13px] text-secondary mb-1.5">
              {sfolder && space
                ? <><button className="hover:text-ink" onClick={() => go({ name: 'library', space: space.id })}>{space.name}</button><span>/</span><button className="hover:text-ink" onClick={() => go({ name: 'space-folders', space: space.id })}>Folders</button></>
                : <button className="hover:text-ink" onClick={() => go({ name: 'library', space: 'me' })}>Private files</button>}
            </div>
          )}
          <div className="flex items-center gap-3 h-10">
            {space && !sfolder && <Avatar person={arch ? { initials: space.letter, color: 'grey' } : spaceAvatar(space)} size={32} />}
            <h1 className={cx('text-[28px] font-bold tracking-[-0.28px]', arch && 'text-secondary')}>{q ? <>Results for “{search}”</> : title}</h1>
            {arch && !q && <Badge tone="grey">Archived</Badge>}
            {space && !sfolder && !arch && <SpaceMore sp={space} />}
            {folder && <MoreBtn items={[{ label: 'Rename', icon: Pencil, onClick: () => openRename(folder.id) }, { label: 'Move to…', icon: FolderInput, onClick: () => set({ moveFor: [folder.id] }) }, { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => trashFolder(folder, toast) }]} />}
            <span className="flex-1" />
            {space && !sfolder && !arch && <SpaceActions sp={space} />}
            {space && arch && canManage(space) && <Btn icon={ArchiveRestore} onClick={() => unarchiveSpace(space.id, toast)}>Unarchive</Btn>}
            {folder && <Btn icon={FolderPlus} onClick={() => setNewFolder(true)}>New folder</Btn>}
            {!bare && !trash && (
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setSortOpen(!sortOpen)} className={cx('h-10 px-3.5 rounded-[12px] bg-muted flex items-center gap-2.5 text-[14px] font-semibold hover:bg-muted-hover', sortOpen && 'ring-1 ring-rec-bright bg-white')}>
                  <Ic icon={ArrowDownUp} size={16} />{sort}<Ic icon={ChevronDown} size={16} className="ml-4" />
                </button>
                <AnimatePresence>{sortOpen && <Menu className="right-0 top-12" width={200} onClose={() => setSortOpen(false)} items={sorts.map((s) => ({ label: s, checked: s === sort, onClick: () => setSort(s) }))} />}</AnimatePresence>
              </div>
            )}
{!bare && (
            <div className="h-10 p-1 rounded-[12px] bg-muted flex gap-1">
              {([['grid', LayoutGrid], ['list', List]] as const).map(([v, I]) => (
                <button key={v} onClick={(e) => { e.stopPropagation(); setView(v) }} aria-label={v === 'grid' ? 'Grid view' : 'List view'}
                  className={cx('w-9 rounded-[8px] flex items-center justify-center', view === v ? 'bg-white shadow-segment' : 'hover:bg-white/60')}><Ic icon={I} /></button>
              ))}
            </div>
            )}
          </div>

          {space && !sfolder && !q && <SpaceInfo sp={space} />}
          {space?.archived && !sfolder && (
            <div className="mt-5 h-10 px-3 rounded-[10px] bg-subtle border border-divider flex items-center gap-2 text-[13px] text-secondary">
              <Ic icon={Archive} />{people[space.archived.by]?.id === 'marta' ? 'You' : people[space.archived.by]?.name} archived this space on {fmtDate(space.archived.at).replace(/, \d{4}$/, '')}. It’s read-only: nobody can add, edit or comment. Videos and shared links still work.
            </div>
          )}

          {/* Filters or selection bar */}
          {!bare && !trash && (
            <div className="h-10 mt-6 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              {selected.length ? (
                <>
                  <Checkbox state={selected.length === selectable.length ? 'on' : 'mixed'} onClick={() => setSelected(selected.length === selectable.length ? [] : selectable.map((i) => i.id))} />
                  <span className="text-[14px] font-medium ml-1">{selected.length} selected</span>
                  {selected.length < selectable.length && <><span className="text-disabled">·</span><button className="text-[14px] text-link font-medium" onClick={() => setSelected(selectable.map((i) => i.id))}>Select all {selectable.length}</button></>}
                  <span className="flex-1" />
                  <Btn icon={FolderInput} onClick={() => { set({ moveFor: selected }); setSelected([]) }}>Move to…</Btn>
                  <Btn icon={Download} onClick={() => toast({ text: `Downloading ${selected.length} recordings…`, icon: Download })}>Download</Btn>
                  <Btn icon={Trash2} className="text-danger" onClick={() => trashItems(selected)}>Move to trash</Btn>
                  <button onClick={() => setSelected([])} className="size-9 rounded-[8px] hover:bg-muted flex items-center justify-center" aria-label="Clear selection"><Ic icon={X} /></button>
                </>
              ) : (
                <>
                  <FilterChip icon={Video} label="Type" options={['Videos', 'Guides', 'Documents']} value={filter.Type} onChange={(v) => setFilter({ ...filter, Type: v })} />
                  <FilterChip icon={Users} label="Owner" options={['Me', 'Others']} value={filter.Owner} onChange={(v) => setFilter({ ...filter, Owner: v })} />
                  <FilterChip icon={Clock} label="Updated" options={['Today', 'This week', 'This month']} value={filter.Updated} onChange={(v) => setFilter({ ...filter, Updated: v })} />
                  <FilterChip icon={Scissors} label="Length" options={['Under 1 min', '1–5 min', 'Over 5 min']} value={filter.Length} onChange={(v) => setFilter({ ...filter, Length: v })} />
                  <FilterChip icon={Globe} label="Sharing" options={['Anyone with the link', 'Only people at Acme', 'Only invited people']} value={filter.Sharing} onChange={(v) => setFilter({ ...filter, Sharing: v })} />
                  {retention !== 'forever' && (
                    <button onClick={() => setFilter({ ...filter, Expiring: filter.Expiring ? undefined : 'on' })} aria-pressed={!!filter.Expiring}
                      className={cx('h-8 px-2.5 rounded-[8px] flex items-center gap-1.5 text-[13px] font-medium transition-colors', filter.Expiring ? 'bg-accent-subtle text-accent' : 'bg-muted hover:bg-muted-hover')}>
                      <Ic icon={Hourglass} />Expiring
                    </button>
                  )}
                  {Object.values(filter).some(Boolean) && <button className="text-[13px] text-secondary hover:text-ink ml-1" onClick={() => setFilter({})}>Clear</button>}
                </>
              )}
            </div>
          )}

          <div className="mt-5">
            {loading ? <Skeleton view={view} /> :
              trash ? <TrashList list={list} /> :
                list.length === 0 ? (bare ? <Empty where={shared ? 'shared' : smart ?? (sfolder || folder ? 'folder' : space ? (space.id === 'me' ? 'private' : 'space') : 'library')} space={space} at={{ folder: route.folder, sfolder: route.sfolder }} />
                  : filter.Expiring && !q && Object.values(filter).filter(Boolean).length === 1 ? <NothingExpiring clear={() => setFilter({})} /> : <NoResults q={search} clear={() => { setSearch(''); setFilter({}) }} />) :
                  view === 'grid' ? (
                    <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
                      <AnimatePresence initial={false}>
                        {list.map((it) => (
                          <motion.div key={it.id} layout className="h-full" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14 } }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                            {it.kind === 'folder'
                              ? <FolderCard it={it} drop={dropOn === it.id} onDragOver={() => setDropOn(it.id)} onDragLeave={() => setDropOn(null)}
                                onDrop={(id) => { setDropOn(null); moveTo((selected.includes(id) ? selected : [id]).filter((x) => x !== it.id), it) }} onTrash={() => trashItems([it.id])}
                                selected={selected.includes(it.id)} selecting={selected.length > 0} onToggle={() => toggleSel(it.id)} />
                              : <ItemCard it={it} showSpace={cardBy === 'space'} by={cardBy} selected={selected.includes(it.id)} selecting={selected.length > 0} onToggle={() => toggleSel(it.id)} onTrash={() => trashItems([it.id])} onMove={() => set({ moveFor: [it.id] })} />}
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ) : <ListView list={list} selected={selected} toggle={toggleSel} setSelected={setSelected} onTrash={(id) => trashItems([id])} onMove={(id) => set({ moveFor: [id] })} />}
          </div>
        </div>
      </div>
      <NewFolderDialog open={newFolder} onClose={() => setNewFolder(false)} />
    </AppShell>
  )
}

export function FilterChip({ icon, label, options, value, onChange }: { icon: typeof Video; label: string; options: string[]; value?: string; onChange: (v?: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)}
        className={cx('h-8 pl-2.5 pr-2 rounded-[8px] flex items-center gap-1.5 text-[13px] font-medium transition-colors', value ? 'bg-accent-subtle text-accent' : 'bg-muted hover:bg-muted-hover', open && 'ring-1 ring-rec-bright')}>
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
/* Thumbnail kind chips removed (Ihor Dec 15): guides are marked by the teal glyph, and videos no longer show a chapters chip */

/* Space info line under the name (Figma L1, Ihor Dec 10): description · who can see it.
   Open spaces = everyone in Acme (no members shown); private = avatars + count, or "Only you" when nobody else is in it.
   Indented to the name (44 = 32 tile + 12 gap). No description yet = "Add a description" (opens Space settings). */
function SpaceInfo({ sp }: { sp: Space }) {
  const [open, setOpen] = useState(false)
  const v = visOf(sp)
  const only = sp.id === 'me' || (v === 'private' && sp.members <= 1)
  const crowd = Object.values(people).slice(0, Math.min(3, sp.members))
  const canEdit = canManage(sp) && !sp.archived
  const dot = <span aria-hidden>·</span>
  const click = () => !sp.archived && setOpen(true)
  return (
    <div className="pl-11 mt-1.5 flex items-center gap-2.5 text-[14px] text-secondary min-w-0" onClick={(e) => e.stopPropagation()}>
      {sp.desc
        ? <span className="truncate max-w-[560px]" title={sp.desc}>{sp.desc}</span>
        : canEdit && <button className="flex items-center gap-1.5 hover:text-ink" onClick={() => setOpen(true)}><Ic icon={Pencil} size={16} />Add a description</button>}
      {(sp.desc || canEdit) && dot}
      <button className="flex items-center gap-1.5 shrink-0 hover:text-ink" onClick={click}>
        <Ic icon={only ? Lock : VIS_ICON[v]} size={16} />{only ? 'Only you' : VIS_LABEL[v]}
      </button>
      {v === 'private' && !only && <>{dot}
        <button className="flex items-center gap-2 shrink-0 hover:text-ink" onClick={click}>
          <span className="flex -space-x-1.5">{crowd.map((p, i) => <Avatar key={i} person={p} size={20} className="ring-2 ring-white" tip={(p as { name?: string }).name} />)}</span>
          {sp.members} members
        </button></>}
      <SpaceSettingsDialog id={open ? sp.id : null} onClose={() => setOpen(false)} />
    </div>
  )
}

/* Space ··· next to its name: the same menu as the sidebar row (Space settings lives here, Ihor Dec 8) */
function SpaceMore({ sp }: { sp: Space }) {
  const [open, setOpen] = useState(false)
  const items = useSpaceMenu(sp.id, () => setOpen(true))
  return <><MoreBtn items={items} alignLeft /><SpaceSettingsDialog id={open ? sp.id : null} onClose={() => setOpen(false)} /></>
}

function MoreBtn({ items, className, bordered, alignLeft }: { items: MenuItem[]; className?: string; bordered?: boolean; alignLeft?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className?.includes('absolute') ? className : cx('relative', className)} onClick={(e) => e.stopPropagation()}>
      <button onClick={() => setOpen(!open)} aria-label="More actions" aria-expanded={open}
        className={cx('press size-8 rounded-[8px] flex items-center justify-center', bordered ? 'bg-white border border-line-strong hover:bg-subtle' : 'hover:bg-muted', open && 'bg-muted')}>
        <Ic icon={MoreHorizontal} />
      </button>
      <AnimatePresence>{open && <Menu className={cx(alignLeft ? 'left-0' : 'right-0', 'top-10')} width={240} onClose={() => setOpen(false)} items={items} />}</AnimatePresence>
    </div>
  )
}

function useItemMenu(it: Item, onTrash: () => void, onMove: () => void, openShare: () => void): MenuItem[] {
  const toast = useToast()
  const open = () => go({ name: 'watch', id: it.id })
  if (it.kind === 'folder') return [
    { label: 'Open', icon: Folder, onClick: () => go(folderRoute(it)) }, { label: 'Rename', icon: Pencil, onClick: () => openRename(it.id) }, { label: 'Share…', icon: Share, onClick: openShare },
    { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
  /* Archive (doc S7, Figma AR/Item menu Context=Archived): an archived item only opens, copies its link, comes back or goes to Trash */
  if (it.archived) return [
    { label: 'Open', icon: it.kind === 'article' ? FileText : Play, onClick: open }, { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
    { divider: true, label: '' },
    ...(it.archived.with ? [] : [{ label: 'Unarchive', icon: ArchiveRestore, onClick: () => unarchiveItem(it.id, toast) }]),
    { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
  if (it.kind === 'article') return [
    { label: 'Open', icon: FileText, onClick: open }, { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) }, { label: 'Share…', icon: Share, onClick: openShare },
    { divider: true, label: '' }, { label: 'Rename', icon: Pencil, onClick: () => openRename(it.id) }, { label: 'Move to…', icon: FolderInput, onClick: onMove }, { label: 'Duplicate', icon: CopyPlus, onClick: () => duplicateItem(it.id) },
    { divider: true, label: '' }, { label: 'Archive', icon: Archive, onClick: () => openArchive(it.id) }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
  return [
    { label: 'Open', icon: Play, onClick: open }, { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) }, { label: 'Share…', icon: Share, onClick: openShare },
    ...(it.entity === 'guide' ? [{ label: 'Open as article', icon: FileText, onClick: () => go({ name: 'watch', id: it.id, format: 'article' }) }] : []),
    /* Mark as out of date (doc G4, O1): the owner flags a guide or marks it up to date from the card too */
    ...(it.entity === 'guide' && it.owner === me.id ? outdatedMenu(it, toast) : []),
    { divider: true, label: '' }, { label: 'Rename', icon: Pencil, onClick: () => openRename(it.id) }, { label: 'Move to…', icon: FolderInput, onClick: onMove }, { label: 'Duplicate', icon: CopyPlus, onClick: () => duplicateItem(it.id) },
    { label: 'Download', icon: Download, onClick: () => toast({ text: 'Download started', icon: Download }) },
    ...(it.owner === 'marta' && daysLeft(it) !== undefined ? [{ label: 'Keep for the long term', icon: Clock, sub: expiryText(daysLeft(it)!), onClick: () => keepItem(it.id, toast) }] : []),
    { divider: true, label: '' }, { label: 'Archive', icon: Archive, onClick: () => openArchive(it.id) }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash },
  ]
}

export function ItemCard({ it, showSpace, by, selected, selecting, onToggle, onTrash, onMove }: { it: Item; showSpace?: boolean; by?: 'space' | 'author' | 'none'; selected: boolean; selecting: boolean; onToggle: () => void; onTrash: () => void; onMove: () => void }) {
  const [hover, setHover] = useState(false)
  const [share, setShare] = useState(false)
  const menu = useItemMenu(it, onTrash, onMove, () => setShare(true))
  const owner = people[it.owner]
  const expiring = useStore((s) => it.owner === 'marta' && isExpiring(it, s.retention))
  // S1 (Ihor Dec 9): in Library the byline names the space ("Product · 2 days ago"); inside a space it shows the owner
  // Free and Pro have no spaces: the byline shows the owner like inside a space
  const team = useTeam()
  const sp = useStore((s) => (showSpace && team ? s.spaces.find((x) => x.id === spaceOf(it)) : undefined))
  const mode = by ?? (showSpace ? 'space' : 'author')
  // Free and Pro have no spaces: a 'space' byline falls back to the author
  const subject = mode === 'none' ? undefined : mode === 'space' && sp ? sp.name : owner?.name
  return (
    <div draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', it.id); e.dataTransfer.effectAllowed = 'move' }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onClick={(e) => { e.stopPropagation(); selecting ? onToggle() : go({ name: 'watch', id: it.id }) }}
      className={cx('relative h-full rounded-[16px] cursor-pointer transition-colors', hover && !selected ? KIND_BG[kindKey(it)] : 'bg-white', selected && 'ring-2 ring-accent')}>
      {/* F1b (Ihor Dec 16, Figma 1515:8515): preview first, then title, then the footer led by the kind icon on a tinted tile.
          Ihor Dec 18: the preview runs edge to edge (no inset), rounded only at the top with the card; square bottom corners */}
      <div className="relative h-[146px] rounded-t-[16px] overflow-hidden bg-muted">
        <div className={cx('absolute inset-0', it.archived && 'grayscale')}>{it.kind === 'article' ? <ArticleThumb it={it} hover={hover} /> : <img src={it.img} className="absolute inset-0 size-full object-cover object-top" draggable={false} />}</div>
        {selected && <div className="absolute inset-0 bg-[#cf432d1a]" />}
        {it.kind !== 'article' && (
          <div className="absolute right-2 bottom-2 flex gap-1">
            <Chip>{fmt(it.duration)}</Chip>
          </div>
        )}
        {(it.fresh || expiring || it.stale || agentPending(it) || it.archived || (it.kind === 'article' && it.state && it.state !== 'published' && it.state !== 'approved')) && (
          <span className="absolute left-2 bottom-2 flex gap-1">
            {/* Archive (doc S7, DS Document card State=Archived 1586:5965) */}
            {it.archived && <Badge preview tone="grey">Archived</Badge>}
            {it.fresh && <Badge preview tone="green">New</Badge>}
            {/* Mark as out of date (doc G4, O1) */}
            {it.stale && <Badge preview tone="red">Out of date</Badge>}
            {/* Recorded by an AI agent, waiting for approval (doc G5) */}
            {agentPending(it) && <Badge preview tone="violet">Needs approval</Badge>}
            {/* Version B: Waiting for review on documents not out yet */}
            {it.state === 'waiting' && <Badge preview tone="amber">Waiting for review</Badge>}
            {/* Version B retention: the owner sees it within two weeks of expiring */}
            {expiring && <Badge preview tone="red">{expiryText(daysLeft(it)!)}</Badge>}
          </span>
        )}
        {(hover || selected || selecting) && <div className="absolute left-2 top-2" onClick={(e) => { e.stopPropagation(); onToggle() }}><Checkbox state={selected ? 'on' : 'off'} /></div>}
        {hover && !selecting && <MoreBtn items={menu} bordered className="absolute right-2 top-2" />}
      </div>
      <div className="px-3 pt-2.5 pb-3 flex flex-col gap-1">
        <div data-tip={it.title} className={cx('text-[14px] font-semibold truncate', it.archived && 'text-secondary')}>{it.title}</div>
        {/* the kind tile takes the old space/owner tile's place; the words say who or where this grid needs:
            Library/Home/Trash = the space, inside a space and Shared = the author, Private = nothing (it's all yours) */}
        <div className="flex items-center gap-2 text-[13px] text-secondary">
          <span className={cx('size-5 shrink-0 rounded-[5px] flex items-center justify-center', KIND_TINT[kindKey(it)])}><KindIc it={it} size={14} tip /></span>
          <span className="flex-1 truncate">{it.archived ? archivedLine(it) : subject ? <><span className="text-ink">{subject}</span> · {it.date}</> : it.date}{subDocs(it) > 0 && <> · {subDocs(it)} sub-doc{subDocs(it) === 1 ? '' : 's'}</>}</span>
          <span data-tip={`${it.views} ${it.views === 1 ? 'view' : 'views'}`} className="flex items-center gap-1 text-[12px]"><Ic icon={Eye} size={15} />{compact(it.views)}</span>
          <span data-tip={`${it.commentCount} ${it.commentCount === 1 ? 'comment' : 'comments'}`} className="flex items-center gap-1 ml-1.5 text-[12px]"><Ic icon={MessageSquare} size={15} />{it.commentCount}</span>
        </div>
      </div>
      {/* stroke sits on top of the thumbnail so the image never covers it */}
      {!selected && <div className="absolute inset-0 rounded-[16px] border border-[#19181828] pointer-events-none" />}
      <AnimatePresence>{share && <SharePopover item={it} onClose={() => setShare(false)} className="right-0 top-12" />}</AnimatePresence>
    </div>
  )
}
/* Nested documents (doc S6): how many sub-documents sit under it, all levels */
const subDocs = (it: Item) => (it.kind === 'article' ? descendantIds(get().items, it.id).length : 0)
const compact = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n))

/* A1 "Mini page" (Ihor Dec 9, Figma Article card · preview): the thumbnail is a real miniature of the article —
   space, title, byline, lead, first section and its screenshot — cropped at the bottom. The page lifts on hover. */
const BILLING_FIRST = { h: 'How plans are billed', p: 'Every plan is billed per seat, monthly or yearly. Changes are prorated to the day.' }
function ArticleThumb({ it, hover }: { it: Item; hover?: boolean }) {
  /* A new document has no sections yet: the preview is the title and empty lines */
  const first = it.sections ? it.sections[0] : BILLING_FIRST
  const img = it.sections?.find((x) => x.img)?.img
  return (
    <div className={cx('absolute inset-0 transition-colors duration-200', hover ? 'bg-muted-hover' : 'bg-muted')}>
      <div className={cx('absolute left-8 right-8 top-4 -bottom-2 overflow-hidden bg-white rounded-t-[6px] border border-[#19181814] border-b-0 px-3.5 pt-3.5 pb-3 transition-[transform,box-shadow] duration-200 ease-out',
        hover ? '-translate-y-1 shadow-[0_4px_12px_rgba(25,24,24,0.10)]' : 'shadow-[0_1px_3px_rgba(25,24,24,0.06)]')}>
        {/* no space row inside the preview: the page starts at the heading (Ihor Dec 10) */}
        <div className="text-[11px] leading-[13px] font-semibold line-clamp-2">{it.title}</div>
        <div className="mt-1 text-[5.5px] leading-[7px] text-secondary">{people[it.owner]?.name} · {it.date} · {it.readTime ?? 3} min read</div>
        {it.intro && <div className="mt-1.5 text-[6.5px] leading-[9px] text-secondary line-clamp-2">{it.intro}</div>}
        {first && <div className="mt-2 text-[8px] leading-[10px] font-semibold line-clamp-1">{first.h}</div>}
        {first && <div className="mt-1 text-[6px] leading-[8.5px] line-clamp-2">{first.p}</div>}
        {img && <img src={img} className="mt-1.5 w-full aspect-[1.9] object-cover object-top rounded-[3px] border border-[#19181814]" draggable={false} />}
        {/* the page bleeds off the bottom of the thumbnail (Ihor Dec 11: no grey gap): placeholder lines keep going and get cropped */}
        <div className="mt-1.5 flex flex-col gap-1">{['', 'w-4/5', 'w-3/5', '', 'w-11/12', 'w-2/3', '', 'w-4/5', 'w-1/2'].map((w, i) => <span key={i} className={cx('h-[3px] shrink-0 rounded-full bg-muted', w)} />)}</div>
      </div>
    </div>
  )
}

function FolderCard({ it, drop, onDragOver, onDragLeave, onDrop, onTrash, selected, selecting, onToggle }: { it: Item; drop: boolean; onDragOver: () => void; onDragLeave: () => void; onDrop: (id: string) => void; onTrash: () => void; selected: boolean; selecting: boolean; onToggle: () => void }) {
  // the number and the preview tiles come from what is really inside
  const inside = folderContents(it)
  const p = inside.map((i) => i.img).filter(Boolean).slice(0, 5)
  const n = inside.length
  const [hover, setHover] = useState(false)
  return (
    <div onClick={(e) => { e.stopPropagation(); selecting ? onToggle() : go(folderRoute(it)) }}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onDragOver={(e) => { e.preventDefault(); onDragOver() }} onDragLeave={onDragLeave} onDrop={(e) => { e.preventDefault(); onDrop(e.dataTransfer.getData('text/plain')) }}
      className={cx('relative h-full flex flex-col rounded-[16px] border p-2 cursor-pointer transition-all bg-white hover:shadow-menu', 'pb-3', hover && !drop && !selected && 'border-b-transparent', drop ? 'border-accent ring-2 ring-accent bg-accent-subtle scale-[1.02]' : selected ? 'border-accent ring-2 ring-accent' : 'border-[#19181828]')}>
      {/* 2px bottom stroke drawn as an overlay so hover never changes the box size */}
      {hover && !drop && !selected && <div className="absolute -inset-px rounded-[16px] border-b-2 border-[#19181828] pointer-events-none" />}
      {(hover || selected || selecting) && <div className="absolute left-4 top-4 z-10" onClick={(e) => { e.stopPropagation(); onToggle() }}><Checkbox state={selected ? 'on' : 'off'} /></div>}
      <FolderSourceBadge folderId={it.id} hidden={hover || selected || selecting} />
      <div className="flex-1 min-h-[146px] rounded-[10px] overflow-hidden">
        {n > 0 && !p.length ? (
          /* Only documents inside (e.g. a synced source folder): tiny pages instead of screenshots */
          <div className={cx('grid gap-1 h-full', n > 1 && 'grid-cols-2', n > 2 && 'grid-rows-2')}>{inside.slice(0, 4).map((d) => <DocTile key={d.id} it={d} />)}</div>
        ) : n === 0 || !p.length ? (
          <div className="h-full rounded-[8px] border-[1.5px] border-dashed border-line-strong flex items-center justify-center text-[12px] text-secondary">Drop recordings here</div>
        ) : p.length >= 5 ? (
          <div className="grid grid-cols-3 grid-rows-2 gap-1 h-full">
            {p.slice(0, 5).map((src, i) => <Tile key={i} src={src} />)}
            <div className="rounded-[4px] bg-white border border-line flex flex-col items-center justify-center shadow-[2px_2px_0_#eae9e9,4px_4px_0_#f1f0f0]">
              <span className="text-[15px] font-semibold">{Math.max(1, n - 5)}</span><span className="text-[11px] text-secondary">more</span>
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
      {/* F1b (Ihor Dec 16): title under the preview, then a grey folder tile + item count, like the item cards' footer */}
      <div className="flex flex-col gap-1 mt-2.5 px-1">
        <div data-tip={it.title} className="text-[14px] font-semibold truncate">{it.title}</div>
        <div className="flex items-center gap-2 text-[13px] text-secondary">
          <span className="size-5 shrink-0 rounded-[5px] flex items-center justify-center bg-muted"><Ic icon={Folder} size={14} className="text-secondary" /></span>
          <span className="truncate">{n} {n === 1 ? 'item' : 'items'}</span>
        </div>
      </div>
      {(hover || selected) && !selecting && <MoreBtn bordered className="absolute right-4 top-4 z-10" items={[{ label: 'Open', icon: Folder, onClick: () => go(folderRoute(it)) }, { label: 'Rename', icon: Pencil, onClick: () => openRename(it.id) }, { divider: true, label: '' }, { label: 'Move to trash', icon: Trash2, danger: true, onClick: onTrash }]} />}
    </div>
  )
}

const DocTile = ({ it }: { it: Item }) => (
  <div className="relative size-full rounded-[4px] bg-muted overflow-hidden border border-line">
    <div className="absolute left-2.5 right-2.5 top-2 -bottom-1 bg-white rounded-t-[3px] px-2 pt-1.5">
      <div className="text-[7.5px] leading-[9px] font-semibold line-clamp-2">{it.title}</div>
      <div className="mt-1 flex flex-col gap-[3px]">{['', 'w-4/5', 'w-3/5', '', 'w-2/3'].map((w, i) => <span key={i} className={cx('h-[2px] rounded-full bg-muted', w)} />)}</div>
    </div>
  </div>
)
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
  const toast = useToast()
  const menu = useItemMenu(it, onTrash, onMove, () => setShare(true))
  const owner = people[it.owner]
  const folder = it.kind === 'folder'
  const rowExpiring = useStore((s) => it.owner === 'marta' && isExpiring(it, s.retention))
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onClick={() => (folder ? go(folderRoute(it)) : go({ name: 'watch', id: it.id }))}
      className={cx('relative h-12 -mx-3 px-3 rounded-[10px] flex items-center text-[14px] cursor-pointer', selected ? 'bg-accent-subtle' : hover && (folder ? 'bg-subtle' : KIND_BG[kindKey(it)]))}>
      <span className="w-8" onClick={(e) => { e.stopPropagation(); toggle() }}><Checkbox state={selected ? 'on' : 'off'} /></span>
      <span className="w-[440px] flex items-center gap-3 min-w-0 pr-4">
        <span className="size-5 shrink-0 flex items-center justify-center">
          {folder ? <Ic icon={Folder} size={16} className="text-secondary" /> : it.archived ? <Ic icon={Archive} size={16} className="text-secondary" /> : <KindIc it={it} tip />}
        </span>
        <span data-tip={it.title} className={cx('truncate', it.archived && 'text-secondary')}>{it.title}</span>
        {it.archived && <span className="shrink-0"><Badge tone="grey">Archived</Badge></span>}
        {rowExpiring && <Badge tone="red">{expiryText(daysLeft(it)!)}</Badge>}
        {it.stale && <span className="shrink-0"><Badge tone="red">Out of date</Badge></span>}
        {agentPending(it) && <span className="shrink-0"><Badge tone="violet">Needs approval</Badge></span>}
        {it.state === 'waiting' && <span className="shrink-0"><Badge tone="amber">Waiting for review</Badge></span>}
        {folder && <span className="text-[13px] text-secondary shrink-0">{folderCount(it)} {folderCount(it) === 1 ? 'item' : 'items'}</span>}
      </span>
      <span className="w-[76px] font-mono text-[13px] text-secondary tnum">{folder ? '' : it.kind === 'article' ? `${it.readTime} min` : fmt(it.duration)}</span>
      <span className="w-[84px] text-[13px] text-secondary flex items-center gap-1">{!folder && <><Ic icon={Eye} size={15} />{compact(it.views)}</>}</span>
      <span className="w-[100px] text-[13px] text-secondary flex items-center gap-1">{!folder && <><Ic icon={MessageSquare} size={15} />{it.commentCount}</>}</span>
      <span className="w-[180px] flex items-center gap-2 text-[13px] text-secondary"><Avatar person={owner} size={20} />{owner.name}</span>
      <span className="flex-1 text-[13px] text-secondary truncate">{it.archived ? archivedLine(it) : it.date}</span>
      {/* Archive (doc S7, Figma AR09): an archived row offers Unarchive on hover */}
      {hover && it.archived && !it.archived.with && <Btn size="sm" icon={ArchiveRestore} className="mr-2 shrink-0" onClick={(e) => { e.stopPropagation(); unarchiveItem(it.id, toast) }}>Unarchive</Btn>}
      {(hover || selected) && <MoreBtn items={menu} />}
      <AnimatePresence>{share && <SharePopover item={it} onClose={() => setShare(false)} className="right-0 top-12" />}</AnimatePresence>
    </div>
  )
}

/* Library as the list of your spaces: open one to see what's in it */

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

/* Each place says what belongs there and gives the way in. You can only add where you may edit.
   Ihor Dec 21 (Figma 1634:165150): where you can add, the page becomes the three ways to start (D9 starter cards);
   where you can't, it shows an example of what will be there (D8). Search and filters that find nothing get an icon tile. */
type Where = 'library' | 'private' | 'shared' | 'space' | 'folder' | 'recent' | 'favourites' | 'later'
function Empty({ where, space, at }: { where: Where; space?: Space; at?: { folder?: string; sfolder?: string } }) {
  const toast = useToast()
  const team = useTeam()
  const upload = () => toast({ text: 'Upload started · Desktop.mov', icon: Upload })
  const readOnly = !!space && space.id !== 'me' && (!!space.archived || space.access !== 'joined' || space.role === 'view')
  /* what you start here is saved where you are: this space and this folder, or Private from the Library */
  const cards = starterCards({ record: () => record(undefined, at), upload: () => gateRecording(upload), doc: () => createDocument(space?.id ?? 'me', at) })
  if (where === 'shared') return (
    <EmptyState example="shared" title="Nothing shared with you yet" text="Videos, guides and documents your teammates share with you show up here.">
      <Btn onClick={() => go({ name: 'spaces' })}>Browse spaces</Btn>
    </EmptyState>
  )
  if (where === 'favourites' || where === 'later' || where === 'recent') return (
    <EmptyState example="video" title={where === 'favourites' ? 'No favourites yet' : where === 'later' ? 'Nothing saved for later' : 'Nothing opened yet'}
      text={where === 'favourites' ? 'Add a video to favourites from its ··· menu to keep it close.' : where === 'later' ? 'Save a video to watch later from its ··· menu.' : 'Videos, guides and documents you open show up here.'}>
      <Btn onClick={() => go({ name: 'library' })}>Open Library</Btn>
    </EmptyState>
  )
  if (where === 'private') return (
    <Starter title="Start something private" text={team ? 'Only you can see what you make here, until you move it to a space or share a link.' : 'Only you can see what you make here, until you share a link.'} cards={cards} />
  )
  if (where === 'folder') return readOnly
    ? <EmptyState example="video" title="This folder is empty" text="Nobody has put anything in it yet." />
    : <Starter title="Start this folder" text="Record or write something here, or move videos, guides and documents in." cards={cards} />
  if (where === 'space' && space) return readOnly
    ? <EmptyState example="video" title={space.archived ? 'This space was archived empty' : 'Nothing in this space yet'} text={space.archived ? 'Unarchive it to start adding videos.' : 'When someone adds a video, guide or document, it shows up here.'} />
    : <Starter title={`Start ${space.name}`} text={`What you record or write here is saved straight to ${space.name}. You can also move things in from another space.`} cards={cards} />
  return (
    <Starter title="Start your library" text={team ? 'Every video, guide and document from all your spaces lives here.' : 'Every video, guide and document you make lives here.'} cards={cards} />
  )
}

function NothingExpiring({ clear }: { clear: () => void }) {
  return (
    <EmptyState example="expiring" title="Nothing is expiring" text="Recordings within two weeks of being deleted show up here, so you can keep the ones that matter.">
      <Btn onClick={clear}>Show everything</Btn>
    </EmptyState>
  )
}

function NoResults({ q, clear }: { q: string; clear: () => void }) {
  return q.trim() ? (
    <EmptyState icon={Search} title={<>Nothing found for “{q.trim()}”</>} text="Search looks at titles and chapter names. Try another word.">
      <Btn onClick={clear}>Clear search</Btn>
    </EmptyState>
  ) : (
    <EmptyState icon={ListFilter} title="Nothing matches these filters" text="Try removing one, or clear them to see everything here.">
      <Btn onClick={clear}>Clear filters</Btn>
    </EmptyState>
  )
}

function TrashList({ list }: { list: Item[] }) {
  const [confirm, setConfirm] = useState<Item | null>(null)
  const toast = useToast()
  /* Doc G11: Trash days come from Settings › Retention (Team+, admins change it there); Free/Pro = 30 */
  const days = useStore((s) => (planAtLeast(s.plan, 'team') ? s.trashDays : 30))
  const admin = useStore((s) => planAtLeast(s.plan, 'team') && !s.sim.viewer)
  if (!list.length) return (
    <EmptyState example="trash" meta={`Deleted forever in ${days} days`} title="Trash is empty" text={`Things you delete wait here for ${days} days, so you can bring them back. After that they are gone for good.`}>
      <Btn onClick={() => go({ name: 'library' })}>Back to Library</Btn>
    </EmptyState>
  )
  return (
    <div>
      <div className="text-[13px] text-secondary mb-3">Items are deleted forever after {days} days.{admin && <> <button className="text-accent hover:underline underline-offset-2" onClick={() => go({ name: 'settings', tab: 'retention' })}>Change</button></>}</div>
      {list.map((it) => (
        <div key={it.id} className="h-14 flex items-center gap-3 border-b border-line text-[14px]">
          <span className="w-14 h-8 rounded-[4px] bg-cover bg-top bg-muted border border-line" style={{ backgroundImage: it.img ? `url(${it.img})` : undefined }} />
          <span data-tip={it.title} className="flex-1 truncate">{it.title}</span>
          <span className="text-[13px] text-secondary w-44">{deleteText(daysToDelete(it, days))}</span>
          <Btn size="sm" icon={RotateCcw} onClick={() => { updateItem(it.id, { trashed: false }); toast({ text: `Restored “${it.title}”`, icon: RotateCcw, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: true }) } }) }}>Restore</Btn>
          <Btn size="sm" kind="ghost" className="text-danger" onClick={() => setConfirm(it)}>Delete forever</Btn>
        </div>
      ))}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <div className="text-[16px] font-semibold">Delete forever?</div>
        <div className="text-[13px] text-secondary mt-2">“{confirm?.title}” and its comments will be gone. This can’t be undone.</div>
        <div className="flex justify-end gap-2 mt-5"><Btn onClick={() => setConfirm(null)}>Cancel</Btn><Btn kind="danger" onClick={() => { const t = confirm!.title; set((s) => ({ items: s.items.filter((x) => x.id !== confirm!.id) })); setConfirm(null); toast({ text: `“${t}” deleted forever`, icon: Trash2 }) }}>Delete forever</Btn></div>
      </Dialog>
    </div>
  )
}
