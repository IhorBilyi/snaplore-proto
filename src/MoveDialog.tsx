/* Move to… (Figma A1, DS "Move dialog" 1227:3701, Ihor Dec 9).
   One dialog for every move: video page ··· → Move to…, the "Saved to" toast, library card menus and the selection bar.
   Tree of spaces → folders; the current location is muted; search keeps the hierarchy (matches in coral);
   New folder / New space are inline rows; the footer always names the destination. */
import { Check as CheckIcon, ChevronDown, ChevronRight, Folder, FolderInput, Plus, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { me, type Item } from './data'
import { Avatar, Btn, Dialog, Ic, cx, spaceTint, useToast } from './ui'
import { moveItems, set, useStore, type MoveDest } from './store'
import { useTeam } from './plans'
import { spaceOf } from './spaceContent'
import { addFolder, folderById, foldersOf, type Space } from './spacesData'

// Private shows your own avatar (Ihor Dec 15), not a glyph
const spaceAvatar = (sp: Space) => (sp.id === 'me' ? { initials: me.initials, color: me.color, photo: me.photo } : { initials: sp.letter, color: sp.color })
/* Current-location chip: 5% of the space colour on white (Figma color/space-tint/*, Ihor Dec 9: lighter) */
const tint = (color: string) => spaceTint(color)
type F = { id: string; name: string; kind: 'sfolder' | 'lib' }
const SHOW = 8

/* Folders of a space: sample spaces use their generated folders; Personal holds the library folders */
function folderList(spaceId: string, items: Item[]): F[] {
  if (spaceId === 'me') return [...items.filter((i) => i.kind === 'folder' && !i.trashed && !i.slug?.startsWith('sf:') && i.slug).map((i) => ({ id: i.slug, name: i.title, kind: 'lib' as const }))]
  return [...foldersOf(spaceId).map((f) => ({ id: f.id, name: f.name, kind: 'sfolder' as const }))]
}
const where = (it?: Item): { space: string; folder?: string } => ({ space: it ? spaceOf(it) : 'me', folder: it?.sfolder ?? (it?.space && it.space !== 'me' ? undefined : it?.folder) })

function Hl({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q) : -1
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<span className="text-rec font-semibold">{text.slice(i, i + q.length)}</span>{text.slice(i + q.length)}</>
}

/* Row = MV/Picker row 1218:34374 (r8, Label 13 medium): spaces 36px, folder rows 30px (Ihor Dec 9: folder list 6px tighter) */
function Row({ level, caret, onCaret, lead, label, meta, state, onClick, q, color }: {
  color?: string; level: 0 | 1; caret?: 'open' | 'closed'; onCaret?: () => void; lead: React.ReactNode; label: string; meta?: string
  state?: 'selected' | 'current' | 'create'; onClick?: () => void; q?: string
}) {
  const sel = state === 'selected', muted = state === 'current' || state === 'create'
  return (
    <div role="treeitem" aria-selected={sel} data-current={state === 'current' ? '' : undefined} onClick={state === 'current' ? undefined : onClick}
      style={{ ['--tint' as string]: tint(color ?? 'grey') }}
      className={cx('shrink-0 rounded-[8px] flex items-center gap-2 pr-2.5 text-[13px] font-medium select-none', level ? 'h-[30px] pl-8' : 'h-9 pl-2',
        sel ? 'bg-rec-subtle' : state === 'current' ? 'cursor-default' : 'cursor-pointer hover:bg-[var(--tint)]')}>
      <span className="size-4 shrink-0 flex items-center justify-center">
        {caret && <button aria-label={caret === 'open' ? 'Collapse' : 'Expand'} onClick={(e) => { e.stopPropagation(); onCaret?.() }} className="size-4 flex items-center justify-center text-secondary hover:text-ink">
          <Ic icon={caret === 'open' ? ChevronDown : ChevronRight} size={16} />
        </button>}
      </span>
      {lead}
      <span className={cx('flex-1 min-w-0 truncate', muted ? 'text-secondary' : 'text-ink')}>{q ? <Hl text={label} q={q} /> : label}</span>
      {meta && <span className="text-[12px] font-normal text-secondary shrink-0">{meta}</span>}
      {sel && <Ic icon={CheckIcon} size={16} className="text-rec shrink-0" />}
    </div>
  )
}

/* Inline name field (Kind=Input folder / Input space) */
function InputRow({ level, lead, value, onChange, onEnter, onCancel, placeholder }: { level: 0 | 1; lead: React.ReactNode; value: string; onChange: (v: string) => void; onEnter: () => void; onCancel: () => void; placeholder: string }) {
  return (
    <div className={cx('shrink-0 flex items-center gap-2 pr-2.5', level ? 'h-[30px] pl-8' : 'h-9 pl-2')}>
      <span className="size-4 shrink-0" />{lead}
      <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }}
        className="flex-1 min-w-0 h-7 rounded-[6px] border border-rec-bright px-2 text-[13px] font-medium outline-none placeholder:text-disabled placeholder:font-normal" />
    </div>
  )
}

