/* Mark as out of date (doc G4, Ihor picked O1 Dec 18, Figma 1569:4934 on page 1569:4929).
   The owner flags a guide from ··· with an optional note ("What changed?"). Everyone who opens it sees an coral banner
   above the title with that note; the guide still plays. The owner marks it up to date from the banner or ···, with Undo.
   Library cards and list rows get a coral "Out of date" badge. Item.stale = { note, by, at }. */
import { useEffect, useState } from 'react'
import { AlertTriangle, Check } from 'lucide-react'
import type { Item } from './data'
import { me, people } from './data'
import { set, updateItem, useStore } from './store'
import { Btn, Dialog, Ic, cx, useToast } from './ui'
import type { ToastOpts } from './ui'

export const openMarkOutdated = (id: string) => set({ staleFor: id })

export function markUpToDate(it: Item, toast: (t: ToastOpts) => void) {
  const before = it.stale
  updateItem(it.id, { stale: undefined })
  toast({ text: 'Marked up to date', icon: Check, action: { label: 'Undo', onClick: () => updateItem(it.id, { stale: before }) } })
}

/* Owner and editors get Mark up to date on the banner; readers see the same banner without it */
export function OutdatedBanner({ it, owner, className }: { it: Item; owner: boolean; className?: string }) {
  const toast = useToast()
  if (!it.stale) return null
  const who = it.stale.by === me.id && owner ? 'You' : (people[it.stale.by]?.name ?? 'Someone')
  return (
    <div role="status" className={cx('rounded-[10px] bg-rec-subtle flex items-center gap-3 pl-4', owner ? 'pr-2 py-2' : 'pr-4 py-2.5', className)}>
      <Ic icon={AlertTriangle} size={18} className="text-rec shrink-0" />
      <div className="flex-1 min-w-0 text-[14px] leading-[20px]">
        <span className="font-semibold text-rec">Out of date</span> · {who}, {it.stale.at}{it.stale.note ? <>: “{it.stale.note}”</> : null}
      </div>
      {owner && <Btn size="sm" icon={Check} onClick={() => markUpToDate(it, toast)}>Mark up to date</Btn>}
    </div>
  )
}

/* ··· entries for a guide: flag it, or (when flagged) mark it up to date and edit the note */
export const outdatedMenu = (it: Item, toast: (t: ToastOpts) => void) => it.stale
  ? [{ label: 'Mark up to date', icon: Check, onClick: () => markUpToDate(it, toast) }, { label: 'Edit out-of-date note…', icon: AlertTriangle, onClick: () => openMarkOutdated(it.id) }]
  : [{ label: 'Mark as out of date…', icon: AlertTriangle, onClick: () => openMarkOutdated(it.id) }]

export function MarkOutdatedHost() {
  const id = useStore((s) => s.staleFor)
  const it = useStore((s) => s.items.find((i) => i.id === id))
  const toast = useToast()
  const [note, setNote] = useState('')
  useEffect(() => { if (id) setNote(it?.stale?.note ?? '') }, [id]) // eslint-disable-line
  const close = () => set({ staleFor: null })
  const editing = !!it?.stale
  const save = () => {
    if (!it) return
    const before = it.stale
    updateItem(it.id, { stale: { note: note.trim() || undefined, by: editing ? it.stale!.by : me.id, at: editing ? it.stale!.at : 'today' } })
    if (!editing) toast({ text: 'Marked as out of date', icon: AlertTriangle, action: { label: 'Undo', onClick: () => updateItem(it.id, { stale: before }) } })
    close()
  }
  return (
    <Dialog open={!!it} onClose={close} width={440}>
      <div className="text-[16px] font-semibold">{editing ? 'Edit out-of-date note' : 'Mark as out of date?'}</div>
      <div className="text-[14px] text-secondary mt-1">Readers can still watch it. They’ll see this note above the title.</div>
      <textarea autoFocus value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What changed? (optional)"
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save(); if (e.key === 'Escape') close() }}
        className="mt-4 w-full rounded-[8px] border border-line-strong px-3 py-2 outline-none focus:border-rec-bright text-[14px] leading-[20px] resize-none" />
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={close}>Cancel</Btn><Btn kind="primary" onClick={save}>{editing ? 'Save note' : 'Mark as out of date'}</Btn></div>
    </Dialog>
  )
}
