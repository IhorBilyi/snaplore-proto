/* Agent skill file (doc G5, Ihor picked S1 Dec 18, Figma 1569:6872 + states 1572:75688 on page 1569:6867).
   A guide's owner turns its chapters into a skill file AI agents can follow over MCP (Settings › AI clients):
   when to use it, how the agent uses it (On screen / Walk-through), before you start, the steps (= the chapters),
   check it worked, never do. It lives in a 4th side-panel tab, "Skill", next to Chapters, Transcript and Comments.
   States: not made → making → draft → approved; approved + chapters changed = out of date (agents keep the approved one).
   Editing an approved skill puts it back to Draft. ··· has Regenerate, View / Copy / Download SKILL.md, Back to draft, Remove.
   Item.skill = SkillFile. Owner only. */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { AlertTriangle, Bot, Check, ChevronRight, Copy, Download, FileCode2, Monitor, MoreHorizontal, Plus, RotateCcw, Sparkles, Trash2, Undo2, X, type LucideIcon } from 'lucide-react'
import type { Item, SkillFile } from './data'
import { set, updateItem } from './store'
import { AGENT_MODES, actOf, agentOf } from './agents'
import { connectedClientNames } from './integrations'
import { Badge, Btn, Dialog, GuideIcon, Ic, IconBtn, Menu, Ring, cx, useToast } from './ui'

export const SkillIcon = Bot

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48)
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const VERB: Record<string, string> = { delete: 'Never delete anything without asking first', pay: 'Never make a payment without asking first', send: 'Never send anything without asking first', submit: 'Never submit anything without asking first' }

/* What Snaplore writes from the chapters. g-export has a hand-written answer; others get a template. */
export function draftFrom(it: Item): Omit<SkillFile, 'state' | 'at'> {
  if (it.id === 'g-export') return {
    name: 'export-stripe-monthly-report',
    desc: 'Use when someone asks for last month’s Stripe financial report as a CSV. Exports it from Reports and emails it to Finance.',
    mode: 'screen',
    before: ['Signed in to Stripe with the Admin or Finance role', 'Knows which month (last month if not told)'],
    checks: ['report-2026-10.csv (or the chosen month) is in Downloads', 'Finance got the email with the file attached'],
    never: ['Never press Schedule or change the team’s report settings', 'Never send the CSV to anyone but Finance'],
  }
  const last = it.chapters[it.chapters.length - 1]
  const risky = [...new Set(it.chapters.map((c) => actOf(c)).filter(Boolean))] as string[]
  return {
    name: slug(it.title),
    desc: `Use when someone asks how to ${lower(it.title.replace(/ guide$/i, ''))}. Follows the ${it.chapters.length} chapters of this guide.`,
    mode: 'screen',
    before: [it.before ? it.before.split(/(?<=\.)\s/)[0].replace(/\.$/, '') : 'Signed in with access to the app in the video'],
    checks: [last ? `“${last.title}” is done and its result is on screen` : 'The result is on screen'],
    never: risky.length ? risky.map((a) => VERB[a]) : ['Never change settings the guide doesn’t mention'],
  }
}

/* The file agents get */
export function skillMd(it: Item, s: SkillFile) {
  const steps = it.chapters.map((c, i) => {
    const m = agentOf(c)
    return `${i + 1}. ${c.title}${c.desc ? ` — ${c.desc}` : ''}${m !== 'auto' ? `\n   Agent: ${AGENT_MODES[m].short.toLowerCase()}` : ''}`
  }).join('\n')
  const list = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n')
  return `---
name: ${s.name}
description: ${s.desc}
mode: ${s.mode === 'screen' ? 'on-screen' : 'walk-through'}
status: ${s.state === 'approved' ? 'approved' : 'draft'}
source: snaplore.com/g/${it.slug ?? it.id} (guide, ${it.chapters.length} chapters)
---

## Before you start
${list(s.before)}

## Steps
${steps}

## Check it worked
${list(s.checks)}

## Never do
${list(s.never)}
`
}

let timer: ReturnType<typeof setTimeout> | undefined
export function makeSkill(it: Item) {
  const prev = it.skill
  updateItem(it.id, { skill: { ...(prev ?? { ...draftFrom(it), at: 'just now' }), state: 'making', at: 'just now' } })
  clearTimeout(timer)
  timer = setTimeout(() => updateItem(it.id, { skill: { ...draftFrom(it), state: 'draft', at: 'just now' } }), 2400)
}
export const stopSkill = (it: Item) => { clearTimeout(timer); updateItem(it.id, { skill: undefined }) }