export function MoveDialog() {
  const ids = useStore((s) => s.moveFor)
  const items = useStore((s) => s.items)
  const spaces = useStore((s) => s.spaces)
  const team = useTeam()
  const pinned = useStore((s) => s.pinnedSpaces)
  const recent = useStore((s) => s.recentSpaces)
  const toast = useToast()
  const first = items.find((i) => i.id === ids?.[0])
  const cur = where(first)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [all, setAll] = useState<Record<string, boolean>>({})
  const [dest, setDest] = useState<MoveDest | null>(null)
  const [newFolderIn, setNewFolderIn] = useState<string | null>(null)
  const [newSpace, setNewSpace] = useState(false)
  const [name, setName] = useState('')
  const [ver, bump] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ids) return
    setQ(''); setDest(null); setNewFolderIn(null); setNewSpace(false); setName(''); setAll({})
    setOpen({ [cur.space]: true })
    // start at the top, then bring the current location into view (the list keeps its old scroll otherwise)
    requestAnimationFrame(() => { listRef.current?.scrollTo(0, 0); listRef.current?.querySelector('[data-current]')?.scrollIntoView({ block: 'nearest' }) })
  }, [ids?.join()]) // eslint-disable-line react-hooks/exhaustive-deps

  // Your spaces: Personal first, pinned, recent, then the rest you've joined
  const list = useMemo(() => {
    const order = ['me', ...pinned, ...recent, ...spaces.filter((x) => x.access === 'joined').map((x) => x.id)]
    return order.filter((x, i) => order.indexOf(x) === i).map((x) => spaces.find((sp) => sp.id === x)).filter((x): x is Space => !!x).slice(0, 40)
  }, [spaces, pinned, recent])

  const s = q.trim().toLowerCase()
  const tree = useMemo(() => list.map((sp) => {
    const folders = folderList(sp.id, items)
    if (!s) return { sp, folders, total: folders.length }
    const hit = folders.filter((f) => f.name.toLowerCase().includes(s))
    return { sp, folders: hit.slice(0, 5), total: hit.length, spHit: sp.name.toLowerCase().includes(s) }
  }).filter((x) => !s || x.spHit || x.folders.length).slice(0, s ? 8 : 40), [list, items, s, ver]) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => set({ moveFor: null })
  const spName = (id: string) => spaces.find((x) => x.id === id)?.name ?? ''
  const folderName = (d: MoveDest) => d.folderName ?? (d.sfolder ? folderById(d.sfolder)?.name : d.folder ? items.find((i) => i.slug === d.folder)?.title : undefined)
  const label = (d: MoveDest) => [spName(d.space), folderName(d)].filter(Boolean).join(' / ')
  const isCur = (spaceId: string, fid?: string) => cur.space === spaceId && cur.folder === fid

  const doMove = (d: MoveDest) => {
    if (!ids) return
    const undo = moveItems(ids, d)
    close()
    const what = ids.length > 1 ? `${ids.length} items` : null
    toast({ text: <>Moved {what && <>{what} </>}to <b className="font-semibold">{label(d)}</b></>, icon: FolderInput, action: { label: 'Undo', onClick: undo } })
  }
  const createFolder = () => {
    const sp = newFolderIn, n = name.trim()
    if (!sp || !n) return
    if (sp === 'me') {
      const slug = 'new-' + Date.now()
      set((st) => ({ items: [{ ...items.find((i) => i.kind === 'folder')!, id: slug, slug, title: n, count: 0, previews: [], trashed: false, date: 'Today' }, ...st.items] }))
      doMove({ space: 'me', folder: slug, folderName: n })
    } else {
      const f = addFolder(sp, n)
      bump((x) => x + 1)
      doMove({ space: sp, sfolder: f.id, folderName: n })
    }
  }
  const createSpace = () => {
    const n = name.trim()
    if (!n) return
    const sp: Space = { id: 'n' + Date.now(), name: n, color: 'teal', letter: n[0].toUpperCase(), count: 0, desc: '', access: 'joined', members: 1, folderCount: 0 }
    set((st) => ({ spaces: [sp, ...st.spaces], pinnedSpaces: [...st.pinnedSpaces, sp.id] }))
    if (!ids) return
    const undo = moveItems(ids, { space: sp.id })
    close()
    toast({ text: <>Moved to <b className="font-semibold">{n}</b></>, icon: FolderInput, action: { label: 'Undo', onClick: undo } })
  }
  const creating = newFolderIn ? 'folder' : newSpace ? 'space' : null
  const primary = creating === 'folder' ? 'Create and move' : creating === 'space' ? 'Create space and move' : 'Move here'
  const ready = creating ? !!name.trim() : !!dest
  const footer = creating === 'folder' ? [spName(newFolderIn!), name.trim() || 'New folder'].join(' / ') : creating === 'space' ? (name.trim() || 'New space') : dest ? label(dest) : null
  const footSp = creating === 'space' ? { initials: (name.trim() || 'N')[0].toUpperCase(), color: 'teal' } : (() => { const sp = spaces.find((x) => x.id === (creating === 'folder' ? newFolderIn : dest?.space)); return sp ? spaceAvatar(sp) : null })()
  const title = ids && ids.length > 1 ? `Move ${ids.length} items` : first?.kind === 'folder' ? 'Move folder' : first?.kind === 'article' ? 'Move document' : first?.entity === 'guide' ? 'Move guide' : 'Move video'
  const curSp = spaces.find((x) => x.id === cur.space)
  const curLabel = [curSp?.name, cur.folder ? (folderById(cur.folder)?.name ?? items.find((i) => i.slug === cur.folder)?.title) : undefined].filter(Boolean).join(' / ')
  const pick = (d: MoveDest) => { setNewFolderIn(null); setNewSpace(false); setDest(d) }

  return createPortal(
    <Dialog open={!!ids} onClose={close} width={480} bare>
      <div className="flex items-center gap-3 pl-6 pr-4 pt-5 pb-2">
        <span className="flex-1 text-[18px] font-semibold">{title}</span>
        <button onClick={close} aria-label="Close" className="press size-8 rounded-[8px] border border-line-strong bg-canvas flex items-center justify-center hover:bg-subtle"><Ic icon={X} /></button>
      </div>
      {curSp && <div className="flex items-center gap-2 px-6 pb-3">
        <span className="text-[12px] text-secondary">Currently in</span>
        <span className="inline-flex items-center gap-1.5 h-7 pl-1 pr-2 rounded-[6px] text-[12px] font-medium max-w-[300px]" style={{ background: tint(curSp.color) }}><Avatar person={spaceAvatar(curSp)} size={20} /><span className="truncate">{curLabel}</span></span>
      </div>}
      <div className="px-6 pb-2">
        <label className="h-10 rounded-[8px] border border-line-strong flex items-center gap-2 px-3 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright">
          <Ic icon={Search} className="text-secondary" />
          <input value={q} onChange={(e) => { setQ(e.target.value); listRef.current?.scrollTo(0, 0) }} placeholder={team ? "Search spaces and folders" : "Search folders"} className="flex-1 min-w-0 text-[14px] outline-none placeholder:text-secondary" />
        </label>
      </div>
      <div ref={listRef} role="tree" className="px-3 pt-1 pb-3 max-h-[360px] min-h-[200px] overflow-y-auto thin-scroll flex flex-col gap-0.5">
        {tree.map(({ sp, folders, total }) => {
          const expanded = !!s || !!open[sp.id]
          const shown = s || all[sp.id] ? folders : folders.slice(0, SHOW)
          return (
            <div key={sp.id} className="flex flex-col gap-0.5">
              <Row color={sp.color} level={0} caret={expanded ? 'open' : 'closed'} onCaret={() => setOpen((o) => ({ ...o, [sp.id]: !expanded }))}
                lead={<Avatar person={spaceAvatar(sp)} size={20} />} label={sp.name} q={s}
                meta={isCur(sp.id) ? 'Current' : undefined}
                state={isCur(sp.id) ? 'current' : dest?.space === sp.id && !dest.sfolder && !dest.folder && !creating ? 'selected' : undefined}
                onClick={() => pick({ space: sp.id })} />
              {expanded && <>
                {shown.map((f) => {
                  const d: MoveDest = f.kind === 'lib' ? { space: sp.id, folder: f.id } : { space: sp.id, sfolder: f.id }
                  const sel = !creating && dest?.space === sp.id && (dest.sfolder ?? dest.folder) === f.id
                  return <Row key={f.id} level={1} lead={<Ic icon={Folder} size={16} className={sel ? 'text-ink' : 'text-secondary'} />} label={f.name} q={s}
                    meta={isCur(sp.id, f.id) ? 'Current' : undefined} state={isCur(sp.id, f.id) ? 'current' : sel ? 'selected' : undefined} onClick={() => pick(d)} />
                })}
                {!s && !all[sp.id] && folders.length > SHOW && <Row color={sp.color} level={1} lead={<span className="size-4" />} label={`Show all ${folders.length} folders`} state="create" onClick={() => setAll((a) => ({ ...a, [sp.id]: true }))} />}
                {s && total > folders.length && <Row color={sp.color} level={1} lead={<span className="size-4" />} label={`${total - folders.length} more in ${sp.name}`} state="create" onClick={() => { setQ(''); setOpen((o) => ({ ...o, [sp.id]: true })); setAll((a) => ({ ...a, [sp.id]: true })) }} />}
                {!s && (newFolderIn === sp.id
                  ? <InputRow level={1} lead={<Ic icon={Folder} size={16} className="text-secondary" />} value={name} onChange={setName} onEnter={createFolder} onCancel={() => setNewFolderIn(null)} placeholder="Folder name" />
                  : <Row color={sp.color} level={1} lead={<Ic icon={Plus} size={16} className="text-secondary" />} label="New folder" state="create" onClick={() => { setNewSpace(false); setName(''); setNewFolderIn(sp.id) }} />)}
              </>}
            </div>
          )
        })}
        {s && !tree.length && <div className="px-2 py-6 text-center text-[13px] text-secondary">{team ? "No space or folder called" : "No folder called"} “{q.trim()}”</div>}
        {!s && team && (newSpace
          ? <InputRow level={0} lead={<Avatar person={{ initials: (name.trim() || 'N')[0].toUpperCase(), color: 'teal' }} size={20} />} value={name} onChange={setName} onEnter={createSpace} onCancel={() => setNewSpace(false)} placeholder="Space name" />
          : <Row level={0} lead={<span className="size-5 rounded-[6px] border border-dashed border-line-hover flex items-center justify-center text-secondary"><Plus size={12} strokeWidth={1.75} absoluteStrokeWidth /></span>} label="New space" state="create" onClick={() => { setNewFolderIn(null); setName(''); setNewSpace(true) }} />)}
      </div>
      <div className="border-t border-divider flex items-center gap-2 pl-6 pr-4 py-3.5">
        <span className="flex-1 min-w-0 flex items-center gap-1.5 text-[13px] font-medium">
          {footer && footSp ? <><Avatar person={footSp} size={20} /><span className="truncate">{footer}</span></> : null}
        </span>
        <Btn onClick={close}>Cancel</Btn>
        <Btn kind="primary" disabled={!ready} onClick={() => (creating === 'folder' ? createFolder() : creating === 'space' ? createSpace() : dest && doMove(dest))}>{primary}</Btn>
      </div>
    </Dialog>, document.getElementById('app-root') ?? document.body)
}
