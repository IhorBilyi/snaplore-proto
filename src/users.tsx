/* Doc S17 (User management) + S18 (User groups), Ihor Dec 18.
   Settings › Members: invite or create a user (with a password), filter by status / role / group, change role,
   deactivate, remove with transfer of their videos, guides and documents, and recover an account when someone
   lost both their email and two-factor. Settings › Groups: create and manage groups, then give a group a role in
   spaces and share items with it. Group space access is the same data each space's Members tab edits. */
import { trashDays } from './retention'
import { AnimatePresence } from 'motion/react'
import {
  Check, ChevronDown, Copy, Eye, EyeOff, KeyRound, LifeBuoy, Mail, MoreHorizontal, Pencil, Plus, RefreshCw, Search, ShieldCheck, Smartphone,
  Trash2, UserMinus, UserPlus, UserRoundCheck, UserRoundX, Users, Wand2, X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { me, people, type Person } from './data'
import { Avatar, Btn, Dialog, Ic, KindIc, Menu, Tabs, Toggle, cx, useToast, type MenuItem } from './ui'
import { get, go, set, useStore } from './store'
import { ROLE_LABEL, type SpaceRole } from './spacesData'
import { RoleSelect } from './spaces'
import { spaceAvatar } from './nav'
import { EmptyNote } from './empty'
import { PickChip, SearchBox } from './pages'
import { EXTRA_PEOPLE, WS_PERMS, WS_ROLES, WS_ROLE_INFO, WS_ROLE_LABEL, WS_STATUS_LABEL, roleWithArticle, groupSize, peopleCount, personOf, type UserGroup, type WsRole, type WsStatus, type WsUser } from './usersData'

const inputCls = 'w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright text-[14px] bg-white'
const errCls = 'border-danger focus:border-danger focus:ring-danger'
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
const first = (p: Person) => p.name.split(' ')[0]
const GROUP_AV = { initials: '', color: 'grey', icon: Users }

/* ---------- store actions ---------- */
const updUser = (id: string, p: Partial<WsUser>) => set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...p } : u)) }))
const emailTaken = (email: string) => get().users.some((u) => personOf(u.id).email.toLowerCase() === email.trim().toLowerCase())
const nameFromEmail = (email: string) => email.split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || email
const COLORS = ['blue', 'teal', 'amber', 'purple', 'pink', 'green', 'coral']
function addPerson(name: string, email: string, active: boolean): Person {
  const id = 'u-' + email.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  const p: Person = { id, name, initials: name[0].toUpperCase(), color: COLORS[get().users.length % COLORS.length], email: email.trim() }
  EXTRA_PEOPLE[id] = p
  if (active) people[id] = p
  return p
}
const setGroupPeople = (gid: string, f: (ids: string[]) => string[]) => set((s) => ({ groups: s.groups.map((g) => (g.id === gid ? { ...g, people: f(g.people) } : g)) }))
const addToGroups = (pid: string, gids: string[]) => gids.forEach((g) => setGroupPeople(g, (ids) => (ids.includes(pid) ? ids : [...ids, pid])))
const groupsOf = (pid: string, groups: UserGroup[]) => groups.filter((g) => g.people.includes(pid))
/* What someone owns: videos, guides and documents (folders move with them silently) */
const ownedBy = (pid: string) => get().items.filter((i) => i.owner === pid && !i.trashed && i.folder !== '_states' && i.kind !== 'folder')
const countLine = (its: { kind: string; entity?: string }[]) => {
  const v = its.filter((i) => i.kind === 'recording' && i.entity !== 'guide').length, g = its.filter((i) => i.entity === 'guide').length, d = its.filter((i) => i.kind === 'article').length
  const parts = [v && `${v} ${v === 1 ? 'video' : 'videos'}`, g && `${g} ${g === 1 ? 'guide' : 'guides'}`, d && `${d} ${d === 1 ? 'document' : 'documents'}`].filter(Boolean) as string[]
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? 'nothing'
}

