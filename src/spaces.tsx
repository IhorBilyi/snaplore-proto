/* Space management (Figma section 1344:38427, M01–M16, Ihor approved Dec 11):
   visibility options, role menu, archive / unarchive / delete with their confirmations. */
import { AnimatePresence } from 'motion/react'
import { Archive, ArchiveRestore, Building2, ChevronDown, Globe, Lock, LogOut, Trash2, type LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Btn, Dialog, Ic, Menu, cx, useToast } from './ui'
import { get, go, set, useStore } from './store'
import { NOW, ROLE_LABEL, type SpaceRole, type Visibility } from './spacesData'

export const VIS_ICON: Record<Visibility, LucideIcon> = { private: Lock, org: Building2, public: Globe }
const VIS_OPTS: [Visibility, string, string][] = [
  ['private', 'Private', 'Only people you add'],
  ['org', 'Everyone in Acme', 'Anyone in Acme can find and join it'],
  ['public', 'Public', 'Anyone with the link can watch, even outside Acme'],
]

/* M07/M08: three stacked radio rows, selected = coral outline + coral radio */
export function VisibilityOptions({ value, onChange }: { value: Visibility; onChange: (v: Visibility) => void }) {
  return (
    <div>
      <span className="block text-[13px] font-medium mb-1.5">Visibility</span>
      <div role="radiogroup" className="flex flex-col gap-2">
        {VIS_OPTS.map(([v, title, desc]) => {
          const on = v === value
          return (
            <button key={v} role="radio" aria-checked={on} onClick={() => onChange(v)}
              className={cx('flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] border text-left transition-colors', on ? 'border-rec-bright ring-1 ring-rec-bright' : 'border-line-strong hover:bg-subtle')}>
              <Ic icon={VIS_ICON[v]} />
              <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium">{title}</span><span className="block text-[12px] text-secondary">{desc}</span></span>
              <span className={cx('size-4 rounded-full border-[1.5px] flex items-center justify-center shrink-0', on ? 'border-rec-bright' : 'border-line-hover')}>{on && <span className="size-2 rounded-full bg-rec-bright" />}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* M09: role names only (Ihor Dec 11: no descriptions). onRemove adds "Remove from space". */
export function RoleSelect({ value, onChange, onRemove, bordered }: { value: Exclude<SpaceRole, 'owner'>; onChange: (r: Exclude<SpaceRole, 'owner'>) => void; onRemove?: () => void; bordered?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative shrink-0">
      <button onClick={() => setOpen(!open)}
        className={cx('flex items-center gap-1.5 text-[13px] font-medium rounded-[8px]', bordered ? 'h-10 px-3 border border-line-strong hover:bg-subtle' : 'h-8 px-2 text-secondary hover:bg-muted hover:text-ink', open && 'bg-muted text-ink')}>
        {ROLE_LABEL[value]}<Ic icon={ChevronDown} size={15} />
      </button>
      <AnimatePresence>{open && (
        <Menu className="right-0 top-10" width={200} onClose={() => setOpen(false)} items={[
          ...(['admin', 'edit', 'view'] as const).map((r) => ({ label: ROLE_LABEL[r], checked: r === value, onClick: () => onChange(r) })),
          ...(onRemove ? [{ divider: true, label: '' }, { label: 'Remove from space', icon: LogOut, danger: true, onClick: onRemove }] : []),
        ]} />
      )}</AnimatePresence>
    </div>
  )
}

/* ---------- Archive / unarchive / delete ---------- */
const onSpacePage = (id: string) => { const r = get().route; return (r.name === 'library' && r.space === id) || (r.name === 'space-folders' && r.space === id) }

export function archiveSpace(id: string, toast: ReturnType<typeof useToast>) {
  const s0 = get()
  const sp = s0.spaces.find((x) => x.id === id)
  if (!sp) return
  const prev = { spaces: s0.spaces, archivedSpaces: s0.archivedSpaces, pinnedSpaces: s0.pinnedSpaces, recentSpaces: s0.recentSpaces }
  set((s) => ({
    spaces: s.spaces.filter((x) => x.id !== id), archivedSpaces: [{ ...sp, archived: { by: 'marta', at: NOW } }, ...s.archivedSpaces],
    pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id),
  }))
  if (get().route.name === 'space-folders' && onSpacePage(id)) go({ name: 'library', space: id })
  toast({ text: `${sp.name} archived`, icon: Archive, action: { label: 'Undo', onClick: () => set(prev) } })
}

export function unarchiveSpace(id: string, toast: ReturnType<typeof useToast>) {
  const sp = get().archivedSpaces.find((x) => x.id === id)
  if (!sp) return
  const { archived: _a, ...back } = sp // eslint-disable-line @typescript-eslint/no-unused-vars
  set((s) => ({ archivedSpaces: s.archivedSpaces.filter((x) => x.id !== id), spaces: [back, ...s.spaces.filter((x) => x.id !== id)], recentSpaces: [id, ...s.recentSpaces.filter((x) => x !== id)].slice(0, 3) }))
  toast({ text: `${sp.name} is back in your sidebar`, icon: ArchiveRestore })
}

function deleteSpace(id: string, toast: ReturnType<typeof useToast>) {
  const s0 = get()
  const sp = s0.spaces.find((x) => x.id === id) ?? s0.archivedSpaces.find((x) => x.id === id)
  if (!sp) return
  set((s) => ({
    spaces: s.spaces.filter((x) => x.id !== id), archivedSpaces: s.archivedSpaces.filter((x) => x.id !== id),
    pinnedSpaces: s.pinnedSpaces.filter((x) => x !== id), recentSpaces: s.recentSpaces.filter((x) => x !== id),
    items: s.items.map((i) => (i.space === id ? { ...i, trashed: true } : i)),
  }))
  if (onSpacePage(id)) go({ name: 'spaces' })
  toast({ text: `${sp.name} deleted`, icon: Trash2 })
}

/* M10 archive confirm + M11 delete confirm (type the name). Rendered once in the app nav. */
export function SpaceConfirmHost() {
  const c = useStore((s) => s.spaceConfirm)
  const sp = useStore((s) => (c ? s.spaces.find((x) => x.id === c.id) ?? s.archivedSpaces.find((x) => x.id === c.id) : undefined))
  const [typed, setTyped] = useState('')
  const last = useRef(sp)
  if (sp) last.current = sp
  const shown = sp ?? last.current
  const toast = useToast()
  useLayoutEffect(() => setTyped(''), [c?.id, c?.kind])
  const close = () => set({ spaceConfirm: null })
  const ok = !!shown && typed.trim() === shown.name
  return createPortal(
    <Dialog open={!!c && !!sp} onClose={close} width={440}>
      {shown && c?.kind !== 'delete' && <>
        <div className="text-[18px] font-semibold">Archive {shown.name}?</div>
        <p className="mt-2 text-[14px] leading-[21px] text-secondary">It leaves everyone’s sidebar and becomes read-only. Videos, guides and shared links keep working. You can unarchive it from All spaces any time.</p>
        <div className="flex justify-end gap-2 mt-6"><Btn onClick={close}>Cancel</Btn><Btn kind="neutral" icon={Archive} onClick={() => { close(); archiveSpace(shown.id, toast) }}>Archive space</Btn></div>
      </>}
      {shown && c?.kind === 'delete' && <>
        <div className="text-[18px] font-semibold">Delete {shown.name}?</div>
        <p className="mt-2 text-[14px] leading-[21px] text-secondary">This deletes the space for everyone, with all its folders, videos, guides and documents. Shared links stop working. You can’t undo this.</p>
        <label className="block mt-4">
          <span className="block text-[13px] font-medium mb-1.5">Type <b className="font-semibold">{shown.name}</b> to confirm</span>
          <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ok && (close(), deleteSpace(shown.id, toast))} placeholder={shown.name}
            className="w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px]" />
        </label>
        <div className="flex justify-end gap-2 mt-6"><Btn onClick={close}>Cancel</Btn><Btn kind="danger" className="disabled:opacity-40 disabled:pointer-events-none" disabled={!ok} onClick={() => { close(); deleteSpace(shown.id, toast) }}>Delete space</Btn></div>
      </>}
    </Dialog>, document.getElementById('app-root') ?? document.body)
}
export const confirmSpace = (kind: 'archive' | 'delete', id: string) => set({ spaceConfirm: { kind, id } })
