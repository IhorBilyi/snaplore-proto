/* Drafts page (Ihor Dec 18, doc S4): today's app has a Drafts section listing every unpublished article, with search and
   filters by workspace, creator and type (Notes / Video). Here: every document that isn't published yet (never shared,
   unpublished changes, or waiting for review), filtered by Space, Creator and Type (written from scratch / from a video). */
import { FileText, LayoutGrid, Lock, Search, Users, Video, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AgentDraftRow, agentPendingList } from './agentrec'
import { people, type Item } from './data'
import { Avatar, Badge, Ic, KindIc, Tabs } from './ui'
import { go, useStore } from './store'
import { draftStatus, draftsFor, when, type DraftStatus } from './docs'
import { spaceOf } from './spaceContent'
import { FilterChip } from './Library'
import { spaceAvatar } from './nav'
import { EmptyState } from './empty'
import { PERSONAL } from './spacesData'

const FROM_VIDEO = 'Written from a video'
const WRITTEN = 'Written from scratch'

function StatusBadge({ st, saved }: { st: DraftStatus; saved?: boolean }) {
  if (st === 'waiting') return <Badge tone="warning">Waiting for review</Badge>
  if (st === 'changes') return (
    <span className="h-5 px-1.5 rounded-[4px] bg-rec-subtle text-rec flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap">
      <span className="size-1.5 rounded-full bg-rec-bright" />{saved ? 'Saved as draft' : 'Unpublished changes'}
    </span>
  )
  return <Badge tone="neutral">Not shared yet</Badge>
}

export function DraftsPage() {
  const items = useStore((s) => s.items)
  const spaces = useStore((s) => s.spaces)
  useStore((s) => s.plan)
  const routeTab = useStore((s) => (s.route.name === 'drafts' ? s.route.tab : undefined))
  const [tab, setTab] = useState<'all' | 'agents'>(routeTab ?? 'all')
  useEffect(() => { if (routeTab) setTab(routeTab) }, [routeTab])
  /* Guides AI agents recorded over MCP wait here until you approve them (doc G5, Figma G5-B) */
  const agentsAll = agentPendingList(items)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<{ Space?: string; Creator?: string; Type?: string }>({})
  const all = draftsFor(items)
  const spaceName = (it: Item) => spaces.find((s) => s.id === spaceOf(it))?.name ?? PERSONAL.name
  const who = (id: string) => (id === 'marta' ? 'You' : people[id]?.name ?? 'Someone')
  const spaceOpts = [...new Set(all.map(spaceName))].sort((a, b) => (a === PERSONAL.name ? -1 : b === PERSONAL.name ? 1 : a.localeCompare(b)))
  const creatorOpts = [...new Set(all.map((i) => who(i.owner)))].sort((a, b) => (a === 'You' ? -1 : b === 'You' ? 1 : a.localeCompare(b)))
  let list = all
  if (filter.Space) list = list.filter((i) => spaceName(i) === filter.Space)
  if (filter.Creator) list = list.filter((i) => who(i.owner) === filter.Creator)
  if (filter.Type) list = list.filter((i) => (filter.Type === FROM_VIDEO ? !!i.from : !i.from))
  const t = q.trim().toLowerCase()
  if (t) list = list.filter((i) => i.title.toLowerCase().includes(t) || (i.intro ?? '').toLowerCase().includes(t))
  const filtered = !!t || Object.values(filter).some(Boolean)
  const agents = agentsAll.filter((i) => (!t || i.title.toLowerCase().includes(t)) && !filter.Type && !filter.Space && (!filter.Creator || who(i.owner) === filter.Creator))
  const clear = () => { setQ(''); setFilter({}) }

  return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll bg-white">
      <div className="px-10 pt-7 pb-16 max-w-[1400px]">
        <div className="flex items-center gap-3 h-10">
          <h1 className="text-[28px] font-bold tracking-[-0.28px]">Drafts</h1>
          <span className="flex-1" />
          {all.length > 0 && (
            <label className="h-10 w-[300px] px-3 rounded-[12px] bg-muted flex items-center gap-2 text-[14px] focus-within:bg-white focus-within:ring-1 focus-within:ring-rec-bright">
              <Ic icon={Search} className="text-secondary shrink-0" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search drafts" className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-secondary" />
              {q && <button onClick={() => setQ('')} aria-label="Clear search" className="text-secondary hover:text-ink"><Ic icon={X} /></button>}
            </label>
          )}
        </div>
        <p className="text-[14px] text-secondary mt-1">Things that aren’t published yet. Nobody else sees a draft until you share or publish it. Guides recorded by AI agents wait here until you approve them.</p>
        <Tabs className="mt-5" items={[['all', 'All drafts'], ['agents', <span key="a" className="flex items-center gap-1.5">From agents{agentsAll.length > 0 && <span className="h-5 min-w-5 px-1.5 rounded-full bg-warning-subtle text-warning text-[12px] font-medium flex items-center justify-center">{agentsAll.length}</span>}</span>]] as const} value={tab} onChange={setTab} />

        {tab === 'agents' ? (
          agentsAll.length === 0 ? (
            <EmptyState art="library" title="Nothing waiting" text="When an AI agent records a guide for you through MCP, it waits here until you approve it. Connect agents in Settings › AI clients." />
          ) : (
            <div className="mt-5">
              <div className="h-10 flex items-center text-[13px] text-secondary border-b border-line">
                <span className="w-[480px]">Name</span><span className="w-[200px]">Suggested space</span><span className="w-[200px]">Recorded for</span><span>Recorded</span>
              </div>
              {agentsAll.map((it) => <AgentDraftRow key={it.id} it={it} />)}
              <p className="mt-4 text-[12px] text-secondary">Approve publishes the guide to the space you pick and turns its agent skill on. Discard moves it to Trash.</p>
            </div>
          )
        ) : all.length === 0 && agentsAll.length === 0 ? (
          <EmptyState art="library" title="No drafts" text="Documents you haven’t shared yet, and shared ones with changes you haven’t published, show up here." />
        ) : <>
          <div className="h-10 mt-6 flex items-center gap-2">
            <FilterChip icon={LayoutGrid} label="Space" options={spaceOpts} value={filter.Space} onChange={(v) => setFilter({ ...filter, Space: v })} />
            <FilterChip icon={Users} label="Creator" options={creatorOpts} value={filter.Creator} onChange={(v) => setFilter({ ...filter, Creator: v })} />
            <FilterChip icon={filter.Type === FROM_VIDEO ? Video : FileText} label="Type" options={[WRITTEN, FROM_VIDEO]} value={filter.Type} onChange={(v) => setFilter({ ...filter, Type: v })} />
            {filtered && <button className="text-[13px] text-secondary hover:text-ink ml-1" onClick={clear}>Clear</button>}
          </div>
          <div className="mt-5">
            {list.length === 0 && agents.length === 0 ? (
              <EmptyState art="search" title={t ? <>No drafts match “{q.trim()}”</> : 'No drafts match these filters'} text="Try another word, or clear the filters.">
                <button onClick={clear} className="h-9 px-3.5 rounded-[10px] bg-muted hover:bg-muted-hover text-[14px] font-semibold">Clear search and filters</button>
              </EmptyState>
            ) : <>
              <div className="h-10 flex items-center text-[13px] text-secondary border-b border-line">
                <span className="w-[480px]">Name</span><span className="w-[200px]">Space</span><span className="w-[200px]">Creator</span><span>Edited</span>
              </div>
              {agents.map((it) => <AgentDraftRow key={it.id} it={it} />)}
              {list.map((it) => <DraftRow key={it.id} it={it} st={draftStatus(it)!} space={spaceName(it)} />)}
            </>}
          </div>
        </>}
      </div>
    </div>
  )
}

