/* ============ Home = Figma 13 S4c (1484:5023, Ihor picked Dec 15) ============
   Search or ask on top, then:
   · Jump back in: your 4 latest videos, guides and documents as Library cards
   · two equal panels side by side:
       Notifications   a guide whose video changed, join requests, unread mentions (each with its one action)
       In your spaces  what teammates added to the spaces you pinned
   Grid: 1104px column (48px sides in a 1200 content area), panel rows 60px, 32px lead column, 16px gaps.
   First time (Ihor Dec 21, empty states D9 + D8): "Start here" = the three starter cards where Jump back in will be;
   a panel that has never had anything shows one example row, tagged Example, above its line of text.
   Dec 22 (Ihor): first time with nothing in Notifications and nothing new in your spaces = only Start here, no panels.
   The gap under a section heading is 8px (was 12). */
import { ChevronRight } from 'lucide-react'
import { people, type Item } from './data'
import { Avatar, Btn, Ic, KIND_HOVER, KIND_LABEL, KIND_TILE, KindIc, Kbd, cx, kindKey, useToast } from './ui'
import { go, set, useStore } from './store'
import { type Notif } from './spacesData'
import { spaceOf } from './spaceContent'
import { ItemCard } from './Library'
import { canApprove } from './docs'
import { daysLeft, expiryText, isExpiring, keepItem } from './retention'
import { gateRecording, record, useTeam } from './plans'
import { SearchAiIcon } from './nav'
import { SearchPalette } from './searchPalette'
import { useState } from 'react'
import { Upload } from 'lucide-react'
import { useCurrentCompany } from './companies'
const CurrentCompanyName = () => <>{useCurrentCompany().name.replace(/ Inc\.$/, '')}</>
import { ExampleTag, StarterCards, starterCards } from './empty'
import { createDocument } from './docs'

const lib = (items: Item[]) => items.filter((i) => !i.trashed && !i.archived && i.kind !== 'folder' && i.folder !== '_states')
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
  /* first time, and neither panel has anything to show: Home is just Start here (Ihor Dec 22) */
  const startOnly = mine.length === 0 && needCount === 0 && (!team || fresh.length === 0)
  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll">
      <div className="mx-auto w-full max-w-[1200px] px-12 pt-14 pb-16">
        <h1 className="h-10 flex items-center text-[28px] font-bold tracking-[-0.28px]">{greeting()}, {me.name.split(' ')[0]}</h1>

        {/* Search opens right here (Ihor Dec 15): the field expands into the results card, no modal. ⌘K elsewhere stays the palette. */}
        <div className="relative mt-3 h-12">
          {searching ? <SearchPalette inline onClose={() => setSearching(false)} /> : (
            <button onClick={() => setSearching(true)} aria-label="Search or ask Snaplore"
              className="h-12 w-full px-4 rounded-[12px] border border-line-strong flex items-center gap-3 text-left text-[14px] text-secondary hover:bg-subtle hover:text-ink transition-colors">
              {/* the icon stands in the results' 32px lead column, so nothing moves when the field opens into the results */}
              <span className="size-8 flex items-center justify-center shrink-0"><SearchAiIcon size={18} /></span>
              <span className="flex-1 truncate">Search or ask about anything in <CurrentCompanyName /></span>
              <Kbd>⌘K</Kbd>
            </button>
          )}
        </div>

        {/* First time (nothing of yours yet): the three ways to start, where Jump back in will be (D9) */}
        {mine.length === 0 && (
          <section data-empty="starter" className="mt-6">
            <Header title="Start here" />
            <StarterCards fill className="mt-2" cards={starterCards({
              record: () => record(), upload: () => gateRecording(() => toast({ text: 'Upload started · Desktop.mov', icon: Upload })), doc: () => createDocument('me'),
            })} />
          </section>
        )}

        {mine.length > 0 && (
          <section className="mt-6">
            <Header title="Jump back in" right={<LinkBtn label="Library" onClick={() => go({ name: 'library' })} />} />
            <div className="mt-2 grid grid-cols-4 gap-4">
              {mine.slice(0, 4).map((it) => <ItemCard key={it.id} it={it} showSpace selected={false} selecting={false} onToggle={() => {}} onTrash={() => updateTrash(it.id)} onMove={() => set({ moveFor: [it.id] })} />)}
            </div>
          </section>
        )}

        {!startOnly && (
        <div className={cx('mt-6 grid gap-4 items-stretch', team ? 'grid-cols-2' : 'grid-cols-1')}>
          <Panel title="Notifications" right={needCount > 0 ? <span className="h-5 min-w-5 px-1.5 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center justify-center">{needCount}</span> : undefined}>
            {guide && <Row lead={<LeadKind it={guide} />} hover={KIND_HOVER.guide} title={guide.title} sub="Video changed, check chapters 3–4" onClick={() => go({ name: 'watch', id: guide.id })}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); go({ name: 'watch', id: guide.id }) }}>Review</Btn>} />}
            {reviews.map((d) => <Row key={d.id} lead={<LeadKind it={d} />} hover={KIND_HOVER.doc} title={d.title} sub={`${first(d.owner)} sent it for approval · ${spaceName(spaceOf(d))}`} onClick={() => go({ name: 'watch', id: d.id })}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); go({ name: 'watch', id: d.id }) }}>Review</Btn>} />)}
            {expiring.map((v) => <Row key={v.id} lead={<LeadKind it={v} />} hover={KIND_HOVER[kindKey(v)]} title={v.title} sub={team ? `${expiryText(daysLeft(v, retention)!)} · ${spaceName(spaceOf(v))}` : expiryText(daysLeft(v, retention)!)} onClick={() => go({ name: 'watch', id: v.id })}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); keepItem(v.id, toast) }}>Keep</Btn>} />)}
            {requests.map((n) => <RequestRow key={n.id} n={n} />)}
            {mentions.map((n) => <Row key={n.id} lead={n.who ? <Avatar person={people[n.who]} size={32} /> : <span className="size-8" />}
              title={`${first(n.who)} mentioned you in ${n.obj}`} sub={n.quote ? `“${n.quote.replace(/^@\w+\s*/, '')}”` : n.where} onClick={() => openMention(n)}
              action={<Btn size="sm" onClick={(e) => { e.stopPropagation(); openMention(n) }}>Reply</Btn>} />)}
            {/* never had anything = show what will land here (D8); had things and cleared them = just say so */}
            {needCount === 0 && notifs.length === 0 && <ExampleRow title={<><span className="font-medium">Maya K.</span> <span className="font-normal text-secondary">mentioned you in</span> <span className="font-medium">Onboarding walkthrough</span></>} sub="“Can you show this step again?”" />}
            {needCount === 0 && <PanelEmpty tight={notifs.length === 0} title={notifs.length ? 'You’re all caught up' : 'No notifications yet'} text="Mentions, requests to join and documents waiting for your review show up here." />}
          </Panel>

          {/* Plans (Ihor Dec 15): Free and Pro have no spaces at all, so Home is just Notifications */}
          {team && (
          <Panel title="In your spaces" right={<LinkBtn label="All activity" onClick={() => go({ name: 'spaces' })} />}>
            {fresh.slice(0, Math.max(3, needCount)).map((it) => (
              <Row key={it.id} lead={people[it.owner] ? <Avatar person={people[it.owner]} size={32} /> : <LeadKind it={it} />} hover={KIND_HOVER[kindKey(it)]}
                title={<><span className="font-medium">{first(it.owner)}</span> <span className="font-normal">added</span> <span className="font-medium">{it.title}</span></>}
                sub={spaceName(spaceOf(it))} onClick={() => go({ name: 'watch', id: it.id })}
                action={<span className="text-[13px] text-secondary shrink-0">{it.date}</span>} />
            ))}
            {fresh.length === 0 && mySpaces.size === 0 && <ExampleRow title={<><span className="font-medium">Maya K.</span> <span className="font-normal text-secondary">added</span> <span className="font-medium">Onboarding walkthrough</span></>} sub="Design" />}
            {fresh.length === 0 && (mySpaces.size === 0
              ? <PanelEmpty tight title="No pinned spaces yet" text="Pin the spaces you follow and what your teammates add shows up here." action={<Btn size="sm" onClick={() => go({ name: 'spaces' })}>Browse spaces</Btn>} />
              : <PanelEmpty title="Nothing new in your spaces" text="When a teammate adds a video, guide or document to a space you pinned, it shows up here." />)}
          </Panel>
          )}
        </div>
        )}
      </div>
    </div>
  )
}

