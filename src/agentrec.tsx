/* Guides recorded by AI agents (rest of doc G5, Ihor Dec 18 "Build it": S5 bar + G5-B Drafts › From agents + G5-C check,
   Figma 1569:8108 and page 1580:3673). An AI client connected over MCP (Settings › AI clients) can record a guide for you.
   It lands in Private and waits: only you see it, and its agent skill is off. You approve it from the bar on the guide,
   from Drafts › From agents, or from the Inbox. Approve opens a short check (chapters, skill, chapters that always ask first,
   personal data blurred) and asks which space to publish to. Approve = moved to that space + skill approved.
   Discard moves it to Trash (with Undo). Item.agentRec = { by, at, space (suggested), blurred, approved }. */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { Bot, Check, ChevronDown, Lock, ShieldCheck, Trash2 } from 'lucide-react'
import type { Item } from './data'
import { people } from './data'
import { get, go, moveToSpace, set, updateItem, useStore } from './store'
import { actOf } from './agents'
import { draftFrom } from './skill'
import { spaceAvatar } from './nav'
import { Avatar, Btn, Dialog, Ic, cx, useOutside, useToast } from './ui'

export const agentPending = (it?: Item) => !!it?.agentRec && !it.agentRec.approved && !it.trashed
export const agentPendingList = (items: Item[]) => items.filter(agentPending)
export const openAgentApprove = (id: string) => set({ agentApproveFor: id })

export function AgentTile({ size = 36 }: { size?: number }) {
  return <span className="shrink-0 rounded-[10px] bg-white border border-line flex items-center justify-center" style={{ width: size, height: size }}><Ic icon={Bot} size={size > 30 ? 18 : 16} /></span>
}

const notifDone = (id: string, state: 'approved' | 'declined') => set((s) => ({ notifs: s.notifs.map((n) => (n.to === id && (n.kind as string) === 'agent' ? { ...n, state, unread: false } : n)) }))

export function discardAgent(it: Item, toast: ReturnType<typeof useToast>) {
  updateItem(it.id, { trashed: true })
  notifDone(it.id, 'declined')
  toast({ text: 'Guide discarded', icon: Trash2, action: { label: 'Undo', onClick: () => { updateItem(it.id, { trashed: false }); set((s) => ({ notifs: s.notifs.map((n) => (n.to === it.id ? { ...n, state: 'pending' } : n)) })) } } })
}

/* S5: the bar above the player, owner only */
export function AgentApprovalBar({ it, className }: { it: Item; className?: string }) {
  const toast = useToast()
  if (!agentPending(it)) return null
  const r = it.agentRec!
  return (
    <div role="status" className={cx('rounded-[12px] bg-warning-subtle flex items-center gap-3 p-3', className)}>
      <AgentTile />
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold leading-5">Recorded by {r.by} through MCP · {r.at}</div>
        <div className="text-[13px] leading-[19px] text-secondary">Waiting for your approval. Only you can see this guide, and agents can’t use its skill yet.</div>
      </div>
      <Btn kind="ghost" size="sm" icon={Trash2} onClick={() => { discardAgent(it, toast); go({ name: 'drafts' }) }}>Discard</Btn>
      <Btn size="sm" icon={Bot} onClick={() => window.dispatchEvent(new Event('snaplore:show-skill'))}>Review skill</Btn>
      <Btn kind="primary" size="sm" icon={Check} onClick={() => openAgentApprove(it.id)}>Approve</Btn>
    </div>
  )
}