/* ---------- small parts ---------- */
function Select<K extends string>({ value, options, onChange, disabled, width = 180, bordered, subs }: { value: K; options: [K, string][]; onChange: (v: K) => void; disabled?: boolean; width?: number; bordered?: boolean; subs?: Partial<Record<K, string>> }) {
  const [open, setOpen] = useState(false)
  const label = options.find((o) => o[0] === value)?.[1]
  if (disabled) return <span className="text-[13px] text-secondary px-2 shrink-0">{label}</span>
  return (
    <div className="relative shrink-0">
      <button onClick={() => setOpen(!open)} className={cx('flex items-center gap-1.5 text-[13px] font-medium rounded-[8px]', bordered ? 'h-10 px-3 border border-line-strong hover:bg-subtle' : 'h-8 px-2 text-secondary hover:bg-muted hover:text-ink', open && 'bg-muted text-ink')}>
        {label}<Ic icon={ChevronDown} size={15} />
      </button>
      <AnimatePresence>{open && <Menu className="right-0 top-10" width={width} onClose={() => setOpen(false)} items={options.map(([k, l]) => ({ label: l, sub: subs?.[k], checked: k === value, onClick: () => onChange(k) }))} />}</AnimatePresence>
    </div>
  )
}
function RowMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button onClick={() => setOpen(!open)} aria-label="More actions" className={cx('press size-8 rounded-[8px] flex items-center justify-center hover:bg-muted', open && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
      <AnimatePresence>{open && <Menu className="right-0 top-10" width={232} onClose={() => setOpen(false)} items={items} />}</AnimatePresence>
    </div>
  )
}
function Badge({ children, tone = 'grey' }: { children: ReactNode; tone?: 'grey' | 'amber' }) {
  return <span className={cx('h-5 px-1.5 rounded-[5px] inline-flex items-center text-[11px] font-medium shrink-0', tone === 'amber' ? 'bg-[#fbe9c6] text-[#a14a06]' : 'bg-muted text-secondary')}>{children}</span>
}
function TextField({ label, value, onChange, error, placeholder, type = 'text', autoFocus, hint }: { label: string; value: string; onChange: (v: string) => void; error?: string; placeholder?: string; type?: string; autoFocus?: boolean; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-[13px] font-medium mb-1.5">{label}</span>
      <input autoFocus={autoFocus} type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cx(inputCls, error && errCls)} />
      {(error || hint) && <span className={cx('block text-[12px] mt-1.5', error ? 'text-danger' : 'text-secondary')}>{error || hint}</span>}
    </label>
  )
}
function SwitchRow({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3">
      <span className="flex-1"><span className="block text-[14px]">{label}</span>{sub && <span className="block text-[12px] text-secondary mt-0.5">{sub}</span>}</span>
      <Toggle on={on} onChange={onChange} />
    </label>
  )
}
/* Groups to add new people to: checkbox chips */
function GroupPicks({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const groups = useStore((s) => s.groups)
  if (!groups.length) return null
  return (
    <div>
      <span className="block text-[13px] font-medium mb-1.5">Add to groups <span className="font-normal text-secondary">(optional)</span></span>
      <div className="flex flex-wrap gap-1.5">{groups.map((g) => {
        const on = value.includes(g.id)
        return (
          <button key={g.id} onClick={() => onChange(on ? value.filter((x) => x !== g.id) : [...value, g.id])}
            className={cx('h-8 px-2.5 rounded-[8px] flex items-center gap-1.5 text-[13px] font-medium border', on ? 'bg-ink text-white border-ink' : 'border-line-strong hover:bg-subtle')}>
            {on && <Ic icon={Check} size={14} />}{g.name}
          </button>
        )
      })}</div>
    </div>
  )
}
/* Doc G12: the role picker lists every company role but Owner, each with what it can do */
const ROLE_OPTS: [WsRole, string][] = WS_ROLES.filter((r) => r !== 'owner').map((r) => [r, WS_ROLE_LABEL[r]])
const ROLE_SUBS = Object.fromEntries(WS_ROLES.map((r) => [r, WS_ROLE_INFO[r].sub])) as Record<WsRole, string>
const RolePick = ({ value, onChange, bordered }: { value: WsRole; onChange: (r: WsRole) => void; bordered?: boolean }) =>
  <Select bordered={bordered} value={value} options={ROLE_OPTS} subs={ROLE_SUBS} width={300} onChange={onChange} />

/* What each role can do, and which old Snaplore / Guides role it replaces (doc G12) */
export function RolesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return createPortal(
    <Dialog open={open} onClose={onClose} width={860}>
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h2 className="text-[20px] font-semibold">What each role can do</h2>
          <p className="text-[14px] text-secondary mt-1">Company roles. Inside a space, its own roles (Admin, Can edit, Can view) decide who edits what.</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="press size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button>
      </div>
      <div className="mt-5 text-[13px]">
        <div className="flex items-end gap-2 pb-2 border-b border-divider font-medium">
          <span className="flex-1" />
          {WS_ROLES.map((r) => <span key={r} className="w-[84px] text-center">{WS_ROLE_LABEL[r]}</span>)}
        </div>
        {WS_PERMS.map((pm) => (
          <div key={pm.label} className="flex items-center gap-2 py-2 border-b border-divider">
            <span className="flex-1">{pm.label}</span>
            {WS_ROLES.map((r) => <span key={r} className="w-[84px] flex justify-center">{pm.roles.includes(r) ? <Ic icon={Check} size={16} /> : <span className="text-disabled">—</span>}</span>)}
          </div>
        ))}
        <div className="flex items-start gap-2 pt-3 text-[12px] text-secondary">
          <span className="flex-1">Was in the old apps</span>
          {WS_ROLES.map((r) => <span key={r} className="w-[84px] text-center">{WS_ROLE_INFO[r].was}</span>)}
        </div>
      </div>
    </Dialog>, document.getElementById('app-root') ?? document.body)
}

/* ============ Settings › Members ============ */
type MemberDialog = null | { kind: 'invite' | 'create' } | { kind: 'remove' | 'recover'; id: string }

export function AddMembersBtn() {
  const [open, setOpen] = useState(false)
  const [dlg, setDlg] = useState<MemberDialog>(null)
  return (
    <div className="relative">
      <Btn kind="primary" icon={UserPlus} onClick={() => setOpen(!open)}>Add members<Ic icon={ChevronDown} size={15} /></Btn>
      <AnimatePresence>{open && <Menu className="right-0 top-11" width={260} onClose={() => setOpen(false)} items={[
        { label: 'Invite by email', icon: Mail, sub: 'They pick their own password', onClick: () => setDlg({ kind: 'invite' }) },
        { label: 'Create a user', icon: KeyRound, sub: 'You set their email and password', onClick: () => setDlg({ kind: 'create' }) },
      ]} />}</AnimatePresence>
      <MemberDialogs dlg={dlg} onClose={() => setDlg(null)} />
    </div>
  )
}

function MemberDialogs({ dlg, onClose }: { dlg: MemberDialog; onClose: () => void }) {
  return createPortal(<>
    <InviteDialog open={dlg?.kind === 'invite'} onClose={onClose} />
    <CreateUserDialog open={dlg?.kind === 'create'} onClose={onClose} />
    <RemoveUserDialog id={dlg?.kind === 'remove' ? dlg.id : null} onClose={onClose} />
    <RecoverDialog id={dlg?.kind === 'recover' ? dlg.id : null} onClose={onClose} />
  </>, document.getElementById('app-root') ?? document.body)
}

