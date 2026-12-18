import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Check, ThumbsDown, ThumbsUp } from 'lucide-react'
import { people, type Item } from './data'
import { Btn, Ic, cx } from './ui'
import { set, useStore } from './store'

/* "Was this helpful?" (doc G9, Ihor Dec 18: only for readers).
   Readers of a guide (view-only teammates and shared-link visitors, signed in or not) rate it thumbs up / down.
   Thumbs down asks what was missing: reason chips + an optional note. The author never sees the prompt.
   Shown in three places: under the guide's title column, at the end of the Article, and on the player's completion screen. */

const REASONS = ['A step is missing', 'Steps were unclear', 'It’s out of date', 'Didn’t solve my problem', 'Too long']

type Rating = { vote: 'up' | 'down'; reasons?: string[]; note?: string; sent?: boolean }
const rate = (id: string, r: Rating | null) => set((s) => {
  const h = { ...s.helpful }
  if (r) h[id] = r; else delete h[id]
  return { helpful: h }
})

/** Readers only: true for a view-only teammate or a signed-out visitor on a guide */
export const useIsReader = () => useStore((s) => s.sim.viewer || s.sim.signedOut)

export function HelpfulCard({ it, place }: { it: Item; place: 'page' | 'article' | 'end' }) {
  const r = useStore((s) => s.helpful[it.id])
  const author = people[it.owner]?.name.split(' ')[0] ?? 'the author'
  const [reasons, setReasons] = useState<string[]>(r?.reasons ?? [])
  const [note, setNote] = useState(r?.note ?? '')
  const vote = (v: 'up' | 'down') => {
    if (r?.vote === v && (v === 'up' || r.sent)) { rate(it.id, null); return } // tap again to take it back
    if (v === 'down') { setReasons(r?.reasons ?? []); setNote(r?.note ?? '') }
    rate(it.id, { vote: v, sent: v === 'up' })
  }
  const send = () => rate(it.id, { vote: 'down', reasons, note: note.trim() || undefined, sent: true })
  const asking = r?.vote === 'down' && !r.sent
  const thanks = r?.sent
  const end = place === 'end'

  const Thumb = ({ v }: { v: 'up' | 'down' }) => {
    const on = r?.vote === v
    return (
      <button onClick={() => vote(v)} aria-pressed={on} aria-label={v === 'up' ? 'Yes, it helped' : 'No, it didn’t help'}
        className={cx('press h-9 pl-3 pr-3.5 rounded-full border flex items-center gap-1.5 text-[14px] font-medium transition-colors',
          on ? 'bg-rec-subtle border-rec text-rec' : 'bg-canvas border-line-strong text-ink hover:bg-subtle hover:border-line-hover')}>
        <Ic icon={v === 'up' ? ThumbsUp : ThumbsDown} size={16} />{v === 'up' ? 'Yes' : 'No'}
      </button>
    )
  }

  return (
    <div onClick={(e) => e.stopPropagation()}
      className={cx(end ? 'w-[400px] max-w-[calc(100%-32px)] rounded-[16px] bg-canvas shadow-popup p-5 cursor-default text-ink'
        : place === 'article' ? 'rounded-[12px] border border-line p-5' : 'mt-6 rounded-[12px] border border-line p-4')}>
      {end && (
        <div className="flex items-center gap-2 text-[15px] font-semibold text-success mb-3">
          <span className="size-5 rounded-full bg-success text-white flex items-center justify-center"><Ic icon={Check} size={13} /></span>You finished the guide
        </div>
      )}
      <div className={cx('flex items-center gap-3 flex-wrap', end && 'justify-between')}>
        <div className="flex-1 min-w-[160px]">
          <div className="text-[15px] font-semibold">{thanks ? 'Thanks for the feedback' : 'Was this guide helpful?'}</div>
          <div className="text-[13px] text-secondary mt-0.5">
            {thanks ? (r!.vote === 'up' ? `${author} will know it helped.` : `${author} will see what was missing.`) : `Your answer goes to ${author}, who made it.`}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Thumb v="up" /><Thumb v="down" />
        </div>
      </div>
      <AnimatePresence initial={false}>
        {asking && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} className="overflow-hidden">
            <div className="pt-4">
              <div className="text-[13px] font-medium mb-2">What was missing?</div>
              <div className="flex flex-wrap gap-1.5">
                {REASONS.map((x) => {
                  const on = reasons.includes(x)
                  return (
                    <button key={x} aria-pressed={on} onClick={() => setReasons((a) => (on ? a.filter((y) => y !== x) : [...a, x]))}
                      className={cx('press h-8 px-3 rounded-full border text-[13px] font-medium flex items-center gap-1 transition-colors',
                        on ? 'bg-rec-subtle border-rec text-rec' : 'border-line-strong hover:bg-subtle hover:border-line-hover')}>
                      {on && <Ic icon={Check} size={14} />}{x}
                    </button>
                  )
                })}
              </div>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={`Tell ${author} what you were looking for (optional)`}
                className="mt-3 w-full px-3 py-2 rounded-[8px] border border-line-strong text-[14px] leading-5 resize-none outline-none placeholder:text-disabled focus:border-rec-bright" />
              <div className="flex justify-end gap-2 mt-3">
                <Btn size="sm" kind="ghost" onClick={() => rate(it.id, { vote: 'down', sent: true })}>Skip</Btn>
                <Btn size="sm" kind="primary" disabled={!reasons.length && !note.trim()} onClick={send}>Send</Btn>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