function DraftRow({ it, st, space }: { it: Item; st: DraftStatus; space: string }) {
  const sp = useStore((s) => s.spaces.find((x) => x.id === spaceOf(it)))
  const owner = people[it.owner]
  const video = useStore((s) => (it.from ? s.items.find((i) => i.id === it.from) : undefined))
  return (
    <div onClick={() => go({ name: 'watch', id: it.id })}
      className={'h-14 -mx-3 px-3 rounded-[10px] flex items-center text-[14px] cursor-pointer hover:bg-kind-doc-hover'}>
      <span className="w-[480px] flex items-center gap-3 min-w-0 pr-4">
        <span className="size-5 shrink-0 flex items-center justify-center"><KindIc it={it} tip /></span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 min-w-0"><span data-tip={it.title} className="truncate">{it.title}</span><span className="shrink-0"><StatusBadge st={st} saved={!!it.draftAt} /></span></span>
          {video && <span className="block text-[12px] text-secondary truncate">From “{video.title}”</span>}
        </span>
      </span>
      <span className="w-[200px] flex items-center gap-2 text-[13px] text-secondary min-w-0 pr-3">
        <Avatar person={!sp || sp.id === 'me' ? { initials: '', color: 'grey', icon: Lock } : spaceAvatar(sp)} size={20} /><span className="truncate">{space}</span>
      </span>
      <span className="w-[200px] flex items-center gap-2 text-[13px] text-secondary min-w-0 pr-3"><Avatar person={owner} size={20} /><span className="truncate">{it.owner === 'marta' ? 'You' : owner.name}</span></span>
      <span className="flex-1 text-[13px] text-secondary">{when(it.date).replace(/^./, (c) => c.toUpperCase())}</span>
    </div>
  )
}