export function MembersSettings() {
  const users = useStore((s) => s.users)
  const groups = useStore((s) => s.groups)
  useStore((s) => s.items) // names/emails live on Person objects; re-read after changes
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<string[]>([])
  const [role, setRole] = useState<string[]>([])
  const [grp, setGrp] = useState<string[]>([])
  /* Two-factor filter (doc G10): Security's "See in Members" opens with Off picked */
  const [tfa, setTfa] = useState<string[]>(() => (get().membersNo2FA ? ['off'] : []))
  useEffect(() => { if (get().membersNo2FA) set({ membersNo2FA: false }) }, [])
  const required2FA = useStore((s) => s.security.require2FA)
  const [dlg, setDlg] = useState<MemberDialog>(null)
  const [rolesOpen, setRolesOpen] = useState(false)
  const toast = useToast()
  const query = q.trim().toLowerCase()
  const list = users.filter((u) => {
    const p = personOf(u.id)
    return (!query || p.name.toLowerCase().includes(query) || p.email.toLowerCase().includes(query))
      && (!status.length || status.includes(u.status)) && (!role.length || role.includes(u.role))
      && (!tfa.length || (tfa.includes('on') && u.twoFA) || (tfa.includes('off') && !u.twoFA && u.status === 'active'))
      && (!grp.length || grp.some((g) => groups.find((x) => x.id === g)?.people.includes(u.id)))
  })
  const n = (st: WsStatus) => users.filter((u) => u.status === st).length
  const filtered = !!(query || status.length || role.length || grp.length || tfa.length)
  const clear = () => { setQ(''); setStatus([]); setRole([]); setGrp([]); setTfa([]) }

  const menuFor = (u: WsUser): MenuItem[] => {
    const p = personOf(u.id)
    if (u.status === 'invited') return [
      { label: 'Resend invite', icon: RefreshCw, onClick: () => toast({ text: `Invite sent again to ${p.email}`, icon: Mail }) },
      { label: 'Copy invite link', icon: Copy, onClick: () => toast({ text: 'Invite link copied' }) },
      { divider: true, label: '' },
      { label: 'Cancel invite', icon: X, danger: true, onClick: () => {
        const before = get().users
        set((s) => ({ users: s.users.filter((x) => x.id !== u.id), groups: s.groups.map((g) => ({ ...g, people: g.people.filter((x) => x !== u.id) })) }))
        toast({ text: `Invite to ${p.email} cancelled`, action: { label: 'Undo', onClick: () => set({ users: before }) } })
      } },
    ]
    if (u.status === 'deactivated') return [
      { label: 'Reactivate', icon: UserRoundCheck, onClick: () => { updUser(u.id, { status: 'active', active: 'Just now' }); people[u.id] = p; toast({ text: `${p.name} can sign in again` }) } },
      { divider: true, label: '' },
      { label: 'Remove from Acme…', icon: UserMinus, danger: true, onClick: () => setDlg({ kind: 'remove', id: u.id }) },
    ]
    return [
      { label: 'Send password reset', icon: KeyRound, onClick: () => toast({ text: `Reset link sent to ${p.email}`, icon: Mail }) },
      { label: 'Recover account…', icon: LifeBuoy, sub: 'Lost their email and two-factor', onClick: () => setDlg({ kind: 'recover', id: u.id }) },
      { divider: true, label: '' },
      { label: 'Deactivate', icon: UserRoundX, sub: 'Can’t sign in. Their work stays', onClick: () => {
        updUser(u.id, { status: 'deactivated' })
        toast({ text: `${p.name} deactivated`, action: { label: 'Undo', onClick: () => updUser(u.id, { status: 'active' }) } })
      } },
      { label: 'Remove from Acme…', icon: UserMinus, danger: true, onClick: () => setDlg({ kind: 'remove', id: u.id }) },
    ]
  }

  return (
    <div>
      <div className="flex items-center gap-3">
      <div className="flex-1 text-[14px] text-secondary">{n('active')} members{n('invited') ? ` · ${n('invited')} invited` : ''}{n('deactivated') ? ` · ${n('deactivated')} deactivated` : ''} · 3 of 5 creator seats used</div>
        <button onClick={() => setRolesOpen(true)} className="-my-1 h-8 px-2 flex items-center gap-1.5 text-[13px] font-medium text-secondary rounded-[8px] hover:bg-muted hover:text-ink"><Ic icon={ShieldCheck} size={15} />What each role can do</button>
      </div>
      {/* Ihor Dec 21: search and filters in one row, filters as tall as the search */}
      <div className="mt-4 flex items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search by name or email" className="flex-1 min-w-[180px]" />
        <PickChip icon={UserRoundCheck} label="Status" tall multi value={status} onChange={setStatus}
          options={(['active', 'invited', 'deactivated'] as WsStatus[]).map((k) => ({ value: k, label: WS_STATUS_LABEL[k] }))} />
        <PickChip icon={ShieldCheck} label="Role" tall multi value={role} onChange={setRole}
          options={WS_ROLES.map((k) => ({ value: k, label: WS_ROLE_LABEL[k] }))} />
        <PickChip icon={Smartphone} label="Two-factor" tall multi value={tfa} onChange={setTfa} options={[{ value: 'on', label: 'Two-factor on' }, { value: 'off', label: 'No two-factor' }]} />
        {groups.length > 0 && <PickChip icon={Users} label="Group" tall multi value={grp} onChange={setGrp} options={groups.map((g) => ({ value: g.id, label: g.name }))} />}
        {filtered && <button onClick={clear} className="h-10 px-2 shrink-0 text-[14px] font-medium text-secondary hover:text-ink">Clear</button>}
      </div>
      <RolesDialog open={rolesOpen} onClose={() => setRolesOpen(false)} />
      <div className="mt-4">
        {list.length > 0 && (
          <div className="flex items-center gap-3 px-2 h-8 text-[12px] font-medium text-secondary">
            <span className="flex-1">Name</span><span className="w-[240px]">Groups</span><span className="w-[110px]">Last active</span><span className="w-[130px]">Role</span><span className="w-8" />
          </div>
        )}
        {list.map((u) => {
          const p = personOf(u.id), mine = u.id === me.id, gs = groupsOf(u.id, groups)
          const note = u.status === 'invited' ? p.email : u.recovered ? 'Recovered' : u.mustChangePw ? 'New password at first sign-in' : p.email
          return (
            <div key={u.id} className={cx('flex items-center gap-3 px-2 py-2.5 border-t border-divider', u.status === 'deactivated' && 'opacity-60')}>
              <Avatar person={p} size={32} />
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-1.5 text-[14px] font-medium min-w-0">
                  <span data-tip={p.name} className="truncate">{p.name}</span>{mine && <span className="font-normal text-secondary">(you)</span>}
                  {u.status === 'invited' && <Badge tone="amber">Invited</Badge>}{u.status === 'deactivated' && <Badge>Deactivated</Badge>}
                  {u.status === 'active' && !u.twoFA && (required2FA ? <Badge tone="amber">Sets up two-factor at sign-in</Badge> : <Badge>No two-factor</Badge>)}
                </span>
                <span data-tip={note} className="block text-[12px] text-secondary truncate">{note === p.email ? p.email : <>{p.email} · {note}</>}</span>
              </span>
              <span className="w-[240px] flex items-center gap-1 min-w-0">
                {gs.slice(0, 2).map((g) => <span key={g.id} data-tip={g.name} className="h-6 px-2 rounded-[6px] bg-muted text-[12px] font-medium truncate max-w-[120px] leading-6">{g.name}</span>)}
                {gs.length > 2 && <span data-tip={gs.slice(2).map((g) => g.name).join(', ')} className="text-[12px] text-secondary">+{gs.length - 2}</span>}
                {!gs.length && <span className="text-[12px] text-secondary">—</span>}
              </span>
              <span className="w-[110px] text-[13px] text-secondary truncate">{u.active}</span>
              <span className="w-[130px]">
                {mine || u.role === 'owner' || u.status === 'deactivated'
                  ? <span className="text-[13px] text-secondary px-2 shrink-0">{WS_ROLE_LABEL[u.role]}</span>
                  : <RolePick value={u.role} onChange={(r) => { updUser(u.id, { role: r }); toast({ text: `${p.name} is now ${roleWithArticle(r)}` }) }} />}
              </span>
              <span className="w-8">{!mine && u.role !== 'owner' && <RowMenu items={menuFor(u)} />}</span>
            </div>
          )
        })}
        {list.length === 0 && <EmptyNote icon={Search} title={query ? <>No members match “{q.trim()}”</> : 'No members match these filters'} text="Try other filters, or invite them to Acme."><Btn onClick={clear}>Clear filters</Btn></EmptyNote>}
      </div>
      <MemberDialogs dlg={dlg} onClose={() => setDlg(null)} />
    </div>
  )
}

