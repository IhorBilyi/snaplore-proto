/* Settings › Plan and billing, the parts of today's app the redesign was missing (doc S19, Ihor Dec 18):
   plan details (cost, seats, billing cycle, next payment estimate), plan usage bars, payment method, billing history
   and Cancel subscription. Cancel takes effect at the end of the paid period: until then the plan keeps working, a
   banner says when it ends, and Resume undoes it. Enterprise is a contract, so it is ended with the account manager. */
import { useState } from 'react'
import { AlertTriangle, Check, CreditCard, Download, FileText, RotateCcw } from 'lucide-react'
import { get, set, setPlan, useStore } from './store'
import { Badge, Btn, Dialog, Ic, cx, useToast } from './ui'
import { PLAN_LABELS, PLAN_LIMITS, type Plan, isNearLimit, usageOf } from './plans'

type Paid = Exclude<Plan, 'free'>
/* € per seat per month, by billing cycle (yearly = 20% off, billed once a year) */
export const PRICE: Record<Paid, { monthly: number; yearly: number }> = {
  pro: { monthly: 12, yearly: 10 }, team: { monthly: 20, yearly: 16 }, enterprise: { monthly: 32, yearly: 32 },
}
/* Seats paid for (Pro is one person); grows with members if the workspace has more */
const SEATS_BOUGHT: Record<Paid, number> = { pro: 1, team: 15, enterprise: 50 }
const STORAGE_GB: Record<Plan, number> = { free: 5, pro: 100, team: 1000, enterprise: Infinity }
const STORAGE_USED: Record<Plan, number> = { free: 1.8, pro: 23.6, team: 386, enterprise: 2140 }
const ASK_LIMIT: Record<Plan, number> = { free: 0, pro: 500, team: 2000, enterprise: Infinity }
const ASK_USED: Record<Plan, number> = { free: 0, pro: 142, team: 1688, enterprise: 5310 }
const NEXT_DATE = { monthly: 'Jan 1, 2027', yearly: 'Sep 1, 2027' }

