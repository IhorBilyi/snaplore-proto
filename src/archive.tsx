/* Archive (doc S7, Ihor Dec 18). Figma "Document · Archive · full flow (Dec 18)" 1587:3678, screens AR01–AR23.
   Archive = keep but hide; Delete = Trash (the link dies). Rules:
   - Every kind can be archived: videos, guides, documents. Folders can't.
   - Archived items leave their space page, the sidebar tree, Library, Home, search and Ask Snaplore. Nothing is deleted:
     the link, comments and history stay, and the item opens read-only with a banner. Space pages have a Show archived switch.
   - Archiving a document with sub-documents archives them with it (archived.with = parent); they come back with it.
   - Archiving a guide turns its agent skill off (agents can't find or use it); unarchiving turns it back on.
   - The author can send readers to a newer item of the same kind (archived.newer): readers get "Open the newer one".
   - Unarchive (Ihor: same as a normal unarchive) puts it back in its space and folder, or at the top of the space when
     that folder is gone. No extra step. */
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Archive, ArchiveRestore, ArrowRight, Check, ChevronDown, X } from 'lucide-react'
import { people, type Item } from './data'
import { get, go, set, useStore } from './store'
import { spaceOf } from './spaceContent'
import { folderById } from './spacesData'
import { descendantIds, isTopLevel } from './tree'
import { Btn, Dialog, Ic, KindIc, Menu, cx, useToast } from './ui'

type Toast = ReturnType<typeof useToast>
const TODAY = 'Dec 18'

export const isArchived = (it?: Item) => !!it?.archived
/* Archived along with its parent: can't come back on its own */
export const archivedWithParent = (it: Item) => !!it.archived?.with
const noun = (it: Item) => (it.kind === 'article' ? 'document' : it.entity === 'guide' ? 'guide' : 'video')
const who = (id: string) => (id === 'marta' ? 'you' : people[id]?.name ?? 'someone')
const Who = (id: string) => (id === 'marta' ? 'You' : people[id]?.name ?? 'Someone')
export const spaceLabel = (it: Item) => { const id = spaceOf(it); return id === 'me' ? 'Private' : get().spaces.find((s) => s.id === id)?.name ?? 'its space' }
export const archivedLine = (it: Item) => (it.archived ? `Archived ${it.archived.at} by ${who(it.archived.by)}` : '')

/* ---------- Store work ---------- */
export function archiveItem(id: string, newer: string | undefined, toast: Toast) {
  const items = get().items
  const it = items.find((i) => i.id === id)
  if (!it || it.kind === 'folder') return
  const kids = it.kind === 'article' ? descendantIds(items, id) : []
  const stamp = { by: 'marta', at: TODAY }
  set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, archived: { ...stamp, newer } } : kids.includes(i.id) ? { ...i, archived: { ...stamp, with: id } } : i)) }))
  /* Off the page you were on when it was archived from there */
  const r = get().route
  if (r.name === 'watch' && (r.id === id || kids.includes(r.id))) go(it.parent && !kids.includes(it.parent) ? { name: 'watch', id: it.parent } : { name: 'library', space: spaceOf(it) })
  toast({ text: `Archived “${it.title}”. Turn on Show archived to find it.`, icon: Archive, action: { label: 'Undo', onClick: () => restore(id, kids) } })
}

/* The folder it was in is gone (trashed or deleted): it comes back at the top of the space */
const folderGone = (it: Item) => {
  const items = get().items
  if (it.sfolder) return !folderById(it.sfolder) || !!items.find((i) => i.id === it.sfolder && i.trashed)
  if (it.folder && it.folder !== '_states') return !items.some((i) => i.kind === 'folder' && i.slug === it.folder && !i.trashed)
  return false
}
function restore(id: string, kids?: string[]) {
  const ids = kids ?? get().items.filter((i) => i.archived?.with === id).map((i) => i.id)
  set((s) => ({ items: s.items.map((i) => {
    if (i.id === id) { const gone = folderGone(i); return { ...i, archived: undefined, ...(gone ? { sfolder: undefined, folder: undefined } : {}) } }
    return ids.includes(i.id) ? { ...i, archived: undefined } : i
  }) }))
}
export function unarchiveItem(id: string, toast: Toast) {
  const it = get().items.find((i) => i.id === id)
  if (!it?.archived) return
  const was = it.archived, kids = get().items.filter((i) => i.archived?.with === id).map((i) => i.id)
  const place = { sfolder: it.sfolder, folder: it.folder }
  restore(id, kids)
  toast({ text: `“${it.title}” is back in ${spaceLabel(it)}.`, icon: ArchiveRestore, action: { label: 'Undo', onClick: () => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...place, archived: was } : kids.includes(i.id) ? { ...i, archived: { by: was.by, at: was.at, with: id } } : i)) })) } })
}
export const openArchive = (id: string) => set({ archiveFor: id })

