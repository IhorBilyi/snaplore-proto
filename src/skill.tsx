/* Agent skill (doc G5). A guide's owner turns its chapters into a skill: a short file that tells AI agents connected over
   MCP (Settings › AI clients) when to use the guide and how to carry it out. Nothing reaches an agent until the owner approves it.
   Ihor Dec 21: it is the 4th format of a guide (Video · Article · Slides · Skill), owner only.
   Jan 2 rework: a page like the Article (same column, agents in the left gutter), not a stretched side panel.
   - Status bar stays on top: Draft → Approve, Approved, Changed (edited after approval: agents keep the approved version
     until the changes are approved, or they are discarded).
   - The steps are the guide's chapters, listed here with each chapter's agent permission (doc G6, agents.tsx).
     Walk-through = the agent guides a person, so permissions don't show.
   - Preview | SKILL.md: the file agents get follows the Agent Skills format (name + description, the rest under metadata).
   Item.skill = SkillFile. */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Bot, Check, Copy, Download, Lock, Monitor, MoreHorizontal, Plus, PowerOff, RotateCcw, Trash2, Undo2, X, type LucideIcon } from 'lucide-react'
import type { AgentMode, Item, SkillBody, SkillFile } from './data'
import { go, set, updateItem } from './store'
import { AgentSelect, actOf, agentOf, lockNote } from './agents'
import { useConnectedClients } from './integrations'
import { Badge, Btn, Dialog, GuideIcon, Ic, IconBtn, Menu, Ring, cx, fmt, useToast } from './ui'

export const SkillIcon = Bot

/* A valid skill name: lowercase letters, numbers and single hyphens, 64 characters at most */
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64).replace(/-$/, '')
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const VERB: Record<string, string> = { delete: 'Never delete anything without asking first', pay: 'Never make a payment without asking first', send: 'Never send anything without asking first', submit: 'Never submit anything without asking first' }
const bodyOf = (s: SkillBody): SkillBody => ({ name: s.name, desc: s.desc, mode: s.mode, before: s.before, checks: s.checks, never: s.never })

/* What Snaplore writes from the chapters. g-export has a hand-written answer; others get a template. */
export function draftFrom(it: Item): SkillBody {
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

const endOf = (it: Item, i: number) => it.chapters[i + 1]?.start ?? it.duration
const STEP_NOTE: Record<Exclude<AgentMode, 'auto'>, string> = { ask: 'Ask the person before you do this step.', never: 'Don’t do this step yourself. Hand it to the person.' }

/* The file agents get. Agent Skills format: only name and description are standard, so the rest sits under metadata. */
export function skillMd(it: Item, s: SkillBody) {
  const screen = s.mode === 'screen'
  const steps = it.chapters.map((c, i) => {
    const m = agentOf(c)
    return [
      `${i + 1}. **${c.title}** (video ${fmt(c.start)}–${fmt(endOf(it, i))})`,
      ...(c.desc ? [`   ${c.desc}`] : []),
      ...(screen && m !== 'auto' ? [`   ${STEP_NOTE[m]}`] : []),
    ].join('\n')
  }).join('\n')
  const list = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n')
  const part = (title: string, xs: string[]) => (xs.length ? `\n## ${title}\n${list(xs)}\n` : '')
  return `---
name: ${s.name}
description: ${s.desc}
metadata:
  source: snaplore.com/g/${it.slug ?? it.id}
  mode: ${screen ? 'on-screen' : 'walk-through'}
---

# ${it.title}

${screen
    ? 'Do the steps yourself in the browser, in order. If the screen doesn’t match a step, stop and ask the person.'
    : 'Guide the person through the steps, one at a time. Wait until they say a step is done before you give the next one.'}
${part('Before you start', s.before)}
## Steps
${steps}
${part('Check it worked', s.checks)}${part('Never do', s.never)}`
}

/* Making takes a moment. The skill it replaces is kept so Stop and Undo can bring it back. */
const replaced = new Map<string, SkillFile | undefined>()
let timer: ReturnType<typeof setTimeout> | undefined
export function makeSkill(it: Item) {
  const was = it.skill?.state === 'making' ? replaced.get(it.id) : it.skill
  replaced.set(it.id, was)
  /* Rewriting an approved skill doesn't take it away from agents: they keep the approved version until the new one is approved */
  const keep = { live: was?.state === 'approved' ? bodyOf(was) : was?.live, approvedAt: was?.approvedAt, uses: was?.uses }
  updateItem(it.id, { skill: { ...(was ?? draftFrom(it)), ...keep, state: 'making', at: 'just now' } })
  clearTimeout(timer)
  timer = setTimeout(() => updateItem(it.id, { skill: { ...draftFrom(it), ...keep, state: 'draft', at: 'just now' } }), 2400)
}
export const stopSkill = (it: Item) => { clearTimeout(timer); const was = replaced.get(it.id); replaced.delete(it.id); updateItem(it.id, { skill: was }) }

const MODES: { id: SkillFile['mode']; label: string; sub: string; icon: LucideIcon }[] = [
  { id: 'screen', label: 'On screen', sub: 'The agent clicks through it in the browser itself.', icon: Monitor },
  { id: 'walk', label: 'Walk-through', sub: 'The agent guides a person, chapter by chapter.', icon: GuideIcon as unknown as LucideIcon },
]

/* The Article's grid, so the column stays put when you switch between Article and Skill */
function Page({ side, children }: { side?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(200px,1fr)_minmax(0,720px)_minmax(0,1fr)] px-6">
      {side ?? <div />}
      <div className="min-w-0 pb-24">{children}</div>
    </div>
  )
}
function Bar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-10 bg-white pt-6 pb-3">
      <div className="min-h-12 rounded-[12px] bg-subtle pl-3.5 pr-2 py-2 flex items-center gap-2.5">{children}</div>
    </div>
  )
}