/* ---------- Invite by email ---------- */
function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [emails, setEmails] = useState('')
  const [role, setRole] = useState<WsRole>('member')
  const [gids, setGids] = useState<string[]>([])
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (open) { setEmails(''); setRole('member'); setGids([]); setTried(false) } }, [open])
  const list = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean)
  const bad = list.filter((e) => !isEmail(e)), dup = list.filter((e) => isEmail(e) && emailTaken(e))
  const err = !list.length ? 'Add at least one email' : bad.length ? `${bad[0]} isn’t an email address` : dup.length ? `${dup[0]} is already in Acme` : ''
  const send = () => {
    setTried(true)
    if (err) return
    const added = list.map((e) => addPerson(nameFromEmail(e), e, false))
    set((s) => ({ users: [...s.users, ...added.map((p) => ({ id: p.id, role, status: 'invited' as const, active: 'Invited just now', twoFA: false }))] }))
    added.forEach((p) => addToGroups(p.id, gids))
    toast({ text: added.length === 1 ? `Invite sent to ${added[0].email}` : `${added.length} invites sent`, icon: Mail }); onClose()
  }
  return (
    <Dialog open={open} onClose={onClose} width={480}>
      <div className="text-[16px] font-semibold">Invite to Acme</div>
      <div className="text-[14px] text-secondary mt-1">They get an email with a link to join and pick their own password.</div>
      <div className="mt-5 flex flex-col gap-4">
        <label className="block">
          <span className="block text-[13px] font-medium mb-1.5">Emails</span>
          <textarea autoFocus value={emails} onChange={(e) => setEmails(e.target.value)} rows={3} placeholder="name@acme.com, another@acme.com"
            className={cx(inputCls, 'h-auto py-2 resize-none', tried && err && errCls)} />
          {tried && err && <span className="block text-[12px] mt-1.5 text-danger">{err}</span>}
        </label>
        <div className="flex items-center gap-3"><span className="flex-1 text-[13px] font-medium">Role</span><RolePick bordered value={role} onChange={setRole} /></div>
        <GroupPicks value={gids} onChange={setGids} />
      </div>
      <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={send}>Send {list.length > 1 ? `${list.length} invites` : 'invite'}</Btn></div>
    </Dialog>
  )
}

/* ---------- Create a user (old app: create directly, with a password) ---------- */
const genPw = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from({ length: 14 }, () => c[Math.floor(Math.random() * c.length)]).join('') }
function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [f, setF] = useState({ first: '', last: '', email: '', pw: '' })
  const [role, setRole] = useState<WsRole>('member')
  const [gids, setGids] = useState<string[]>([])
  const [mustChange, setMustChange] = useState(true)
  const [sendMail, setSendMail] = useState(true)
  const [show, setShow] = useState(false)
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (open) { setF({ first: '', last: '', email: '', pw: genPw() }); setRole('member'); setGids([]); setMustChange(true); setSendMail(true); setShow(false); setTried(false) } }, [open])
  const e = {
    first: !f.first.trim() ? 'Add a first name' : '',
    email: !isEmail(f.email) ? 'Enter an email address like name@acme.com' : emailTaken(f.email) ? 'Someone in Acme already signs in with this email' : '',
    pw: f.pw.length < 8 ? 'Use at least 8 characters' : '',
  }
  const create = () => {
    setTried(true)
    if (e.first || e.email || e.pw) return
    const p = addPerson([f.first.trim(), f.last.trim()].filter(Boolean).join(' '), f.email, true)
    set((s) => ({ users: [...s.users, { id: p.id, role, status: 'active', active: 'Not signed in yet', twoFA: false, created: true, mustChangePw: mustChange }] }))
    addToGroups(p.id, gids)
    if (!sendMail) navigator.clipboard?.writeText(`${p.email}\n${f.pw}`).catch(() => {})
    toast({ text: sendMail ? `${p.name} added. Sign-in details sent to ${p.email}` : `${p.name} added. Email and password copied`, icon: Check }); onClose()
  }
  const upd = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v })
  return (
    <Dialog open={open} onClose={onClose} width={480}>
      <div className="text-[16px] font-semibold">Create a user</div>
      <div className="text-[14px] text-secondary mt-1">For people who can’t get an invite email. They can sign in right away with the password you set.</div>
      <div className="mt-5 flex flex-col gap-4" onKeyDown={(ev) => ev.key === 'Enter' && create()}>
        <div className="grid grid-cols-2 gap-3">
          <TextField autoFocus label="First name" value={f.first} onChange={upd('first')} error={tried ? e.first : ''} />
          <TextField label="Last name" value={f.last} onChange={upd('last')} />
        </div>
        <TextField label="Sign-in email" type="email" value={f.email} onChange={upd('email')} placeholder="name@acme.com" error={tried ? e.email : ''} />
        <label className="block">
          <span className="block text-[13px] font-medium mb-1.5">Password</span>
          <span className="flex gap-2">
            <span className="relative flex-1">
              <input type={show ? 'text' : 'password'} value={f.pw} onChange={(ev) => upd('pw')(ev.target.value)} className={cx(inputCls, 'pr-10 font-mono', tried && e.pw && errCls)} />
              <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={(ev) => { ev.preventDefault(); setShow(!show) }} className="absolute right-1.5 top-1.5 size-7 rounded-[6px] flex items-center justify-center text-secondary hover:bg-subtle hover:text-ink"><Ic icon={show ? EyeOff : Eye} size={16} /></button>
            </span>
            <Btn icon={Wand2} onClick={(ev) => { ev.preventDefault(); setF({ ...f, pw: genPw() }); setShow(true) }}>Generate</Btn>
          </span>
          {tried && e.pw && <span className="block text-[12px] mt-1.5 text-danger">{e.pw}</span>}
        </label>
        <div className="flex items-center gap-3"><span className="flex-1 text-[13px] font-medium">Role</span><RolePick bordered value={role} onChange={setRole} /></div>
        <GroupPicks value={gids} onChange={setGids} />
        <div className="flex flex-col gap-3 pt-1">
          <SwitchRow label="Ask them to set a new password" sub="When they first sign in" on={mustChange} onChange={setMustChange} />
          <SwitchRow label="Email them their sign-in details" sub={sendMail ? undefined : 'You’ll get the email and password to pass on'} on={sendMail} onChange={setSendMail} />
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={create}>Create user</Btn></div>
    </Dialog>
  )
}