const eur = (n: number) => `€${n.toLocaleString('en-GB')}`
const gb = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n % 1000 ? 1 : 0)} TB` : `${n} GB`)

export function useSeats(plan: Plan) {
  const users = useStore((s) => s.users)
  if (plan === 'free') return { used: 1, bought: 1 }
  const used = plan === 'pro' ? 1 : users.filter((u) => u.status !== 'deactivated').length
  return { used, bought: Math.max(used, SEATS_BOUGHT[plan]) }
}

/* ---------- Plan details ---------- */
export function PlanDetails({ plan }: { plan: Paid }) {
  const billing = useStore((s) => s.billing)
  const toast = useToast()
  const seats = useSeats(plan)
  const per = PRICE[plan][billing.cycle]
  const yearly = billing.cycle === 'yearly'
  const total = per * seats.bought * (yearly ? 12 : 1)
  const ends = NEXT_DATE[billing.cycle]
  const switchCycle = () => {
    const to = yearly ? 'monthly' : 'yearly'
    set((s) => ({ billing: { ...s.billing, cycle: to } }))
    toast({ text: to === 'yearly' ? 'Switched to yearly billing. You save 20% from your next payment.' : 'Switched to monthly billing from your next payment.', icon: Check })
  }
  const fact = (label: string, value: React.ReactNode, sub?: React.ReactNode) => (
    <div className="min-w-0">
      <div className="text-[12px] font-medium text-secondary">{label}</div>
      <div className="text-[15px] font-semibold mt-1">{value}</div>
      {sub && <div className="text-[12px] text-secondary mt-0.5">{sub}</div>}
    </div>
  )
  return (
    <div className="grid grid-cols-4 gap-6 mt-5 pt-5 border-t border-divider">
      {fact('Price', plan === 'enterprise' ? `${eur(per)} · contract` : eur(per), `${plan === 'pro' ? 'A month' : 'Per seat a month'}${yearly && plan !== 'enterprise' ? ', 20% off' : ''}`)}
      {fact('Seats', plan === 'pro' ? '1 person' : `${seats.used} of ${seats.bought} in use`, plan === 'pro' ? 'Just you' : 'Extra seats are prorated to the day')}
      {fact('Billing cycle', yearly ? 'Yearly' : 'Monthly',
        plan === 'enterprise' ? 'Invoiced, paid within 30 days'
          : <button onClick={switchCycle} className="font-medium text-rec hover:underline">{yearly ? 'Switch to monthly' : 'Save 20% with yearly'}</button>)}
      {billing.cancelled
        ? fact('Plan ends', ends, 'No more payments')
        : fact('Next payment · estimate', `${eur(total)} on ${ends}`, plan === 'pro' ? '1 seat' : `${seats.bought} seats × ${eur(per)}${yearly ? ' × 12 months' : ''}`)}
    </div>
  )
}

/* Banner on top of the plan card once the subscription is cancelled */
export function CancelledBanner({ plan }: { plan: Paid }) {
  const billing = useStore((s) => s.billing)
  const toast = useToast()
  if (!billing.cancelled) return null
  const resume = () => { set((s) => ({ billing: { ...s.billing, cancelled: false } })); toast({ text: `Subscription resumed. ${PLAN_LABELS[plan]} carries on as before.`, icon: Check }) }
  return (
    <div className="mb-5 rounded-[12px] bg-warning-subtle text-warning px-4 py-3 flex items-center gap-3">
      <Ic icon={AlertTriangle} size={18} className="shrink-0" />
      <div className="flex-1 text-[14px] leading-5">
        <span className="font-semibold">Your {PLAN_LABELS[plan]} plan ends on {NEXT_DATE[billing.cycle]}.</span>{' '}
        <span className="text-ink">After that the workspace moves to Free. Nothing you made is deleted.</span>
      </div>
      <Btn size="sm" kind="secondary" icon={RotateCcw} onClick={resume}>Resume subscription</Btn>
    </div>
  )
}

/* ---------- Plan usage ---------- */
function UsageBar({ label, used, limit, text }: { label: string; used: number; limit: number; text: string }) {
  const unlimited = !Number.isFinite(limit)
  const v = unlimited ? 0 : used / limit
  const near = isNearLimit(used, limit)
  return (
    <div>
      <div className="flex text-[14px]">
        <span className="flex-1 font-medium">{label}</span>
        <span className={cx(near ? 'text-warning font-medium' : 'text-secondary')}>{text}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-2">
        {!unlimited && <div className={cx('h-full rounded-full', near ? 'bg-warning' : 'bg-rec-bright')} style={{ width: `${Math.min(100, v * 100)}%` }} />}
      </div>
    </div>
  )
}

export function PlanUsage({ plan }: { plan: Plan }) {
  useStore((s) => s.items)
  const seats = useSeats(plan)
  const u = usageOf()
  const L = PLAN_LIMITS[plan]
  const of = (n: number, l: number, noun: string) => (Number.isFinite(l) ? `${n.toLocaleString('en-GB')} of ${l.toLocaleString('en-GB')} ${noun}` : `${n.toLocaleString('en-GB')} ${noun} · no limit`)
  return (
    <section>
      <h2 className="text-[16px] font-semibold">Plan usage</h2>
      <p className="text-[13px] text-secondary mt-0.5">{plan === 'free' ? 'Free limits never reset. Upgrade to lift them.' : 'Ask questions reset on the 1st of each month.'}</p>
      <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-5">
        {plan === 'free' ? <>
          <UsageBar label="Recordings" used={u.recordings} limit={L.recordings} text={of(u.recordings, L.recordings, 'recordings')} />
          <UsageBar label="Guides" used={u.guides} limit={L.guides} text={of(u.guides, L.guides, 'guides')} />
        </> : <>
          {plan !== 'pro' && <UsageBar label="Seats" used={seats.used} limit={seats.bought} text={`${seats.used} of ${seats.bought} seats`} />}
          <UsageBar label="Ask Snaplore questions" used={ASK_USED[plan]} limit={ASK_LIMIT[plan]} text={of(ASK_USED[plan], ASK_LIMIT[plan], 'this month')} />
        </>}
        <UsageBar label="Storage" used={STORAGE_USED[plan]} limit={STORAGE_GB[plan]} text={Number.isFinite(STORAGE_GB[plan]) ? `${gb(STORAGE_USED[plan])} of ${gb(STORAGE_GB[plan])}` : `${gb(STORAGE_USED[plan])} · no limit`} />
      </div>
    </section>
  )
}

/* ---------- Payment method + billing history ---------- */
export function PaymentMethod({ plan }: { plan: Paid }) {
  const toast = useToast()
  return (
    <section>
      <h2 className="text-[16px] font-semibold">Payment method</h2>
      <div className="mt-3 rounded-[12px] border border-line-strong px-4 h-16 flex items-center gap-3">
        {plan === 'enterprise' ? <>
          <span className="size-9 rounded-[8px] bg-muted flex items-center justify-center"><Ic icon={FileText} size={18} /></span>
          <div className="flex-1"><div className="text-[14px] font-medium">Bank transfer on invoice</div><div className="text-[12px] text-secondary">Sent to finance@acme.com · net 30</div></div>
          <Btn size="sm" onClick={() => toast({ text: 'Your account manager will get in touch', icon: Check })}>Change</Btn>
        </> : <>
          <span className="h-8 w-12 rounded-[6px] bg-[#1a1f71] text-white text-[11px] font-bold italic flex items-center justify-center">VISA</span>
          <div className="flex-1"><div className="text-[14px] font-medium">Visa ending in 4242</div><div className="text-[12px] text-secondary">Expires 08 / 2028 · billing@acme.com</div></div>
          <Btn size="sm" icon={CreditCard} onClick={() => toast({ text: 'Card updated', icon: Check })}>Update card</Btn>
        </>}
      </div>
    </section>
  )
}

const MONTHS = ['Dec 1, 2026', 'Nov 1, 2026', 'Oct 1, 2026', 'Sep 1, 2026', 'Aug 1, 2026', 'Jul 1, 2026']
export function BillingHistory({ plan }: { plan: Paid }) {
  const toast = useToast()
  const cycle = useStore((s) => s.billing.cycle)
  const seats = useSeats(plan)
  const per = PRICE[plan][cycle]
  const rows = plan === 'enterprise' || cycle === 'yearly'
    ? [{ date: 'Sep 1, 2026', what: `${PLAN_LABELS[plan]} · yearly · ${seats.bought} seats`, amount: per * seats.bought * 12 }, { date: 'Sep 1, 2025', what: `${PLAN_LABELS[plan]} · yearly · ${Math.max(1, seats.bought - 3)} seats`, amount: per * Math.max(1, seats.bought - 3) * 12 }]
    : MONTHS.map((date, i) => { const n = plan === 'pro' ? 1 : Math.max(1, seats.bought - Math.floor(i / 2)); return { date, what: `${PLAN_LABELS[plan]} · monthly · ${n} ${n === 1 ? 'seat' : 'seats'}`, amount: per * n } })
  return (
    <section>
      <h2 className="text-[16px] font-semibold">Billing history</h2>
      <table className="w-full mt-3 text-[14px] border-separate border-spacing-0">
        <thead><tr className="text-[12px] text-secondary text-left">
          <th className="font-medium pb-2 w-[140px]">Date</th><th className="font-medium pb-2">Description</th><th className="font-medium pb-2 w-[100px]">Amount</th><th className="font-medium pb-2 w-[80px]">Status</th><th className="w-10" />
        </tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.date} className="group">
            <td className="border-t border-divider h-11">{r.date}</td>
            <td className="border-t border-divider text-secondary">{r.what}</td>
            <td className="border-t border-divider tabular-nums">{eur(r.amount)}</td>
            <td className="border-t border-divider"><Badge tone="green">Paid</Badge></td>
            <td className="border-t border-divider text-right">
              <button aria-label={`Download invoice ${r.date}`} title="Download PDF" onClick={() => toast({ text: `Invoice for ${r.date} downloaded`, icon: Download })}
                className="press size-8 rounded-[8px] inline-flex items-center justify-center hover:bg-muted"><Ic icon={Download} size={16} /></button>
            </td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  )
}

/* ---------- Cancel subscription ---------- */
const REASONS = ['Too expensive', 'Missing a feature we need', 'We use another tool', 'Only needed it for a project', 'Something else']
const LOSES: Record<Paid, string[]> = {
  pro: ['Ask Snaplore stops', 'New recordings are limited to 25, up to 5 minutes each, and 3 guides', 'What you share carries the “Made with Snaplore” mark'],
  team: ['Spaces, members and approvals stop: everything moves to each owner’s Private', 'QR codes, analytics and translations stop', 'Ask Snaplore stops, and Free limits apply to new recordings and guides'],
  enterprise: [],
}

export function CancelSubscription({ plan }: { plan: Paid }) {
  const billing = useStore((s) => s.billing)
  const [open, setOpen] = useState(false)
  const toast = useToast()
  if (billing.cancelled) return null
  if (plan === 'enterprise') return (
    <section className="border-t border-divider pt-6">
      <h2 className="text-[16px] font-semibold">Cancel subscription</h2>
      <p className="text-[13px] text-secondary mt-0.5">Enterprise is a yearly contract. To change or end it, talk to your account manager.</p>
      <Btn className="mt-3" onClick={() => toast({ text: 'Message sent to your account manager', icon: Check })}>Contact account manager</Btn>
    </section>
  )
  return (
    <section className="border-t border-divider pt-6">
      <h2 className="text-[16px] font-semibold">Cancel subscription</h2>
      <p className="text-[13px] text-secondary mt-0.5">{PLAN_LABELS[plan]} keeps working until {NEXT_DATE[billing.cycle]}, the end of what you’ve paid for. Then the workspace moves to Free.</p>
      <Btn className="mt-3 !text-danger" onClick={() => setOpen(true)}>Cancel subscription</Btn>
      <CancelDialog plan={plan} open={open} onClose={() => setOpen(false)} />
    </section>
  )
}

function CancelDialog({ plan, open, onClose }: { plan: Paid; open: boolean; onClose: () => void }) {
  const cycle = useStore((s) => s.billing.cycle)
  const [reason, setReason] = useState<string | null>(null)
  const toast = useToast()
  const ends = NEXT_DATE[cycle]
  const confirm = () => {
    set((s) => ({ billing: { ...s.billing, cancelled: true } }))
    onClose(); setReason(null)
    toast({ text: `Subscription cancelled. ${PLAN_LABELS[plan]} stays on until ${ends}.`, icon: Check })
  }
  const downgrade = () => {
    onClose()
    setPlan('pro')
    toast({ text: `You’re on Pro now. ${eur(PRICE.pro[get().billing.cycle])} a month, and Team’s unused days are credited.`, icon: Check })
  }
  return (
    <Dialog open={open} onClose={onClose} width={480}>
      <div className="text-[18px] font-semibold">Cancel your {PLAN_LABELS[plan]} subscription?</div>
      <p className="text-[14px] text-secondary mt-1">You keep {PLAN_LABELS[plan]} until <span className="text-ink font-medium">{ends}</span>. You won’t be charged again. After that:</p>
      <ul className="mt-3 flex flex-col gap-2 text-[14px]">
        {LOSES[plan].map((l) => <li key={l} className="flex gap-2"><span className="mt-[7px] size-1.5 rounded-full bg-secondary shrink-0" />{l}</li>)}
        <li className="flex gap-2"><Ic icon={Check} size={16} className="text-success mt-0.5 shrink-0" />Nothing is deleted. You can still open everything you made.</li>
      </ul>
      <div className="mt-5 text-[13px] font-medium">Why are you cancelling? <span className="text-secondary font-normal">Optional</span></div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {REASONS.map((r) => (
          <button key={r} onClick={() => setReason(reason === r ? null : r)} aria-pressed={reason === r}
            className={cx('press h-8 px-3 rounded-full border text-[13px]', reason === r ? 'border-rec bg-rec-subtle text-rec font-medium' : 'border-line-strong hover:bg-subtle')}>{r}</button>
        ))}
      </div>
      {plan === 'team' && (
        <div className="mt-5 rounded-[12px] bg-subtle px-4 py-3 text-[13px] flex items-center gap-3">
          <span className="flex-1">Working on your own now? Pro keeps Ask and unlimited recording for {eur(PRICE.pro[cycle])} a month.</span>
          <button onClick={downgrade} className="font-semibold text-rec hover:underline whitespace-nowrap">Switch to Pro</button>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        <Btn onClick={onClose}>Keep {PLAN_LABELS[plan]}</Btn>
        <Btn kind="danger" onClick={confirm}>Cancel subscription</Btn>
      </div>
    </Dialog>
  )
}

