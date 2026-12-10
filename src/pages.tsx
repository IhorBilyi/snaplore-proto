import { AnimatePresence } from 'motion/react'
import {
  ArrowDownUp, Bell, Check, ChevronDown, Folder, FolderPlus, Globe, Link2, Lock, Plug, Search, Settings, SlidersHorizontal, Sparkles, Upload, UserPlus, Users, BarChart3, LayoutGrid, type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { me, people } from './data'
import { Avatar, Btn, Dialog, Ic, Menu, Toggle, cx, useToast } from './ui'
import { go, set, useStore, type SettingsTab } from './store'
import { addFolder, foldersOf, type Space } from './spacesData'
import { folderItems, spaceTotal } from './spaceContent'
import { CreateSpaceDialog, Field, spaceAvatar } from './nav'

/* ============ Space header bits, shared by the space page (Library) and the folders list ============ */
export function SpaceActions({ sp }: { sp: Space }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  /* The folder is really created (same New folder dialog as the Library), so it shows on the page, in the sidebar and in Move to… */
  const create = () => {
    const title = name.trim() || 'Untitled folder'
    if (sp.id === 'me') {
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
      set((s) => ({ items: [{ id: 'f-' + slug, kind: 'folder', title, owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', count: 0, previews: [], slug }, ...s.items] }))
    } else {
      addFolder(sp.id, title)
      set((s) => ({ items: [...s.items] })) // the page and the sidebar tree re-read the space
    }
    toast({ text: `Folder “${title}” created in ${sp.name}`, icon: Folder }); setName(''); setOpen(false)
  }
  return (<>
    <Btn kind="primary" icon={FolderPlus} onClick={() => setOpen(true)}>New folder</Btn>
    <Dialog open={open} onClose={() => setOpen(false)} width={400}>
      <div className="text-[16px] font-semibold">New folder</div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} placeholder="Folder name"
        className="mt-4 w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" />
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={() => setOpen(false)}>Cancel</Btn><Btn kind="accent" onClick={create}>Create folder</Btn></div>
    </Dialog>
  </>)
}

/* Lazy list: renders 50 rows and adds more near the bottom */
function useMore(reset: unknown) {
  const [n, setN] = useState(50)
  useEffect(() => setN(50), [reset])
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    if (el.scrollTop + el.clientHeight > el.scrollHeight - 300) setN((x) => x + 50)
  }
  return [n, onScroll] as const
}

/* ============ G13 · All folders of a space ============ */
const fSorts = ['Recently updated', 'Name A–Z', 'Most videos'] as const
export function SpaceFolders() {
  const route = useStore((s) => s.route) as { name: 'space-folders'; space: string }
  const sp = useStore((s) => s.spaces.find((x) => x.id === route.space))
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<(typeof fSorts)[number]>('Recently updated')
  const [sortOpen, setSortOpen] = useState(false)
  const [n, onScroll] = useMore(route.space + q + sort)
  if (!sp) return <Missing />
  let list = foldersOf(sp.id)
  const s = q.trim().toLowerCase()
  if (s) list = list.filter((f) => f.name.toLowerCase().includes(s))
  if (sort === 'Name A–Z') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'Most videos') list = [...list].sort((a, b) => folderItems(b.id).length - folderItems(a.id).length)
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll" onScroll={onScroll}>
      <div className="px-14 pt-12 pb-16 max-w-[1200px]">
        <div className="flex items-center gap-3">
          <Avatar person={spaceAvatar(sp)} size={32} />
          <h1 className="text-[28px] font-bold tracking-[-0.28px] flex-1 truncate">{sp.name}</h1>
          <SpaceActions sp={sp} />
        </div>
        <div className="flex items-center gap-2 mt-5">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${foldersOf(sp.id).length} folders`} />
          <span className="flex-1" />
          <div className="relative">
            <Btn size="sm" icon={ArrowDownUp} onClick={() => setSortOpen(!sortOpen)}>{sort}<Ic icon={ChevronDown} size={14} /></Btn>
            <AnimatePresence>{sortOpen && <Menu className="right-0 top-10" width={200} onClose={() => setSortOpen(false)} items={fSorts.map((x) => ({ label: x, checked: x === sort, onClick: () => setSort(x) }))} />}</AnimatePresence>
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center px-2 pb-2 text-[12px] font-medium text-secondary"><span className="flex-1">Name</span><span className="w-20">Videos</span><span className="w-28">Updated</span></div>
          {list.slice(0, n).map((f) => (
            <button key={f.id} onClick={() => go({ name: 'library', space: sp.id, sfolder: f.id })} className="w-full flex items-center gap-2.5 px-2 h-11 border-t border-divider text-left hover:bg-subtle rounded-[2px]">
              <Ic icon={Folder} /><span className="flex-1 text-[14px] font-medium truncate">{f.name}</span>
              <span className="w-20 text-[14px] text-secondary">{folderItems(f.id).length}</span><span className="w-28 text-[14px] text-secondary">{f.updated}</span>
            </button>
          ))}
          {list.length === 0 && <div className="py-10 text-center text-[14px] text-secondary">No folders match “{q}”.</div>}
          <div className="pt-3 text-[12px] text-secondary">Showing {Math.min(n, list.length)} of {list.length}{n < list.length && ' · more load as you scroll'}</div>
        </div>
      </div>
    </div>
  )
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="w-[360px] h-10 px-3 rounded-[8px] border border-line-strong flex items-center gap-2 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright">
      <Ic icon={Search} className="text-secondary" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="flex-1 outline-none text-[14px] placeholder:text-secondary" />
    </label>
  )
}

function Missing() {
  return <div className="absolute inset-0 flex items-center justify-center text-[14px] text-secondary">This space was archived. <button className="ml-1 text-link" onClick={() => go({ name: 'spaces' })}>See all spaces</button></div>
}

/* ============ G09 · All spaces ============ */
export function AllSpaces() {
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<'all' | 'joined' | 'open'>('all')
  const [create, setCreate] = useState(false)
  const [n, onScroll] = useMore(q + tab)
  const toast = useToast()
  let list = spaces
  if (tab === 'joined') list = list.filter((s) => s.access === 'joined')
  if (tab === 'open') list = list.filter((s) => s.access === 'open')
  const s = q.trim().toLowerCase()
  if (s) list = list.filter((x) => x.name.toLowerCase().includes(s) || x.desc.toLowerCase().includes(s))
  const join = (sp: Space) => {
    set((st) => ({ spaces: st.spaces.map((x) => (x.id === sp.id ? { ...x, access: 'joined' } : x)), recentSpaces: [sp.id, ...st.recentSpaces.filter((y) => y !== sp.id)].slice(0, 3) }))
    toast({ text: `You joined ${sp.name}`, action: { label: 'Pin', onClick: () => set((st) => ({ pinnedSpaces: [...st.pinnedSpaces, sp.id] })) } })
  }
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll" onScroll={onScroll}>
      <div className="px-14 pt-12 pb-16 max-w-[1200px]">
        <div className="flex items-center gap-3">
          <h1 className="text-[28px] font-bold tracking-[-0.28px] flex-1">Spaces</h1>
          <Btn kind="primary" icon={LayoutGrid} onClick={() => setCreate(true)}>New space</Btn>
        </div>
        <div className="flex items-center gap-2 mt-5">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${spaces.length} spaces`} />
          <span className="w-2" />
          {([['all', 'All'], ['joined', 'Joined'], ['open', 'Open to join']] as const).map(([k, l]) => <Btn key={k} size="sm" kind={tab === k ? 'neutral' : 'ghost'} onClick={() => setTab(k)}>{l}</Btn>)}
        </div>
        <div className="mt-4">
          {list.slice(0, n).map((sp) => (
            <div key={sp.id} className="flex items-center gap-3 px-2 py-2.5 border-t border-divider first:border-t-0">
              <button className="flex items-center gap-3 flex-1 min-w-0 text-left" onClick={() => sp.access !== 'private' && go({ name: 'library', space: sp.id })}>
                <Avatar person={spaceAvatar(sp)} size={32} />
                <span className="min-w-0"><span className="block text-[14px] font-medium truncate">{sp.name}{pinned.includes(sp.id) && <span className="ml-2 text-[12px] font-normal text-secondary">Pinned</span>}</span><span className="block text-[12px] text-secondary truncate">{sp.desc}</span></span>
              </button>
              <span className="text-[13px] text-secondary whitespace-nowrap">{spaceTotal(sp.id)} {spaceTotal(sp.id) === 1 ? 'video' : 'videos'} · {sp.members} {sp.members === 1 ? 'member' : 'members'}</span>
              {sp.access === 'private' && <Ic icon={Lock} size={14} className="text-secondary" />}
              <span className="w-[130px] flex justify-end">
                {sp.access === 'joined' ? <Btn size="sm" icon={Check} onClick={() => go({ name: 'library', space: sp.id })}>Joined</Btn>
                  : sp.access === 'open' ? <Btn size="sm" kind="neutral" onClick={() => join(sp)}>Join</Btn>
                    : <Btn size="sm" onClick={() => toast({ text: `Access requested to ${sp.name}` })}>Request access</Btn>}
              </span>
            </div>
          ))}
          {list.length === 0 && <div className="py-10 text-center text-[14px] text-secondary">No spaces match “{q}”.</div>}
          <div className="pt-3 text-[12px] text-secondary">Showing {Math.min(n, list.length)} of {list.length}</div>
        </div>
      </div>
      <CreateSpaceDialog open={create} onClose={() => setCreate(false)} />
    </div>
  )
}

/* ============ G03–G05 · Settings: rail stays, a settings panel replaces the library panel ============ */
const ACCOUNT: [SettingsTab, string, LucideIcon][] = [['profile', 'Profile', Users], ['preferences', 'Preferences', SlidersHorizontal], ['notifications', 'Notifications', Bell]]
const WORKSPACE: [SettingsTab, string, LucideIcon][] = [['general', 'General', Settings], ['members', 'Members', Users], ['spaces', 'Spaces', Globe], ['plan', 'Plan and billing', BarChart3], ['integrations', 'Integrations', Link2]]

export function SettingsPage() {
  const route = useStore((s) => s.route) as { name: 'settings'; tab?: SettingsTab }
  const tab = route.tab ?? 'profile'
  const title = [...ACCOUNT, ...WORKSPACE].find((x) => x[0] === tab)![1]
  const row = ([k, l, I]: [SettingsTab, string, LucideIcon]) => (
    <button key={k} onClick={() => go({ name: 'settings', tab: k })} className={cx('h-8 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] text-left', tab === k ? 'bg-muted font-medium' : 'hover:bg-subtle')}><Ic icon={I} />{l}</button>
  )
  return (
    <div className="absolute inset-0 flex">
      <aside className="w-[232px] shrink-0 border-r border-divider px-3 pt-4 flex flex-col gap-0.5">
        <div className="px-2 pb-3 text-[16px] font-semibold">Settings</div>
        <div className="h-6 px-2 flex items-center text-[12px] font-medium text-secondary">Account</div>
        {ACCOUNT.map(row)}
        <div className="h-6 px-2 mt-2.5 flex items-center text-[12px] font-medium text-secondary">Workspace · Acme</div>
        {WORKSPACE.map(row)}
      </aside>
      <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
        <div className="px-14 pt-12 pb-16 max-w-[900px]">
          <div className="flex items-center gap-3"><h1 className="text-[28px] font-bold tracking-[-0.28px] flex-1">{title}</h1>{tab === 'members' && <InviteBtn />}</div>
          <div className="mt-6">
            {tab === 'profile' && <Profile />}
            {tab === 'preferences' && <Toggles rows={[['Name chapters automatically after recording', true], ['Auto-continue to the next chapter', false], ['Open new recordings as a guide', true]]} />}
            {tab === 'notifications' && <Toggles rows={[['Comments on my videos', true], ['Mentions', true], ['Someone joins a space I own', true], ['Weekly views digest', false]]} />}
            {tab === 'general' && <General />}
            {tab === 'members' && <Members />}
            {tab === 'spaces' && <SpacesSettings />}
            {tab === 'plan' && <Plan />}
            {tab === 'integrations' && <Integrations />}
          </div>
        </div>
      </div>
    </div>
  )
}

function InviteBtn() {
  const toast = useToast()
  return <Btn kind="primary" icon={UserPlus} onClick={() => toast({ text: 'Invite link copied' })}>Invite members</Btn>
}

function Profile() {
  const [name, setName] = useState(me.name)
  const [lang, setLang] = useState('English')
  const toast = useToast()
  return (
    <div className="w-[480px] flex flex-col gap-4">
      <div className="flex items-center gap-4"><Avatar person={me} size={64} /><div><Btn size="sm" icon={Upload}>Change photo</Btn><div className="text-[12px] text-secondary mt-1.5">JPG or PNG, up to 2 MB</div></div></div>
      <Field label="Full name" value={name} onChange={setName} />
      <Field label="Email" value={me.email} onChange={() => {}} />
      <label className="block"><span className="block text-[13px] font-medium mb-1.5">Language</span>
        <select value={lang} onChange={(e) => setLang(e.target.value)} className="w-full h-10 rounded-[8px] border border-line-strong px-2.5 text-[14px] outline-none focus:border-rec-bright bg-white">
          {['English', 'Українська', 'Deutsch', 'Español'].map((l) => <option key={l}>{l}</option>)}
        </select>
      </label>
      <div><Btn kind="primary" onClick={() => toast({ text: 'Profile saved' })}>Save changes</Btn></div>
    </div>
  )
}

function Toggles({ rows }: { rows: [string, boolean][] }) {
  const [v, setV] = useState(rows.map((r) => r[1]))
  return (
    <div className="w-[560px]">{rows.map(([l], i) => (
      <label key={l} className="flex items-center h-12 border-t border-divider first:border-t-0 text-[14px]"><span className="flex-1">{l}</span><Toggle on={v[i]} onChange={(x) => setV(v.map((y, k) => (k === i ? x : y)))} /></label>
    ))}</div>
  )
}

function General() {
  const [name, setName] = useState('Acme')
  const toast = useToast()
  return (
    <div className="w-[480px] flex flex-col gap-4">
      <Field label="Workspace name" value={name} onChange={setName} />
      <Field label="Workspace URL" value="snaplore.com/acme" onChange={() => {}} />
      <div><Btn kind="primary" onClick={() => toast({ text: 'Workspace saved' })}>Save changes</Btn></div>
    </div>
  )
}

function Members() {
  const [q, setQ] = useState('')
  const list = Object.values(people).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
  const spaces = ['All spaces', '3 spaces', '2 spaces', '4 spaces', '1 space', '5 spaces', '2 spaces', '1 space']
  return (
    <div>
      <div className="text-[14px] text-secondary">{Object.keys(people).length} members · 3 of 5 creator seats used</div>
      <div className="mt-4"><SearchBox value={q} onChange={setQ} placeholder="Search members" /></div>
      <div className="mt-4">
        {list.map((p, i) => (
          <div key={p.id} className="flex items-center gap-3 px-2 py-2.5 border-t border-divider first:border-t-0">
            <Avatar person={p} size={32} />
            <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium">{p.name}</span><span className="block text-[12px] text-secondary">{p.email}</span></span>
            <span className="text-[13px] text-secondary">{spaces[i % spaces.length]}</span>
            <RoleSelect owner={p.id === me.id} />
          </div>
        ))}
      </div>
    </div>
  )
}

function RoleSelect({ owner }: { owner: boolean }) {
  const [role, setRole] = useState(owner ? 'Owner' : 'Member')
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <Btn size="sm" onClick={() => setOpen(!open)}>{role}<Ic icon={ChevronDown} size={14} /></Btn>
      <AnimatePresence>{open && <Menu className="right-0 top-10" width={200} onClose={() => setOpen(false)} items={['Owner', 'Admin', 'Member', 'Viewer'].map((r) => ({ label: r, checked: r === role, onClick: () => setRole(r) }))} />}</AnimatePresence>
    </div>
  )
}

