import { useEffect, useMemo, useState } from 'react'
import { Bell, Check, Copy, KeyRound, LifeBuoy, MonitorSmartphone, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react'
import { me } from './data'
import { Avatar, Badge, Btn, Dialog, Ic, Toggle, cx, useToast } from './ui'
import { get, go, set, useStore } from './store'
import { personOf, type WsUser } from './usersData'

/* Settings › Security (doc G10, parity with today's app): a company-wide switch to require two-factor sign-in,
   and the session timeout in days. Links out to Members (who still has no two-factor, account recovery) and to
   Active sessions (your own devices). Your own two-factor lives in Profile › Sign-in, with the setup dialog here.
   Owners/admins must have two-factor themselves before they can require it. */

const updUser = (id: string, p: Partial<WsUser>) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...p } : u)) }))
export const myUser = () => get().users.find((u) => u.id === me.id)
export const useMy2FA = () => useStore((s) => !!s.users.find((u) => u.id === me.id)?.twoFA)
export const useIsAdmin = () => useStore((s) => { const r = s.users.find((u) => u.id === me.id)?.role; return r === 'owner' || r === 'admin' })
const link = 'text-accent font-medium hover:underline underline-offset-2'
const inputCls = 'h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px] bg-white'

export const TIMEOUT_MIN = 1, TIMEOUT_MAX = 365
export const daysLabel = (d: number) => `${d} ${d === 1 ? 'day' : 'days'}`
const openMembersWithout2FA = () => { set({ membersNo2FA: true }); go({ name: 'settings', tab: 'members' }) }

