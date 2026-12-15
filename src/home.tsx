/* ============ Home = Figma 13 S4c (1484:5023, Ihor picked Dec 15) ============
   Search or ask on top, then:
   · Jump back in: your 4 latest videos, guides and documents as Library cards
   · two equal panels side by side:
       Inbox           a guide whose video changed, join requests, unread mentions (each with its one action)
       In your spaces  what teammates added to the spaces you pinned
   Grid: 1104px column (48px sides in a 1200 content area), panel rows 60px, 32px lead column, 16px gaps. */
import { ChevronRight } from 'lucide-react'
import { people, type Item } from './data'
import { Avatar, Btn, Ic, KIND_HOVER, KIND_TILE, KindIc, Kbd, cx, kindKey, useToast } from './ui'
import { go, set, startRecord, useStore } from './store'
import { type Notif } from './spacesData'
import { spaceOf } from './spaceContent'
import { ItemCard } from './Library'
import { canApprove } from './docs'
import { daysLeft, expiryText, isExpiring, keepItem } from './retention'
import { openUpgrade, useTeam } from './plans'
import { SearchAiIcon } from './nav'
import { SearchPalette } from './searchPalette'
import { useState } from 'react'
import { Upload } from 'lucide-react'
import { Art } from './empty'

const lib = (items: Item[]) => items.filter((i) => !i.trashed && i.kind !== 'folder' && i.folder !== '_states')
const first = (id?: string) => (id ? people[id]?.name.split(' ')[0] ?? 'Someone' : 'Someone')

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export function HomePage() {
  const [searching, setSearching] = useState(false)
  const items = useStore((s) => s.items)
  const notifs = useStore((s) => s.notifs)
  const spaces = useStore((s) => s.spaces)
  const pinned = useStore((s) => s.pinnedSpaces)
  const me = people.marta
  const all = lib(items)
  const mine = all.filter((i) => i.owner === 'marta')
  const spaceName = (id?: string) => (id === 'me' || !id ? 'Private' : spaces.find((x) => x.id === id)?.name ?? '')
  const guide = all.find((i) => i.entity === 'guide')
  const teamOk = useStore((s) => s.plan === 'team' || s.plan === 'enterprise')
  const requests = teamOk ? notifs.filter((n) => n.kind === 'request' && n.state === 'pending') : []
  const mentions = notifs.filter((n) => n.kind === 'mention' && n.unread)
  const mySpaces = new Set(pinned.filter((id) => id !== 'me'))
  const team = useTeam()
  const fresh = all.filter((i) => i.owner !== 'marta' && mySpaces.has(spaceOf(i)))
  /* Version B Needs you: documents waiting for review in spaces you run */
  const reviews = teamOk ? all.filter((i) => i.kind === 'article' && i.state === 'waiting' && canApprove(i)) : []
  /* Version B retention: your own recordings that expire within two weeks, soonest first, with Keep */
  const retention = useStore((s) => s.retention)
  const expiring = mine.filter((i) => isExpiring(i, retention)).sort((a, b) => (a.expiresIn ?? 0) - (b.expiresIn ?? 0))
  const toast = useToast()
  const needCount = (guide ? 1 : 0) + reviews.length + requests.length + mentions.length + expiring.length
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll">
      <div className="mx-auto w-full max-w-[1200px] px-12 pt-14 pb-16">
        <h1 className="h-10 flex items-center text-[28px] font-bold tracking-[-0.28px]">{greeting()}, {me.name.split(' ')[0]}</h1>

        {/* Search opens right here (Ihor Dec 15): the field expands into the results card, no modal. ⌘K elsewhere stays the palette. */}
        <div className="relative mt-3 h-12">
          {searching ? <SearchPalette inline onClose={() => setSearching(false)} /> : (
            <button onClick={() => setSearching(true)} aria-label="Search or ask Snaplore"
              className="h-12 w-full pl-4 pr-3 rounded-[12px] border border-line-strong flex items-center gap-3 text-left text-[14px] text-secondary hover:bg-subtle hover:text-ink transition-colors">
              <span className="flex shrink-0"><SearchAiIcon size={18} /></span>
              <span className="flex-1 truncate">Search or ask about anything in Acme</span>
              <Kbd>⌘K</Kbd>
            </button>
          )}
        </div>

        {/* First time (nothing of yours yet): the one thing to do, where Jump back in will be */}
        {mine.length === 0 && (
          <section data-empty="record" className="mt-6 rounded-[12px] border border-line px-10 py-9 flex items-center gap-10">
            <Art kind="record" />
            <div className="flex-1 min-w-0">
              <h2 className="text-[18px] font-semibold">Record your first video</h2>
              <p className="mt-1.5 max-w-[460px] text-[14px] leading-[21px] text-secondary">Record your screen and mark chapters as you go. Snaplore turns it into a video anyone can follow, and a guide when you need one.</p>
              <div className="mt-5 flex gap-2">
                <Btn kind="primary" onClick={() => startRecord()}>Record a video</Btn>
                <Btn icon={Upload} onClick={() => toast({ text: 'Upload started · Desktop.mov', icon: Upload })}>Upload a video</Btn>
              </div>
            </div>
          </section>
        )}

        {mine.length > 0 && (
          <section className="mt-6">
            <Header title="Jump back in" right={<LinkBtn label="Library" onClick={() => go({ name: 'library' })} />} />
            <div className="mt-3 grid grid-cols-4 gap-4">
              {mine.slice(0, 4).map((it) => <ItemCard key={it.id} it={it} showSpace selected={false} selecting={false} onToggle={() => {}} onTrash={() => updateTrash(it.id)} onMove={() => set({ moveFor: [it.id] })} />)}
            </div>
          </section>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 items-stretch">
          <Panel title="Inbox" right={needCount > 0 ? <span className="h-5 min-w-5 px-1.5 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center justify-center">{needCount}</span> : undefined}>
            {guide && <Row lead={<LeadKind it={guide} />} hover={KIND_HOVER.guide} title={guide.title} sub="Video changed, check chapters 3–4" onClick={() => go({ name: 'watch', id: guide.id })}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); go({ name: 'watch', id: guide.id }) }}>Review</Btn>} />}
            {reviews.map((d) => <Row key={d.id} lead={<LeadKind it={d} />} hover={KIND_HOVER.doc} title={d.title} sub={`${first(d.owner)} sent it for approval · ${spaceName(spaceOf(d))}`} onClick={() => go({ name: 'watch', id: d.id })}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); go({ name: 'watch', id: d.id }) }}>Review</Btn>} />)}
            {expiring.map((v) => <Row key={v.id} lead={<LeadKind it={v} />} hover={KIND_HOVER[kindKey(v)]} title={v.title} sub={`${expiryText(daysLeft(v, retention)!)} · ${spaceName(spaceOf(v))}`} onClick={() => go({ name: 'watch', id: v.id })}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); keepItem(v.id, toast) }}>Keep</Btn>} />)}
            {requests.map((n) => <RequestRow key={n.id} n={n} />)}
            {mentions.map((n) => <Row key={n.id} lead={n.who ? <Avatar person={people[n.who]} size={32} /> : <span className="size-8" />}
              title={`${first(n.who)} mentioned you in ${n.obj}`} sub={n.quote ? `“${n.quote.replace(/^@\w+\s*/, '')}”` : n.where} onClick={() => openMention(n)}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); openMention(n) }}>Reply</Btn>} />)}
            {needCount === 0 && <PanelEmpty title="You’re all caught up" text="Mentions, requests to join and documents waiting for your review show up here." />}
          </Panel>

          {/* Version B plans: below Team there are no spaces, so the panel says what Team adds */}
          {!team ? (
            <Panel title="In your spaces">
              <div className="p-4 flex flex-col items-start gap-3">
                <div className="text-[14px] text-secondary">Spaces, members and approvals come with Team. Share what you make with your whole team in one place.</div>
                <Btn size="sm" onClick={() => openUpgrade('spaces')}>Upgrade to Team</Btn>
              </div>
            </Panel>
          ) : (
          <Panel title="In your spaces" right={<LinkBtn label="All activity" onClick={() => go({ name: 'spaces' })} />}>
            {fresh.slice(0, Math.max(3, needCount)).map((it) => (
              <Row key={it.id} lead={people[it.owner] ? <Avatar person={people[it.owner]} size={32} /> : <LeadKind it={it} />} hover={KIND_HOVER[kindKey(it)]}
                title={<><span className="font-medium">{first(it.owner)}</span> <span className="font-normal">added</span> <span className="font-medium">{it.title}</span></>}
                sub={spaceName(spaceOf(it))} onClick={() => go({ name: 'watch', id: it.id })}
                action={<span className="text-[13px] text-secondary shrink-0">{it.date}</span>} />
            ))}
            {fresh.length === 0 && (mySpaces.size === 0
              ? <PanelEmpty title="No pinned spaces yet" text="Pin the spaces you follow and what your teammates add shows up here." action={<Btn size="sm" onClick={() => go({ name: 'spaces' })}>Browse spaces</Btn>} />
              : <PanelEmpty title="Nothing new in your spaces" text="When a teammate adds a video, guide or document to a space you pinned, it shows up here." />)}
          </Panel>
          )}
        </div>
      </div>
    </div>
  )
}