function SpacesSettings() {
  const spaces = useStore((s) => s.spaces)
  return (
    <div className="w-[640px]">
      <div className="text-[14px] text-secondary">{spaces.length} spaces in Acme · {spaces.filter((s) => s.access === 'private').length} private</div>
      <Toggles rows={[['Members can create spaces', true], ['New members join Onboarding automatically', true]]} />
      <div className="mt-4"><Btn icon={LayoutGrid} onClick={() => go({ name: 'spaces' })}>Manage all spaces</Btn></div>
    </div>
  )
}

function Plan() {
  const n = useStore((s) => s.items.filter((i) => i.kind === 'recording' && !i.trashed && i.owner === 'marta').length)
  const toast = useToast()
  const bar = (v: number) => <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-2"><div className="h-full rounded-full bg-rec-bright" style={{ width: `${Math.min(100, v * 100)}%` }} /></div>
  return (
    <div className="w-[640px] flex flex-col gap-8">
      <div className="rounded-[16px] border border-line-strong p-6">
        <div className="flex items-center"><span className="flex-1 text-[18px] font-semibold">Free plan</span><Btn kind="primary" icon={Sparkles} onClick={() => toast({ text: 'Checkout opens here' })}>Upgrade to Pro</Btn></div>
        <div className="text-[14px] text-secondary mt-1">25 recordings up to 5 minutes · 3 guides</div>
        <div className="mt-4"><div className="flex text-[14px]"><span className="flex-1 font-medium">Recordings</span><span className="text-secondary">{n} of 25</span></div>{bar(n / 25)}</div>
        <div className="mt-3"><div className="flex text-[14px]"><span className="flex-1 font-medium">Guides</span><span className="text-secondary">1 of 3</span></div>{bar(1 / 3)}</div>
      </div>
      <div>
        <div className="text-[18px] font-semibold mb-2">Billing</div>
        {[['Payment method', 'No card on file'], ['Billing email', me.email], ['Invoices', 'None yet']].map(([k, v]) => (
          <div key={k} className="flex items-center h-11 border-b border-divider text-[14px]"><span className="flex-1 font-medium">{k}</span><span className="text-secondary">{v}</span></div>
        ))}
      </div>
    </div>
  )
}

function Integrations() {
  const toast = useToast()
  const [on, setOn] = useState<string[]>(['Slack'])
  return (
    <div className="w-[640px]">
      {[['Slack', 'Post new videos and comments to a channel'], ['Notion', 'Embed guides and documents'], ['Confluence', 'Embed guides in pages'], ['Google Drive', 'Import videos from Drive']].map(([n, d]) => (
        <div key={n} className="flex items-center gap-3 py-3 border-t border-divider first:border-t-0">
          <span className="size-9 rounded-[8px] bg-muted flex items-center justify-center"><Ic icon={Plug} /></span>
          <span className="flex-1"><span className="block text-[14px] font-medium">{n}</span><span className="block text-[12px] text-secondary">{d}</span></span>
          {on.includes(n) ? <Btn size="sm" icon={Check} onClick={() => setOn(on.filter((x) => x !== n))}>Connected</Btn> : <Btn size="sm" kind="neutral" onClick={() => { setOn([...on, n]); toast({ text: `${n} connected` }) }}>Connect</Btn>}
        </div>
      ))}
    </div>
  )
}