const MODES: { id: SkillFile['mode']; label: string; sub: string; icon: LucideIcon }[] = [
  { id: 'screen', label: 'On screen', sub: 'The agent clicks through it in the browser itself.', icon: Monitor },
  { id: 'walk', label: 'Walk-through', sub: 'The agent guides a person, chapter by chapter.', icon: GuideIcon as unknown as LucideIcon },
]

export function SkillPanel({ it, toChapters }: { it: Item; toChapters: () => void }) {
  const toast = useToast()
  const s = it.skill
  const [menu, setMenu] = useState(false)
  const [file, setFile] = useState(false)
  const [remove, setRemove] = useState(false)
  const agents = connectedClientNames()

  if (!s) return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-6 pt-4 pb-6">
      <div className="w-12 h-12 rounded-[12px] bg-subtle flex items-center justify-center"><Ic icon={Bot} size={24} /></div>
      <h3 className="mt-4 text-[17px] font-semibold tracking-[-0.2px]">Let AI agents follow this guide</h3>
      <p className="mt-1.5 text-[13px] leading-[19px] text-secondary">Snaplore turns the {it.chapters.length} chapters into a skill file: when to use it, what to check before and after, and what never to do. You review it before any agent can use it.</p>
      <Btn kind="primary" icon={Sparkles} className="mt-4" disabled={!it.chapters.length} onClick={() => makeSkill(it)}>Make agent skill</Btn>
      <p className="mt-3 text-[12px] leading-4 text-secondary">{agents.length ? `Connected agents: ${agents.join(', ')} · Settings › AI clients` : 'No AI clients connected yet · Settings › AI clients'}</p>
    </div>
  )

  if (s.state === 'making') return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-6 pt-2 pb-6">
      <div className="h-12 rounded-[12px] bg-subtle flex items-center gap-2 pl-3 pr-1.5">
        <Ring size={14} /><span className="flex-1 text-[13px] font-medium">Writing the skill from {it.chapters.length} chapters…</span>
        <Btn kind="ghost" size="sm" onClick={() => stopSkill(it)}>Stop</Btn>
      </div>
      <div className="mt-5 flex flex-col gap-3" aria-hidden>
        {[120, 352, 300, 0, 110, 352, 260, 0, 140, 320].map((w, i) => w ? <span key={i} className={cx('rounded-full bg-muted shimmer', i % 4 === 0 ? 'h-2.5' : 'h-3')} style={{ width: Math.min(w, 352) }} /> : <span key={i} className="h-2" />)}
      </div>
    </div>
  )

  /* Any edit to an approved skill takes it back to Draft; agents keep the approved one until you approve again */
  const edit = (p: Partial<SkillFile>) => {
    const wasApproved = s.state === 'approved'
    updateItem(it.id, { skill: { ...s, ...p, state: 'draft', changed: false, at: 'just now' } })
    if (wasApproved) toast({ text: 'Back to draft. Agents keep the approved skill until you approve again.', icon: Undo2 })
  }
  const approve = () => { if (it.agentRec && !it.agentRec.approved) { set({ agentApproveFor: it.id }); return }
    approve0() }
  const approve0 = () => { updateItem(it.id, { skill: { ...s, state: 'approved', changed: false, approvedAt: 'today', uses: s.uses ?? 0 } }); toast({ text: 'Skill approved. Agents can follow it now.', icon: Check }) }
  const md = skillMd(it, s)
  const copy = () => { navigator.clipboard?.writeText(md).catch(() => {}); toast({ text: 'SKILL.md copied', icon: Copy }) }
  const download = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = `${s.name}.SKILL.md`; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    toast({ text: `${s.name}.SKILL.md downloaded`, icon: Download })
  }
  const outOfDate = s.state === 'approved' && s.changed

  /* Archive (doc S7, Ihor Dec 18): an archived guide's skill is off; agents can't find or use it until the guide is unarchived */
  if (it.archived) return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-6 pt-1 pb-6">
      <div className="rounded-[12px] px-3.5 py-3 bg-subtle">
        <div className="flex items-center gap-2"><Badge tone="neutral">Off</Badge><span className="flex-1 min-w-0 truncate text-[12px] text-secondary">Guide archived {it.archived.at}</span></div>
        <p className="mt-2 text-[13px] leading-[19px]">Agents can’t find or use this skill while the guide is archived. Unarchiving turns it back on{s.state === 'approved' ? ' as approved' : ''}.</p>
      </div>
    </div>
  )

  return (<>
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-6 pt-1 pb-6">
      {/* Status card (Figma S1 + states) */}
      <div className={cx('rounded-[12px] px-3.5 py-3', outOfDate ? 'bg-warning-subtle' : 'bg-subtle')}>
        <div className="flex items-center gap-2">
          {outOfDate ? <Badge tone="warning">Out of date</Badge> : s.state === 'approved' ? <Badge tone="success">Approved</Badge> : <Badge tone="warning">Draft</Badge>}
          <span className="flex-1 min-w-0 truncate text-[12px] text-secondary">
            {outOfDate ? 'Chapters changed' : s.state === 'approved' ? `by you · ${s.approvedAt ?? 'today'}` : `Made from ${it.chapters.length} chapters · ${s.at}`}
          </span>
          <div className="relative">
            <IconBtn icon={MoreHorizontal} label="Skill actions" onClick={() => setMenu((v) => !v)} active={menu} />
            <AnimatePresence>
              {menu && <Menu className="right-0 top-9" width={240} onClose={() => setMenu(false)} items={[
                { label: 'Regenerate from chapters', icon: RotateCcw, onClick: () => makeSkill(it) },
                { label: file ? 'Show sections' : 'View SKILL.md', icon: FileCode2, onClick: () => setFile((v) => !v) },
                { label: 'Copy SKILL.md', icon: Copy, onClick: copy },
                { label: 'Download SKILL.md', icon: Download, onClick: download },
                ...(s.state === 'approved' ? [{ label: 'Back to draft', icon: Undo2, onClick: () => { updateItem(it.id, { skill: { ...s, state: 'draft', changed: false } }); toast({ text: 'Back to draft. Agents can’t use it until you approve it again.', icon: Undo2 }) } }] : []),
                { divider: true, label: '' },
                { label: 'Remove skill', icon: Trash2, danger: true, onClick: () => setRemove(true) },
              ]} />}
            </AnimatePresence>
          </div>
        </div>
        {outOfDate ? (<>
          <p className="mt-2 text-[13px] leading-[19px]">You changed chapters after approving. Agents still use the approved skill.</p>
          <div className="mt-2.5 flex gap-2">
            <Btn kind="primary" size="sm" icon={RotateCcw} onClick={() => makeSkill(it)}>Regenerate</Btn>
            <Btn kind="ghost" size="sm" onClick={() => updateItem(it.id, { skill: { ...s, changed: false } })}>Keep as is</Btn>
          </div>
        </>) : s.state === 'approved' ? (
          <p className="mt-2 text-[13px] leading-[19px]">Agents can find and follow this skill.{s.uses ? ` Used ${s.uses} times this week.` : ''}</p>
        ) : (
          <div className="mt-2 flex items-center gap-3">
            <p className="flex-1 text-[13px] leading-[19px]">Agents can’t use this skill until you approve it.</p>
            <Btn kind="primary" size="sm" icon={Check} onClick={approve}>Approve</Btn>
          </div>
        )}
      </div>

      {file ? (
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold tracking-[0.4px] text-secondary">SKILL.MD</span>
            <button onClick={() => setFile(false)} className="text-[12px] font-medium text-secondary hover:text-ink">Show sections</button>
          </div>
          <pre className="rounded-[10px] bg-subtle px-3.5 py-3 font-mono text-[11.5px] leading-[18px] whitespace-pre-wrap break-words">{md}</pre>
        </div>
      ) : (<>
        <Section title="Description">
          <EditText value={s.desc} multiline onSave={(v) => v && edit({ desc: v })} className="text-[14px] leading-[21px]" />
        </Section>
        <Section title="How an agent uses it">
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => {
              const on = s.mode === m.id
              return (
                <button key={m.id} onClick={() => !on && edit({ mode: m.id })} aria-pressed={on}
                  className={cx('press text-left rounded-[10px] px-3 py-2.5 border transition-colors', on ? 'border-rec bg-rec-subtle ring-[0.5px] ring-rec' : 'border-line hover:border-line-hover')}>
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold"><Ic icon={m.icon} size={16} className={on ? 'text-rec' : 'text-secondary'} />{m.label}</span>
                  <span className="block mt-1 text-[12px] leading-4 text-secondary">{m.sub}</span>
                </button>
              )
            })}
          </div>
        </Section>
        <Lines title="Before you start" kind="before" items={s.before} onChange={(before) => edit({ before })} />
        <Section title="Steps">
          <button onClick={toChapters} className="press w-full h-10 rounded-[10px] bg-subtle hover:bg-muted flex items-center gap-2 px-3 text-[13px] font-medium text-left">
            <Ic icon={GuideIcon as unknown as LucideIcon} size={16} /><span className="flex-1">Follows the {it.chapters.length} chapters of this guide</span><Ic icon={ChevronRight} size={16} className="text-secondary" />
          </button>
        </Section>
        <Lines title="Check it worked" kind="check" items={s.checks} onChange={(checks) => edit({ checks })} />
        <Lines title="Never do" kind="never" items={s.never} onChange={(never) => edit({ never })} />
      </>)}
    </div>
    <div className="shrink-0 border-t border-divider px-6 py-3 flex items-center gap-2">
      <Btn size="sm" icon={Copy} onClick={copy}>Copy SKILL.md</Btn>
      <Btn kind="ghost" size="sm" icon={FileCode2} onClick={() => setFile((v) => !v)}>{file ? 'Sections' : 'View file'}</Btn>
    </div>
    <Dialog open={remove} onClose={() => setRemove(false)} width={420}>
      <div className="text-[16px] font-semibold">Remove this skill?</div>
      <div className="text-[14px] text-secondary mt-1">Agents will stop using it. The guide stays as it is.</div>
      <div className="mt-5 flex justify-end gap-2">
        <Btn onClick={() => setRemove(false)}>Cancel</Btn>
        <Btn kind="danger" onClick={() => { const before = s; updateItem(it.id, { skill: undefined }); setRemove(false); toast({ text: 'Skill removed', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { skill: before }) } }) }}>Remove</Btn>
      </div>
    </Dialog>
  </>)
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h4 className="mb-2 text-[11px] font-semibold tracking-[0.4px] uppercase text-secondary">{title}</h4>
      {children}
    </section>
  )
}

