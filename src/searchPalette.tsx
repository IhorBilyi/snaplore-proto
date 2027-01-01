import { Archive, ArrowLeft, Clock, CornerDownLeft, Folder, MessageSquare, Play, Plus, Settings, UserPlus, Video, X } from 'lucide-react'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { people, type Item, type Person } from './data'
import { Avatar, Btn, ChaptersIcon, Ic, KIND_BG, KindIc, cx, fmt, useOutside, useToast } from './ui'
import { get, go, set, startRecord, useStore } from './store'
import { gateRecording, has, openUpgrade } from './plans'
import { SearchAiIcon } from './nav'
import { GLOBAL_SUGGEST, Rich, SourceChip, Suggestion, Thinking, answerVideo, remember, videoSuggest, type Answer } from './ask'
import { CompanyTile, companyList, currentCompany, openCreateCompany, switchCompany, type Company } from './companies'
/* Which companies to list for a query: "switch"/"company" lists all, otherwise names that start with a typed word */
function companiesFor(v: string): { c: Company; i: number; current: boolean }[] {
  const list = companyList()
  const cur = currentCompany().id
  const all = /^(switch|compan|create comp|new comp)/i.test(v)
  const w = v.toLowerCase().split(/\s+/).filter((x) => x.length >= 2)
  return list.map((c, i) => ({ c, i, current: c.id === cur })).filter(({ c }) => all || (w.length > 0 && w.every((q) => c.name.toLowerCase().split(/\s+/).some((n) => n.startsWith(q)))))
}
import { answer, parse, search, stem, tokens, type Hit, type Result } from './search'
import { archivedLine, spaceLabel } from './archive'

/* ============ AI search · S01 grouped palette (Figma 1391:60845, Ihor Dec 11) ============
   ⌘K or the sidebar "Search or ask" field. One field searches everything the prototype holds (videos, guides, documents,
   chapters, what was said, document sections, spaces, folders, people) and groups the results by what the query looks like:
   a name → that person and their work, a question → Ask Snaplore on top and the moments that answer it, a word → Top hit.
   Enter on a question answers inside the palette with timestamp sources. Everything runs locally (src/search.ts). */

type Row = {
  key: string; kind: Hit['kind'] | 'ask' | 'recent' | 'record' | 'invite' | 'settings' | 'person-ask' | 'company' | 'company-new'
  company?: Company; kbd?: string
  title: ReactNode; meta?: string; t?: number; img?: string; tag?: string; person?: Person; color?: string; letter?: string
  act: () => void
}
type Section = { label: string; rows: Row[] }

const byId = (id: string) => get().items.find((i) => i.id === id)
const first = (p: Person) => p.name.split(' ')[0]