function openMention(n: Notif) {
  set((s) => ({ notifs: s.notifs.map((x) => (x.id === n.id ? { ...x, unread: false } : x)) }))
  if (n.to) go({ name: 'watch', id: n.to })
}

/* D8 in a panel: one row exactly as it will look, where the first row will be. Not a button: it's a picture. */
const EXAMPLE_PERSON = { initials: 'M', color: 'grey' }
/* Motion (Dec 21, the es-* classes in index.css): the row fades up once and its tag lands after it */
const ExampleRow = ({ title, sub }: { title: React.ReactNode; sub: string }) => (
  <div aria-hidden data-example="row" className="es-in h-[60px] px-4 flex items-center gap-3 select-none">
    <Avatar person={EXAMPLE_PERSON} size={32} />
    <div className="flex-1 min-w-0">
      <div className="truncate text-[14px]">{title}</div>
      <div className="truncate text-[12px] text-secondary">{sub}</div>
    </div>
    <ExampleTag className="es-tag !ring-0" />
  </div>
)

/* Panel empty state: two lines where the rows would be, and at most one action. tight = it sits under an example row.
   You can land on "all caught up" many times a day, so it only fades in (es-quiet, with no rise and no blur); under an example row it follows the row. */
const PanelEmpty = ({ title, text, action, tight }: { title: string; text: string; action?: React.ReactNode; tight?: boolean }) => (
  <div data-empty="note" className={cx('es-in px-4 flex items-center gap-4', tight ? 'py-4' : 'es-quiet min-h-[120px] py-5')} style={{ '--i': tight ? 1 : 0, ...(tight ? null : { '--es-y': '0px', '--es-blur': '0px' }) } as React.CSSProperties}>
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
const LeadKind = ({ it }: { it: Item }) => <span className={cx('size-8 rounded-[8px] flex items-center justify-center shrink-0', KIND_TILE[kindKey(it)])} data-tip={KIND_LABEL[kindKey(it)]}><KindIc it={it} /></span>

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