const MARK: Record<'before' | 'check' | 'never', React.ReactNode> = {
  before: <span className="w-4 h-5 flex items-center justify-center shrink-0"><span className="w-1.5 h-1.5 rounded-full bg-secondary" /></span>,
  check: <span className="w-4 h-5 flex items-center justify-center shrink-0"><Ic icon={Check} size={16} className="text-success" /></span>,
  never: <span className="w-4 h-5 flex items-center justify-center shrink-0"><Ic icon={X} size={16} className="text-danger" /></span>,
}
/* A list section: click a line to edit it, empty it to delete it, Add puts a new line in edit mode */
function Lines({ title, kind, items, onChange }: { title: string; kind: 'before' | 'check' | 'never'; items: string[]; onChange: (v: string[]) => void }) {
  const [adding, setAdding] = useState(false)
  return (
    <Section title={title}>
      <div className="flex flex-col">
        {items.map((x, i) => (
          <div key={i + x} className="group flex items-start gap-2.5 py-1">
            {MARK[kind]}
            <EditText value={x} className="text-[13px] leading-5" onSave={(v) => onChange(v ? items.map((y, j) => (j === i ? v : y)) : items.filter((_, j) => j !== i))} />
          </div>
        ))}
        {adding ? (
          <div className="flex items-start gap-2.5 py-1">
            {MARK[kind]}
            <EditText value="" start className="text-[13px] leading-5" placeholder={kind === 'never' ? 'Never …' : kind === 'check' ? 'What shows it worked' : 'What the agent needs first'}
              onSave={(v) => { setAdding(false); if (v) onChange([...items, v]) }} />
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="self-start mt-0.5 h-7 -ml-1 px-1 rounded-[6px] flex items-center gap-1.5 text-[13px] font-medium text-secondary hover:text-ink hover:bg-muted">
            <Ic icon={Plus} size={16} />Add
          </button>
        )}
      </div>
    </Section>
  )
}