/* Bold the words that matched (exact, prefix, stem) so it is clear why a result is here */
function Hl({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return <>{text}</>
  const parts = text.split(/([A-Za-z0-9’']+)/g)
  return <>{parts.map((p, i) => {
    const w = stem(p.toLowerCase().replace(/[’']/g, ''))
    const hit = /[a-z0-9]/i.test(p) && words.some((q) => w === q || (q.length >= 2 && w.startsWith(q)))
    return hit ? <span key={i} className="font-semibold">{p}</span> : <Fragment key={i}>{p}</Fragment>
  })}</>
}

function Lead({ r }: { r: Row }) {
  const tile = (c: ReactNode, cls = 'bg-muted') => <span className={cx('size-8 rounded-[8px] flex items-center justify-center shrink-0', cls)}>{c}</span>
  switch (r.kind) {
    case 'video': case 'guide':
      /* K2 (Ihor Dec 15): coloured kind glyph on a faint kind wash instead of the thumbnail */
      return <span className="w-[52px] flex justify-start shrink-0">{tile(<KindIc it={{ entity: r.kind === 'guide' ? 'guide' : 'video' }} />, r.kind === 'guide' ? 'bg-kind-guide-hover' : 'bg-kind-video-hover')}</span>
    case 'document': case 'section': return <span className="w-[52px] flex justify-start shrink-0">{tile(<KindIc it={{ kind: 'article' }} />, 'bg-kind-doc-hover')}</span>
    case 'chapter': return <span className="w-[52px] shrink-0">{tile(<ChaptersIcon color="#6b6868" />)}</span>
    case 'said': return <span className="w-[52px] shrink-0">{tile(<Ic icon={MessageSquare} className="text-secondary" />)}</span>
    case 'space': return <span className="w-[52px] shrink-0"><Avatar person={{ initials: r.letter ?? '', color: r.color ?? 'grey' }} size={32} /></span>
    case 'folder': return <span className="w-[52px] shrink-0">{tile(<Ic icon={Folder} className="text-secondary" />)}</span>
    case 'person': case 'person-ask': return <span className="w-[52px] shrink-0"><Avatar person={r.person!} size={32} className="!rounded-full" /></span>
    case 'ask': return <span className="w-[52px] shrink-0">{tile(<SearchAiIcon size={16} />, 'bg-rec-subtle')}</span>
    case 'recent': return <span className="w-[52px] shrink-0">{tile(<Ic icon={Clock} className="text-secondary" />, 'bg-subtle')}</span>
    case 'record': return <span className="w-[52px] shrink-0">{tile(<Ic icon={Video} className="text-rec" />, 'bg-rec-subtle')}</span>
    case 'invite': return <span className="w-[52px] shrink-0">{tile(<Ic icon={UserPlus} className="text-secondary" />)}</span>
    case 'settings': return <span className="w-[52px] shrink-0">{tile(<Ic icon={Settings} className="text-secondary" />)}</span>
    case 'company': return <span className="w-[52px] shrink-0"><CompanyTile c={r.company!} size={32} /></span>
    case 'company-new': return <span className="w-[52px] shrink-0">{tile(<Ic icon={Plus} className="text-secondary" />)}</span>
  }
}

function RowView({ r, sel, onHover }: { r: Row; sel: boolean; onHover: () => void }) {
  return (
    <button data-row onMouseMove={onHover} onMouseDown={(e) => e.preventDefault()} onClick={r.act}
      className={cx('w-full h-12 flex items-center gap-1 px-2 rounded-[8px] text-left', sel && (r.kind === 'video' ? KIND_BG.video : r.kind === 'guide' ? KIND_BG.guide : r.kind === 'document' ? KIND_BG.doc : 'bg-muted'))}>
      <Lead r={r} />
      <span className="flex-1 min-w-0">
        <span data-tip={r.title} className={cx('block truncate text-[14px] leading-5', (r.kind === 'ask' || r.kind === 'record') && 'font-medium')}>{r.title}</span>
        {r.meta && <span className="block truncate text-[12px] leading-4 text-secondary">{r.meta}</span>}
      </span>
      {r.tag && <span className="h-5 px-1.5 rounded-[5px] bg-muted text-[11px] font-medium text-secondary flex items-center shrink-0 ml-2">{r.tag}</span>}
      {r.kbd && <span className="h-5 px-1.5 rounded-[5px] border border-line text-[11px] font-medium text-secondary flex items-center shrink-0 ml-2">{r.kbd}</span>}
      {r.t != null && <span className="font-mono text-[12px] leading-4 px-[5px] py-px rounded-[4px] bg-rec-subtle text-rec shrink-0 ml-2">{fmt(r.t)}</span>}
      <span className={cx('w-5 flex justify-center shrink-0 ml-1 text-secondary', !sel && 'invisible')}><Ic icon={CornerDownLeft} size={14} /></span>
    </button>
  )
}

const Label = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="px-2 pt-3 pb-1 flex items-center text-[12px] leading-4 font-medium text-secondary"><span className="flex-1">{children}</span>{right}</div>
)
const K = ({ children }: { children: ReactNode }) => <span className="h-[18px] min-w-[18px] px-1 rounded-[4px] bg-white border border-line text-[11px] font-medium text-ink flex items-center justify-center">{children}</span>

/* inline (Ihor Dec 15): Home's search field expands in place into the results card, no modal or scrim. */
export function SearchPalette({ video, onClose, inline }: { video?: Item; onClose: () => void; inline?: boolean }) {
  const [q, setQ] = useState('')
  const [scoped, setScoped] = useState(!!video)
  const [mode, setMode] = useState<'search' | 'answer'>('search')
  const [asked, setAsked] = useState('')
  const [res, setRes] = useState<(Answer & { owner?: Person }) | null>(null)
  const [sel, setSel] = useState(0)
  const run = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const history = useStore((s) => s.askHistory)
  const toast = useToast()
  const scope = scoped ? video : undefined

  const close = onClose
  const cardRef = useRef<HTMLDivElement>(null)
  /* Height of the list's content plus its bottom padding; undefined until it is measured */
  const listIn = useRef<HTMLDivElement>(null)
  const [listH, setListH] = useState<number>()
  useLayoutEffect(() => {
    const el = listIn.current; if (!el) return
    const read = () => setListH(el.offsetHeight + 8)
    const ro = new ResizeObserver(read); ro.observe(el); read()
    return () => ro.disconnect()
  }, [])
  useOutside(cardRef, () => { if (inline) close() })
  const open = (id: string, t?: number, format?: 'article') => { close(); go({ name: 'watch', id, t, format } as never) }
  const record = (topic?: string) => { close(); gateRecording(() => startRecord()); toast({ text: topic ? `Start recording “${topic}” from the extension` : 'Start recording from the extension' }) }

  const ask = (raw: string) => {
    const v = raw.trim(); if (!v) return
    /* Version B plans: Ask comes with Pro */
    if (!has('ask')) { openUpgrade('ask', () => ask(v)); return }
    setQ(v); remember(v); setAsked(v); setMode('answer'); setRes(null)
    const id = ++run.current, vid = scope
    setTimeout(() => {
      if (run.current !== id) return
      setRes(vid ? answerVideo(v, vid) : answer(v))
    }, vid ? 800 : 1000)
  }
  const backToResults = () => { setMode('search'); setRes(null); run.current++; input.current?.focus() }

  /* ---------- Rows ---------- */
  const result: Result = useMemo(() => search(q, scope), [q, scope])
  const words = useMemo(() => parse(q).words.map((w) => w.w), [q])
  /* Archive (doc S7, Figma AR17/AR18): archived items stay out of results; a footer says how many also match, Show lists them */
  const [showArch, setShowArch] = useState(false)
  const archHits = useMemo(() => {
    const t = tokens(q); if (!t.length || scope) return []
    return get().items.filter((i) => i.archived && !i.archived.with && !i.trashed && i.kind !== 'folder' && i.folder !== '_states' && t.every((w) => tokens(i.title).some((x) => x.startsWith(w))))
  }, [q, scope])
  const sections: Section[] = useMemo(() => {
    const out: Section[] = []
    const v = q.trim()
    const askRow = (text: string, label?: string): Row => ({ key: 'ask:' + text, kind: 'ask', title: label ?? text, meta: scope ? 'Answer from this video' : 'Answer from your videos, guides and documents', act: () => ask(text) })
    /* One letter that finds nothing keeps the start list: “Nothing about H yet” would flash on the way to a word */
    if (!v || (v.length < 2 && result.total === 0 && result.intent !== 'question' && result.intent !== 'action' && !companiesFor(v).length)) {
      const sugg = scope ? videoSuggest(scope) : GLOBAL_SUGGEST
      if (history.length && !scope) out.push({ label: 'Recent', rows: history.slice(0, 3).map((h) => ({ key: 'r:' + h, kind: 'recent', title: h, act: () => (/\?$|^(who|what|how|why|when|where|which|can|do|does|is)\b/i.test(h) ? ask(h) : setQ(h)) })) })
      out.push({ label: scope ? 'Ask about this video' : 'Suggested questions', rows: sugg.filter((s) => !history.slice(0, 3).includes(s)).slice(0, 3).map((s) => ({ key: 's:' + s, kind: 'ask', title: s, act: () => ask(s) })) })
      return out
    }
    const toRow = (h: Hit): Row => {
      const base = { key: h.key, kind: h.kind, meta: h.meta, t: h.t, img: h.img, title: <Hl text={h.title} words={words} /> }
      switch (h.kind) {
        case 'video': return { ...base, act: () => open(h.id!) }
        case 'guide': return { ...base, tag: 'Guide', act: () => open(h.id!) }
        case 'document': return { ...base, tag: 'Document', act: () => open(h.id!) }
        case 'chapter': case 'said': return { ...base, act: () => open(h.id!, h.t) }
        case 'section': return { ...base, act: () => open(h.id!, undefined, byId(h.id!)?.kind === 'article' ? undefined : 'article') }
        case 'space': return { ...base, color: h.space!.color, letter: h.space!.letter, act: () => { close(); go({ name: 'library', space: h.space!.id } as never) } }
        case 'folder': return { ...base, act: () => { close(); go({ name: 'library', space: h.folder!.space, sfolder: h.folder!.id } as never) } }
        case 'person': return { ...base, person: h.person, act: () => { setQ(h.person!.name); input.current?.focus() } }
      }
    }
    const intent = result.intent
    // A question: Ask Snaplore leads, the moments that could answer it follow
    const suggested = (scope ? videoSuggest(scope) : GLOBAL_SUGGEST).filter((s) => {
      const t = tokens(v); return t.length > 0 && t.every((w) => s.toLowerCase().includes(w))
    }).slice(0, 2)
    if (intent === 'question') out.push({ label: 'Ask Snaplore', rows: [askRow(v), ...suggested.filter((s) => s.toLowerCase() !== v.toLowerCase()).slice(0, 1).map((s) => askRow(s))] })
    if (intent === 'action') {
      const a: Row[] = []
      if (/^(record|new|create|make|upload)/i.test(v)) a.push({ key: 'act:rec', kind: 'record', title: 'Record a video', meta: 'Opens the Snaplore extension', act: () => record() })
      if (/^invite/i.test(v)) a.push({ key: 'act:inv', kind: 'invite', title: 'Invite teammates', meta: 'Workspace members', act: () => { close(); go({ name: 'settings', tab: 'members' }) } })
      if (/settings/i.test(v)) a.push({ key: 'act:set', kind: 'settings', title: 'Open settings', act: () => { close(); go({ name: 'settings' }) } })
      if (a.length) out.push({ label: 'Actions', rows: a })
    }
    /* O1 (Ihor Dec 18): companies in ⌘K: "switch", "company" or a company name; ⌃1–⌃9 shown on each */
    {
      const comp = companiesFor(v)
      if (comp.length) out.unshift({ label: 'Companies', rows: comp.map(({ c, i, current }): Row => ({ key: 'co:' + c.id, kind: 'company', company: c, title: <Hl text={c.name} words={words} />, meta: `${c.role} · ${c.members} ${c.members === 1 ? 'member' : 'members'}`, tag: current ? 'Current' : undefined, kbd: i < 9 ? `⌃${i + 1}` : undefined, act: () => { close(); switchCompany(c.id) } })).concat(/^(switch|compan|create|new)/i.test(v) ? [{ key: 'co:new', kind: 'company-new', title: 'Create company', meta: 'You’ll be the owner', act: () => { close(); openCreateCompany() } }] : []) })
    }
    for (const g of result.groups) out.push({ label: g.label, rows: g.hits.map(toRow) })
    if (intent !== 'question' && result.total > 0) {
      const tail: Row[] = [askRow(v, `Ask Snaplore about “${v}”`)]
      out.push({ label: 'Ask', rows: [...suggested.map((s) => askRow(s)), ...tail].slice(0, 2) })
    }
    if (showArch && archHits.length) out.push({ label: 'Archived', rows: archHits.map((i): Row => ({ key: 'ar:' + i.id, kind: i.kind === 'article' ? 'document' : i.entity === 'guide' ? 'guide' : 'video', title: <Hl text={i.title} words={words} />, meta: `${archivedLine(i)} · ${spaceLabel(i)}`, tag: 'Archived', act: () => open(i.id) })) })
    return out
  }, [q, result, scope, history, words, showArch, archHits])

  const rows = mode === 'search' ? sections.flatMap((s) => s.rows) : []
  const empty = mode === 'search' && q.trim().length > 1 && !(showArch && archHits.length) && result.total === 0 && result.intent !== 'question' && result.intent !== 'action' && !sections.some((x) => x.label === 'Companies')
  useEffect(() => setSel(0), [q, mode])
  useEffect(() => { list.current?.querySelectorAll('[data-row]')[sel]?.scrollIntoView({ block: 'nearest' }) }, [sel])

  /* Esc closes even when focus left the field */
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.activeElement !== input.current) close() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [close])

  /* Review panel jump (store.askDemo) still opens with a query */
  const demo = useStore((s) => s.askDemo)
  useEffect(() => {
    if (!demo || !demo.q) return
    set({ askDemo: null })
    if (demo.submit) ask(demo.q); else setQ(demo.q)
  }, [demo])

  const toAsk = () => { const v = (mode === 'answer' ? asked : q).trim(); close(); go({ name: 'ask', q: v || undefined, n: Date.now() }) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (mode === 'answer') backToResults(); else if (q) setQ(''); else close(); return }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); toAsk(); return }
    if (mode === 'answer') { if (e.key === 'Enter') { e.preventDefault(); ask(q) } return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(rows.length - 1, s + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (empty) ask(q)
      else if (rows[sel]) { if (q.trim() && rows[sel].kind !== 'recent') remember(q.trim()); rows[sel].act() }
    }
  }

  const asking = mode === 'answer' || result.intent === 'question'
  const lib = get().items.filter((i) => i.kind !== 'folder' && !i.trashed && !i.archived && i.folder !== '_states')
  const nVid = lib.filter((i) => i.kind === 'recording').length, nDoc = lib.filter((i) => i.kind === 'article').length
  const owner = result.named[0] ?? result.owners[0] ?? people.daniel
  let idx = -1

  const card = (
      <div role="dialog" aria-label="Search or ask" ref={cardRef} className={inline
        ? 'absolute left-0 right-0 top-0 z-40 max-h-[min(640px,calc(100vh-180px))] flex flex-col bg-white rounded-[12px] border border-line-strong shadow-popup overflow-hidden'
        : 'relative w-[640px] max-w-[calc(100%-48px)] h-fit max-h-[min(640px,calc(100vh-14vh-32px))] flex flex-col bg-white rounded-[14px] border border-line shadow-popup overflow-hidden'}>
        {/* Field */}
        <div className={cx(inline ? 'h-[46px] pl-4 pr-3 gap-3' : 'h-14 px-4 gap-2.5', 'flex items-center border-b border-line shrink-0')}>
          {mode === 'answer'
            ? <button onClick={backToResults} aria-label="Back to results" className="size-[18px] flex items-center justify-center text-secondary hover:text-ink"><Ic icon={ArrowLeft} size={18} /></button>
            : <SearchAiIcon size={18} />}
          {scope && (
            <span className="h-[26px] pl-2 pr-1 rounded-[7px] bg-muted flex items-center gap-1 text-[12px] font-medium shrink-0">
              <Ic icon={Video} size={14} />This video
              <button onClick={() => { setScoped(false); input.current?.focus() }} aria-label="Search everything" className="text-secondary hover:text-ink"><Ic icon={X} size={14} /></button>
            </span>
          )}
          <input id="ask-field" ref={input} value={q} autoFocus autoComplete="off" spellCheck={false}
            onChange={(e) => { setQ(e.target.value); if (mode === 'answer') { setMode('search'); setRes(null); run.current++ } }}
            onKeyDown={onKey}
            placeholder={scope ? 'Search or ask about this video' : 'Search or ask Snaplore'}
            className={cx('flex-1 min-w-0 outline-none placeholder:text-secondary bg-transparent', inline ? 'text-[14px]' : 'text-[16px]')} />
          {q.trim() && asking && <span className="h-6 px-2 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center gap-1 shrink-0">Asking</span>}
          {q ? <button onClick={() => { setQ(''); setMode('search'); setRes(null); input.current?.focus() }} className="size-7 -mr-1.5 flex items-center justify-center text-secondary hover:text-ink" aria-label="Clear"><Ic icon={X} size={16} /></button>
            : <span className="h-[22px] px-1.5 rounded-[6px] border border-line flex items-center text-[11px] font-medium text-secondary">esc</span>}
        </div>

        {/* The list takes its height from its content and glides to it, so the panel doesn't jump with every letter */}
        <div ref={list} className="shrink min-h-0 overflow-y-auto thin-scroll px-2 pb-2 transition-[height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ height: listH }}>
        <div ref={listIn}>
          {mode === 'answer' ? (
            <AnswerView q={asked} res={res} video={scope} owner={res?.owner ?? owner}
              open={open} ask={ask} record={record}
              followUp={() => { setQ(''); setMode('search'); setRes(null); input.current?.focus() }}
              related={search(asked).groups.flatMap((g) => g.hits).filter((h) => h.kind === 'video' || h.kind === 'guide' || h.kind === 'document').slice(0, 3)} />
          ) : empty ? (
            <div>
              <div className="px-2 pt-6 pb-4 text-center">
                <div className="text-[14px] font-medium">Nothing about “{q.trim()}” yet</div>
                <div className="text-[12px] text-secondary mt-1">Searched {nVid} videos, {nDoc} documents and their transcripts, chapters, spaces and people</div>
              </div>
              <Label>Try instead</Label>
              {([
                { key: 'e:ask', kind: 'ask', title: 'Ask Snaplore anyway', meta: 'It may still find something said in passing', act: () => ask(q) },
                { key: 'e:person', kind: 'person-ask', person: owner, title: `Ask ${owner.name}`, meta: 'Sends them your question', act: () => { close(); toast({ text: `Question sent to ${first(owner)}` }) } },
                { key: 'e:rec', kind: 'record', title: 'Record a video about it', meta: 'Be the first to explain it', act: () => record(q.trim()) },
              ] as Row[]).map((r) => { idx++; const i = idx; return <RowView key={r.key} r={r} sel={sel === i} onHover={() => setSel(i)} /> })}
            </div>
          ) : sections.map((s) => (
            <div key={s.label}>
              <Label right={s.label === 'Archived' ? <button onClick={() => setShowArch(false)} className="text-[11px] font-normal hover:text-ink">Hide</button> : undefined}>{s.label}</Label>
              {s.rows.map((r) => { idx++; const i = idx; return <RowView key={s.label + r.key} r={r} sel={sel === i} onHover={() => setSel(i)} /> })}
            </div>
          ))}
        </div>
        </div>

        {mode === 'search' && archHits.length > 0 && !showArch && (
          <div className="h-9 px-4 border-t border-line flex items-center gap-1.5 text-[12px] text-secondary shrink-0">
            <Ic icon={Archive} size={14} />{archHits.length} archived {archHits.length === 1 ? 'item also matches' : 'items also match'} ·
            <button onMouseDown={(e) => e.preventDefault()} onClick={() => setShowArch(true)} className="text-link font-medium hover:underline">Show</button>
          </div>
        )}
        <div className="h-9 px-4 border-t border-line bg-subtle flex items-center gap-4 text-[12px] text-secondary shrink-0">
          {mode === 'answer' ? <span className="flex items-center gap-1.5"><K>esc</K>Back to results</span> : (<>
            <span className="flex items-center gap-1.5"><K>↵</K>{asking && sel === 0 ? 'Ask' : 'Open'}</span>
            <span className="flex items-center gap-1.5"><K>↑↓</K>Move</span>
          </>)}
          <span className="flex-1" />
          <button onMouseDown={(e) => e.preventDefault()} onClick={toAsk} className="flex items-center gap-1.5 hover:text-ink"><K>⌘↵</K>Continue in Ask</button>
        </div>
      </div>
  )
  if (inline) return card
  return createPortal(
    <div className="absolute inset-0 z-[70] flex justify-center pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }}>
      <div className="absolute inset-0 bg-[#19181833] pointer-events-none" />
      {card}
    </div>, document.getElementById('app-root') ?? document.body)
}

function AnswerView({ q, res, video, owner, open, ask, record, followUp, related }: {
  q: string; res: (Answer & { owner?: Person }) | null; video?: Item; owner: Person
  open: (id: string, t?: number) => void; ask: (q: string) => void; record: (topic?: string) => void; followUp: () => void; related: Hit[]
}) {
  const toast = useToast()
  const play = res?.clip ? { id: res.clip.id, t: res.clip.t } : res?.sources[0]
  return (
    <div>
      <Label right={res && !res.none ? <span className="text-[11px] font-normal">From {res.sources.length || 1} source{res.sources.length === 1 ? '' : 's'}</span> : null}>Answer</Label>
      <div className="mx-2 mt-1 p-4 rounded-[12px] border border-line flex flex-col gap-3">
        <div className="text-[14px] font-medium leading-5 flex items-start gap-2"><SearchAiIcon size={16} /><span className="-mt-px">{q}</span></div>
        {!res ? <Thinking steps={video ? ['Read the transcript', 'Finding the moments'] : answer(q).steps} /> : res.none ? (<>
          <p className="text-[14px] leading-[21px] text-secondary"><Rich text={res.text} /></p>
          <div className="flex flex-wrap gap-2">
            <Btn size="sm" onClick={() => { toast({ text: `Question sent to ${first(owner)}` }) }}>Ask {first(owner)}</Btn>
            <Btn size="sm" onClick={() => record(q)}>Record a video about it</Btn>
          </div>
        </>) : (<>
          <p className="text-[14px] leading-[22px]"><Rich text={res.text} onTime={(t) => open(video?.id ?? res.sources[0]?.id ?? '', t)} /></p>
          {res.sources.length > 0 && <div className="flex flex-wrap gap-1.5">{res.sources.map((s, i) => <SourceChip key={i} n={i + 1} s={s} onOpen={(id, t) => open(id, t)} />)}</div>}
          <div className="flex items-center gap-2 pt-1">
            {play && <Btn size="sm" kind="primary" icon={Play} onClick={() => open(play.id, play.t)}>Play the moment</Btn>}
            <Btn size="sm" onClick={followUp}>Ask a follow-up</Btn>
          </div>
          {res.followups.filter((f) => f !== 'Ask all videos').length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-divider mt-1 pt-3">{res.followups.filter((f) => f !== 'Ask all videos').map((f) => <Suggestion key={f} label={f} onClick={() => ask(f)} />)}</div>
          )}
        </>)}
      </div>
      {res && (res.none ? (res.closest?.length ?? 0) > 0 : related.length > 0) && !video && (<>
        <Label>{res.none ? 'Closest' : 'Related'}</Label>
        {(res.none ? res.closest!.map((i) => ({ id: i.id, title: i.title, img: i.img, kind: i.kind === 'article' ? 'document' : i.entity === 'guide' ? 'guide' : 'video' })) : related.map((h) => ({ id: h.id!, title: h.title, img: h.img, kind: h.kind })))
          .map((r) => {
            const it = byId(r.id)
            return <RowView key={r.id} sel={false} onHover={() => {}} r={{ key: r.id, kind: r.kind as Row['kind'], title: r.title, img: r.img, tag: r.kind === 'guide' ? 'Guide' : r.kind === 'document' ? 'Document' : undefined, meta: it ? `${people[it.owner]?.name ?? ''} · ${it.date}` : undefined, act: () => open(r.id) }} />
          })}
      </>)}
    </div>
  )
}