export function SkillPage({ it, toChapters, toClip }: { it: Item; toChapters: () => void; toClip: (t: number) => void }) {
  const toast = useToast()
  const s = it.skill
  const [menu, setMenu] = useState(false)
  const [file, setFile] = useState(false)
  const [remove, setRemove] = useState(false)
  const n = it.chapters.length

  /* A rewrite replaces what you edited by hand, so it can be undone */
  const lastState = useRef(s?.state)
  useEffect(() => {
    const was = replaced.get(it.id)
    if (lastState.current === 'making' && s?.state === 'draft' && was) { replaced.delete(it.id); toast({ text: 'Skill rewritten from the chapters', icon: RotateCcw, action: { label: 'Undo', onClick: () => updateItem(it.id, { skill: was }) } }) }
    lastState.current = s?.state
  }, [s?.state])

  if (!s) return (
    <div className="flex flex-col items-center text-center pt-28 px-6">
      <span className="size-9 rounded-[9px] bg-rec-subtle text-rec flex items-center justify-center"><Ic icon={Bot} size={18} /></span>
      <div className="text-[14px] leading-[20px] font-semibold mt-1.5">No skill yet</div>
      <div className="text-[13px] leading-[19px] text-secondary max-w-[300px] mt-1.5">
        {it.archived ? 'Agents can’t use an archived guide. Unarchive it to make a skill.'
          : n ? `Snaplore can turn the ${n} chapters into a skill that AI agents follow. Nothing reaches an agent until you approve it.` : 'A skill’s steps come from the chapters, so this guide needs chapters first.'}
      </div>
      {!it.archived && <Btn kind="primary" className="mt-4" disabled={!n} onClick={() => makeSkill(it)}>Make agent skill</Btn>}
    </div>
  )

  if (s.state === 'making') return (
    <Page side={<Agents approved={!!s.live} />}>
      <Bar><span className="flex w-5 justify-center"><Ring size={14} /></span><span className="flex-1 text-[13px] font-medium">Writing the skill from {n} chapters…</span><Btn kind="ghost" size="sm" onClick={() => stopSkill(it)}>Stop</Btn></Bar>
      <div className="mt-6 flex flex-col gap-3.5" aria-hidden>
        {[180, 0, 420, 640, 520, 0, 0, 200, 600, 560, 0, 0, 120, 640, 600, 640].map((w, i) => w ? <span key={i} className={cx('rounded-full skeleton', i === 2 ? 'h-5' : 'h-3')} style={{ width: w, maxWidth: '100%' }} /> : <span key={i} className="h-1.5" />)}
      </div>
    </Page>
  )

  /* Archive (doc S7, Ihor Dec 18): an archived guide's skill is off; agents can't find or use it until the guide is unarchived */
  if (it.archived) return (
    <Page>
      <Bar><Badge tone="grey">Off</Badge><span className="flex-1 min-w-0 text-[13px] leading-[18px] py-1">Agents can’t find or use this skill while the guide is archived. Unarchiving turns it back on{s.state === 'approved' ? ' as approved' : ''}.</span></Bar>
    </Page>
  )

  /* Draft = agents can't use it. Approved = they can. Changed = approved, then edited: agents keep the approved version (live) */
  const changed = s.state === 'draft' && !!s.live
  const edit = (p: Partial<SkillBody>) => updateItem(it.id, { skill: { ...s, ...p, state: 'draft', live: s.state === 'approved' ? bodyOf(s) : s.live, at: 'just now' } })
  const approve = () => {
    if (it.agentRec && !it.agentRec.approved) { set({ agentApproveFor: it.id }); return }
    updateItem(it.id, { skill: { ...s, state: 'approved', live: undefined, approvedAt: 'today', uses: s.uses ?? 0 } })
    toast({ text: changed ? 'Changes approved. Agents follow the new version now.' : 'Skill approved. Agents can follow it now.', icon: Check })
  }
  const back = (text: string, next: SkillFile) => { updateItem(it.id, { skill: next }); toast({ text, icon: Undo2, action: { label: 'Undo', onClick: () => updateItem(it.id, { skill: s }) } }) }
  const md = skillMd(it, s)
  const copy = () => { navigator.clipboard?.writeText(md).catch(() => {}); toast({ text: 'SKILL.md copied', icon: Copy }) }
  const download = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = 'SKILL.md'; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    toast({ text: 'SKILL.md downloaded', icon: Download })
  }
  const setAgent = (id: string, m: AgentMode) => updateItem(it.id, { chapters: it.chapters.map((c) => (c.id === id ? { ...c, agent: m === 'auto' ? undefined : m } : c)) })
  const screen = s.mode === 'screen'

  return (
    <Page side={<Agents approved={s.state === 'approved' || changed} />}>
      <Bar>
        {changed ? <Badge tone="fuchsia">Changed</Badge> : s.state === 'approved' ? <Badge tone="green">Approved</Badge> : <Badge tone="ink">Draft</Badge>}
        <span className="flex-1 min-w-0 text-[13px] leading-[18px] py-1">
          {changed ? `Agents still follow the version you approved ${s.approvedAt ?? 'today'}.`
            : s.state === 'approved' ? <>Agents can find and follow this skill.{s.uses ? <span className="text-secondary"> Used {s.uses} times this week.</span> : null}</>
              : 'Agents can’t use this skill until you approve it.'}
        </span>
        {s.state === 'draft' && <Btn kind="primary" size="sm" icon={Check} onClick={approve}>{changed ? 'Approve changes' : 'Approve'}</Btn>}
        <div className="relative">
          <IconBtn icon={MoreHorizontal} label="Skill actions" onClick={() => setMenu((v) => !v)} active={menu} />
          <AnimatePresence>
            {menu && <Menu className="right-0 top-9" width={240} onClose={() => setMenu(false)} items={[
              ...(changed ? [{ label: 'Discard changes', icon: Undo2, onClick: () => back('Changes discarded', { ...s, ...s.live!, state: 'approved', live: undefined }) }] : []),
              { label: 'Rewrite from chapters', icon: RotateCcw, onClick: () => makeSkill(it) },
              { label: 'Copy SKILL.md', icon: Copy, onClick: copy },
              { label: 'Download SKILL.md', icon: Download, onClick: download },
              ...(s.state === 'approved' || changed ? [{ label: 'Turn off for agents', icon: PowerOff, onClick: () => back('Skill turned off. Agents can’t use it until you approve it again.', { ...s, state: 'draft', live: undefined }) }] : []),
              { divider: true, label: '' },
              { label: 'Remove skill', icon: Trash2, danger: true, onClick: () => setRemove(true) },
            ]} />}
          </AnimatePresence>
        </div>
      </Bar>

      {/* The name agents see, and what you're looking at: the skill laid out to read and edit, or the file itself */}
      <div className="mt-5 flex items-center gap-2">
        <Ic icon={Bot} size={16} className="text-secondary shrink-0" />
        <div className="flex-1 min-w-0 flex"><EditText value={s.name} label="Skill name" className="font-mono text-[13px] leading-6 text-secondary !w-auto max-w-full truncate" onSave={(v) => { const name = slug(v); if (name) edit({ name }) }} /></div>
        <div className="shrink-0 h-8 p-0.5 rounded-[9px] bg-muted flex" role="tablist" aria-label="View">
          {([[false, 'Preview'], [true, 'SKILL.md']] as const).map(([k, l]) => (
            <button key={l} role="tab" aria-selected={file === k} onClick={() => setFile(k)}
              className={cx('h-7 px-3 rounded-[7px] text-[13px] font-medium transition-colors', k && 'font-mono text-[12px]', file === k ? 'bg-white shadow-segment text-ink' : 'text-secondary hover:text-ink')}>{l}</button>
          ))}
        </div>
      </div>

      {file ? (
        <div className="mt-4 rounded-[12px] bg-subtle">
          <div className="h-11 pl-4 pr-1.5 flex items-center gap-1 border-b border-divider">
            <span className="flex-1 min-w-0 truncate font-mono text-[12px] text-secondary">{s.name}/SKILL.md</span>
            <Btn kind="ghost" size="sm" icon={Copy} onClick={copy}>Copy</Btn>
            <Btn kind="ghost" size="sm" icon={Download} onClick={download}>Download</Btn>
          </div>
          <pre className="px-4 py-3.5 font-mono text-[12.5px] leading-[20px] whitespace-pre-wrap break-words">{md}</pre>
        </div>
      ) : (<>
        <h1 className="mt-2 text-[28px] leading-[36px] font-semibold tracking-[-0.4px]">{it.title}</h1>
        <div className="mt-2.5"><EditText value={s.desc} label="When agents use it" multiline onSave={(v) => v && edit({ desc: v })} className="text-[16px] leading-[26px] text-secondary" /></div>

        <Section title="How an agent uses it">
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => {
              const on = s.mode === m.id
              return (
                <button key={m.id} onClick={() => !on && edit({ mode: m.id })} aria-pressed={on}
                  className={cx('press text-left rounded-[10px] px-3.5 py-3 border transition-colors', on ? 'border-rec bg-rec-subtle ring-[0.5px] ring-rec' : 'border-line hover:border-line-hover')}>
                  <span className="flex items-center gap-1.5 text-[14px] font-semibold"><Ic icon={m.icon} size={16} className={on ? 'text-rec' : 'text-secondary'} />{m.label}</span>
                  <span className="block mt-1 text-[13px] leading-[19px] text-secondary">{m.sub}</span>
                </button>
              )
            })}
          </div>
        </Section>

        <Lines title="Before you start" kind="before" items={s.before} onChange={(before) => edit({ before })} />

        {/* The steps are the chapters. On screen, each one shows how far the agent may go on its own (doc G6) */}
        <Section title="Steps" action={<Btn kind="ghost" size="sm" onClick={toChapters}>Edit chapters</Btn>}>
          <div className="divide-y divide-divider">
            {it.chapters.map((c, i) => {
              const act = actOf(c)
              return (
                <div key={c.id} className="flex items-start gap-3 py-3">
                  <span className="size-6 mt-0.5 rounded-[6px] bg-rec-subtle text-rec text-[13px] font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-h-7">
                      <span className="min-w-0 truncate text-[14px] font-semibold">{c.title}</span>
                      <button onClick={() => toClip(c.start)} data-tip="Play this chapter" aria-label={`Play chapter ${i + 1} from ${fmt(c.start)}`}
                        className="shrink-0 h-5 px-1.5 rounded-[4px] bg-muted hover:bg-muted-hover font-mono text-[12px] text-secondary hover:text-ink tnum">{fmt(c.start)}</button>
                    </div>
                    {c.desc && <p className="text-[14px] leading-[22px] text-secondary">{c.desc}</p>}
                    {screen && act && <div className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-4 text-secondary"><Ic icon={Lock} size={12} className="mt-[2px] shrink-0" />{lockNote(act)}</div>}
                  </div>
                  {screen && <AgentSelect value={c.agent ?? 'auto'} act={act} onChange={(m) => setAgent(c.id, m)} />}
                </div>
              )
            })}
          </div>
        </Section>

        <Lines title="Check it worked" kind="check" items={s.checks} onChange={(checks) => edit({ checks })} />
        <Lines title="Never do" kind="never" items={s.never} onChange={(never) => edit({ never })} />
      </>)}

      <Dialog open={remove} onClose={() => setRemove(false)} width={420}>
        <div className="text-[16px] font-semibold">Remove this skill?</div>
        <div className="text-[14px] text-secondary mt-1">Agents will stop using it. The guide stays as it is.</div>
        <div className="mt-5 flex justify-end gap-2">
          <Btn onClick={() => setRemove(false)}>Cancel</Btn>
          <Btn kind="danger" onClick={() => { const before = s; updateItem(it.id, { skill: undefined }); setRemove(false); toast({ text: 'Skill removed', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { skill: before }) } }) }}>Remove</Btn>
        </div>
      </Dialog>
    </Page>
  )
}