export function SecuritySettings() {
  const sec = useStore((s) => s.security)
  const users = useStore((s) => s.users)
  const mine = useMy2FA()
  const toast = useToast()
  const [dlg, setDlg] = useState<null | 'confirm' | 'self' | 'setup'>(null)
  const active = users.filter((u) => u.status === 'active')
  const without = active.filter((u) => !u.twoFA)
  const withN = active.length - without.length

  const require = (on: boolean) => {
    if (!on) {
      set((s) => ({ security: { ...s.security, require2FA: false } }))
      toast({ text: 'Two-factor is optional again', icon: ShieldOff, action: { label: 'Undo', onClick: () => set((s) => ({ security: { ...s.security, require2FA: true } })) } })
      return
    }
    if (!mine) { setDlg('self'); return }
    if (without.length) { setDlg('confirm'); return }
    turnOn()
  }
  const turnOn = () => {
    set((s) => ({ security: { ...s.security, require2FA: true } }))
    setDlg(null)
    toast({ text: 'Everyone in Acme now signs in with two-factor', icon: ShieldCheck })
  }

  return (
    <div className="w-[640px]">
      <p className="text-[14px] text-secondary">How everyone in Acme signs in. Your own two-factor is in <button className={link} onClick={() => go({ name: 'settings', tab: 'profile' })}>Profile</button>.</p>

      {/* ---------- Two-factor ---------- */}
      <div className="mt-8 text-[16px] font-semibold">Two-factor authentication</div>
      <div className="mt-2 border-t border-divider">
        <label className="flex items-center gap-4 py-3.5 border-b border-divider cursor-pointer">
          <span className="flex-1 min-w-0">
            <span className="block text-[14px]">Require two-factor for everyone</span>
            <span className="block text-[13px] text-secondary mt-0.5">Owners, admins, members and viewers sign in with a code from an authenticator app.</span>
          </span>
          <Toggle on={sec.require2FA} onChange={require} />
        </label>
      </div>

      <div className="mt-4 rounded-[12px] bg-subtle p-4">
        <div className="flex items-center gap-3">
          <span className="flex-1 min-w-0 text-[14px]">
            <span className="font-medium">{withN} of {active.length} active members</span> <span className="text-secondary">use two-factor</span>
          </span>
          {without.length > 0 && <Btn size="sm" icon={Bell} onClick={() => toast({ text: `Reminder sent to ${without.length} ${without.length === 1 ? 'person' : 'people'}`, icon: Bell })}>Remind them</Btn>}
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-success" style={{ width: `${(withN / Math.max(1, active.length)) * 100}%` }} /></div>
        {without.length > 0 ? (
          <>
            <div className="mt-4 flex items-center gap-2 min-w-0">
              <span className="flex -space-x-1.5 shrink-0">{without.slice(0, 5).map((u) => <Avatar key={u.id} person={personOf(u.id)} size={24} tip={personOf(u.id).name} className="ring-2 ring-subtle" />)}</span>
              <span className="text-[13px] text-secondary truncate">{without.slice(0, 3).map((u) => personOf(u.id).name.split(' ')[0]).join(', ')}{without.length > 3 ? ` and ${without.length - 3} more` : ''} {without.length === 1 ? 'has' : 'have'} no two-factor yet</span>
              <span className="flex-1" />
              <button className={cx(link, 'text-[13px] shrink-0')} onClick={openMembersWithout2FA}>See in Members</button>
            </div>
            <div className="mt-2 text-[13px] text-secondary">
              {sec.require2FA
                ? 'They were signed out and set it up the next time they sign in. Until then they can’t open Acme.'
                : 'If you require two-factor, they’re signed out and set it up the next time they sign in.'}
            </div>
          </>
        ) : <div className="mt-3 flex items-center gap-1.5 text-[13px] text-success font-medium"><Ic icon={Check} size={14} />Everyone is set up</div>}
      </div>

      <div className="mt-4 flex items-start gap-2 text-[13px] text-secondary">
        <Ic icon={LifeBuoy} size={14} className="mt-[3px] shrink-0" />
        <span>Someone lost their phone? Open their ··· menu in <button className={link} onClick={() => go({ name: 'settings', tab: 'members' })}>Members</button> and pick Recover account. Their two-factor is reset and they set it up again.</span>
      </div>

      {/* ---------- Session timeout ---------- */}
      <SessionTimeout />

      <Dialog open={dlg === 'confirm'} onClose={() => setDlg(null)}>
        <div className="text-[16px] font-semibold">Require two-factor for everyone?</div>
        <div className="text-[14px] text-secondary mt-2">
          {without.length} {without.length === 1 ? 'person' : 'people'} in Acme {without.length === 1 ? 'has' : 'have'} no two-factor yet. They’re signed out now and set it up the next time they sign in. Recordings in progress stop and are saved.
        </div>
        <div className="mt-4 flex flex-col gap-2 max-h-[180px] overflow-y-auto thin-scroll">
          {without.map((u) => { const p = personOf(u.id); return (
            <div key={u.id} className="flex items-center gap-2.5 text-[14px]"><Avatar person={p} size={24} /><span className="flex-1 truncate">{p.name}</span><span className="text-[12px] text-secondary">{u.role === 'viewer' ? 'Viewer' : u.role === 'admin' ? 'Admin' : 'Member'}</span></div>
          ) })}
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn onClick={() => setDlg(null)}>Cancel</Btn>
          <Btn kind="primary" icon={ShieldCheck} onClick={turnOn}>Require two-factor</Btn>
        </div>
      </Dialog>

      <Dialog open={dlg === 'self'} onClose={() => setDlg(null)}>
        <div className="text-[16px] font-semibold">Set up two-factor for yourself first</div>
        <div className="text-[14px] text-secondary mt-2">So you don’t lock yourself out of Acme. It takes a minute with an authenticator app on your phone.</div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn onClick={() => setDlg(null)}>Cancel</Btn>
          <Btn kind="primary" icon={Smartphone} onClick={() => setDlg('setup')}>Set up two-factor</Btn>
        </div>
      </Dialog>
      <TwoFactorSetupDialog open={dlg === 'setup'} onClose={() => setDlg(null)} onDone={() => setDlg(without.filter((u) => u.id !== me.id).length ? 'confirm' : null)} />
    </div>
  )
}

