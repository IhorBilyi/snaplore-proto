/* ============ Home = Figma 13 VB (1454:32493, Ihor picked Dec 15; "we'll go back to this later") ============
   Version B's Home in our look, top to bottom:
   · Search or ask field (opens the ⌘K palette)
   · Needs you: things with a problem or a request (video changed under a guide, link expiring, join requests)
   · Continue where you left off: your latest items as Library cards
   · New in your spaces: what teammates added to the spaces you pinned, as a plain list (who, where, when) */
import { ChevronRight, FileText, UserPlus, Video } from 'lucide-react'
import { people, type Item } from './data'
import { Avatar, Btn, GuideIcon, Ic, Kbd, cx, useToast } from './ui'
import { go, navDemo, set, useStore } from './store'
import { type Notif } from './spacesData'
import { spaceOf } from './spaceContent'
import { ItemCard } from './Library'
import { SearchAiIcon } from './nav'
import type { LucideIcon } from 'lucide-react'

const lib = (items: Item[]) => items.filter((i) => !i.trashed && i.kind !== 'folder' && i.folder !== '_states')
const kindIcon = (it: Item) => (it.kind === 'article' ? FileText : it.entity === 'guide' ? GuideIcon : Video) as LucideIcon

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function HomePage() {
  const items = useStore((s) => s.items)
  const notifs = useStore((s) => s.notifs)
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const me = people.marta
  const all = lib(items)
  const mine = all.filter((i) => i.owner === 'marta')
  const spaceName = (id?: string) => (id === 'me' || !id ? 'Private' : spaces.find((x) => x.id === id)?.name ?? '')
  /* Needs you: a guide whose video changed, a share link about to expire, then pending join requests */
  const guide = all.find((i) => i.entity === 'guide')
  const shared = mine.find((i) => i.share && i.id !== guide?.id) ?? mine.find((i) => i.kind === 'recording' && i.entity !== 'guide' && i.id !== guide?.id)
  const requests = notifs.filter((n) => n.kind === 'request' && n.state === 'pending')
  const continueItems = mine.slice(0, 3)
  const mySpaces = new Set(pinned.filter((id) => id !== 'me'))
  const fresh = all.filter((i) => i.owner !== 'marta' && mySpaces.has(spaceOf(i))).slice(0, 6)
  const hasNeeds = !!guide || !!shared || requests.length > 0
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll">
      <div className="mx-auto w-full max-w-[880px] px-0 pt-10 pb-16">
        <h1 className="h-10 flex items-center text-[28px] font-bold tracking-[-0.28px]">{greeting()}, {me.name.split(' ')[0]}</h1>

        <button onClick={() => navDemo('ask')} aria-label="Search or ask Snaplore"
          className="mt-4 h-11 w-full pl-[14px] pr-2.5 rounded-[10px] border border-line-strong flex items-center gap-2.5 text-left text-[14px] text-secondary hover:bg-subtle hover:text-ink transition-colors">
          <span className="flex shrink-0"><SearchAiIcon size={18} /></span>
          <span className="flex-1 truncate">Search or ask about anything in Acme</span>
          <Kbd>⌘K</Kbd>
        </button>

        {hasNeeds && (
          <Section title="Needs you">
            <List>
              {guide && <Row icon={kindIcon(guide)} title={guide.title} status="Video changed, check chapters 3–4" where={spaceName(guide.space)} when={guide.date} onClick={() => go({ name: 'watch', id: guide.id })} />}
              {shared && <Row icon={kindIcon(shared)} title={shared.title} status="Link expires in 9 days" where={spaceName(shared.space)} when={shared.date} onClick={() => go({ name: 'watch', id: shared.id })} />}
              {requests.map((n) => <RequestRow key={n.id} n={n} />)}
            </List>
          </Section>
        )}

        {continueItems.length > 0 && (
          <Section title="Continue where you left off">
            <div className="grid grid-cols-3 gap-4">
              {continueItems.map((it) => <ItemCard key={it.id} it={it} showSpace selected={false} selecting={false} onToggle={() => {}} onTrash={() => updateTrash(it.id)} onMove={() => set({ moveFor: [it.id] })} />)}
            </div>
          </Section>
        )}

        {fresh.length > 0 && (
          <Section title="New in your spaces">
            <List>
              {fresh.map((it) => <Row key={it.id} icon={kindIcon(it)} title={it.title} who={it.owner} where={spaceName(spaceOf(it))} when={it.date} onClick={() => go({ name: 'watch', id: it.id })} />)}
            </List>
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[13px] font-medium text-secondary">{title}</h2>
      {children}
    </section>
  )
}

const List = ({ children }: { children: React.ReactNode }) => <div className="rounded-[12px] border border-line divide-y divide-divider overflow-hidden">{children}</div>

/* One row: kind icon · title · status · who · where · when · chevron (Figma TD/Home row 1454:32478) */
function Row({ icon, title, status, who, where, when, onClick, right }: { icon: LucideIcon; title: string; status?: string; who?: string; where: string; when: string; onClick?: () => void; right?: React.ReactNode }) {
  const p = who ? people[who] : undefined
  return (
    <div role="button" tabIndex={0} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick?.() }}
      className="group h-[42px] px-4 flex items-center gap-3 text-[14px] cursor-pointer hover:bg-subtle">
      <Ic icon={icon} className="text-secondary shrink-0" />
      <span className="flex-1 min-w-0 truncate font-medium">{title}</span>
      {status && <span className="shrink-0 h-[22px] px-2 rounded-[6px] bg-warning-subtle text-[12px] font-medium flex items-center">{status}</span>}
      {p && <span className="w-[150px] flex items-center gap-2 text-[13px] text-secondary shrink-0 truncate"><Avatar person={p} size={20} /><span className="truncate">{p.name}</span></span>}
      {right ?? <>
        <span className="w-[120px] text-[13px] text-secondary shrink-0 truncate">{where}</span>
        <span className="w-[90px] text-[13px] text-secondary shrink-0 truncate">{when}</span>
        <Ic icon={ChevronRight} className="text-secondary shrink-0" />
      </>}
    </div>
  )
}

/* Join request: reads like the other rows; Decline / Approve show on hover */
function RequestRow({ n }: { n: Notif }) {
  const toast = useToast()
  const who = n.who ? people[n.who] : undefined
  const resolve = (state: 'approved' | 'declined') => {
    set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, state, unread: false } : x)) }))
    toast({ text: state === 'approved' ? `${who?.name ?? 'They'} joined ${n.obj}` : 'Request declined' })
  }
  return (
    <div className="group relative">
      <Row icon={UserPlus} title={`${who?.name.split(' ')[0] ?? 'Someone'} asked to join ${n.obj}`} who={n.who} where={n.where} when={n.when} />
      <span className={cx('absolute right-4 top-0 bottom-0 flex items-center gap-2 pl-4 bg-subtle opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity')}>
        <Btn size="sm" onClick={() => resolve('declined')}>Decline</Btn>
        <Btn size="sm" kind="primary" onClick={() => resolve('approved')}>Approve</Btn>
      </span>
    </div>
  )
}

const updateTrash = (id: string) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, trashed: true } : i)) }))
