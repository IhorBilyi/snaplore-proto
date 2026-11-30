import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft, ArrowRight, Bell, CreditCard, Download, FolderKanban, Home, Lock, Plug, Puzzle, RotateCw, Search, Settings, Shield, Star, Users, X, Plus,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Ic, Quote, cx, fmt } from './ui'
import { set, useStore } from './store'

export function BrowserWindow({ children, hostContent }: { children: ReactNode; hostContent: ReactNode }) {
  const s = useStore((s) => s)
  const recording = ['countdown', 'recording', 'paused', 'saving'].includes(s.phase)
  const url = s.activeTab === 'host' ? 'app.acme.com/settings/billing' : appUrl(s)
  // The Snaplore app itself is shown as the real product, without browser chrome
  const chrome = s.activeTab === 'host'
  return (
    <div className="absolute inset-0 flex flex-col bg-white overflow-hidden">
      {chrome && <>
      {/* Tab strip */}
      <div className="h-[38px] bg-[#e3e2e2] flex items-end pl-[78px] pr-2 relative select-none shrink-0">
        <div className="absolute left-3.5 top-[13px] flex gap-2">
          <span className="size-3 rounded-full bg-[#ff5f57]" /><span className="size-3 rounded-full bg-[#febc2e]" /><span className="size-3 rounded-full bg-[#28c840]" />
        </div>
        <Tab active={s.activeTab === 'host'} onClick={() => set({ activeTab: 'host' })} icon={<AcmeFav />} title="Billing · Acme" rec={recording} />
        <AnimatePresence>
          {s.appTab && (
            <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 'auto', opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="overflow-hidden">
              <Tab active={s.activeTab === 'app'} onClick={() => set({ activeTab: 'app' })} icon={<Quote size={14} />} title={appTitle(s)}
                onClose={() => set({ appTab: false, activeTab: 'host' })} />
            </motion.div>
          )}
        </AnimatePresence>
        <button className="size-7 mb-1.5 ml-1 rounded-full hover:bg-black/5 flex items-center justify-center text-[#555]"
          onClick={() => set({ appTab: true, activeTab: 'app', route: { name: 'library' } })} title="New tab (opens your Snaplore library)">
          <Ic icon={Plus} size={16} />
        </button>
      </div>
      {/* Toolbar */}
      <div className="h-[46px] bg-white border-b border-[#e3e2e2] flex items-center gap-1 px-2 shrink-0 relative z-[61]">
        <TB icon={ArrowLeft} /><TB icon={ArrowRight} /><TB icon={RotateCw} />
        <div className="flex-1 mx-2 h-[34px] rounded-full bg-[#f1f0f0] flex items-center px-3.5 gap-2.5 text-[14px] text-[#3a3a3a]">
          <Ic icon={Lock} size={14} className="text-[#666]" />
          <span className="truncate">{url}</span>
          <span className="flex-1" />
          <Ic icon={Star} size={15} className="text-[#666]" />
        </div>
        <TB icon={Puzzle} />
        {/* Snaplore extension icon */}
        <button onClick={() => {
          if (recording) { if (s.phase === 'recording' || s.phase === 'paused') set({ chapterWindow: true, phase: 'paused', activeTab: 'host' }) }
          else set({ popup: !s.popup, activeTab: 'host' })
        }}
          className={cx('relative size-8 rounded-full flex items-center justify-center transition-colors', s.popup ? 'bg-[#e8e7e7]' : 'hover:bg-[#efefef]')}
          title={recording ? 'Snaplore · open chapters' : 'Snaplore'}>
          <Quote size={17} />
          {recording && (
            <span className="absolute -bottom-0.5 -right-1.5 bg-rec-bright text-white text-[9px] font-semibold rounded-[4px] px-1 leading-[13px] tnum">
              {s.phase === 'countdown' ? s.countdown : fmt(s.time)}
            </span>
          )}
          {!recording && !s.popup && s.phase === 'idle' && !s.appTab && <Hint />}
        </button>
        <div className="size-7 ml-1 rounded-full bg-[#e7e0fa] text-[#5b3a9e] text-[12px] font-medium flex items-center justify-center">M</div>
      </div>
      </>}
      <div className="flex-1 relative min-h-0">
        <div className={cx('absolute inset-0', s.activeTab !== 'host' && 'invisible')}>{hostContent}</div>
        {s.activeTab === 'app' && <div className="absolute inset-0">{children}</div>}
      </div>
    </div>
  )
}