function EditText({ value, onSave, className, multiline, start, placeholder }: { value: string; onSave: (v: string) => void; className?: string; multiline?: boolean; start?: boolean; placeholder?: string }) {
  const [on, setOn] = useState(!!start)
  const [v, setV] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (on) { const el = ref.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length) } }, [on])
  useEffect(() => { setV(value) }, [value])
  const grow = () => { const el = ref.current; if (el) { el.style.height = '0px'; el.style.height = el.scrollHeight + 'px' } }
  useEffect(grow, [on, v])
  const done = () => { setOn(false); const t = v.trim(); if (t !== value) onSave(t); else setV(value) }
  if (!on) return (
    <button onClick={() => setOn(true)} data-notip className={cx('flex-1 min-w-0 text-left rounded-[6px] -mx-1 px-1 hover:bg-muted transition-colors', className)}>{value}</button>
  )
  return (
    <textarea ref={ref} value={v} rows={1} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={done}
      onKeyDown={(e) => { if (e.key === 'Enter' && !(multiline && e.shiftKey)) { e.preventDefault(); done() } if (e.key === 'Escape') { setV(value); setOn(false); if (start) onSave('') } }}
      className={cx('flex-1 min-w-0 -mx-1 px-1 rounded-[6px] bg-white outline-none ring-1 ring-rec resize-none overflow-hidden', className)} />
  )
}

/* Owner hint on the Chapters tab that a skill went out of date */
export const skillAlert = (it: Item) => !!(it.skill?.state === 'approved' && it.skill.changed)
export const SkillAlertIcon = AlertTriangle
