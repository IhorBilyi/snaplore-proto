/* Version history panel + version view (Ihor Dec 18, Figma A1 1545:6434 / A2 1545:6536). Model in versions.ts. */
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronRight, Copy, Globe, History, RotateCcw, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { me, people, type DocBlock, type Item } from './data'
import { Avatar, Badge, Btn, Dialog, Ic, T, Toggle, cx, useKey } from './ui'
import { docState, hasChanges, isShared, pubAt, when } from './docs'
import { changeCount, currentTime, diffBlocks, flat, fullName, historyOf, previousOf, type DiffRow, type DocVersion } from './versions'
import { DocRead } from './Doc'

export const CURRENT = 'current'

/* ---------- The side panel ---------- */
export function VersionPanel({ it, sel, onSel, highlight, onHighlight, onClose, onRestore, onCopy }: {
  it: Item; sel: string; onSel: (id: string) => void; highlight: boolean; onHighlight: (v: boolean) => void
  onClose: () => void; onRestore: () => void; onCopy: () => void
}) {
  const list = historyOf(it)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  useKey((e) => { if (e.key === 'Escape' && !document.querySelector('[data-layer], [role="dialog"]')) onClose() })
  const changes = hasChanges(it)
  const shared = isShared(it)
  // Group by day, keeping order
  const groups: { day: string; rows: DocVersion[] }[] = []
  for (const x of list) { const g = groups[groups.length - 1]; if (g && g.day === x.day) g.rows.push(x); else groups.push({ day: x.day, rows: [x] }) }
  const todayRows = groups[0]?.day === 'Today' ? groups.shift()!.rows : []
  const cur = sel === CURRENT
  const picked = cur ? undefined : flat(list).find((x) => x.id === sel)
  const prev = picked ? previousOf(list, picked.id) : undefined
  const isLivePub = !!picked?.published && changes

  const footer = cur
    ? <>This is the version you’re editing{shared && changes ? '. Readers see the published version until you publish.' : '.'}</>
    : picked?.created ? <>The first version, created by {fullName(picked.by)}.</>
    : isLivePub ? <>Published {when(pubAt(it))} by {fullName(picked!.by)}. Readers see this version right now.</>
    : highlight && prev ? <>Changes by {fullName(picked!.by)} since the version before. Green is added, red is removed.</>
    : picked ? <>Version from {picked.at} by {fullName(picked.by)}.</> : null

  return (
    <motion.aside initial={{ x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 24, opacity: 0, transition: { duration: 0.12 } }} transition={T.ui}
      aria-label="Version history" className="w-[340px] shrink-0 border-l border-divider bg-white flex flex-col min-h-0">
      <div className="h-[51px] pl-5 pr-4 flex items-center gap-2 shrink-0">
        <Ic icon={History} />
        <h2 className="flex-1 text-[16px] font-semibold">Version history</h2>
        <button onClick={onClose} aria-label="Close version history" data-tip="Close" className="press size-8 -mr-1 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={X} /></button>
      </div>
      <label className="h-8 px-5 flex items-start justify-between gap-3 text-[13px] text-secondary shrink-0 cursor-pointer">
        Highlight changes
        <Toggle on={highlight} onChange={onHighlight} />
      </label>
      <div className="h-px bg-divider shrink-0" />

      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll p-2">
        <DayHead>Today</DayHead>
        <Row selected={cur} onClick={() => onSel(CURRENT)} person={it.restoredFrom ? me.id : it.owner}
          title="Current version"
          badge={docState(it) === 'waiting' ? <Badge tone="warning">Waiting for review</Badge> : shared ? (changes ? <UnpubBadge /> : <PubBadge />) : undefined}
          sub={<>{fullName(it.restoredFrom ? me.id : it.owner)} · {it.restoredFrom ? `Restored from ${it.restoredFrom}` : currentTime()}</>} />
        {todayRows.map((x) => <VersionRow key={x.id} x={x} list={list} sel={sel} onSel={onSel} owner={it.owner} />)}
        {groups.map((g) => (
          <div key={g.day}>
            <DayHead>{g.day}</DayHead>
            {g.rows.map((x) => (
              <div key={x.id}>
                <VersionRow x={x} list={list} sel={sel} onSel={onSel} owner={it.owner} />
                {!!x.autosaves?.length && (<>
                  <button onClick={() => setOpen((o) => ({ ...o, [x.id]: !o[x.id] }))} aria-expanded={!!open[x.id]}
                    className="h-7 pl-10 pr-2 rounded-[6px] flex items-center gap-1 text-[12px] text-secondary hover:text-ink">
                    <motion.span animate={{ rotate: open[x.id] ? 90 : 0 }} transition={T.ui} className="flex"><Ic icon={ChevronRight} size={12} /></motion.span>
                    {x.autosaves.length} autosaves by {fullName(x.autosaves[0].by)}
                  </button>
                  <AnimatePresence initial={false}>{open[x.id] && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={T.ui} className="overflow-hidden">
                      {x.autosaves.map((a) => (
                        <button key={a.id} onClick={() => onSel(a.id)}
                          className={cx('w-full h-9 pl-[54px] pr-3 rounded-[8px] flex items-center gap-2 text-left text-[13px]', sel === a.id ? 'bg-rec-subtle' : 'hover:bg-subtle')}>
                          <span className="flex-1 truncate">{a.at}</span>
                          {sel === a.id && <Ic icon={Check} size={14} className="text-rec-bright" />}
                        </button>
                      ))}
                    </motion.div>
                  )}</AnimatePresence>
                </>)}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="h-px bg-divider shrink-0" />
      <div className="px-4 pt-3.5 pb-4 shrink-0">
        <p className="text-[12px] leading-[18px] text-secondary">{footer}</p>
        {!cur && (
          <div className="mt-3 flex gap-2">
            <Btn icon={Copy} onClick={onCopy} className="!h-9 !px-3">Make a copy</Btn>
            <Btn kind="primary" icon={RotateCcw} onClick={onRestore} className="!h-9 !px-3 flex-1">Restore this version</Btn>
          </div>
        )}
      </div>
    </motion.aside>
  )
}

function DayHead({ children }: { children: ReactNode }) {
  return <div className="pt-3 pb-1.5 px-3 text-[11px] font-medium uppercase tracking-[0.2px] text-secondary">{children}</div>
}
const PubBadge = () => <span className="inline-flex items-center gap-1 h-[21px] px-1.5 rounded-[4px] bg-success-subtle text-success text-[12px] font-medium"><Ic icon={Globe} size={11} />Published</span>
const UnpubBadge = () => <span className="inline-flex items-center h-[21px] px-1.5 rounded-[4px] bg-rec-subtle text-rec text-[12px] font-medium">Unpublished</span>

function VersionRow({ x, list, sel, onSel, owner }: { x: DocVersion; list: DocVersion[]; sel: string; onSel: (id: string) => void; owner: string }) {
  const prev = previousOf(list, x.id)
  const n = prev ? changeCount(diffBlocks(prev.body, x.body)) : 0
  const sub = x.created ? 'Created' : x.restored ?? (x.by !== owner && n ? `${n} change${n === 1 ? '' : 's'}` : '')
  return (
    <Row selected={sel === x.id} onClick={() => onSel(x.id)} person={x.by} title={x.at}
      badge={x.published ? <PubBadge /> : undefined}
      sub={<>{fullName(x.by)}{sub && ` · ${sub}`}</>} />
  )
}

function Row({ selected, onClick, person, title, badge, sub }: { selected: boolean; onClick: () => void; person: string; title: string; badge?: ReactNode; sub: ReactNode }) {
  return (
    <button onClick={onClick} aria-current={selected || undefined}
      className={cx('w-full px-3 py-2 rounded-[8px] flex items-start gap-2.5 text-left transition-colors', selected ? 'bg-rec-subtle' : 'hover:bg-subtle')}>
      <Avatar person={people[person] ?? people.marta} size={20} className="mt-0.5" />
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-1.5 h-[21px]"><span className="text-[14px] font-semibold truncate">{title}</span>{badge}</span>
        <span className="block mt-0.5 text-[12px] leading-[18px] text-secondary truncate">{sub}</span>
      </span>
      {selected && <Ic icon={Check} size={14} className="mt-1 text-rec-bright" />}
    </button>
  )
}

/* ---------- The page while a saved version is picked: read-only, changes highlighted ---------- */
const BODY = 'text-[17px] leading-[28px] text-ink'
const ADD = 'rounded-[4px] bg-success-subtle text-success px-1'
const DEL = 'rounded-[4px] bg-danger-subtle text-danger line-through decoration-danger/70 px-1'

export function VersionView({ it, x, prev, highlight }: { it: Item; x: DocVersion; prev?: DocVersion; highlight: boolean }) {
  const author = people[it.owner]
  const edited = x.by !== it.owner ? ` · edited by ${fullName(x.by)}` : x.published ? ' · published' : x.created ? ' · created' : ''
  return (
    <>
      <h1 className="text-[36px] font-semibold tracking-[-0.54px] leading-[44px]">{x.title}</h1>
      <div className="mt-3 flex items-center gap-2.5">
        <Avatar person={author} size={32} />
        <div><div className="text-[14px] font-semibold">{author.name}</div><div className="text-[12px] text-secondary">Version from {x.at}{edited}</div></div>
      </div>
      <div className="mt-8">
        {highlight && prev ? <DiffRead rows={diffBlocks(prev.body, x.body)} /> : <DocRead blocks={x.body} />}
      </div>
    </>
  )
}

function DiffRead({ rows }: { rows: DiffRow[] }) {
  return (
    <div className={BODY}>
      {rows.map((r, i) => {
        if (r.op === 'same') return <DocRead key={i} blocks={[r.b]} />
        if (r.op === 'edit') {
          const Tag = r.kind === 'h' ? 'h2' : 'p'
          return (
            <Tag key={i} className={r.kind === 'h' ? 'mt-8 mb-1 text-[22px] leading-[30px] font-semibold' : 'my-2'}>
              {r.keep && <span className="block">{r.keep}</span>}
              {r.was && <span className={cx('block mt-0.5', DEL)}>{r.was}</span>}
              {r.now && <span className={cx('block mt-0.5', ADD)}>{r.now}</span>}
            </Tag>
          )
        }
        return <Marked key={i} b={r.b} add={r.op === 'add'} />
      })}
    </div>
  )
}

function Marked({ b, add }: { b: DocBlock; add: boolean }) {
  if (b.kind === 'h') return <h2 className={cx('mt-8 mb-1 text-[22px] leading-[30px] font-semibold', add ? ADD : DEL)}>{b.text}</h2>
  if (b.kind === 'p') return <p className={cx('my-2', add ? ADD : DEL)}>{b.text}</p>
  if (b.kind === 'li') return <ul className="my-2 pl-6 list-disc marker:text-n500"><li className={add ? ADD : DEL}>{b.text}</li></ul>
  return <div className={cx('rounded-[14px] p-1 -mx-1', add ? 'bg-success-subtle' : 'bg-danger-subtle opacity-70')}><DocRead blocks={[b]} /></div>
}

/* ---------- Restore confirm (A2) ---------- */
export function RestoreDialog({ it, x, open, onClose, onConfirm }: { it: Item; x?: DocVersion; open: boolean; onClose: () => void; onConfirm: () => void }) {
  const [shown, setShown] = useState(x)
  useEffect(() => { if (x) setShown(x) }, [x])
  const day = shown?.at.split(',')[0] ?? ''
  return (
    <Dialog open={open} onClose={onClose} width={440}>
      <h2 className="text-[18px] font-semibold">Restore the {day} version?</h2>
      <p className="mt-3 text-[14px] leading-[21px] text-secondary">The document goes back to how it looked on {shown?.at}. Your current version stays in history, so you can undo this any time.</p>
      {isShared(it) && (
        <div className="mt-4 rounded-[8px] bg-subtle px-3 py-2.5 flex gap-2 text-[13px] leading-5">
          <Ic icon={Globe} className="mt-0.5 text-secondary shrink-0" />This document is shared. The restore stays a draft until you click Publish.
        </div>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn kind="primary" icon={RotateCcw} onClick={onConfirm}>Restore version</Btn>
      </div>
    </Dialog>
  )
}

/* For Doc.tsx: the version picked in the panel, if it's not the current one */
export const pickedVersion = (it: Item, sel: string) => (sel === CURRENT ? undefined : flat(historyOf(it)).find((x) => x.id === sel))