function Hint() {
  return (
    <motion.span initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
      className="absolute top-[42px] right-[-6px] whitespace-nowrap bg-inverse text-white text-[12px] font-medium rounded-[8px] px-2.5 py-1.5 shadow-tip pointer-events-none">
      <span className="absolute -top-1 right-4 size-2 bg-inverse rotate-45" />
      Start here: click Snaplore
    </motion.span>
  )
}

const appTitle = (s: ReturnType<typeof useStore<any>>) => {
  const r = s.route
  if (r.name === 'finish') return 'Saving · Snaplore'
  if (r.name === 'watch') return (s.items.find((i: any) => i.id === r.id)?.title ?? 'Snaplore')
  return 'Library · Snaplore'
}
const appUrl = (s: any) => {
  const r = s.route
  if (r.name === 'watch' || r.name === 'finish') {
    const it = s.items.find((i: any) => i.id === (r.name === 'watch' ? r.id : s.lastId))
    return `snaplore.com/r/${it?.slug ?? 'new'}${r.name === 'watch' && r.format && r.format !== 'video' ? `?view=${r.format}` : ''}`
  }
  return r.view === 'trash' ? 'snaplore.com/trash' : r.folder ? `snaplore.com/library/${r.folder}` : 'snaplore.com/library'
}

function Tab({ active, title, icon, onClick, onClose, rec }: { active: boolean; title: string; icon: ReactNode; onClick: () => void; onClose?: () => void; rec?: boolean }) {
  return (
    <div onClick={onClick}
      className={cx('relative h-[32px] w-[220px] rounded-t-[10px] flex items-center gap-2 px-3 text-[12.5px] cursor-default',
        active ? 'bg-white text-[#1f1f1f]' : 'text-[#444] hover:bg-white/50')}>
      {icon}
      <span className="truncate flex-1">{title}</span>
      {rec && <span className="size-2 rounded-full bg-rec-bright animate-pulse" title="Recording" />}
      <button onClick={(e) => { e.stopPropagation(); onClose?.() }} className="size-5 rounded-full hover:bg-black/10 flex items-center justify-center text-[#555]"><Ic icon={X} size={12} /></button>
    </div>
  )
}
function TB({ icon }: { icon: typeof Lock }) {
  return <button className="size-8 rounded-full hover:bg-[#efefef] flex items-center justify-center text-[#555]"><Ic icon={icon} size={17} /></button>
}
const AcmeFav = () => <span className="size-4 rounded-[4px] bg-[#2b2929] text-white text-[10px] font-bold flex items-center justify-center">A</span>