function openMention(n: Notif) {
  set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, unread: false } : x)) }))
  if (n.to) go({ name: 'watch', id: n.to })
}

/* Panel empty state: two lines where the rows would be, and at most one action */
const PanelEmpty = ({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) => (
  <div data-empty="note" className="min-h-[120px] px-4 py-5 flex items-center gap-4">
    <div className="flex-1 min-w-0">
      <div className="text-[14px] font-medium">{title}</div>
      <div className="mt-0.5 text-[13px] leading-[19px] text-secondary max-w-[380px]">{text}</div>
    </div>
    {action}
  </div>
)

const Header = ({ title, right }: { title: string; right?: React.ReactNode }) => (
  <div className="h-8 flex items-center gap-2"><h2 className="flex-1 text-[14px] font-semibold">{title}</h2>{right}</div>
)

const LinkBtn = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button onClick={onClick} className="h-7 pl-2 pr-1 -mr-1 rounded-[6px] flex items-center gap-0.5 text-[13px] font-medium text-secondary hover:bg-subtle hover:text-ink">{label}<Ic icon={ChevronRight} size={14} /></button>
)

/* Bordered panel: 48px header inside, divider, 60px rows (Figma "Panel · …") */
function Panel({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[12px] border border-line overflow-hidden flex flex-col">
      <div className="h-12 px-4 flex items-center gap-2 border-b border-divider shrink-0">
        <h2 className="flex-1 text-[14px] font-semibold">{title}</h2>{right}
      </div>
      <div className="divide-y divide-divider">{children}</div>
    </section>
  )
}