/* ---------- Remove from Acme, with transfer of their work ---------- */
function PersonSelect({ value, onChange, exclude }: { value: string; onChange: (id: string) => void; exclude: string }) {
  const users = useStore((s) => s.users)
  const [open, setOpen] = useState(false)
  const opts = users.filter((u) => u.status === 'active' && u.id !== exclude && u.role !== 'viewer')
  const p = personOf(value)
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className={cx('w-full h-10 px-2.5 rounded-[8px] border border-line-strong flex items-center gap-2 text-[14px] hover:bg-subtle', open && 'bg-muted')}>
        <Avatar person={p} size={24} /><span className="flex-1 text-left truncate">{p.name}{value === me.id && <span className="text-secondary"> (you)</span>}</span><Ic icon={ChevronDown} size={15} />
      </button>
      <AnimatePresence>{open && <Menu className="left-0 top-11 max-h-[240px] overflow-y-auto thin-scroll" width={320} onClose={() => setOpen(false)}
        items={opts.map((u) => { const x = personOf(u.id); return { label: x.id === me.id ? `${x.name} (you)` : x.name, glyph: <Avatar person={x} size={20} />, checked: u.id === value, onClick: () => onChange(u.id) } })} />}</AnimatePresence>
    </div>
  )
}
function RemoveUserDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const groups = useStore((s) => s.groups)
  const [mode, setMode] = useState<'transfer' | 'delete'>('transfer')
  const [to, setTo] = useState(me.id)
  const toast = useToast()
  useEffect(() => { if (id) { setMode('transfer'); setTo(me.id) } }, [id])
  const p = id ? personOf(id) : null
  const owned = id ? ownedBy(id) : []
  const gs = id ? groupsOf(id, groups) : []
  const remove = () => {
    if (!id || !p) return
    const ids = new Set(owned.map((i) => i.id))
    const target = personOf(to)
    set((s) => ({
      users: s.users.filter((u) => u.id !== id),
      groups: s.groups.map((g) => ({ ...g, people: g.people.filter((x) => x !== id) })),
      items: s.items.map((i) => (i.owner !== id ? i : mode === 'transfer' || !ids.has(i.id) ? { ...i, owner: to } : { ...i, trashed: true })),
    }))
    toast({ text: !owned.length ? `${p.name} removed from Acme` : mode === 'transfer' ? `${p.name} removed. ${countLine(owned)} now ${owned.length === 1 ? 'belongs' : 'belong'} to ${to === me.id ? 'you' : target.name}` : `${p.name} removed. Their work is in Trash for ${trashDays()} days` })
    onClose()
  }
  const radio = (k: 'transfer' | 'delete', title: string, sub: string, extra?: ReactNode) => (
    <div className={cx('rounded-[10px] border p-3', mode === k ? 'border-ink' : 'border-line')}>
      <button onClick={() => setMode(k)} className="w-full flex items-start gap-3 text-left">
        <span className={cx('mt-0.5 size-4 rounded-full border-[1.5px] flex items-center justify-center shrink-0', mode === k ? 'border-rec-bright' : 'border-line-hover')}>{mode === k && <span className="size-2 rounded-full bg-rec-bright" />}</span>
        <span className="flex-1"><span className="block text-[14px] font-medium">{title}</span><span className="block text-[12px] text-secondary mt-0.5">{sub}</span></span>
      </button>
      {mode === k && extra && <div className="mt-3 pl-7">{extra}</div>}
    </div>
  )
  return (
    <Dialog open={!!id} onClose={onClose} width={480}>
      {p && <>
        <div className="flex items-center gap-3"><Avatar person={p} size={40} /><div className="min-w-0"><div className="text-[16px] font-semibold truncate">Remove {p.name} from Acme?</div><div className="text-[13px] text-secondary truncate">{p.email}</div></div></div>
        <div className="text-[14px] text-secondary mt-4">
          They can’t sign in any more{gs.length ? ` and leave ${gs.length === 1 ? gs[0].name : `${gs.length} groups`}` : ''}.
          {owned.length ? <> They own <span className="text-ink font-medium">{countLine(owned)}</span>.</> : ' They don’t own any videos, guides or documents.'}
        </div>
        {owned.length > 0 && <div className="mt-4 flex flex-col gap-2">
          {radio('transfer', 'Give their work to someone else', 'Links, comments and views stay. The new owner can edit and share them.', <PersonSelect value={to} onChange={setTo} exclude={id!} />)}
          {radio('delete', 'Move their work to Trash', `Shared links stop working. Anyone with access can restore them for ${trashDays()} days.`)}
        </div>}
        <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="danger" onClick={remove}>Remove {first(p)}</Btn></div>
      </>}
    </Dialog>
  )
}

