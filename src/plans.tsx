/* Plans (Version B, Ihor Dec 15): Free / Pro / Team / Enterprise, switched in the Review panel and by "Switch to …"
   in the upgrade dialog. Same table, limits and upgrade moments as Version B's domain/plans + features/upgrade.
   - Free: 25 recordings up to 5 min, 3 guides, no Ask, no spaces, "Made with Snaplore" mark
   - Pro: unlimited, Ask on your own content
   - Team: spaces, members, approvals, QR codes, analytics, 3 languages
   - Enterprise: all languages, branding, custom domain, SSO */
import { motion } from 'motion/react'
import { Check, Plus, Sparkles, Users } from 'lucide-react'
import { get, go, set, setPlan, startRecord, useStore } from './store'
import { Badge, Btn, Dialog, Ic, cx, useToast } from './ui'

export type Plan = 'free' | 'pro' | 'team' | 'enterprise'
export const PLAN_ORDER: Plan[] = ['free', 'pro', 'team', 'enterprise']
export const PLAN_LABELS: Record<Plan, string> = { free: 'Free', pro: 'Pro', team: 'Team', enterprise: 'Enterprise' }

export type PlanRowId = 'recordings' | 'guides' | 'search' | 'ask' | 'spaces' | 'qr' | 'languages' | 'branding' | 'mark'
export const PLAN_TABLE: Record<PlanRowId, { label: string; plans: Record<Plan, string> }> = {
  recordings: { label: 'Recordings', plans: { free: '25, up to 5 min each', pro: 'Unlimited', team: 'Unlimited', enterprise: 'Unlimited' } },
  guides: { label: 'Guides', plans: { free: '3 in total', pro: 'Unlimited', team: 'Unlimited', enterprise: 'Unlimited' } },
  search: { label: 'Search across your transcripts', plans: { free: 'Yes', pro: 'Yes', team: 'Yes', enterprise: 'Yes' } },
  ask: { label: 'Ask Snaplore and MCP', plans: { free: 'Not included', pro: 'Your own content', team: 'All spaces you can open', enterprise: 'All spaces you can open' } },
  spaces: { label: 'Spaces, members, approvals', plans: { free: 'Not included', pro: 'Not included', team: 'Yes', enterprise: 'Yes' } },
  qr: { label: 'QR codes, analytics', plans: { free: 'No', pro: 'No', team: 'Yes', enterprise: 'Yes' } },
  languages: { label: 'Languages', plans: { free: 'Original', pro: 'Original', team: '3', enterprise: 'All, with translated voice-over' } },
  branding: { label: 'Branding, custom domain, SSO', plans: { free: 'No', pro: 'No', team: 'No', enterprise: 'Yes' } },
  mark: { label: '“Made with Snaplore” mark', plans: { free: 'Yes', pro: 'No', team: 'No', enterprise: 'No' } },
}
export const PLAN_LIMITS: Record<Plan, { recordings: number; minutes: number; guides: number }> = {
  free: { recordings: 25, minutes: 5, guides: 3 },
  pro: { recordings: Infinity, minutes: Infinity, guides: Infinity },
  team: { recordings: Infinity, minutes: Infinity, guides: Infinity },
  enterprise: { recordings: Infinity, minutes: Infinity, guides: Infinity },
}

type Feature = 'ask' | 'spaces' | 'approvals' | 'qr' | 'analytics' | 'languages3' | 'languagesAll' | 'branding' | 'madeWithMark'
const PRO: Feature[] = ['ask']
const TEAM: Feature[] = [...PRO, 'spaces', 'approvals', 'qr', 'analytics', 'languages3']
const FEATURES: Record<Plan, Feature[]> = { free: ['madeWithMark'], pro: PRO, team: TEAM, enterprise: [...TEAM, 'languagesAll', 'branding'] }
export const planAllows = (plan: Plan, f: Feature) => FEATURES[plan].includes(f)
export const planAtLeast = (plan: Plan, target: Plan) => PLAN_ORDER.indexOf(plan) >= PLAN_ORDER.indexOf(target)
/* Languages per guide, not counting the original (doc G2): Team 3, Enterprise all */
export const langLimit = (plan: Plan) => (planAllows(plan, 'languagesAll') ? Infinity : planAllows(plan, 'languages3') ? 3 : 0)
export const has = (f: Feature) => planAllows(get().plan, f)
/* Team or above: spaces show everywhere */
export const useTeam = () => useStore((s) => planAllows(s.plan, 'spaces'))

