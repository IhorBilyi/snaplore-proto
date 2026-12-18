import { AnimatePresence } from 'motion/react'
import { Ban, Bot, ChevronDown, Hand, Lock, Zap, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { AgentMode, Chapter, ChapterAct, Item } from './data'
import { Btn, Dialog, Ic, Menu, cx, useToast } from './ui'
import { updateItem } from './store'

/* Agent permission per chapter (doc G6, Version B "Agent: auto / alone / ask first / never").
   When an AI agent follows a guide (over MCP, see Settings › AI clients), each chapter says how far it may go on its own.
   Chapters that delete, pay, send or submit something always ask first: Auto and On its own are locked for them.
   Only the guide's owner sees and sets this; readers never do. */

export const AGENT_MODES: Record<AgentMode, { label: string; short: string; sub: string; icon: LucideIcon }> = {
  auto: { label: 'Auto', short: 'Auto', sub: 'The agent decides and asks when it isn’t sure', icon: Bot },
  alone: { label: 'On its own', short: 'On its own', sub: 'The agent does it without checking with you', icon: Zap },
  ask: { label: 'Ask first', short: 'Asks first', sub: 'The agent stops and asks before doing it', icon: Hand },
  never: { label: 'Never', short: 'Never', sub: 'The agent leaves it to a person', icon: Ban },
}
const ORDER: AgentMode[] = ['auto', 'alone', 'ask', 'never']

const ACT_WORD: Record<ChapterAct, string> = { delete: 'deletes something', pay: 'makes a payment', send: 'sends something', submit: 'submits something' }
const ACT_VERB: Record<ChapterAct, string> = { delete: 'delete something', pay: 'make a payment', send: 'send something', submit: 'submit something' }
/* What the chapter does that can't be taken back. Set by Snaplore from the recording (acts); for chapters people add or
   rename, the title and description are read for the same four verbs. */
const ACT_RE: [ChapterAct, RegExp][] = [
  ['delete', /\b(delete[sd]?|deleting|remove[sd]?|removing|erase[sd]?)\b/i], ['pay', /\b(pay|pays|paid|paying|payment|purchase[sd]?|refund(s|ed)?|check ?out)\b/i],
  ['send', /\b(send|sends|sent|sending|email it|email to)\b/i], ['submit', /\b(submit(s|ted)?|publish(es|ed)?)\b/i],
]
export function actOf(c: Pick<Chapter, 'acts' | 'title' | 'desc'>): ChapterAct | undefined {
  if (c.acts) return c.acts
  const text = `${c.title} ${c.desc ?? ''}`
  return ACT_RE.find(([, re]) => re.test(text))?.[0]
}
/* The mode an agent actually uses: a risky chapter set to Auto or On its own still asks first */
export const agentOf = (c: Chapter, mode: AgentMode = c.agent ?? 'auto'): AgentMode => (actOf(c) && (mode === 'auto' || mode === 'alone') ? 'ask' : mode)
export const lockNote = (act: ChapterAct) => `This chapter ${ACT_WORD[act]}, so agents always ask first.`

/* Dropdown: current mode + chevron. Risky chapters can't pick Auto or On its own. */
export function AgentSelect({ value, act, onChange, align = 'right', up }: { value: AgentMode; act?: ChapterAct; onChange: (m: AgentMode) => void; align?: 'left' | 'right'; up?: boolean }) {
  const [open, setOpen] = useState(false)
  const shown = act && (value === 'auto' || value === 'alone') ? 'ask' : value
  const M = AGENT_MODES[shown]
  return (
    <div className="relative shrink-0">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Agent permission: ${M.label}`}
        className={cx('press h-8 pl-2 pr-1.5 rounded-[8px] border border-line bg-white hover:border-line-hover inline-flex items-center gap-1.5 text-[13px] font-medium', open && 'border-line-hover bg-subtle')}>
        <Ic icon={M.icon} size={14} className={shown === 'never' ? 'text-secondary' : 'text-ink'} />{M.label}
        {act && <Ic icon={Lock} size={12} className="text-secondary" />}
        <Ic icon={ChevronDown} size={14} className="text-secondary" />
      </button>
      <AnimatePresence>
        {open && <Menu className={cx(align === 'right' ? 'right-0' : 'left-0', up ? 'bottom-10' : 'top-10')} width={280} onClose={() => setOpen(false)}
          items={ORDER.map((k) => {
            const locked = !!act && (k === 'auto' || k === 'alone')
            return { label: AGENT_MODES[k].label, icon: AGENT_MODES[k].icon, sub: locked ? `Not for chapters that ${ACT_VERB[act!]}` : AGENT_MODES[k].sub, checked: shown === k, disabled: locked, onClick: () => onChange(k) }
          })} />}
      </AnimatePresence>
    </div>
  )
}

/* In the chapter editor (guides only): one row under the elements */
export function AgentField({ c, value, onChange }: { c: Chapter; value: AgentMode; onChange: (m: AgentMode) => void }) {
  const act = actOf(c)
  return (
    <div className="mt-1 mb-2 border-t border-divider pt-3 px-0.5">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-medium">AI agents</div>
          <div className="text-[12px] leading-4 text-secondary mt-0.5">When an agent follows this guide</div>
        </div>
        <AgentSelect value={value} act={act} onChange={onChange} up />
      </div>
      {act && <div className="mt-2 flex items-start gap-1.5 text-[12px] leading-4 text-secondary"><Ic icon={Lock} size={12} className="mt-[2px] shrink-0" />{lockNote(act)}</div>}
    </div>
  )
}

/* Quiet mark on a chapter row for the owner: only when it isn't Auto */
export function AgentMark({ c }: { c: Chapter }) {
  const m = agentOf(c)
  if (m === 'auto') return null
  const act = actOf(c)
  const M = AGENT_MODES[m]
  return (
    <span data-tip={act && m === 'ask' ? lockNote(act) : `AI agents: ${M.label}`} className="inline-flex items-center gap-1 align-top whitespace-nowrap">
      <span className="mx-1.5">·</span><Ic icon={M.icon} size={12} className="mt-[2px]" />{M.short}
    </span>
  )
}

/* ··· › Agent permissions: every chapter of the guide in one list. Nothing is saved until Save. */
export function AgentPermissionsDialog({ it, open, onClose }: { it: Item; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} width={560} bare>
      {open && <AgentPermissionsBody it={it} onClose={onClose} />}
    </Dialog>
  )
}
function AgentPermissionsBody({ it, onClose }: { it: Item; onClose: () => void }) {
  const toast = useToast()
  const [modes, setModes] = useState<Record<string, AgentMode>>(() => Object.fromEntries(it.chapters.map((c) => [c.id, c.agent ?? 'auto'])))
  const setAll = (m: AgentMode) => setModes(Object.fromEntries(it.chapters.map((c) => [c.id, m])))
  const save = () => {
    updateItem(it.id, { chapters: it.chapters.map((c) => ({ ...c, agent: modes[c.id] === 'auto' ? undefined : modes[c.id] })) })
    toast({ text: 'Agent permissions saved', icon: Bot })
    onClose()
  }
  return (
    <div className="flex flex-col max-h-[80vh]" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); e.stopPropagation() }}>
      <div className="px-6 pt-6 pb-4">
        <h2 className="text-[18px] font-semibold tracking-[-0.2px]">Agent permissions</h2>
        <p className="text-[14px] leading-[21px] text-secondary mt-1">What an AI agent may do on its own when it follows this guide for someone.</p>
      </div>
      <div className="px-6 pb-2 flex items-center gap-3">
        <span className="flex-1 text-[13px] text-secondary">{it.chapters.length} chapters</span>
        <SetAll onPick={setAll} />
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-3 pb-2">
        {it.chapters.map((c, i) => {
          const act = actOf(c)
          return (
            <div key={c.id} className="flex items-center gap-3 px-3 py-2 rounded-[10px] hover:bg-subtle">
              <span className="w-5 shrink-0 font-mono text-[12px] text-secondary tnum">{String(i + 1).padStart(2, '0')}</span>
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-medium truncate">{c.title}</div>
                {act && <div className="mt-0.5 flex items-center gap-1 text-[12px] leading-4 text-secondary"><Ic icon={Lock} size={12} />{lockNote(act).replace('This chapter', 'It')}</div>}
              </div>
              <AgentSelect value={modes[c.id]} act={act} onChange={(m) => setModes((s) => ({ ...s, [c.id]: m }))} up={i > 2 && i >= it.chapters.length - 2} />
            </div>
          )
        })}
      </div>
      <div className="px-6 py-4 border-t border-divider flex items-center gap-2">
        <span className="flex-1 text-[12px] leading-4 text-secondary">Chapters that delete, pay, send or submit always ask first.</span>
        <Btn size="sm" kind="ghost" onClick={onClose}>Cancel</Btn>
        <Btn size="sm" kind="primary" onClick={save}>Save</Btn>
      </div>
    </div>
  )
}
function SetAll({ onPick }: { onPick: (m: AgentMode) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <Btn size="sm" kind="ghost" onClick={() => setOpen((v) => !v)} aria-expanded={open}>Set all<Ic icon={ChevronDown} size={14} /></Btn>
      <AnimatePresence>
        {open && <Menu className="right-0 top-9" width={220} onClose={() => setOpen(false)} items={ORDER.map((k) => ({ label: AGENT_MODES[k].label, icon: AGENT_MODES[k].icon, onClick: () => onPick(k) }))} />}
      </AnimatePresence>
    </div>
  )
}