/* ============ Acme host page (what's being recorded) ============ */
export function HostPage() {
  const nav = [['Overview', Home], ['Projects', FolderKanban], ['Team', Users], ['Integrations', Plug], ['Settings', Settings], ['Billing', CreditCard], ['Security', Shield]] as const
  return (
    <div className="absolute inset-0 flex bg-white font-sans text-[#1d1d1f]">
      <aside className="w-[240px] border-r border-[#eee] p-5 flex flex-col gap-1 shrink-0">
        <div className="text-[19px] font-semibold mb-5 flex items-center gap-2"><span className="size-7 rounded-[8px] bg-[#2b2929] text-white text-[14px] font-bold flex items-center justify-center">A</span>Acme</div>
        {nav.map(([n, I]) => (
          <div key={n} className={cx('h-9 px-3 rounded-[8px] flex items-center gap-2.5 text-[14px]', n === 'Billing' ? 'bg-[#f1f0f0] font-medium' : 'text-[#555]')}>
            <Ic icon={I} size={16} />{n}
          </div>
        ))}
      </aside>
      <main className="flex-1 overflow-auto thin-scroll">
        <div className="h-14 border-b border-[#eee] flex items-center px-8 gap-3">
          <div className="h-9 w-[320px] rounded-[8px] bg-[#f6f6f6] flex items-center gap-2 px-3 text-[#888] text-[14px]"><Ic icon={Search} size={15} />Search Acme</div>
          <span className="flex-1" /><Ic icon={Bell} size={18} className="text-[#666]" />
        </div>
        <div className="max-w-[880px] px-10 py-9">
          <div className="text-[13px] text-[#888]">Settings / Billing</div>
          <h1 className="text-[28px] font-semibold mt-1">Billing</h1>
          <p className="text-[#666] mt-1">Manage your plan, payment method and invoices.</p>
          <div className="grid grid-cols-2 gap-4 mt-7">
            <Card title="Current plan">
              <div className="text-[22px] font-semibold">Business <span className="text-[14px] font-normal text-[#888]">· €49 / seat / month</span></div>
              <div className="text-[13px] text-[#666] mt-1">12 seats · renews Dec 1, 2026</div>
              <div className="flex gap-2 mt-4"><HB primary>Change plan</HB><HB>Manage seats</HB></div>
            </Card>
            <Card title="Payment method">
              <div className="flex items-center gap-3"><span className="h-8 w-12 rounded-[6px] bg-[#1a1f71] text-white text-[11px] font-bold flex items-center justify-center italic">VISA</span>
                <div><div className="font-medium">Visa ending in 4242</div><div className="text-[13px] text-[#888]">Expires 08 / 2028</div></div></div>
              <div className="flex gap-2 mt-4"><HB>Update card</HB></div>
            </Card>
          </div>
          <Card title="Invoices" className="mt-4">
            <table className="w-full text-[14px]">
              <thead><tr className="text-left text-[12px] text-[#888]"><th className="font-normal pb-2">Date</th><th className="font-normal pb-2">Number</th><th className="font-normal pb-2">Amount</th><th className="font-normal pb-2">Status</th><th /></tr></thead>
              <tbody>
                {['Nov 1, 2026', 'Oct 1, 2026', 'Sep 1, 2026', 'Aug 1, 2026', 'Jul 1, 2026'].map((d, i) => (
                  <tr key={d} className="border-t border-[#f0f0f0]">
                    <td className="py-3">{d}</td><td className="text-[#666]">INV-2026-{String(11 - i).padStart(3, '0')}</td><td>€588.00</td>
                    <td><span className="text-[12px] px-2 py-0.5 rounded-full bg-[#e8f5ec] text-[#166534]">Paid</span></td>
                    <td className="text-right"><button className="inline-flex items-center gap-1.5 text-[13px] text-[#444] hover:underline"><Ic icon={Download} size={14} />PDF</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card title="Billing contact" className="mt-4">
            <div className="grid grid-cols-2 gap-4 text-[14px]">
              <Field l="Company" v="Acme GmbH" /><Field l="VAT number" v="DE 812 345 678" />
              <Field l="Email" v="billing@acme.com" /><Field l="Address" v="Torstraße 12, 10119 Berlin" />
            </div>
          </Card>
          <div className="h-16" />
        </div>
      </main>
    </div>
  )
}
const Card = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => (
  <div className={cx('rounded-[12px] border border-[#eee] p-5', className)}><div className="text-[13px] font-medium text-[#888] mb-3">{title}</div>{children}</div>
)
const HB = ({ children, primary }: { children: ReactNode; primary?: boolean }) => (
  <button className={cx('h-9 px-3.5 rounded-[8px] text-[14px] font-medium', primary ? 'bg-[#2b2929] text-white' : 'border border-[#ddd]')}>{children}</button>
)
const Field = ({ l, v }: { l: string; v: string }) => <div><div className="text-[12px] text-[#888]">{l}</div><div className="mt-0.5">{v}</div></div>