/* ---------- Usage (your own recordings and guides) ---------- */
export const usageOf = () => {
  const mine = get().items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta' && i.folder !== '_states')
  return { recordings: mine.filter((i) => i.entity !== 'guide').length, guides: mine.filter((i) => i.entity === 'guide').length }
}
export const isNearLimit = (used: number, limit: number) => Number.isFinite(limit) && used / limit >= 0.8
const usedText = (noun: string, used: number, limit: number) => (used > limit ? `${used} ${noun} (Free includes ${limit})` : `${used} of ${limit} ${noun}`)

/* ---------- Upgrade moments ---------- */
export type UpgradeReason = 'recordings' | 'guides' | 'length' | 'ask' | 'spaces' | 'qr' | 'languages' | 'languagesAll' | 'branding' | 'mark'
type Copy = { to: Exclude<Plan, 'free'>; title: string; line: () => string; reassure?: () => string | undefined; gained: string; rows: PlanRowId[] }
const stays = (noun: string, used: number, limit: number) => (used >= limit ? `Your ${used} ${noun} stay as they are. Only a new one needs Pro.` : undefined)
export const UPGRADE: Record<UpgradeReason, Copy> = {
  guides: {
    to: 'pro', title: 'Keep making guides with Pro',
    line: () => { const u = usageOf().guides, l = PLAN_LIMITS.free.guides; return u > l ? `You have ${u} guides. Free includes ${l}.` : `You’ve made ${u} of ${l} guides on Free.` },
    reassure: () => stays('guides', usageOf().guides, PLAN_LIMITS.free.guides), gained: 'Make as many guides as you like.', rows: ['guides', 'recordings', 'ask', 'mark'],
  },
  recordings: {
    to: 'pro', title: 'Keep recording with Pro',
    line: () => { const u = usageOf().recordings, l = PLAN_LIMITS.free.recordings; return u > l ? `You have ${u} recordings. Free includes ${l}.` : `You’ve used ${u} of ${l} recordings on Free.` },
    reassure: () => stays('recordings', usageOf().recordings, PLAN_LIMITS.free.recordings), gained: 'Record as much as you like, for as long as you like.', rows: ['recordings', 'guides', 'ask', 'mark'],
  },
  length: { to: 'pro', title: 'Record longer with Pro', line: () => `Recordings on Free stop at ${PLAN_LIMITS.free.minutes} minutes.`, gained: 'Record for as long as you need.', rows: ['recordings', 'guides', 'ask', 'mark'] },
  mark: { to: 'pro', title: 'Share without the mark with Pro', line: () => '“Made with Snaplore” shows on what you share on Free.', gained: 'What you share no longer carries the Snaplore mark.', rows: ['mark', 'recordings', 'guides', 'ask'] },
  ask: { to: 'pro', title: 'Ask questions with Pro', line: () => 'Ask Snaplore is part of Pro.', gained: 'Ask anything about your videos, guides and documents.', rows: ['ask', 'recordings', 'guides', 'mark'] },
  spaces: { to: 'team', title: 'Share spaces with your team on Team', line: () => 'Spaces, members and approvals are part of Team.', gained: 'Your team’s spaces are in the sidebar.', rows: ['spaces', 'ask', 'qr', 'languages'] },
  qr: { to: 'team', title: 'Print QR codes with Team', line: () => 'QR codes are part of Team.', gained: 'QR codes are in Share, ready to print.', rows: ['qr', 'spaces', 'ask', 'languages'] },
  languages: { to: 'team', title: 'Translate guides with Team', line: () => 'Translations are part of Team.', gained: 'Each guide can now have up to 3 languages.', rows: ['languages', 'spaces', 'ask', 'qr'] },
  languagesAll: { to: 'enterprise', title: 'Add every language with Enterprise', line: () => 'Team includes 3 languages per guide.', gained: 'Add as many languages to a guide as you like.', rows: ['languages', 'branding'] },
  branding: { to: 'enterprise', title: 'Make it yours with Enterprise', line: () => 'Branding, a custom domain and SSO are part of Enterprise.', gained: 'Set up your brand, domain and sign-in in Settings.', rows: ['branding', 'languages', 'spaces', 'qr'] },
}

/* Open the upgrade moment; `then` carries on with what it interrupted once the plan allows it */
export const openUpgrade = (reason: UpgradeReason, then?: () => void) => set({ upgrade: { reason, then } })

/* Gates: run `fn` now if the plan allows it, else open the upgrade moment that carries on with it */
export function gateRecording(fn: () => void) {
  const s = get()
  if (usageOf().recordings >= PLAN_LIMITS[s.plan].recordings) openUpgrade('recordings', fn)
  else fn()
}
/* Record (any entry point): Free's 25 recordings first */
export const record = (space?: string) => gateRecording(() => startRecord(space))

export function gateGuide(fn: () => void) {
  const s = get()
  if (usageOf().guides >= PLAN_LIMITS[s.plan].guides) openUpgrade('guides', fn)
  else fn()
}
export function gateFeature(f: Feature, reason: UpgradeReason, fn: () => void) {
  if (has(f)) fn()
  else openUpgrade(reason, fn)
}

