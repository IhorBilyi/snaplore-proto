import { useState } from 'react'
import { Laptop, LogOut, Monitor, MonitorSmartphone, Puzzle, Smartphone, type LucideIcon } from 'lucide-react'
import { Badge, Btn, Dialog, Ic, useToast } from './ui'
import { EmptyNote } from './empty'
import { SessionTimeoutNote } from './security'

/* Settings › Active sessions (doc S14): every device signed in to your account, with location and last activity.
   Sign out one device, all other devices, or everywhere (this one too). No backend: the list lives in this module,
   so it survives switching settings tabs and resets on reload. */
type Session = { id: string; icon: LucideIcon; device: string; place: string; ip: string; last: string; since: string; current?: boolean }

const SEED: Session[] = [
  { id: 's1', icon: Laptop, device: 'Chrome on macOS', place: 'Lviv, Ukraine', ip: '91.205.165.14', last: 'Active now', since: 'Signed in Dec 2', current: true },
  { id: 's2', icon: Puzzle, device: 'Snaplore extension · Chrome on macOS', place: 'Lviv, Ukraine', ip: '91.205.165.14', last: '12 minutes ago', since: 'Signed in Dec 2' },
  { id: 's3', icon: Smartphone, device: 'Safari on iPhone', place: 'Lviv, Ukraine', ip: '176.37.48.201', last: '2 hours ago', since: 'Signed in Nov 28' },
  { id: 's4', icon: Monitor, device: 'Edge on Windows', place: 'Kyiv, Ukraine', ip: '93.170.44.9', last: 'Yesterday at 18:40', since: 'Signed in Nov 14' },
  { id: 's5', icon: Laptop, device: 'Firefox on Ubuntu', place: 'Warsaw, Poland', ip: '83.24.120.77', last: '12 days ago', since: 'Signed in Oct 30' },
]
let saved = SEED

export function ActiveSessions() {
  const [list, setListState] = useState(saved)
  const setList = (l: Session[]) => { saved = l; setListState(l) }
  const [confirm, setConfirm] = useState<null | 'others' | 'all'>(null)
  const toast = useToast()
  const here = list.find((s) => s.current)!
  const others = list.filter((s) => !s.current)

  const signOut = (s: Session) => { setList(list.filter((x) => x.id !== s.id)); toast({ text: `${s.device} signed out`, icon: LogOut }) }
  const confirmed = () => {
    const n = others.length
    setList([here])
    setConfirm(null)
    toast({ text: confirm === 'all' ? 'Signed out everywhere. You’d be back on the login page (prototype).' : `Signed out of ${n} other ${n === 1 ? 'device' : 'devices'}`, icon: LogOut })
  }

  return (
    <div className="w-[640px]">
      <p className="text-[14px] text-secondary">Devices signed in to your Snaplore account. Don’t recognise one? Sign it out and change your password.</p>
      <SessionTimeoutNote />

      <div className="mt-6 text-[14px] font-semibold">This device</div>
      <Row s={here} />

      <div className="mt-6 flex items-center gap-3">
        <span className="flex-1 text-[14px] font-semibold">Other devices</span>
      </div>
      {others.map((s) => <Row key={s.id} s={s} onSignOut={() => signOut(s)} />)}
      {others.length === 0 && <EmptyNote icon={MonitorSmartphone} className="py-8" title="No other devices" text="You’re only signed in here." />}

      <div className="mt-8 pt-6 border-t border-divider flex items-center gap-4">
        <span className="flex-1 min-w-0">
          <span className="block text-[14px] font-medium">Sign out of all other devices</span>
          <span className="block text-[12px] text-secondary mt-0.5">Every device except this one. Recordings in progress stop and are saved.</span>
        </span>
        {/* Ihor Dec 21: one action only, the bordered button above the list is gone */}
        <Btn size="sm" kind="ghost" className="text-danger disabled:opacity-50" icon={LogOut} disabled={!others.length} onClick={() => setConfirm('others')}>Sign out of all other devices</Btn>
      </div>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
        <div className="text-[16px] font-semibold">{confirm === 'all' ? 'Sign out everywhere?' : 'Sign out of all other devices?'}</div>
        <div className="text-[13px] text-secondary mt-2">
          {confirm === 'all'
            ? `All ${list.length} devices, including this one, will need to log in again.`
            : `${others.length} ${others.length === 1 ? 'device' : 'devices'} will need to log in again. You stay signed in here.`}
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn onClick={() => setConfirm(null)}>Cancel</Btn>
          <Btn kind="danger" onClick={confirmed}>{confirm === 'all' ? 'Sign out everywhere' : 'Sign out'}</Btn>
        </div>
      </Dialog>
    </div>
  )
}

function Row({ s, onSignOut }: { s: Session; onSignOut?: () => void }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-divider">
      <span className="size-9 rounded-[8px] bg-muted flex items-center justify-center shrink-0"><Ic icon={s.icon} /></span>
      <span className="flex-1 min-w-0">
        <span className="flex items-center gap-2 text-[14px] font-medium"><span className="truncate">{s.device}</span>{s.current && <Badge>This device</Badge>}</span>
        <span className="block text-[12px] text-secondary mt-0.5 truncate">{s.place} · {s.ip} · {s.current ? s.since : <>Last active {s.last.toLowerCase().startsWith('yesterday') ? s.last.toLowerCase() : s.last} · {s.since}</>}</span>
      </span>
      {s.current ? <span className="text-[13px] text-success font-medium">Active now</span> : <Btn size="sm" onClick={onSignOut}>Sign out</Btn>}
    </div>
  )
}