function SessionTimeout() {
  const days = useStore((s) => s.security.timeoutDays)
  const toast = useToast()
  const [v, setV] = useState(String(days))
  useEffect(() => setV(String(days)), [days])
  const n = Number(v)
  const err = !/^\d+$/.test(v.trim()) || n < TIMEOUT_MIN || n > TIMEOUT_MAX ? `Pick ${TIMEOUT_MIN} to ${TIMEOUT_MAX} days` : ''
  const dirty = !err && n !== days
  const save = () => {
    if (err || !dirty) return
    set((s) => ({ security: { ...s.security, timeoutDays: n } }))
    toast({ text: `People sign in again after ${daysLabel(n)}`, icon: KeyRound })
  }
  return (
    <>
      <div className="mt-12 text-[16px] font-semibold">Session timeout</div>
      <div className="mt-2 border-t border-divider">
        <div className="flex items-start gap-4 py-3.5 border-b border-divider">
          <span className="flex-1 min-w-0">
            <span className="block text-[14px]">Sign people out after</span>
            <span className="block text-[13px] text-secondary mt-0.5">Counted from when they signed in on each device, the browser extension too. Then they sign in again{'\u00a0'}with two-factor, if it’s on.</span>
          </span>
          <span className="shrink-0">
            <span className="flex items-center gap-2" onKeyDown={(e) => e.key === 'Enter' && save()}>
              <input aria-label="Session timeout in days" inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/[^\d]/g, ''))} onBlur={save}
                className={cx(inputCls, 'w-[72px] text-right tabular-nums', err && 'border-danger focus:border-danger focus:ring-danger')} />
              <span className="text-[14px] text-secondary w-8">{n === 1 ? 'day' : 'days'}</span>
            </span>
            {err && <span className="block text-[12px] mt-1.5 text-danger">{err}</span>}
          </span>
        </div>
      </div>
      <div className="mt-3 flex gap-1.5 flex-wrap">
        {[1, 7, 14, 30, 90].map((d) => (
          <button key={d} onClick={() => { setV(String(d)); if (d !== days) { set((s) => ({ security: { ...s.security, timeoutDays: d } })); toast({ text: `People sign in again after ${daysLabel(d)}`, icon: KeyRound }) } }}
            className={cx('h-7 px-2.5 rounded-[6px] text-[12px] font-medium transition-colors', d === days ? 'bg-ink text-white' : 'bg-muted hover:bg-muted-hover')}>{daysLabel(d)}</button>
        ))}
      </div>
      <div className="mt-4 flex items-start gap-2 text-[13px] text-secondary">
        <Ic icon={MonitorSmartphone} size={14} className="mt-[3px] shrink-0" />
        <span>See where you’re signed in, or sign a device out now, in <button className={link} onClick={() => go({ name: 'settings', tab: 'sessions' })}>Active sessions</button>.</span>
      </div>
    </>
  )
}

/* ---------- Your own two-factor: setup (QR + code → backup codes) and turn off ---------- */
const SECRET = 'JBSW Y3DP EHPK 3PXP'
const BACKUP = ['4F7K-29QD', 'M2XP-8TRL', 'Q9WN-3HBE', 'Z6CU-7JKA', 'R5LD-2VYM', 'H8TS-4NQF', 'C3PG-9WEX', 'K7BZ-6RMU']

export function TwoFactorSetupDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone?: () => void }) {
  const [step, setStep] = useState<'scan' | 'codes'>('scan')
  const [code, setCode] = useState('')
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (open) { setStep('scan'); setCode(''); setTried(false) } }, [open])
  const err = code.length !== 6 ? 'Enter the 6-digit code from the app' : ''
  const verify = () => { setTried(true); if (err) return; updUser(me.id, { twoFA: true }); setStep('codes') }
  const finish = () => { toast({ text: 'Two-factor is on', icon: ShieldCheck }); onClose(); onDone?.() }
  return (
    <Dialog open={open} onClose={step === 'codes' ? finish : onClose} width={440}>
      {step === 'scan' ? (
        <>
          <div className="text-[16px] font-semibold">Set up two-factor</div>
          <div className="text-[14px] text-secondary mt-1">Scan the code with an authenticator app, like Google Authenticator, 1Password or Authy.</div>
          <div className="mt-5 flex items-center gap-5">
            <FakeQr />
            <div className="min-w-0">
              <div className="text-[12px] text-secondary">Can’t scan? Type this key</div>
              <button className="mt-1 h-8 px-2 rounded-[6px] bg-muted font-mono text-[13px] flex items-center gap-2 hover:bg-muted-hover" onClick={() => toast({ text: 'Key copied' })}>{SECRET}<Ic icon={Copy} size={14} /></button>
            </div>
          </div>
          <label className="block mt-5" onKeyDown={(e) => e.key === 'Enter' && verify()}>
            <span className="block text-[13px] font-medium mb-1.5">6-digit code</span>
            <input autoFocus inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456"
              className={cx(inputCls, 'w-full font-mono tracking-[0.3em]', tried && err && 'border-danger focus:border-danger focus:ring-danger')} />
            {tried && err && <span className="block text-[12px] mt-1.5 text-danger">{err}</span>}
          </label>
          <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={verify}>Turn on</Btn></div>
        </>
      ) : (
        <>
          <div className="text-[16px] font-semibold">Save your backup codes</div>
          <div className="text-[14px] text-secondary mt-1">If you lose your phone, sign in with one of these. Each works once.</div>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-[12px] bg-subtle p-4 font-mono text-[14px]">{BACKUP.map((c) => <span key={c}>{c}</span>)}</div>
          <div className="mt-6 flex items-center gap-2">
            <Btn size="sm" icon={Copy} onClick={() => toast({ text: 'Backup codes copied' })}>Copy</Btn>
            <span className="flex-1" />
            <Btn kind="primary" onClick={finish}>Done</Btn>
          </div>
        </>
      )}
    </Dialog>
  )
}

