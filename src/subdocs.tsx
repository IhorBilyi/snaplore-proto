/* Nested documents on the document page and the Merge into… dialog (doc S6, Ihor Dec 18 picked "Keep nested documents").
   The sidebar tree (nav.tsx TreeItems) is where sub-documents are added, grouped, dragged and merged, as in the old app's
   sidebar menu; the document page shows its sub-documents under the text and offers the same actions in ···. */
import { ChevronRight, FilePlus2, Merge, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Item } from './data'
import { Btn, Dialog, Ic, KindIc, cx, useToast } from './ui'
import { go, set, useStore } from './store'
import { canAddSub, createSubDocument, isOut, mergeInto, mergeTargets } from './docs'
import { ancestorsIn, childrenIn, descendantIds } from './tree'

/* "Sub-documents" under the text: each child with how many sit under it; the owner can add one (two levels at most) */
export function SubDocList({ it, owner }: { it: Item; owner: boolean }) {
  const items = useStore((s) => s.items)
  const kids = childrenIn(items, it.id).filter((k) => owner || isOut(k))
  const canAdd = owner && canAddSub(it) && !it.archived
  if (!kids.length) return null
  return (
    <section aria-label="Sub-documents" className="mt-12 pt-6 border-t border-divider">
      <div className="flex items-center gap-2 mb-2">
        <h2 className="flex-1 text-[13px] font-semibold text-secondary">Sub-documents</h2>
        {canAdd && <Btn size="sm" kind="ghost" icon={FilePlus2} onClick={() => createSubDocument(it.id)}>Add sub-document</Btn>}
      </div>
      <div className="flex flex-col">
        {kids.map((k) => {
          const n = descendantIds(items, k.id).length
          return (
            <button key={k.id} onClick={() => go({ name: 'watch', id: k.id })}
              className="group -mx-2 h-11 px-2 rounded-[8px] flex items-center gap-3 text-left hover:bg-subtle">
              <KindIc it={k} size={18} className="shrink-0" />
              <span className="flex-1 min-w-0 truncate text-[15px] font-medium">{k.title}</span>
              {n > 0 && <span className="text-[13px] text-secondary">{n} sub-doc{n === 1 ? '' : 's'}</span>}
              <span className="text-[13px] text-secondary font-mono tnum">{k.readTime ?? 1} min</span>
              <Ic icon={ChevronRight} size={16} className="text-secondary" />
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* Merge into… : pick a document in the same space. Its text goes to the end of that one under its title (Heading 1),
   its sub-documents move under that one, and it goes to Trash. Undo in the toast. */
export function MergeDialog() {
  const id = useStore((s) => s.mergeFor)
  const items = useStore((s) => s.items)
  const it = items.find((i) => i.id === id)
  const toast = useToast()
  const [q, setQ] = useState('')
  const [pick, setPick] = useState<string | null>(null)
  useEffect(() => { setQ(''); setPick(null) }, [id])
  const close = () => set({ mergeFor: null })
  const all = it ? mergeTargets(it.id) : []
  const list = all.filter((t) => t.title.toLowerCase().includes(q.trim().toLowerCase()))
  const kids = it ? descendantIds(items, it.id).length : 0
  const target = items.find((i) => i.id === pick)
  const merge = () => {
    if (!it || !target) return
    const undo = mergeInto(it.id, target.id)
    close()
    go({ name: 'watch', id: target.id })
    if (undo) toast({ text: <>Merged into <b className="font-semibold">{target.title}</b></>, icon: Merge, action: { label: 'Undo', onClick: () => { undo(); go({ name: 'watch', id: it.id }) } } })
  }
  return createPortal(
    <Dialog open={!!it} onClose={close} width={480} bare>
      <div className="flex items-center gap-3 pl-6 pr-4 pt-5 pb-1">
        <span className="flex-1 min-w-0 truncate text-[18px] font-semibold">Merge “{it?.title}” into…</span>
        <button onClick={close} aria-label="Close" className="press size-8 rounded-[8px] border border-line-strong bg-canvas flex items-center justify-center hover:bg-subtle"><Ic icon={X} /></button>
      </div>
      <p className="px-6 pb-3 text-[14px] text-secondary leading-[21px]">
        Its text goes to the end of the document you pick, under its title.{kids > 0 && ` Its ${kids} sub-document${kids === 1 ? '' : 's'} move${kids === 1 ? 's' : ''} there too.`} Then it goes to Trash.
      </p>
      <div className="px-6 pb-2">
        <label className="h-10 rounded-[8px] border border-line-strong flex items-center gap-2 px-3 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright">
          <Ic icon={Search} className="text-secondary" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents in this space" className="flex-1 min-w-0 text-[14px] outline-none placeholder:text-secondary" />
        </label>
      </div>
      <div role="listbox" className="px-3 pt-1 pb-3 h-[300px] overflow-y-auto thin-scroll flex flex-col gap-0.5">
        {list.map((t) => {
          const path = ancestorsIn(items, t).map((a) => a.title).join(' / ')
          return (
            <button key={t.id} role="option" aria-selected={pick === t.id} onClick={() => setPick(t.id)}
              className={cx('shrink-0 min-h-10 py-1.5 px-3 rounded-[8px] flex items-center gap-2.5 text-left', pick === t.id ? 'bg-rec-subtle' : 'hover:bg-subtle')}>
              <KindIc it={t} size={16} className="shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-[14px] font-medium">{t.title}</span>
                {path && <span className="block truncate text-[12px] text-secondary">in {path}</span>}
              </span>
            </button>
          )
        })}
        {!list.length && <div className="px-3 py-6 text-center text-[14px] text-secondary">{all.length ? `No documents match “${q}”.` : 'No other documents in this space.'}</div>}
      </div>
      <div className="border-t border-divider flex items-center justify-end gap-2 pl-6 pr-4 py-3.5">
        <Btn onClick={close}>Cancel</Btn>
        <Btn kind="primary" disabled={!target} onClick={merge}>Merge</Btn>
      </div>
    </Dialog>, document.getElementById('app-root') ?? document.body)
}
