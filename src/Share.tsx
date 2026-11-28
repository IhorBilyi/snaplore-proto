import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowUp, Check, ChevronDown, Copy, Globe, Lock, UserPlus, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { people, me, type Item } from './data'
import { Avatar, Badge, Btn, Ic, Menu, Spinner, Toggle, cx, useOutside } from './ui'
import { useStore } from './store'

type Access = 'Anyone with the link' | 'Only people at Acme' | 'Only invited people'
const accessIcon = { 'Anyone with the link': Globe, 'Only people at Acme': Users, 'Only invited people': Lock }

export function SharePopover({ item, onClose, className }: { item: Item; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  const offline = useStore((s) => s.sim.offline)
  const [tab, setTab] = useState<'Link' | 'Embed' | 'Email'>('Link')
  const [link, setLink] = useState<'creating' | 'ready' | 'error' | 'copied'>('creating')
  const [access, setAccess] = useState<Access>('Anyone with the link')
  const [accessOpen, setAccessOpen] = useState(false)
  const [invite, setInvite] = useState('')
  const [inviteErr, setInviteErr] = useState(false)
  const [members, setMembers] = useState<{ id: string; role: string; pending?: boolean; email?: string }[]>([])
  const [roleMenu, setRoleMenu] = useState<number | null>(null)
  const [embedCopied, setEmbedCopied] = useState(false)
  const [opts, setOpts] = useState({ responsive: true, chapters: true, autoplay: false })
  const [to, setTo] = useState<string[]>(['daniel', 'priya'])
  const [msg, setMsg] = useState(`Hi both, here’s a quick walkthrough of ${item.title.toLowerCase()}.`)
  const [incl, setIncl] = useState(true)
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [pro, setPro] = useState(false)
  const [watermark, setWatermark] = useState(true)

  useEffect(() => { const t = setTimeout(() => setLink(offline ? 'error' : 'ready'), 700); return () => clearTimeout(t) }, [offline])
  const url = `snaplore.com/r/${item.slug}`
  const copy = () => { navigator.clipboard?.writeText('https://' + url).catch(() => {}); setLink('copied'); setTimeout(() => setLink('ready'), 2000) }

  const suggestions = invite.length >= 1 && !inviteErr
    ? Object.values(people).filter((p) => p.id !== me.id && (p.name.toLowerCase().includes(invite.toLowerCase()) || p.email.includes(invite.toLowerCase())) && !members.some((m) => m.id === p.id)).slice(0, 3)
    : []
  const doInvite = (id?: string) => {
    if (id) { setMembers((m) => [...m, { id, role: 'Can view' }]); setInvite(''); return }
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(invite)) { setInviteErr(true); return }
    setMembers((m) => [...m, { id: 'ext', email: invite, role: 'Can view', pending: true }]); setInvite('')
  }
  const AccessIcon = accessIcon[access]

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.14 }}
      style={{ transformOrigin: 'top right' }} onClick={(e) => e.stopPropagation()}
      className={cx('absolute z-[60] w-[380px] bg-white rounded-[16px] shadow-popup border border-line p-4 text-left', className)}>
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-semibold">Share recording</div>
        <button onClick={onClose} className="size-7 rounded-[6px] hover:bg-muted flex items-center justify-center"><Ic icon={X} /></button>
      </div>
      {/* Segmented */}
      <div className="mt-3 h-9 bg-muted rounded-[10px] p-[3px] grid grid-cols-3 relative">
        {(['Link', 'Embed', 'Email'] as const).map((t) => (
          <button key={t} onClick={() => { setTab(t); setSent(false) }} className={cx('relative rounded-[8px] text-[13px] font-medium z-10', tab === t ? 'text-ink' : 'text-secondary hover:text-ink')}>
            {tab === t && <motion.span layoutId="segbg" className="absolute inset-0 bg-white rounded-[8px] shadow-segment -z-10" transition={{ type: 'spring', stiffness: 600, damping: 40 }} />}
            {t}
          </button>
        ))}
      </div>

      {tab === 'Link' && (
        <div className="mt-3 flex flex-col gap-2.5">
          {/* Copy field */}
          {link === 'error' ? (
            <div className="h-10 rounded-[8px] border border-danger bg-danger-subtle flex items-center pl-3 pr-1 gap-2 text-danger text-[13px] font-medium">
              <Ic icon={AlertTriangle} size={15} /> <span className="flex-1">Couldn’t create a link</span>
              <button onClick={() => { setLink('creating'); setTimeout(() => setLink('ready'), 800) }} className="h-8 px-2.5 rounded-[6px] bg-inverse text-white text-[12px]">Try again</button>
            </div>
          ) : (
            <div className="h-10 rounded-[8px] border border-line-strong flex items-stretch overflow-hidden">
              <div className="flex-1 flex items-center gap-2 px-3 text-[13px] min-w-0">
                <Ic icon={AccessIcon} size={15} />
                {link === 'creating' ? <span className="h-2 flex-1 rounded skeleton" /> : <span className="truncate">{url}</span>}
              </div>
              <button disabled={link === 'creating'} onClick={copy}
                className={cx('px-3 flex items-center gap-1.5 text-[13px] font-medium text-white transition-colors',
                  link === 'creating' ? 'bg-muted text-disabled' : link === 'copied' ? 'bg-rec' : 'bg-accent hover:bg-accent-hover')}>
                {link === 'creating' ? <Spinner size={14} /> : <Ic icon={link === 'copied' ? Check : Copy} size={15} />}
                {link === 'copied' ? 'Copied' : 'Copy link'}
              </button>
            </div>
          )}
          {/* Access select */}
          <div className="relative">
            <button onClick={() => setAccessOpen(!accessOpen)}
              className={cx('w-full h-10 rounded-[8px] border flex items-center gap-2 px-3 text-[13px] font-medium', accessOpen ? 'border-rec-bright' : 'border-line-strong hover:border-line-hover')}>
              <Ic icon={AccessIcon} size={15} /><span className="flex-1 text-left">{access}</span><Ic icon={ChevronDown} size={15} className={cx('transition-transform', accessOpen && 'rotate-180')} />
            </button>
            <AnimatePresence>{accessOpen && (
              <Menu className="top-11 left-0" width={348} onClose={() => setAccessOpen(false)}
                items={(Object.keys(accessIcon) as Access[]).map((a) => ({ label: a, icon: accessIcon[a], checked: a === access, onClick: () => setAccess(a) }))} />
            )}</AnimatePresence>
          </div>
          {/* Invite */}
          <div className="relative">
            <div className="flex gap-2">
              <div className={cx('flex-1 h-10 rounded-[8px] border flex items-center gap-2 px-3', inviteErr ? 'border-danger' : invite ? 'border-rec-bright' : 'border-line-strong')}>
                <Ic icon={UserPlus} size={15} className="text-secondary" />
                <input value={invite} onChange={(e) => { setInvite(e.target.value); setInviteErr(false) }} onKeyDown={(e) => e.key === 'Enter' && doInvite(suggestions[0]?.id)}
                  placeholder="Add people by email" className="flex-1 outline-none text-[13px] placeholder:text-secondary min-w-0" />
              </div>
              <Btn kind={invite ? 'accent' : 'secondary'} onClick={() => doInvite(suggestions[0]?.id)}>Invite</Btn>
            </div>
            {inviteErr && <div className="text-[12px] text-danger mt-1.5 flex items-center gap-1"><Ic icon={AlertTriangle} size={13} />Enter a full email, like name@company.com</div>}
            {suggestions.length > 0 && (
              <div className="absolute top-11 left-0 right-0 z-10 bg-white rounded-[12px] shadow-menu border border-line p-1">
                {suggestions.map((p) => (
                  <button key={p.id} onClick={() => doInvite(p.id)} className="w-full flex items-center gap-2.5 p-2 rounded-[8px] hover:bg-muted text-left">
                    <Avatar person={p} size={24} />
                    <span><span className="block text-[13px] font-medium">{p.name}</span><span className="block text-[11px] text-secondary">{p.email}</span></span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {members.length > 0 && (
            <div>
              <div className="text-[12px] text-secondary mb-1.5">People with access</div>
              <PersonRow p={me} meta="Owner" sub={me.email} name={`${me.name} (you)`} />
              {members.map((m, i) => {
                const p = m.id === 'ext' ? { initials: m.email![0].toUpperCase(), color: 'grey', name: m.email!, email: m.email! } : people[m.id]
                return (
                  <div key={i} className="relative">
                    <PersonRow p={p} name={m.id === 'ext' ? m.email! : p.name} sub={m.pending ? 'Invite sent, not opened yet' : p.email}
                      pending={m.pending} meta={<button onClick={() => setRoleMenu(roleMenu === i ? null : i)} className="flex items-center gap-1 text-[12px] text-secondary hover:text-ink">{m.role}<Ic icon={ChevronDown} size={13} /></button>} />
                    <AnimatePresence>{roleMenu === i && (
                      <Menu className="right-0 top-9" width={180} onClose={() => setRoleMenu(null)} items={[
                        ...['Can view', 'Can comment', 'Can edit'].map((r) => ({ label: r, checked: m.role === r, onClick: () => setMembers((ms) => ms.map((x, j) => j === i ? { ...x, role: r } : x)) })),
                        { divider: true, label: '' }, { label: 'Remove access', danger: true, onClick: () => setMembers((ms) => ms.filter((_, j) => j !== i)) },
                      ]} />
                    )}</AnimatePresence>
                  </div>
                )
              })}
            </div>
          )}
          <Watermark pro={pro} on={watermark} setOn={setWatermark} onUpgrade={() => setPro(true)} />
        </div>
      )}

      {tab === 'Embed' && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="h-10 rounded-[8px] border border-line-strong flex items-stretch overflow-hidden">
            <div className="flex-1 flex items-center px-3 font-mono text-[12px] truncate min-w-0">{`<iframe src="https://snaplore.com/embed/${item.slug}" allowfullscreen>`}</div>
            <button onClick={() => { setEmbedCopied(true); setTimeout(() => setEmbedCopied(false), 2000) }}
              className={cx('px-3 flex items-center gap-1.5 text-[13px] font-medium text-white', embedCopied ? 'bg-rec' : 'bg-accent hover:bg-accent-hover')}>
              <Ic icon={embedCopied ? Check : Copy} size={15} />{embedCopied ? 'Copied' : 'Copy code'}
            </button>
          </div>
          {([['responsive', 'Responsive size'], ['chapters', 'Show chapters'], ['autoplay', 'Autoplay']] as const).map(([k, l]) => (
            <div key={k} className="flex items-center justify-between text-[13px]">{l}<Toggle on={opts[k]} onChange={(v) => setOpts({ ...opts, [k]: v })} /></div>
          ))}
          <Watermark pro={pro} on={watermark} setOn={setWatermark} onUpgrade={() => setPro(true)} />
        </div>
      )}

      {tab === 'Email' && (sent ? (
        <div className="py-8 flex flex-col items-center text-center">
          <motion.div initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="size-10 rounded-full bg-success-subtle text-success flex items-center justify-center"><Ic icon={Check} size={18} /></motion.div>
          <div className="text-[14px] font-medium mt-3">Sent to {to.map((t) => people[t].name.split(' ')[0]).join(' and ')}</div>
          <div className="text-[12px] text-secondary mt-1">They’ll get a link to watch the recording</div>
          <Btn size="sm" className="mt-4" onClick={() => { setSent(false); setTo([]) }}>Send another</Btn>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <div className="min-h-10 rounded-[8px] border border-rec-bright flex flex-wrap items-center gap-1.5 px-2 py-1.5">
            <span className="text-[12px] text-secondary px-1">To</span>
            {to.map((t) => (
              <span key={t} className="h-6 pl-1 pr-1.5 rounded-full bg-muted flex items-center gap-1.5 text-[12px] font-medium">
                <Avatar person={people[t]} size={16} />{people[t].name}
                <button onClick={() => setTo(to.filter((x) => x !== t))}><Ic icon={X} size={12} /></button>
              </span>
            ))}
            <input placeholder={to.length ? '' : 'Add people'} className="flex-1 min-w-[60px] outline-none text-[13px]"
              onKeyDown={(e) => { const v = (e.target as HTMLInputElement).value.toLowerCase(); const p = Object.values(people).find((x) => x.name.toLowerCase().startsWith(v)); if (e.key === 'Enter' && p && !to.includes(p.id)) { setTo([...to, p.id]); (e.target as HTMLInputElement).value = '' } }} />
          </div>
          <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} className="rounded-[8px] border border-line-strong p-3 text-[13px] outline-none focus:border-rec-bright resize-none" />
          <div className="flex items-center justify-between text-[13px]">Include chapter list<Toggle on={incl} onChange={setIncl} /></div>
          <div className="flex justify-end">
            <Btn kind="accent" size="sm" icon={ArrowUp} loading={sending} disabled={!to.length} onClick={() => { setSending(true); setTimeout(() => { setSending(false); setSent(true) }, 800) }}>Send</Btn>
          </div>
        </div>
      ))}
    </motion.div>
  )
}

function PersonRow({ p, name, sub, meta, pending }: { p: { initials: string; color: string }; name: string; sub: string; meta: React.ReactNode; pending?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <Avatar person={p} size={24} />
      <div className="flex-1 min-w-0"><div className="text-[13px] font-medium truncate">{name}</div><div className="text-[11px] text-secondary truncate">{sub}</div></div>
      {pending && <Badge tone="neutral">Pending</Badge>}
      <div className="text-[12px] text-secondary">{meta}</div>
    </div>
  )
}

function Watermark({ pro, on, setOn, onUpgrade }: { pro: boolean; on: boolean; setOn: (v: boolean) => void; onUpgrade: () => void }) {
  if (pro) return (
    <div className="h-11 rounded-[10px] bg-subtle px-3 flex items-center gap-2 text-[13px]">
      Snaplore watermark <Badge tone="pro">Pro</Badge><span className="flex-1" /><Toggle on={on} onChange={setOn} />
    </div>
  )
  return (
    <div className="rounded-[12px] bg-subtle p-2 flex items-center gap-3">
      <div className="relative w-[80px] h-[46px] rounded-[6px] overflow-hidden bg-cover bg-bottom shrink-0" style={{ backgroundImage: 'url(./img/desktop.jpg)', backgroundSize: '300%' , backgroundPosition: '0% 100%' }}>
        <div className="absolute inset-0 bg-[#19181852]" />
        <div className="absolute left-1.5 bottom-1.5 bg-white rounded-[4px] px-1.5 py-[3px] shadow-[0_2px_6px_rgba(0,0,0,0.25)]"><img src="./logo.svg" className="h-[8px]" /></div>
      </div>
      <div className="flex-1 min-w-0"><div className="text-[12px] font-medium">Watermark</div><div className="text-[11px] text-secondary">Upgrade to remove · €15/mo</div></div>
      <Btn size="sm" onClick={onUpgrade}>Upgrade</Btn>
    </div>
  )
}