/* G5-C: Approve opens a short check, then publishes to the space you pick */
export function AgentApproveHost() {
  const id = useStore((s) => s.agentApproveFor)
  const it = useStore((s) => s.items.find((i) => i.id === id))
  const spaces = useStore((s) => s.spaces)
  const toast = useToast()
  const [space, setSpace] = useState<string>('me')
  const [pick, setPick] = useState(false)
  useEffect(() => { if (it) setSpace(it.agentRec?.space ?? 'me') }, [id]) // eslint-disable-line
  const close = () => { set({ agentApproveFor: null }); setPick(false) }
  const open = !!it && agentPending(it)
  const r = it?.agentRec
  const forWho = it ? (it.owner === 'marta' ? 'you' : people[it.owner]?.name ?? 'you') : ''
  const named = it ? it.chapters.filter((c) => !c.unnamed) : []
  const risky = it ? it.chapters.filter((c) => actOf(c)) : []
  const sk = it ? it.skill ?? { ...draftFrom(it), state: 'draft' as const, at: 'just now' } : undefined
  const canPost = spaces.filter((s) => s.id === 'me' || (s.access === 'joined' && s.role && s.role !== 'view')).slice(0, 9)
  const sp = spaces.find((s) => s.id === space)
  const approve = () => {
    if (!it || !sk) return
    const before = { space: it.space, skill: it.skill, agentRec: it.agentRec }
    if (space !== (it.space ?? 'me')) moveToSpace(it.id, space)
    updateItem(it.id, { agentRec: { ...it.agentRec!, approved: true }, skill: { ...sk, state: 'approved', changed: false, approvedAt: 'today' } })
    notifDone(it.id, 'approved')
    close()
    toast({ text: space === 'me' ? 'Guide approved. It stays in Private.' : `Guide approved and published to ${sp?.name}`, icon: Check, action: { label: 'Undo', onClick: () => { updateItem(it.id, before); set((s) => ({ notifs: s.notifs.map((n) => (n.to === it.id ? { ...n, state: 'pending' } : n)) })) } } })
  }
  const rows: { ok: boolean; title: string; sub: string }[] = it && sk ? [
    { ok: named.length === it.chapters.length, title: named.length === it.chapters.length ? `${it.chapters.length} chapters, all named` : `${it.chapters.length - named.length} of ${it.chapters.length} chapters have no name`, sub: it.chapters.map((c) => c.title).join(' · ') },
    { ok: true, title: 'Agent skill drafted', sub: `${sk.mode === 'screen' ? 'On screen' : 'Walk-through'} · ${sk.checks.length} checks · ${sk.never.length} never-do rules` },
    ...(risky.length ? [{ ok: false, title: `${risky.length === 1 ? '1 chapter' : `${risky.length} chapters`} will always ask first`, sub: `“${risky[0].title}” ${actOf(risky[0]) === 'send' ? 'sends something' : actOf(risky[0]) === 'pay' ? 'makes a payment' : actOf(risky[0]) === 'delete' ? 'deletes something' : 'submits something'}, so agents ask before doing it` }] : []),
    { ok: true, title: r?.blurred ? 'No passwords or personal data left' : 'No passwords or personal data spotted', sub: r?.blurred ? `Snaplore blurred ${r.blurred} email addresses in the recording` : 'Snaplore checked every chapter' },
  ] : []
  return (
    <Dialog open={open} onClose={close} width={520}>
      {it && r && (<>
        <div className="flex items-center gap-2.5"><Ic icon={Bot} size={18} /><div className="text-[18px] font-semibold tracking-[-0.2px]">Approve this guide?</div></div>
        <p className="mt-2 text-[14px] leading-[21px] text-secondary">{r.by} recorded it for {forWho} {r.at}. Check these before your team and agents can use it.</p>
        <div className="mt-4 rounded-[12px] border border-line divide-y divide-line">
          {rows.map((x) => (
            <div key={x.title} className="flex items-start gap-3 px-4 py-3">
              <span className={cx('mt-px size-5 rounded-full flex items-center justify-center shrink-0', x.ok ? 'bg-success text-white' : 'bg-warning-subtle text-warning')}>
                <Ic icon={x.ok ? Check : Lock} size={12} />
              </span>
              <div className="min-w-0">
                <div className="text-[14px] font-semibold leading-5">{x.title}</div>
                <div className="text-[12px] leading-4 text-secondary mt-0.5">{x.sub}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 text-[13px] font-medium">Publish to</div>
        <div className="relative mt-1.5">
          <button onClick={() => setPick((v) => !v)} aria-expanded={pick}
            className={cx('press w-full h-10 px-3 rounded-[8px] border bg-white flex items-center gap-2 text-[14px] text-left', pick ? 'border-rec-bright' : 'border-line-strong hover:border-line-hover')}>
            {sp && <Avatar person={sp.id === 'me' ? { initials: '', color: 'grey', icon: Lock } : spaceAvatar(sp)} size={20} />}
            <span className="flex-1 truncate">{sp?.name ?? 'Private'}</span>
            <Ic icon={ChevronDown} size={16} className="text-secondary" />
          </button>
          <AnimatePresence>
            {pick && (
              <OutsideClose onClose={() => setPick(false)} className="absolute z-50 left-0 right-0 top-11 bg-white rounded-[12px] shadow-menu border border-line p-1 max-h-[260px] overflow-y-auto thin-scroll">
                {canPost.map((s) => (
                  <button key={s.id} onClick={() => { setSpace(s.id); setPick(false) }}
                    className="w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] font-medium hover:bg-muted text-left">
                    <Avatar person={s.id === 'me' ? { initials: '', color: 'grey', icon: Lock } : spaceAvatar(s)} size={20} />
                    <span className="flex-1 truncate">{s.name}{s.id === r.space && s.id !== 'me' ? <span className="text-secondary font-normal"> · suggested</span> : null}</span>
                    {s.id === space && <Ic icon={Check} size={16} className="text-rec-bright" />}
                  </button>
                ))}
              </OutsideClose>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-6 flex items-center gap-2">
          <Btn kind="ghost" icon={Trash2} onClick={() => { discardAgent(it, toast); close() }}>Discard</Btn>
          <span className="flex-1" />
          <Btn onClick={close}>Keep as draft</Btn>
          <Btn kind="primary" icon={ShieldCheck} onClick={approve}>Approve and publish</Btn>
        </div>
      </>)}
    </Dialog>
  )
}

/* A list that closes on an outside click; mounted only while open so it never swallows clicks in the dialog */
function OutsideClose({ onClose, className, children }: { onClose: () => void; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return <div ref={ref} className={className}>{children}</div>
}

/* G5-B: a row in Drafts for a guide an agent recorded */
export function AgentDraftRow({ it }: { it: Item }) {
  const toast = useToast()
  const r = it.agentRec!
  const sp = useStore((s) => s.spaces.find((x) => x.id === (r.space ?? 'me')))
  const owner = people[it.owner]
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn() }
  return (
    <div onClick={() => go({ name: 'watch', id: it.id })} className="group h-14 -mx-3 px-3 rounded-[10px] flex items-center text-[14px] cursor-pointer hover:bg-kind-guide-hover">
      <span className="w-[480px] flex items-center gap-3 min-w-0 pr-4">
        <span className="size-5 shrink-0 flex items-center justify-center"><Ic icon={Bot} size={16} className="text-guide" /></span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 min-w-0"><span data-tip={it.title} className="truncate">{it.title}</span>
            <span className="shrink-0 h-5 px-1.5 rounded-[4px] bg-warning-subtle text-warning flex items-center text-[12px] font-medium whitespace-nowrap">Needs approval</span></span>
          <span className="block text-[12px] text-secondary truncate">{r.by} through MCP · {it.chapters.length} chapters{it.chapters.some((c) => actOf(c)) ? ` · ${it.chapters.filter((c) => actOf(c)).length} always asks first` : ''}</span>
        </span>
      </span>
      <span className="w-[200px] flex items-center gap-2 text-[13px] text-secondary min-w-0 pr-3">
        {sp && <Avatar person={sp.id === 'me' ? { initials: '', color: 'grey', icon: Lock } : spaceAvatar(sp)} size={20} />}<span className="truncate">{sp?.name ?? 'Private'}</span>
      </span>
      <span className="w-[200px] flex items-center gap-2 text-[13px] text-secondary min-w-0 pr-3"><Avatar person={owner} size={20} /><span className="truncate">{it.owner === 'marta' ? 'You' : owner.name}</span></span>
      <span className="flex-1 text-[13px] text-secondary">{r.at.replace(/^./, (c) => c.toUpperCase())}</span>
      <span className="flex items-center gap-1.5">
        <Btn kind="ghost" size="sm" onClick={stop(() => discardAgent(it, toast))}>Discard</Btn>
        <Btn kind="primary" size="sm" onClick={stop(() => openAgentApprove(it.id))}>Approve</Btn>
      </span>
    </div>
  )
}

/* Review panel jump */
export const firstAgentGuide = () => get().items.find(agentPending)?.id