/* Left gutter (where the Article has "On this page"): the AI clients that get the skill */
function Agents({ approved }: { approved: boolean }) {
  const clients = useConnectedClients()
  const settings = () => go({ name: 'settings', tab: 'ai-clients' })
  return (
    <aside className="w-full max-w-[244px] pr-6 justify-self-start sticky top-0 self-start pt-12">
      <div className="text-[11px] font-semibold tracking-[0.6px] text-secondary">CONNECTED AGENTS</div>
      {clients.length ? (<>
        <div className="mt-3 flex flex-col gap-3">
          {clients.map((c) => (
            <div key={c.name} className="flex items-center gap-2.5">
              <span className={cx('size-7 rounded-[7px] flex items-center justify-center shrink-0', c.tile)}><Ic icon={c.icon} size={14} /></span>
              <span className="min-w-0">
                <span className="block text-[13px] leading-[18px] font-medium truncate">{c.name}</span>
                <span className="block text-[12px] leading-4 text-secondary truncate">Active {lower(c.last)}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3.5 text-[12px] leading-[17px] text-secondary">{approved ? 'They can use this skill for people who can open the guide.' : 'They can use this skill once you approve it, for people who can open the guide.'}</p>
      </>) : <p className="mt-2.5 text-[13px] leading-[19px] text-secondary">No AI clients connected yet, so no agent can use this skill.</p>}
      <button onClick={settings} className="mt-2.5 text-[13px] font-medium text-secondary hover:text-ink underline-offset-2 hover:underline">{clients.length ? 'Manage AI clients' : 'Connect an AI client'}</button>
    </aside>
  )
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <div className="mb-2.5 flex items-center gap-3 min-h-8">
        <h2 className="flex-1 text-[18px] leading-[26px] font-semibold tracking-[-0.1px]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

const MARK: Record<'before' | 'check' | 'never', React.ReactNode> = {
  before: <span className="w-4 h-[22px] flex items-center justify-center shrink-0"><span className="w-1.5 h-1.5 rounded-full bg-secondary" /></span>,
  check: <span className="w-4 h-[22px] flex items-center justify-center shrink-0"><Ic icon={Check} size={16} className="text-success" /></span>,
  never: <span className="w-4 h-[22px] flex items-center justify-center shrink-0"><Ic icon={X} size={16} className="text-danger" /></span>,
}
/* A list section: click a line to edit it, × (or emptying it) deletes it, Add puts a new line in edit mode */
function Lines({ title, kind, items, onChange }: { title: string; kind: 'before' | 'check' | 'never'; items: string[]; onChange: (v: string[]) => void }) {
  const [adding, setAdding] = useState(false)
  const drop = (i: number) => onChange(items.filter((_, j) => j !== i))
  return (
    <Section title={title}>
      <div className="flex flex-col">
        {items.map((x, i) => (
          <div key={i + x} className="group flex items-start gap-2.5 py-1">
            {MARK[kind]}
            <EditText value={x} className="text-[14px] leading-[22px]" onSave={(v) => (v ? onChange(items.map((y, j) => (j === i ? v : y))) : drop(i))} />
            <button onClick={() => drop(i)} aria-label="Delete line" className="press size-[22px] rounded-[6px] flex items-center justify-center shrink-0 text-secondary hover:text-ink hover:bg-muted opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"><Ic icon={X} size={14} /></button>
          </div>
        ))}
        {adding ? (
          <div className="flex items-start gap-2.5 py-1 pr-8">
            {MARK[kind]}
            <EditText value="" start className="text-[14px] leading-[22px]" placeholder={kind === 'never' ? 'Never …' : kind === 'check' ? 'What shows it worked' : 'What the agent needs first'}
              onSave={(v) => { setAdding(false); if (v) onChange([...items, v]) }} />
          </div>
        ) : (
          <button onClick={() => setAdding(true)} className="self-start mt-0.5 h-7 -ml-1 pl-1 pr-2 rounded-[6px] flex items-center gap-2 text-[13px] font-medium text-secondary hover:text-ink hover:bg-muted">
            <Ic icon={Plus} size={16} />Add
          </button>
        )}
      </div>
    </Section>
  )
}

function EditText({ value, onSave, className, multiline, start, placeholder, label }: { value: string; onSave: (v: string) => void; className?: string; multiline?: boolean; start?: boolean; placeholder?: string; label?: string }) {
  const [on, setOn] = useState(!!start)
  const [v, setV] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (on) { const el = ref.current; el?.focus(); el?.setSelectionRange(el.value.length, el.value.length) } }, [on])
  useEffect(() => { setV(value) }, [value])
  const grow = () => { const el = ref.current; if (el) { el.style.height = '0px'; el.style.height = el.scrollHeight + 'px' } }
  useEffect(grow, [on, v])
  const done = () => { setOn(false); const t = v.trim(); if (t !== value) onSave(t); else setV(value) }
  if (!on) return (
    <button onClick={() => setOn(true)} data-notip aria-label={label ? `${label}: ${value}. Edit` : undefined} className={cx('block w-full flex-1 min-w-0 text-left rounded-[6px] -mx-1 px-1 hover:bg-muted transition-colors', className)}>{value}</button>
  )
  return (
    <textarea ref={ref} value={v} rows={1} placeholder={placeholder} aria-label={label} onChange={(e) => setV(e.target.value)} onBlur={done}
      onKeyDown={(e) => { if (e.key === 'Enter' && !(multiline && e.shiftKey)) { e.preventDefault(); done() } if (e.key === 'Escape') { setV(value); setOn(false); if (start) onSave('') } }}
      className={cx('block w-full flex-1 min-w-0 -mx-1 px-1 rounded-[6px] bg-white outline-none ring-1 ring-rec resize-none overflow-hidden', className, '!text-ink !max-w-none')} />
  )
}