export { setPlan }

function UpgradeHost() {
  const up = useStore((s) => s.upgrade)
  const plan = useStore((s) => s.plan)
  const toast = useToast()
  if (!up) return null
  const c = UPGRADE[up.reason]
  const close = () => set({ upgrade: null })
  const to = PLAN_LABELS[c.to]
  const rows = c.rows.map((id) => PLAN_TABLE[id]).filter((r) => r.plans[plan] !== r.plans[c.to])
  const reassure = c.reassure?.()
  const switchPlan = () => {
    set({ plan: c.to, upgrade: null })
    toast({ text: `You’re on ${to}. ${c.gained}`, icon: Check })
    up.then?.()
  }
  return (
    <Dialog open onClose={close} width={520} layer="upgrade">
      <div className="flex flex-col items-center text-center">
        <span className="size-12 rounded-[12px] bg-rec-subtle text-rec flex items-center justify-center"><Ic icon={Sparkles} size={22} /></span>
        <div className="text-[18px] font-semibold mt-4">{c.title}</div>
        <div className="text-[14px] text-secondary mt-1">{c.line()}</div>
        {reassure && <div className="text-[12px] text-secondary mt-2 max-w-[400px]">{reassure}</div>}
      </div>
      {rows.length > 0 && (
        <table className="w-full mt-5 border-separate border-spacing-0 text-left text-[13px] leading-[18px]">
          <thead><tr className="text-[12px]">
            <td />
            <th className="px-3 pt-3 pb-2 font-medium text-secondary">{PLAN_LABELS[plan]} · your plan</th>
            <th className="px-3 pt-3 pb-2 font-semibold text-rec rounded-t-[12px] border-x border-t border-rec/25 bg-rec-subtle/40">{to}</th>
          </tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.label}>
              <th className="border-t border-line py-2 pr-3 font-normal text-secondary align-top">{r.label}</th>
              <td className="border-t border-line px-3 py-2 align-top">{r.plans[plan]}</td>
              <td className={cx('border-t border-line px-3 py-2 align-top font-medium border-x border-x-rec/25 bg-rec-subtle/40', i === rows.length - 1 && 'rounded-b-[12px] border-b border-b-rec/25')}>
                <span className="inline-flex items-start gap-1.5"><Ic icon={Check} size={14} className="text-rec mt-0.5 shrink-0" />{r.plans[c.to]}</span>
              </td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <div className="mt-6 flex flex-col gap-1.5">
        <Btn kind="primary" className="w-full" onClick={switchPlan}>Switch to {to} <Badge tone="neutral">Prototype</Badge></Btn>
        <Btn kind="ghost" className="w-full" onClick={close}>Not now</Btn>
      </div>
    </Dialog>
  )
}

/* A small plan tag ("Team"), next to something the plan doesn't have yet */
export const PlanTag = ({ plan }: { plan: string }) => <span className="h-5 px-1.5 rounded-[6px] bg-rec-subtle text-rec text-[11px] font-semibold flex items-center shrink-0">{plan}</span>

/* Sidebar below Team: Spaces heading with + (opens the upgrade), and one row "Share with your team · Team" */
export function TeamTeaser() {
  const r = useStore((s) => s.route)
  const here = r.name === 'spaces'
  return (
    <div className="shrink-0">
      <div className="h-7 px-2.5 flex items-center text-[12px] font-medium text-secondary">
        <span className="flex-1">Spaces</span>
        <button onClick={() => openUpgrade('spaces', () => set({ newSpace: true }))} aria-label="New space" title="New space" className="size-6 rounded-[6px] flex items-center justify-center hover:bg-muted hover:text-ink"><Ic icon={Plus} size={14} /></button>
      </div>
      <button onClick={() => go({ name: 'spaces' })} className={cx('h-8 w-full pl-2.5 pr-1.5 rounded-[8px] flex items-center gap-2 text-[14px] text-left', here ? 'bg-muted font-medium' : 'text-secondary hover:bg-subtle hover:text-ink')}>
        <span className="flex-1 truncate">Share with your team</span><PlanTag plan="Team" />
      </button>
    </div>
  )
}

/* A space page, All spaces or a space folder below Team: what Team adds, and the way to it */
export function TeamPreview() {
  const plan = useStore((s) => s.plan)
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-[560px] px-8 pt-24 text-center flex flex-col items-center">
        <span className="size-14 rounded-[14px] bg-muted flex items-center justify-center"><Ic icon={Users} size={24} /></span>
        <h1 className="text-[24px] font-bold tracking-[-0.3px] mt-5">Share spaces with your team</h1>
        <p className="text-[14px] text-secondary mt-2">Spaces, members and approvals come with Team. You’re on {PLAN_LABELS[plan]}, so everything you make is in Private.</p>
        <ul className="mt-6 flex flex-col gap-2 text-[14px] text-left">
          {['A space for each team or topic, with its own folders', 'Invite colleagues as admins, editors or viewers', 'Approvals before a document goes out', 'QR codes, analytics and 3 languages per guide'].map((t) => (
            <li key={t} className="flex items-center gap-2"><Ic icon={Check} size={16} className="text-rec shrink-0" />{t}</li>
          ))}
        </ul>
        <div className="mt-7 flex gap-2">
          <Btn onClick={() => go({ name: 'library', space: 'me' })}>Open Private</Btn>
          <Btn kind="primary" onClick={() => openUpgrade('spaces')}>Upgrade to Team</Btn>
        </div>
      </motion.div>
    </div>
  )
}

