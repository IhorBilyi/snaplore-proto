/* ============ Home (Ihor Dec 15: Version B's logic, our layout) ============
   B's Home answers three questions, top to bottom:
   1 · What needs me?           join requests and unread mentions, each with its own action
   2 · Where was I?             my latest videos, guides and documents (cards, like the Library)
   3 · What's new in my spaces? recent things teammates added to the spaces I pinned
   No second search field: Search or ask lives in the sidebar (⌘K). */
import { ArrowRight, AtSign, FileText, UserPlus, Video } from 'lucide-react'
import { people, type Item } from './data'
import { Avatar, Btn, GuideIcon, Ic, cx, useToast } from './ui'
import { go, set, useStore } from './store'
import { type Notif, type Space } from './spacesData'
import { spaceOf } from './spaceContent'
import { ItemCard } from './Library'
import { spaceAvatar } from './nav'

const lib = (items: Item[]) => items.filter((i) => !i.trashed && i.kind !== 'folder' && i.folder !== '_states')
const kindIcon = (it: Item) => (it.kind === 'article' ? FileText : it.entity === 'guide' ? GuideIcon : Video)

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
  const needs = notifs.filter((n) => (n.kind === 'request' && n.state === 'pending') || (n.kind === 'mention' && n.unread))
  const all = lib(items)
  const mine = all.filter((i) => i.owner === 'marta').slice(0, 4)
  const mySpaces = new Set(pinned.filter((id) => id !== 'me'))
  const fresh = all.filter((i) => i.owner !== 'marta' && mySpaces.has(spaceOf(i))).slice(0, 6)
  const spaceName = (id: string) => spaces.find((x) => x.id === id)
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll">
      <div className="px-10 pt-7 pb-16 max-w-[1240px]">
        <h1 className="h-10 flex items-center text-[28px] font-bold tracking-[-0.28px]">{greeting()}, {me.name.split(' ')[0]}</h1>

        {needs.length > 0 && (
          <Section title="Needs you" count={needs.length}>
            <div className="rounded-[12px] border border-line divide-y divide-divider overflow-hidden">
              {needs.map((n) => <NeedRow key={n.id} n={n} />)}
            </div>
          </Section>
        )}

        <Section title="Continue where you left off" action={{ label: 'Library', onClick: () => go({ name: 'library' }) }}>
          <div className="grid grid-cols-4 gap-4">
            {mine.map((it) => <ItemCard key={it.id} it={it} showSpace selected={false} selecting={false} onToggle={() => {}} onTrash={() => updateTrash(it.id)} onMove={() => set({ moveFor: [it.id] })} />)}
          </div>
        </Section>

        {fresh.length > 0 && (
          <Section title="New in your spaces" action={{ label: 'All spaces', onClick: () => go({ name: 'spaces' }) }}>
            <div className="rounded-[12px] border border-line divide-y divide-divider overflow-hidden">
              {fresh.map((it) => <FreshRow key={it.id} it={it} sp={spaceName(spaceOf(it))} />)}
            </div>
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ title, count, action, children }: { title: string; count?: number; action?: { label: string; onClick: () => void }; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="h-8 mb-2 flex items-center gap-2">
        <h2 className="text-[16px] font-semibold">{title}</h2>
        {count !== undefined && <span className="text-[14px] text-secondary">{count}</span>}
        <span className="flex-1" />
        {action && <button onClick={action.onClick} className="h-8 px-2 rounded-[8px] flex items-center gap-1.5 text-[14px] text-secondary hover:bg-subtle hover:text-ink">{action.label}<Ic icon={ArrowRight} size={14} /></button>}
      </div>
      {children}
    </section>
  )
}

/* One thing waiting for you, with its own action (approve a request, reply to a mention) */
function NeedRow({ n }: { n: Notif }) {
  const toast = useToast()
  const who = n.who ? people[n.who] : undefined
  const request = n.kind === 'request'
  const resolve = (state: 'approved' | 'declined') => {
    set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, state, unread: false } : x)) }))
    toast({ text: state === 'approved' ? `${who?.name ?? 'They'} joined ${n.obj}` : 'Request declined' })
  }
  const open = () => {
    set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, unread: false } : x)) }))
    if (n.to) go({ name: 'watch', id: n.to })
  }
  return (
    <div className={cx('h-14 px-4 flex items-center gap-3 text-[14px]', !request && 'cursor-pointer hover:bg-subtle')} onClick={request ? undefined : open}>
      {who ? <Avatar person={who} size={32} /> : <span className="size-8" />}
      <div className="flex-1 min-w-0 truncate">
        <span className="font-medium">{who?.name}</span> <span className="text-secondary">{n.verb}</span> <span className="font-medium">{n.obj}</span>
        {n.quote && <span className="text-secondary"> · {n.quote}</span>}
      </div>
      <span className="flex items-center gap-1.5 text-[13px] text-secondary shrink-0"><Ic icon={request ? UserPlus : AtSign} size={14} />{n.where}</span>
      <span className="w-16 text-right text-[13px] text-secondary shrink-0">{n.when}</span>
      {request
        ? <span className="flex gap-2 shrink-0"><Btn size="sm" onClick={() => resolve('declined')}>Decline</Btn><Btn size="sm" kind="primary" onClick={() => resolve('approved')}>Approve</Btn></span>
        : <Btn size="sm" onClick={(e) => { e.stopPropagation(); open() }}>Reply</Btn>}
    </div>
  )
}

/* Something a teammate added to one of your pinned spaces */
function FreshRow({ it, sp }: { it: Item; sp?: Space }) {
  const owner = people[it.owner]
  return (
    <button onClick={() => go({ name: 'watch', id: it.id })} className="w-full h-12 px-4 flex items-center gap-3 text-left text-[14px] hover:bg-subtle">
      <Ic icon={kindIcon(it)} className="text-secondary shrink-0" />
      <span className="flex-1 min-w-0 truncate font-medium">{it.title}</span>
      <span className="w-44 flex items-center gap-2 text-[13px] text-secondary shrink-0 truncate">{owner && <Avatar person={owner} size={20} />}<span className="truncate">{owner?.name}</span></span>
      <span className="w-36 flex items-center gap-2 text-[13px] text-secondary shrink-0 truncate">{sp && <Avatar person={spaceAvatar(sp)} size={20} />}<span className="truncate">{sp?.name}</span></span>
      <span className="w-24 text-right text-[13px] text-secondary shrink-0">{it.date}</span>
    </button>
  )
}

const updateTrash = (id: string) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, trashed: true } : i)) }))