/* Archived items a space page lists when Show archived is on: top level, in that space (and that space folder) */
export function archivedIn(spaceId: string, sfolder?: string): Item[] {
  const all = get().items
  return all.filter((i) => i.archived && !i.archived.with && !i.trashed && i.kind !== 'folder' && i.folder !== '_states' && isTopLevel(all, i) && spaceOf(i) === spaceId && (sfolder ? i.sfolder === sfolder : !i.sfolder && !i.folder))
}

/* ---------- Archive dialog (Figma AR/Archive dialog 1587:4085: Plain / Picking newer / Newer picked / With sub-documents / Guide) ---------- */
function ArchiveHost() {
  const id = useStore((s) => s.archiveFor)
  const items = useStore((s) => s.items)
  const it = items.find((i) => i.id === id)
  const toast = useToast()
  const [newer, setNewer] = useState<string | undefined>()
  const [picking, setPicking] = useState(false)
  useEffect(() => { setNewer(undefined); setPicking(false) }, [id])
  const close = () => set({ archiveFor: null })
  const kids = useMemo(() => (it && it.kind === 'article' ? descendantIds(items, it.id).map((k) => items.find((i) => i.id === k)!).filter(Boolean) : []), [it, items])
  /* Same kind, not archived or trashed; same space first */
  const options = useMemo(() => {
    if (!it) return []
    const k = noun(it), sp = spaceOf(it)
    return items.filter((i) => i.id !== it.id && !kids.some((x) => x.id === i.id) && i.kind !== 'folder' && !i.trashed && !i.archived && i.folder !== '_states' && noun(i) === k)
      .sort((a, b) => Number(spaceOf(b) === sp) - Number(spaceOf(a) === sp)).slice(0, 8)
  }, [it, items, kids])
  if (!it) return <Dialog open={false} onClose={close}>{null}</Dialog>
  const n = noun(it)
  const picked = items.find((i) => i.id === newer)
  const go_ = () => { archiveItem(it.id, newer, toast); close() }
  return (
    <Dialog open={!!id} onClose={close} width={480}>
      <div className="text-[18px] font-semibold leading-6">{kids.length ? <>Archive “{it.title}” and {kids.length} sub-document{kids.length === 1 ? '' : 's'}?</> : <>Archive “{it.title}”?</>}</div>
      <p className="mt-2 text-[14px] leading-[21px] text-secondary">
        It leaves {spaceLabel(it)}, search and Ask Snaplore. Nothing is deleted: the link, comments and history stay, and anyone who can edit the space can unarchive it.
        {it.entity === 'guide' && it.kind !== 'article' && <> Its agent skill turns off too, so agents can’t use it. Unarchiving turns the skill back on.</>}
      </p>
      {kids.length > 0 && (
        <div className="mt-4 rounded-[10px] border border-line px-3 py-2 flex flex-col gap-1.5">
          {kids.slice(0, 4).map((k) => <div key={k.id} className="flex items-center gap-2 text-[13px]"><KindIc it={k} size={14} /><span className="truncate">{k.title}</span></div>)}
          {kids.length > 4 && <div className="text-[12px] text-secondary">and {kids.length - 4} more</div>}
          <div className="text-[12px] text-secondary">They’re archived with it and come back when you unarchive it.</div>
        </div>
      )}
      <div className="mt-5 text-[13px] font-medium">Send readers to a newer {n} <span className="text-secondary font-normal">(optional)</span></div>
      <div className="relative mt-1.5">
        <button onClick={() => setPicking(!picking)} className={cx('w-full h-10 px-3 rounded-[8px] border flex items-center gap-2 text-[14px] text-left', picking ? 'border-rec-bright' : 'border-line-strong hover:border-line-hover')}>
          {picked ? <><KindIc it={picked} size={16} /><span className="flex-1 truncate">{picked.title}</span>
            <span role="button" aria-label="Clear" onClick={(e) => { e.stopPropagation(); setNewer(undefined) }} className="text-secondary hover:text-ink"><Ic icon={X} size={16} /></span></>
            : <><span className="flex-1 text-secondary">Pick a {n}</span><Ic icon={ChevronDown} size={16} className="text-secondary" /></>}
        </button>
        <AnimatePresence>{picking && (
          <Menu className="left-0 right-0 top-11" width={432} onClose={() => setPicking(false)} items={options.length ? options.map((o) => ({ label: o.title, sub: spaceLabel(o), checked: o.id === newer, onClick: () => setNewer(o.id) })) : [{ label: `No other ${n}s to pick`, disabled: true }]} />
        )}</AnimatePresence>
      </div>
      <div className="mt-1.5 text-[12px] leading-4 text-secondary">{picked ? 'People who open the old link see a notice with a button to it.' : `Anyone who opens the old link sees that it’s archived. Archived ${n}s can’t be picked.`}</div>
      <div className="flex justify-end gap-2 mt-6">
        <Btn onClick={close}>Cancel</Btn>
        <Btn kind="primary" icon={Archive} onClick={go_}>{kids.length ? `Archive all ${kids.length + 1}` : 'Archive'}</Btn>
      </div>
    </Dialog>
  )
}
export function ArchiveHosts() { return <ArchiveHost /> }