function FakeQr() {
  const cells = useMemo(() => {
    let x = 7; const out: boolean[] = []
    for (let i = 0; i < 21 * 21; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; out.push(((x >> 16) & 1) === 1) }
    return out
  }, [])
  const finder = (r: number, c: number) => {
    for (const [r0, c0] of [[0, 0], [0, 14], [14, 0]]) {
      const rr = r - r0, cc = c - c0
      if (rr >= 0 && rr < 7 && cc >= 0 && cc < 7) return rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4)
    }
    return null
  }
  return (
    <svg viewBox="-1 -1 23 23" className="size-[132px] shrink-0 rounded-[8px] border border-line bg-white p-1" aria-label="QR code">
      {cells.map((on, i) => { const r = Math.floor(i / 21), c = i % 21, f = finder(r, c); return (f ?? on) ? <rect key={i} x={c} y={r} width={1} height={1} fill="#191918" /> : null })}
    </svg>
  )
}

/* Profile › Sign-in row */
export function TwoFactorRow() {
  const on = useMy2FA()
  const required = useStore((s) => s.security.require2FA)
  const admin = useIsAdmin()
  const [setup, setSetup] = useState(false)
  const [off, setOff] = useState(false)
  const toast = useToast()
  return (
    <>
      <div className="flex items-center gap-4 py-3.5 border-b border-divider">
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-2 text-[14px]">Two-factor authentication{required && <Badge tone="neutral">Required by Acme</Badge>}</span>
          <span className="block text-[13px] text-secondary mt-0.5">{on ? 'On · Authenticator app · 8 backup codes' : 'Off. Add a code from your phone when you sign in.'}</span>
        </span>
        {on ? (
          <>
            <Btn size="sm" onClick={() => toast({ text: 'New backup codes made. The old ones stop working.', icon: KeyRound })}>New backup codes</Btn>
            <span data-tip={required ? (admin ? 'Acme requires two-factor. Change it in Security' : 'Acme requires two-factor') : undefined}>
              <Btn size="sm" kind="ghost" disabled={required} className={cx(required && 'opacity-50 pointer-events-none')} onClick={() => setOff(true)}>Turn off</Btn>
            </span>
          </>
        ) : <Btn size="sm" icon={Smartphone} onClick={() => setSetup(true)}>Set up</Btn>}
      </div>
      {required && admin && <div className="mt-2 text-[12px] text-secondary">Acme requires it for everyone. <button className={link} onClick={() => go({ name: 'settings', tab: 'security' })}>Security settings</button></div>}
      <TwoFactorSetupDialog open={setup} onClose={() => setSetup(false)} />
      <Dialog open={off} onClose={() => setOff(false)}>
        <div className="text-[16px] font-semibold">Turn off two-factor?</div>
        <div className="text-[14px] text-secondary mt-2">You’ll sign in with only your password. Your backup codes stop working.</div>
        <div className="flex justify-end gap-2 mt-5">
          <Btn onClick={() => setOff(false)}>Cancel</Btn>
          <Btn kind="danger" onClick={() => { updUser(me.id, { twoFA: false }); setOff(false); toast({ text: 'Two-factor is off', icon: ShieldOff }) }}>Turn off</Btn>
        </div>
      </Dialog>
    </>
  )
}

/* Active sessions: one line on the company's timeout */
export function SessionTimeoutNote() {
  const days = useStore((s) => s.security.timeoutDays)
  const admin = useIsAdmin()
  return (
    <p className="mt-2 text-[13px] text-secondary">Acme signs devices out {daysLabel(days)} after sign-in.{admin && <> <button className={link} onClick={() => go({ name: 'settings', tab: 'security' })}>Change in Security</button></>}</p>
  )
}