/* Settings › Plan and billing: the whole table, your plan marked, and the next step */
const NEXT: Partial<Record<Plan, UpgradeReason>> = { free: 'recordings', pro: 'spaces', team: 'branding' }
export function PlanSettings() {
  const plan = useStore((s) => s.plan)
  useStore((s) => s.items)
  const u = usageOf()
  const L = PLAN_LIMITS[plan]
  const bar = (v: number) => <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-2"><div className={cx('h-full rounded-full', v >= 0.8 ? 'bg-warning' : 'bg-rec-bright')} style={{ width: `${Math.min(100, v * 100)}%` }} /></div>
  const next = NEXT[plan]
  return (
    <div className="w-[720px] flex flex-col gap-8">
      <div className="rounded-[16px] border border-line-strong p-6">
        <div className="flex items-center gap-3">
          <span className="flex-1 text-[18px] font-semibold">You are on {PLAN_LABELS[plan]}.</span>
          {next && <Btn kind="primary" icon={Sparkles} onClick={() => openUpgrade(next)}>Upgrade to {PLAN_LABELS[UPGRADE[next].to]}</Btn>}
        </div>
        {plan === 'free' && <>
          <div className="mt-4"><div className="flex text-[14px]"><span className="flex-1 font-medium">Recordings</span><span className="text-secondary">{usedText('recordings', u.recordings, L.recordings)}</span></div>{bar(u.recordings / L.recordings)}</div>
          <div className="mt-3"><div className="flex text-[14px]"><span className="flex-1 font-medium">Guides</span><span className="text-secondary">{usedText('guides', u.guides, L.guides)}</span></div>{bar(u.guides / L.guides)}</div>
        </>}
      </div>
      <table className="w-full border-separate border-spacing-0 text-[13px] leading-[18px]">
        <thead><tr>
          <th className="text-left py-2 pr-3 font-normal text-secondary">Feature</th>
          {PLAN_ORDER.map((p) => (
            <th key={p} className={cx('px-3 py-2 text-left font-semibold', p === plan && 'bg-rec-subtle/40 rounded-t-[10px]')}>
              {PLAN_LABELS[p]}{p === plan && <span className="block text-[11px] font-semibold text-rec">Your plan</span>}
            </th>
          ))}
        </tr></thead>
        <tbody>{(Object.keys(PLAN_TABLE) as PlanRowId[]).map((id) => (
          <tr key={id}>
            <th className="text-left border-t border-line py-2 pr-3 font-normal text-secondary align-top">{PLAN_TABLE[id].label}</th>
            {PLAN_ORDER.map((p) => <td key={p} className={cx('border-t border-line px-3 py-2 align-top', p === plan && 'bg-rec-subtle/40 font-medium')}>{PLAN_TABLE[id].plans[p]}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

/* Sidebar usage line on Free only: "7 of 25 recordings · 1 of 3 guides · Upgrade" (amber near the limit) */
export function UsageLine() {
  const plan = useStore((s) => s.plan)
  useStore((s) => s.items)
  if (plan !== 'free') return null
  const u = usageOf(), L = PLAN_LIMITS.free
  const near = isNearLimit(u.recordings, L.recordings) || isNearLimit(u.guides, L.guides)
  const reason: UpgradeReason = u.guides / L.guides >= u.recordings / L.recordings ? 'guides' : 'recordings'
  return (
    <p className={cx('mx-1 mb-1 px-2.5 py-2 rounded-[8px] text-[12px] leading-4 shrink-0', near ? 'bg-warning-subtle text-warning' : 'text-secondary')}>
      {usedText('recordings', u.recordings, L.recordings)} · {usedText('guides', u.guides, L.guides)}{' '}
      <button onClick={() => openUpgrade(reason)} className="font-semibold text-rec hover:underline">Upgrade</button>
    </p>
  )
}

export function PlanHosts() { return <UpgradeHost /> }