/* ---------- Account recovery: lost both email and two-factor ---------- */
function RecoverDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const [checked, setChecked] = useState(false)
  const [email, setEmail] = useState('')
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (id) { setChecked(false); setEmail(''); setTried(false) } }, [id])
  const p = id ? personOf(id) : null
  const err = !p ? '' : !isEmail(email) ? 'Enter the email they can get into now' : email.trim().toLowerCase() === p.email.toLowerCase() ? 'They lost access to this one. Use another' : emailTaken(email) ? 'Someone in Acme already signs in with this email' : ''
  const recover = () => {
    setTried(true)
    if (!id || !p || err || !checked) return
    const to = email.trim(), was = p.email
    p.email = to
    updUser(id, { twoFA: false, recovered: true })
    set((s) => ({ items: [...s.items] }))
    toast({ text: `Set-up link sent to ${to}. ${was} no longer signs in`, icon: LifeBuoy }); onClose()
  }
  return (
    <Dialog open={!!id} onClose={onClose} width={480}>
      {p && <>
        <div className="text-[16px] font-semibold">Recover {first(p)}’s account</div>
        <div className="text-[14px] text-secondary mt-1">For when {first(p)} lost access to both {p.email} and their two-factor app, so they can’t reset the password themselves.</div>
        <button onClick={() => setChecked(!checked)} className={cx('mt-5 w-full rounded-[10px] border p-3 flex items-start gap-3 text-left', tried && !checked ? 'border-danger' : 'border-line')}>
          <span className={cx('mt-0.5 size-4 rounded-[4px] flex items-center justify-center shrink-0', checked ? 'bg-rec-bright text-white' : 'border-[1.5px] border-line-hover')}>{checked && <Check size={12} strokeWidth={2.5} />}</span>
          <span><span className="block text-[14px] font-medium">I checked it’s really {first(p)}</span><span className="block text-[12px] text-secondary mt-0.5">On a video call or in person. Never only by email or chat, which may be the person who took the account.</span></span>
        </button>
        <div className="mt-4"><TextField label="New sign-in email" type="email" value={email} onChange={setEmail} placeholder="An address they can open now" error={tried ? err : ''} /></div>
        <div className="mt-4 rounded-[10px] bg-subtle p-3 text-[13px] flex flex-col gap-1.5">
          <div className="font-medium">What happens</div>
          {[`${p.email} stops working for sign-in`, 'Two-factor is turned off and their devices are signed out', 'They get a link to set a new password and two-factor. It works for 24 hours', 'Their videos, guides, spaces and groups stay as they are'].map((t) => (
            <div key={t} className="flex gap-2 text-secondary"><Ic icon={Check} size={14} className="mt-0.5 shrink-0" />{t}</div>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={recover}>Recover account</Btn></div>
      </>}
    </Dialog>
  )
}

/* ============ Settings › Groups (doc S18) ============ */
export function CreateGroupBtn() {
  const [open, setOpen] = useState(false)
  return <><Btn kind="primary" icon={Plus} onClick={() => setOpen(true)}>Create group</Btn>{createPortal(<GroupDialog id={open ? 'new' : null} onClose={() => setOpen(false)} />, document.getElementById('app-root') ?? document.body)}</>
}

const spacesOfGroup = (gid: string, sg: Record<string, [string, SpaceRole][]>) => Object.entries(sg).flatMap(([sid, arr]) => arr.filter(([g]) => g === gid).map(([, role]) => ({ sid, role })))

export function GroupsSettings() {
  const groups = useStore((s) => s.groups)
  const sg = useStore((s) => s.spaceGroups)
  const spaces = useStore((s) => s.spaces)
  const ig = useStore((s) => s.itemGroups)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [del, setDel] = useState<string | null>(null)
  const list = groups.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div>
      <div className="text-[14px] text-secondary max-w-[560px]">Give a group a role in a space, or share a video, guide or document with it. Everyone in the group gets that access, and new people get it as soon as they join the group.</div>
      {groups.length > 0 && <div className="mt-4"><SearchBox value={q} onChange={setQ} placeholder="Search groups" /></div>}
      <div className="mt-4">
        {list.length > 0 && <div className="flex items-center gap-3 px-2 h-8 text-[12px] font-medium text-secondary"><span className="flex-1">Group</span><span className="w-[180px]">People</span><span className="w-[150px]">Access</span><span className="w-8" /></div>}
        {list.map((g) => {
          const sps = spacesOfGroup(g.id, sg).filter((x) => spaces.some((s) => s.id === x.sid))
          const items = Object.values(ig).filter((a) => a.includes(g.id)).length
          const access = [sps.length && `${sps.length} ${sps.length === 1 ? 'space' : 'spaces'}`, items && `${items} shared ${items === 1 ? 'item' : 'items'}`].filter(Boolean).join(' · ') || 'No access yet'
          return (
            <div key={g.id} role="button" tabIndex={0} onClick={() => setOpen(g.id)} onKeyDown={(e) => e.key === 'Enter' && setOpen(g.id)} className="flex items-center gap-3 px-2 py-2.5 border-t border-divider rounded-[8px] cursor-pointer hover:bg-subtle">
              <Avatar person={GROUP_AV} size={32} />
              <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium truncate">{g.name}</span><span className="block text-[12px] text-secondary truncate">{g.desc || 'No description'}</span></span>
              <span className="w-[180px] flex items-center gap-2">
                <span className="flex -space-x-1">{g.people.slice(0, 4).map((pid) => <Avatar key={pid} person={personOf(pid)} size={22} className="ring-2 ring-white" tip={personOf(pid).name} />)}</span>
                <span className="text-[13px] text-secondary">{groupSize(g)}</span>
              </span>
              <span className="w-[150px] text-[13px] text-secondary truncate">{access}</span>
              <RowMenu items={[
                { label: 'Edit group', icon: Pencil, onClick: () => setOpen(g.id) },
                { divider: true, label: '' },
                { label: 'Delete group…', icon: Trash2, danger: true, onClick: () => setDel(g.id) },
              ]} />
            </div>
          )
        })}
        {groups.length === 0 && <EmptyNote icon={Users} title="No groups yet" text="Put people who work together in a group, like Support or Engineering, then add the group to spaces in one go."><CreateGroupBtn /></EmptyNote>}
        {groups.length > 0 && list.length === 0 && <EmptyNote icon={Search} title={<>No groups match “{q.trim()}”</>} text="Check the spelling, or create the group."><Btn onClick={() => setQ('')}>Clear search</Btn></EmptyNote>}
      </div>
      {createPortal(<>
        <GroupDialog id={open} onClose={() => setOpen(null)} onDelete={(gid) => { setOpen(null); setDel(gid) }} />
        <DeleteGroupDialog id={del} onClose={() => setDel(null)} />
      </>, document.getElementById('app-root') ?? document.body)}
    </div>
  )
}

/* Create (id 'new') or manage a group: General, Members, Access */
function GroupDialog({ id, onClose, onDelete }: { id: string | null; onClose: () => void; onDelete?: (id: string) => void }) {
  const g = useStore((s) => s.groups.find((x) => x.id === id))
  const users = useStore((s) => s.users)
  const isNew = id === 'new'
  const [tab, setTab] = useState<'general' | 'members' | 'access'>('general')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [tried, setTried] = useState(false)
  const toast = useToast()
  useEffect(() => { if (id) { setTab(isNew ? 'general' : 'members'); setName(g?.name ?? ''); setDesc(g?.desc ?? ''); setPicked([]); setTried(false) } }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const taken = (n: string) => get().groups.some((x) => x.id !== id && x.name.toLowerCase() === n.trim().toLowerCase())
  const nameErr = !name.trim() ? 'Name the group' : taken(name) ? 'There’s already a group with this name' : ''
  const create = () => {
    setTried(true)
    if (nameErr) return
    const gid = 'g-' + Date.now()
    set((s) => ({ groups: [...s.groups, { id: gid, name: name.trim(), desc: desc.trim() || undefined, people: picked }] }))
    toast({ text: `${name.trim()} created${picked.length ? ` with ${peopleCount(picked.length)}` : ''}` }); onClose()
  }
  const saveGeneral = () => {
    setTried(true)
    if (nameErr || !g) return
    set((s) => ({ groups: s.groups.map((x) => (x.id === g.id ? { ...x, name: name.trim(), desc: desc.trim() || undefined } : x)) }))
    toast({ text: 'Group saved' }); onClose()
  }
  const members = isNew ? picked : g?.people ?? []
  const setMembers = (f: (ids: string[]) => string[]) => (isNew ? setPicked(f(picked)) : g && setGroupPeople(g.id, f))
  const candidates = users.filter((u) => u.status !== 'deactivated' && !members.includes(u.id))
  return (
    <Dialog open={!!id && (isNew || !!g)} onClose={onClose} width={560}>
      {(isNew || g) && <>
        <div className="flex items-center gap-2.5"><Avatar person={GROUP_AV} size={32} /><span className="flex-1 text-[18px] font-semibold truncate">{isNew ? 'Create a group' : g!.name}</span><button onClick={onClose} aria-label="Close" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button></div>
        {!isNew && <Tabs className="mt-4" items={[['members', 'Members'], ['access', 'Access'], ['general', 'General']] as const} value={tab} onChange={setTab} />}
        <div className={cx('mt-4', !isNew && 'min-h-[320px]')}>
          {(isNew || tab === 'general') && <div className="flex flex-col gap-4">
            <TextField autoFocus={isNew} label="Name" value={name} onChange={setName} placeholder="Customer support" error={tried ? nameErr : ''} />
            <TextField label="Description" value={desc} onChange={setDesc} placeholder="Who’s in it? (optional)" />
          </div>}
          {(isNew || tab === 'members') && <div className={cx(isNew && 'mt-4')}>
            {isNew && <span className="block text-[13px] font-medium mb-1.5">People</span>}
            <PeoplePicker candidates={candidates.map((u) => u.id)} onPick={(pid) => {
              setMembers((ids) => [...ids, pid])
              if (!isNew) toast({ text: `${personOf(pid).name} added to ${g!.name}` })
            }} />
            <div className={cx('mt-2', isNew ? 'max-h-[200px]' : 'max-h-[300px]', 'overflow-y-auto thin-scroll')}>
              {members.map((pid) => {
                const p = personOf(pid), u = users.find((x) => x.id === pid)
                return (
                  <div key={pid} className="flex items-center gap-2.5 py-2 border-t border-divider first:border-t-0">
                    <Avatar person={p} size={32} />
                    <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium truncate">{p.name}{pid === me.id && <span className="font-normal text-secondary"> (you)</span>}</span><span className="block text-[12px] text-secondary truncate">{u?.status === 'invited' ? 'Invite sent · gets access once they join' : p.email}</span></span>
                    <button aria-label={`Remove ${p.name}`} onClick={() => { setMembers((ids) => ids.filter((x) => x !== pid)); if (!isNew) toast({ text: `${p.name} removed from ${g!.name}` }) }} className="h-8 px-2 rounded-[8px] text-[13px] font-medium text-secondary hover:bg-muted hover:text-ink">Remove</button>
                  </div>
                )
              })}
              {!members.length && !isNew && <EmptyNote icon={Users} className="py-8" title="Nobody in this group yet" text="Add people above. They get the group’s access right away." />}
            </div>
          </div>}
          {!isNew && tab === 'access' && <GroupAccess g={g!} />}
        </div>
        <div className="flex items-center gap-2 mt-5">
          {isNew ? <><span className="flex-1" /><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={create}>Create group</Btn></>
            : tab === 'general' ? <><Btn kind="danger" onClick={() => onDelete?.(g!.id)}>Delete group</Btn><span className="flex-1" /><Btn onClick={onClose}>Cancel</Btn><Btn kind="primary" onClick={saveGeneral}>Save</Btn></>
            : <><span className="flex-1" /><Btn onClick={onClose}>Done</Btn></>}
        </div>
      </>}
    </Dialog>
  )
}

function PeoplePicker({ candidates, onPick }: { candidates: string[]; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const sugg = query ? candidates.map(personOf).filter((p) => p.name.toLowerCase().includes(query) || p.email.toLowerCase().includes(query)).slice(0, 6) : []
  const pick = (id: string) => { onPick(id); setQ('') }
  return (
    <div className="relative">
      <label className="h-10 rounded-[8px] border border-line-strong px-3 flex items-center gap-2 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright">
        <Ic icon={UserPlus} className="text-secondary" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && sugg[0] && pick(sugg[0].id)} placeholder="Add people by name or email" className="flex-1 min-w-0 outline-none text-[14px] placeholder:text-secondary" />
      </label>
      {query && (
        <div className="absolute left-0 right-0 top-11 z-20 rounded-[10px] border border-line bg-white p-1 shadow-[0_8px_24px_rgba(25,24,24,0.12)]">
          {sugg.map((p) => (
            <button key={p.id} onClick={() => pick(p.id)} className="w-full flex items-center gap-2.5 h-11 px-2 rounded-[8px] text-left hover:bg-subtle">
              <Avatar person={p} size={28} /><span className="flex-1 min-w-0"><span className="block text-[14px] font-medium truncate">{p.name}</span><span className="block text-[12px] text-secondary truncate">{p.email}</span></span>
            </button>
          ))}
          {!sugg.length && <div className="px-2 py-2.5 text-[13px] text-secondary">Nobody in Acme matches “{q.trim()}”. <button className="text-accent font-medium hover:underline underline-offset-2" onClick={() => go({ name: 'settings', tab: 'members' })}>Add them to Acme first</button></div>}
        </div>
      )}
    </div>
  )
}

/* A group's spaces (same data as each space's Members tab) and the items shared with it */
function GroupAccess({ g }: { g: UserGroup }) {
  const sg = useStore((s) => s.spaceGroups)
  const spaces = useStore((s) => s.spaces)
  const ig = useStore((s) => s.itemGroups)
  const items = useStore((s) => s.items)
  const [adding, setAdding] = useState(false)
  const toast = useToast()
  const mine = spacesOfGroup(g.id, sg).map((x) => ({ ...x, sp: spaces.find((s) => s.id === x.sid) })).filter((x) => x.sp)
  const others = spaces.filter((s) => s.id !== 'me' && !mine.some((m) => m.sid === s.id))
  const setRole = (sid: string, role: SpaceRole | null) => set((s) => {
    const cur = s.spaceGroups[sid] ?? []
    const next: [string, SpaceRole][] = role === null ? cur.filter(([x]) => x !== g.id) : cur.some(([x]) => x === g.id) ? cur.map(([x, r]) => [x, x === g.id ? role : r]) : [...cur, [g.id, role]]
    return { spaceGroups: { ...s.spaceGroups, [sid]: next } }
  })
  const shared = items.filter((i) => ig[i.id]?.includes(g.id))
  return (
    <div>
      <div className="flex items-center"><span className="flex-1 text-[13px] font-medium text-secondary">Spaces</span>
        <div className="relative">
          <Btn size="sm" icon={Plus} onClick={() => setAdding(!adding)}>Add to a space</Btn>
          <AnimatePresence>{adding && <Menu className="right-0 top-10 max-h-[260px] overflow-y-auto thin-scroll" width={260} onClose={() => setAdding(false)}
            items={others.length ? others.map((sp) => ({ label: sp.name, glyph: <Avatar person={spaceAvatar(sp)} size={20} />, onClick: () => { setRole(sp.id, 'edit'); toast({ text: `${g.name} can edit ${sp.name}` }) } })) : [{ label: 'In every space already', disabled: true }]} />}</AnimatePresence>
        </div>
      </div>
      <div className="mt-1">
        {mine.map(({ sid, role, sp }) => (
          <div key={sid} className="flex items-center gap-2.5 py-2 border-t border-divider first:border-t-0">
            <Avatar person={spaceAvatar(sp!)} size={28} />
            <button onClick={() => go({ name: 'library', space: sid })} className="flex-1 min-w-0 text-left text-[14px] font-medium truncate hover:underline underline-offset-2">{sp!.name}</button>
            <RoleSelect value={role === 'owner' ? 'admin' : role} onChange={(r) => { setRole(sid, r); toast({ text: `${g.name}: ${ROLE_LABEL[r]} in ${sp!.name}` }) }} onRemove={() => { setRole(sid, null); toast({ text: `${g.name} removed from ${sp!.name}` }) }} />
          </div>
        ))}
        {!mine.length && <div className="py-3 text-[13px] text-secondary">Not in any space yet. Add it here, or from a space’s Settings › Members.</div>}
      </div>
      <div className="mt-5 text-[13px] font-medium text-secondary">Shared with this group</div>
      <div className="mt-1">
        {shared.map((it) => (
          <div key={it.id} className="flex items-center gap-2.5 py-2 border-t border-divider first:border-t-0">
            <span className="size-7 rounded-[6px] bg-muted flex items-center justify-center shrink-0"><KindIc it={it} /></span>
            <button onClick={() => go({ name: 'watch', id: it.id })} className="flex-1 min-w-0 text-left text-[14px] font-medium truncate hover:underline underline-offset-2">{it.title}</button>
            <span className="text-[13px] text-secondary px-2">Can view</span>
            <button onClick={() => { set((s) => ({ itemGroups: { ...s.itemGroups, [it.id]: (s.itemGroups[it.id] ?? []).filter((x) => x !== g.id) } })); toast({ text: `${g.name} can no longer open “${it.title}”` }) }} className="h-8 px-2 rounded-[8px] text-[13px] font-medium text-secondary hover:bg-muted hover:text-ink">Remove</button>
          </div>
        ))}
        {!shared.length && <div className="py-3 text-[13px] text-secondary">Nothing yet. In Share, pick Only invited people and add {g.name}.</div>}
      </div>
    </div>
  )
}

function DeleteGroupDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const g = useStore((s) => s.groups.find((x) => x.id === id))
  const sg = useStore((s) => s.spaceGroups)
  const ig = useStore((s) => s.itemGroups)
  const toast = useToast()
  if (!g) return <Dialog open={false} onClose={onClose}>{null}</Dialog>
  const nS = spacesOfGroup(g.id, sg).length, nI = Object.values(ig).filter((a) => a.includes(g.id)).length
  const del = () => {
    const before = { groups: get().groups, spaceGroups: get().spaceGroups, itemGroups: get().itemGroups }
    set((s) => ({
      groups: s.groups.filter((x) => x.id !== g.id),
      spaceGroups: Object.fromEntries(Object.entries(s.spaceGroups).map(([k, v]) => [k, v.filter(([x]) => x !== g.id)])),
      itemGroups: Object.fromEntries(Object.entries(s.itemGroups).map(([k, v]) => [k, v.filter((x) => x !== g.id)])),
    }))
    toast({ text: `${g.name} deleted`, action: { label: 'Undo', onClick: () => set(before) } }); onClose()
  }
  const what = [nS && `${nS} ${nS === 1 ? 'space' : 'spaces'}`, nI && `${nI} shared ${nI === 1 ? 'item' : 'items'}`].filter(Boolean).join(' and ')
  return (
    <Dialog open={!!id} onClose={onClose} width={420}>
      <div className="text-[16px] font-semibold">Delete {g.name}?</div>
      <div className="text-[14px] text-secondary mt-2">{what ? `Its ${peopleCount(groupSize(g))} lose the access they got through it in ${what}. Roles they have on their own stay.` : `Its ${peopleCount(groupSize(g))} stay in Acme. The group has no access to take away.`}</div>
      <div className="mt-6 flex justify-end gap-2"><Btn onClick={onClose}>Cancel</Btn><Btn kind="danger" onClick={del}>Delete group</Btn></div>
    </Dialog>
  )
}