/* K2 (Ihor Dec 15): coloured kind glyph, no tile */
const LeadKind = ({ it }: { it: Item }) => <span className={cx('size-8 rounded-[8px] flex items-center justify-center shrink-0', KIND_TILE[kindKey(it)])}><KindIc it={it} /></span>

function Row({ lead, title, sub, action, onClick, hover }: { lead: React.ReactNode; title: React.ReactNode; sub: string; action?: React.ReactNode; onClick?: () => void; hover?: string }) {
  return (
    <div role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onClick={onClick} onKeyDown={(e) => { if (e.key === 'Enter') onClick?.() }}
      className={cx('h-[60px] px-4 flex items-center gap-3 cursor-pointer', hover ?? 'hover:bg-subtle')}>
      <span className="shrink-0 flex">{lead}</span>
      <div className="flex-1 min-w-0">
        <div className="truncate text-[14px] font-medium">{title}</div>
        <div className="truncate text-[12px] text-secondary">{sub}</div>
      </div>
      {action}
    </div>
  )
}

function RequestRow({ n }: { n: Notif }) {
  const toast = useToast()
  const who = n.who ? people[n.who] : undefined
  const resolve = (state: 'approved' | 'declined') => {
    set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, state, unread: false } : x)) }))
    toast({ text: state === 'approved' ? `${who?.name ?? 'They'} joined ${n.obj}` : 'Request declined' })
  }
  return (
    <Row lead={who ? <Avatar person={who} size={32} /> : <span className="size-8" />} title={`${first(n.who)} asked to join ${n.obj}`} sub={`${n.where} · ${n.when}`}
      action={<span className="flex gap-2 shrink-0" onClick={(e) => e.stopPropagation()}><Btn size="sm" kind="ghost" onClick={() => resolve('declined')}>Decline</Btn><Btn size="sm" onClick={() => resolve('approved')}>Approve</Btn></span>} />
  )
}

const updateTrash = (id: string) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, trashed: true } : i)) }))