/* ---------- Banner on an archived item's page (Figma AR/Archived banner: Author / Reader / Reader no newer / Sub-document) ---------- */
export function ArchivedBanner({ it, owner, className }: { it: Item; owner: boolean; className?: string }) {
  const toast = useToast()
  const a = it.archived
  const parent = useStore((s) => (a?.with ? s.items.find((i) => i.id === a.with) : undefined))
  const newer = useStore((s) => (a?.newer ? s.items.find((i) => i.id === a.newer && !i.trashed && !i.archived) : undefined))
  if (!a) return null
  const n = noun(it)
  let title: string, body: string, action: React.ReactNode = null
  if (parent) {
    title = `Archived with “${parent.title}” on ${a.at}`
    body = 'It comes back when its parent is unarchived. To use it on its own, move it out of the parent first.'
    action = <Btn size="sm" onClick={() => go({ name: 'watch', id: parent.id })}>Open the parent</Btn>
  } else if (owner) {
    title = `Archived ${a.at} by ${who(a.by)}`
    body = `Read-only and hidden from ${spaceLabel(it)}, search and Ask Snaplore. The link, comments and history stay.${it.entity === 'guide' && it.kind !== 'article' ? ' Its agent skill is off.' : ''} Unarchive to edit it again.`
    action = <>{newer && <Btn size="sm" onClick={() => go({ name: 'watch', id: newer.id })}>Open the newer one</Btn>}<Btn size="sm" icon={ArchiveRestore} onClick={() => unarchiveItem(it.id, toast)}>Unarchive</Btn></>
  } else if (newer) {
    title = `This ${n} is archived`
    body = `${Who(a.by)} put it away on ${a.at}. There’s a newer one: “${newer.title}”.`
    action = <Btn size="sm" kind="primary" onClick={() => go({ name: 'watch', id: newer.id })}>Open the newer one<Ic icon={ArrowRight} size={16} /></Btn>
  } else {
    title = `This ${n} is archived`
    body = `It was put away on ${a.at} and may be out of date. Ask ${people[it.owner]?.name ?? 'its owner'} if you need the current version.`
  }
  return (
    <div className={cx('rounded-[12px] border border-line bg-subtle px-4 py-3 flex items-center gap-3', className)}>
      <span className="size-8 shrink-0 rounded-[8px] bg-muted flex items-center justify-center text-secondary"><Ic icon={Archive} size={16} /></span>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold">{title}</div>
        <div className="text-[13px] leading-[19px] text-secondary">{body}</div>
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  )
}

/* ---------- Space pages: Show archived switch (Figma AR09/AR10) ---------- */
export function ShowArchivedSwitch({ count }: { count: number }) {
  const on = useStore((s) => s.showArchived)
  return (
    <button onClick={() => set({ showArchived: !on })} aria-pressed={on}
      className={cx('h-8 px-2.5 rounded-[8px] flex items-center gap-1.5 text-[13px] font-medium transition-colors', on ? 'bg-accent-subtle text-accent' : 'bg-muted hover:bg-muted-hover')}>
      <Ic icon={on ? Check : Archive} />Show archived{count > 0 && <span className={cx('tnum', on ? 'text-accent' : 'text-secondary')}>{count}</span>}
    </button>
  )
}
