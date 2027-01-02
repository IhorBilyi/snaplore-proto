import { Archive, ArrowLeft, Clock, Folder, MessageSquare, Play, Plus, SearchX, Settings, Text, UserPlus, Video, X } from 'lucide-react'
import { Fragment, isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { people, type Item, type Person } from './data'
import { Avatar, Badge, Btn, ChaptersIcon, Ic, KIND_TINT, KindIc, cx, fmt, spaceTint, useOutside, useToast, type KindKey } from './ui'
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

/* ---------- One grid (Jan 1) ----------
   Everything hangs on the same two lines: a 32px lead column that starts 16px from the card's edge, and the text
   column 12px after it. The field's icon sits in the lead column, so what you type lines up with the result titles.
   Trailing things (kind tag, shortcut, time) end 16px from the right edge, like the field's esc / clear.
     · a result (two lines)          52px row, 32px tile: kind tint for videos, guides and documents, grey for the rest
     · a query (recent, suggestion)  40px row, bare 16px icon, so a list of questions doesn't read as a list of files
   Colour (Ihor's rule, Jan 2): a hover on something coloured is coloured too, never grey under a tinted tile or chip.
   So every row has a hue, taken from what it opens, and its tile, wash and chips all come from that hue:
     · video, chapter, line said   coral     · guide   teal     · document, document section   blue
     · Ask, Record                 coral     · space, person, company   their own colour (5% wash, 10% chip)
     · folder, recent search, settings, invite, new company   no hue: grey tile, bg-subtle wash */
const LEAD = 'size-8 flex items-center justify-center shrink-0'
const compact = (r: Row) => r.kind === 'recent' || (r.kind === 'ask' && !r.meta)
const HUE: Partial<Record<Row['kind'], KindKey>> = { video: 'video', chapter: 'video', said: 'video', ask: 'video', record: 'video', guide: 'guide', document: 'doc', section: 'doc' }
const GLYPH: Record<KindKey, string> = { video: 'text-kind-video', guide: 'text-kind-guide', doc: 'text-kind-doc' }
/* --wash = the highlighted row, --chip = a grey chip standing on that wash */
function hueVars(r: Row): CSSProperties {
  const k = HUE[r.kind]
  const own = r.kind === 'space' ? r.color : r.kind === 'person' || r.kind === 'person-ask' ? r.person?.color : r.kind === 'company' && !r.company?.logo && r.company?.color !== 'ink' ? r.company?.color : undefined
  const v = k ? [`var(--color-kind-${k}-hover)`, `var(--color-kind-${k}-tint)`] : own ? [spaceTint(own), spaceTint(own, 10)] : ['var(--color-subtle)', 'var(--color-muted)']
  return { '--wash': v[0], '--chip': v[1] } as CSSProperties
}

function Lead({ r }: { r: Row }) {
  const tile = (c: ReactNode, cls = 'bg-muted') => <span className={cx(LEAD, 'rounded-[8px]', cls)}>{c}</span>
  const grey = 'text-secondary'
  switch (r.kind) {
    /* K2 (Ihor Dec 15): coloured kind glyph on its kind tint instead of the thumbnail */
    case 'video': return tile(<KindIc it={{ entity: 'video' }} />, KIND_TINT.video)
    case 'guide': return tile(<KindIc it={{ entity: 'guide' }} />, KIND_TINT.guide)
    case 'document': return tile(<KindIc it={{ kind: 'article' }} />, KIND_TINT.doc)
    /* a moment inside something takes that thing's colour and keeps its own glyph: it opens the video at a time, or the document at a section */
    case 'chapter': return tile(<ChaptersIcon color="var(--color-kind-video)" />, KIND_TINT.video)
    case 'said': return tile(<Ic icon={MessageSquare} className={GLYPH.video} />, KIND_TINT.video)
    case 'section': return tile(<Ic icon={Text} className={GLYPH.doc} />, KIND_TINT.doc)
    case 'space': return <Avatar person={{ initials: r.letter ?? '', color: r.color ?? 'grey' }} size={32} />
    case 'folder': return tile(<Ic icon={Folder} className={grey} />)
    case 'person': case 'person-ask': return <Avatar person={r.person!} size={32} className="!rounded-full" />
    case 'ask': return compact(r) ? <span className={LEAD}><SearchAiIcon size={16} /></span> : tile(<SearchAiIcon size={16} />, 'bg-rec-subtle')
    case 'recent': return <span className={LEAD}><Ic icon={Clock} className={grey} /></span>
    case 'record': return tile(<Ic icon={Video} className="text-rec" />, 'bg-rec-subtle')
    case 'invite': return tile(<Ic icon={UserPlus} className={grey} />)
    case 'settings': return tile(<Ic icon={Settings} className={grey} />)
    case 'company': return <CompanyTile c={r.company!} size={32} />
    case 'company-new': return tile(<Ic icon={Plus} className={grey} />)
  }
}

/* A key: the same chip in the field (esc), on a row (⌃1) and in the footer */
const K = ({ children }: { children: ReactNode }) => <span className="h-5 min-w-5 px-1 rounded-[5px] bg-white border border-line text-[11px] leading-none font-medium text-secondary inline-flex items-center justify-center shrink-0">{children}</span>
const TimeChip = ({ t }: { t: number }) => <span className="h-5 px-1.5 rounded-[4px] bg-rec-subtle text-rec font-mono text-[12px] leading-none tnum inline-flex items-center shrink-0">{fmt(t)}</span>

/* Kind tags wear their kind's colour. A status tag (Current, Archived) is grey, and takes the row's own tint once the row lights up. */
const TAG = 'inline-flex items-center h-5 px-1.5 rounded-[4px] text-[12px] font-medium leading-none whitespace-nowrap'
function Tag({ label, lit }: { label: string; lit?: boolean }) {
  if (label === 'Guide') return <Badge tone="guide">{label}</Badge>
  if (label === 'Document') return <span className={cx(TAG, 'bg-kind-doc-tint text-kind-doc')}>{label}</span>
  return <span className={cx(TAG, 'text-[#4d4a4a]', lit ? 'bg-[var(--chip)]' : 'bg-muted group-hover/row:bg-[var(--chip)]')}>{label}</span>
}

/* the tooltip of a cut-off title needs its words, and a highlighted title is an element, not a string */
const plain = (n: ReactNode) => (typeof n === 'string' ? n : isValidElement<{ text?: string }>(n) ? n.props.text : undefined)

/* sel = the row the arrow keys are on. Rows outside the keyboard list (Related, Closest) pass hover instead. */
function RowView({ r, sel, onHover, hover }: { r: Row; sel?: boolean; onHover?: () => void; hover?: boolean }) {
  return (
    <button data-row={hover ? undefined : ''} onMouseMove={onHover} onMouseDown={(e) => e.preventDefault()} onClick={r.act} style={hueVars(r)}
      className={cx('w-full flex items-center gap-3 px-2 rounded-[8px] text-left', compact(r) ? 'h-10' : 'h-[52px]',
        sel && 'bg-[var(--wash)]', hover && 'group/row hover:bg-[var(--wash)]')}>
      <Lead r={r} />
      <span className="flex-1 min-w-0">
        <span data-tip={plain(r.title)} className={cx('block truncate text-[14px] leading-5', (r.kind === 'ask' || r.kind === 'record') && r.meta && 'font-medium')}>{r.title}</span>
        {r.meta && <span className="block truncate text-[12px] leading-4 text-secondary">{r.meta}</span>}
      </span>
      {(r.tag || r.kbd || r.t != null) && (
        <span className="flex items-center gap-2 shrink-0 pl-1">
          {r.tag && <Tag label={r.tag} lit={sel} />}
          {r.kbd && <K>{r.kbd}</K>}
          {r.t != null && <TimeChip t={r.t} />}
        </span>
      )}
    </button>
  )
}

/* Section label: 28px tall, 8px of air above it, so a group starts 14px under the last row or the field */
const Label = ({ children, right }: { children: ReactNode; right?: ReactNode }) => (
  <div className="mt-2 h-7 px-2 flex items-center text-[12px] leading-4 font-medium text-secondary"><span className="flex-1">{children}</span>{right}</div>
)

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
    const same = (a: string, b: string) => a.toLowerCase().replace(/[\s?.!]+$/, '') === b.toLowerCase().replace(/[\s?.!]+$/, '')
    if (intent === 'question') out.push({ label: 'Ask Snaplore', rows: [askRow(v), ...suggested.filter((s) => !same(s, v)).slice(0, 1).map((s) => askRow(s))] })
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
    /* the kind tag only helps where a group mixes kinds: "Documents" holds nothing but documents */
    for (const g of result.groups) out.push({ label: g.label, rows: g.hits.map(toRow).map((r) => (g.label === 'Documents' ? { ...r, tag: undefined } : r)) })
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

  const lib = get().items.filter((i) => i.kind !== 'folder' && !i.trashed && !i.archived && i.folder !== '_states')
  const nVid = lib.filter((i) => i.kind === 'recording').length, nDoc = lib.filter((i) => i.kind === 'article').length
  const owner = result.named[0] ?? result.owners[0] ?? people.daniel
  let idx = -1

  /* "Asking" says what Enter will do, and that it is working on it; once the answer is there it has done its job */
  const pill = q.trim() !== '' && (mode === 'answer' ? !res : result.intent === 'question')
  const card = (
      <div role="dialog" aria-label="Search or ask" ref={cardRef} className={inline
        ? 'absolute left-0 right-0 top-0 z-40 max-h-[min(640px,calc(100vh-180px))] flex flex-col bg-white rounded-[12px] border border-line-strong shadow-popup overflow-hidden'
        : 'relative w-[640px] max-w-[calc(100%-48px)] h-fit max-h-[min(640px,calc(100vh-14vh-32px))] flex flex-col bg-white rounded-[16px] border border-line shadow-popup overflow-hidden'}>
        {/* Field: the icon stands in the rows' lead column, the text starts where the titles start */}
        <div className={cx(inline ? 'h-[47px]' : 'h-14', 'px-4 gap-3 flex items-center border-b border-divider shrink-0')}>
          {mode === 'answer'
            ? <button onClick={backToResults} aria-label="Back to results" className="press size-8 rounded-[8px] flex items-center justify-center shrink-0 text-secondary hover:bg-muted hover:text-ink"><Ic icon={ArrowLeft} size={18} /></button>
            : <span className={LEAD}><SearchAiIcon size={18} /></span>}
          {scope && (
            <span className="h-[26px] pl-2 pr-1 rounded-[7px] bg-muted flex items-center gap-1.5 text-[12px] font-medium shrink-0">
              <Ic icon={Video} size={14} />This video
              <button onClick={() => { setScoped(false); input.current?.focus() }} aria-label="Search everything" className="size-[18px] rounded-[4px] flex items-center justify-center text-secondary hover:bg-muted-hover hover:text-ink"><Ic icon={X} size={14} /></button>
            </span>
          )}
          <input id="ask-field" ref={input} value={q} autoFocus autoComplete="off" spellCheck={false}
            onChange={(e) => { setQ(e.target.value); if (mode === 'answer') { setMode('search'); setRes(null); run.current++ } }}
            onKeyDown={onKey}
            placeholder={scope ? 'Search or ask about this video' : 'Search or ask Snaplore'}
            className={cx('flex-1 min-w-0 h-8 outline-none placeholder:text-secondary bg-transparent', inline ? 'text-[14px]' : 'text-[16px]')} />
          {pill && <span className="h-6 px-2 rounded-full bg-rec-subtle text-rec text-[12px] font-medium flex items-center shrink-0">Asking</span>}
          {q ? <button onClick={() => { setQ(''); setMode('search'); setRes(null); input.current?.focus() }} className="size-7 -mr-1.5 rounded-[6px] flex items-center justify-center shrink-0 text-secondary hover:bg-muted hover:text-ink" aria-label="Clear"><Ic icon={X} size={16} /></button>
            : <K>esc</K>}
        </div>

        {/* The list takes its height from its content and glides to it, so the panel doesn't jump with every letter */}
        <div ref={list} className="shrink min-h-0 overflow-y-auto thin-scroll scroll-py-2 px-2 pb-2 transition-[height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]" style={{ height: listH }}>
        <div ref={listIn}>
          {mode === 'answer' ? (
            <AnswerView q={asked} res={res} video={scope} owner={res?.owner ?? owner} wide={inline}
              open={open} ask={ask} record={record}
              followUp={() => { setQ(''); setMode('search'); setRes(null); input.current?.focus() }}
              related={search(asked).groups.flatMap((g) => g.hits).filter((h) => h.kind === 'video' || h.kind === 'guide' || h.kind === 'document').slice(0, 3)} />
          ) : empty ? (
            <div>
              {/* Nothing found (a dead end = icon tile, Ihor Dec 21): said on the rows' own two columns, then what to do about it */}
              <div className="mt-2 px-2 h-[52px] flex items-center gap-3">
                <span className={cx(LEAD, 'rounded-[8px] bg-muted')}><Ic icon={SearchX} className="text-secondary" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-[14px] leading-5 font-medium">Nothing about “{q.trim()}” yet</span>
                  <span className="block truncate text-[12px] leading-4 text-secondary">Searched {nVid} videos, {nDoc} documents and their transcripts, chapters, spaces and people</span>
                </span>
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
              <Label right={s.label === 'Archived' ? <button onClick={() => setShowArch(false)} className="font-normal hover:text-ink">Hide</button> : undefined}>{s.label}</Label>
              {s.rows.map((r) => { idx++; const i = idx; return <RowView key={s.label + r.key} r={r} sel={sel === i} onHover={() => setSel(i)} /> })}
            </div>
          ))}
        </div>
        </div>

        {mode === 'search' && archHits.length > 0 && !showArch && (
          <div className="h-10 px-4 border-t border-divider flex items-center gap-3 text-[12px] text-secondary shrink-0">
            <span className={LEAD}><Ic icon={Archive} /></span>
            <span className="flex-1 min-w-0 truncate">{archHits.length} archived {archHits.length === 1 ? 'item also matches' : 'items also match'}</span>
            <button onMouseDown={(e) => e.preventDefault()} onClick={() => setShowArch(true)} className="text-link font-medium hover:underline">Show</button>
          </div>
        )}
        <div className="h-10 px-4 border-t border-divider bg-subtle flex items-center gap-4 text-[12px] text-secondary shrink-0">
          {mode === 'answer' ? <span className="flex items-center gap-1.5"><K>esc</K>Back to results</span> : (<>
            <span className="flex items-center gap-1.5"><K>↵</K>{rows[sel]?.kind === 'ask' || empty ? 'Ask' : 'Open'}</span>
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

/* The answer stands on the palette itself, on the same lines as the results: no card inside the card, and no second copy
   of the question (the field already holds it). wide = Home's inline card, where a full-width line would be too long to read. */
function AnswerView({ q, res, video, owner, open, ask, record, followUp, related, wide }: {
  q: string; res: (Answer & { owner?: Person }) | null; video?: Item; owner: Person; wide?: boolean
  open: (id: string, t?: number) => void; ask: (q: string) => void; record: (topic?: string) => void; followUp: () => void; related: Hit[]
}) {
  const toast = useToast()
  const play = res?.clip ? { id: res.clip.id, t: res.clip.t } : res?.sources[0]
  const n = res?.sources.length ?? 0
  const more = res?.followups.filter((f) => f !== 'Ask all videos') ?? []
  const text = 'text-[15px] leading-6'
  return (
    <div>
      <Label right={res && !res.none ? <span className="font-normal">{video ? 'From this video' : `From ${n || 1} ${n > 1 ? 'sources' : 'source'}`}</span> : null}>Answer</Label>
      {/* the answer is the reply to the field above it: Ask's mark in the lead column, the words in the text column */}
      <div className="px-2 pt-1 pb-2 flex gap-3">
        <span className={cx(LEAD, 'rounded-[8px] bg-rec-subtle')}><SearchAiIcon size={16} /></span>
        <div className={cx('flex-1 min-w-0 pt-1', wide && 'max-w-[680px]')}>
        {!res ? <Thinking steps={video ? ['Read the transcript', 'Finding the moments'] : answer(q).steps} /> : res.none ? (<>
          <p className={text}><Rich text={res.text} /></p>
          <div className="flex flex-wrap gap-2 mt-4">
            <Btn size="sm" onClick={() => { toast({ text: `Question sent to ${first(owner)}` }) }}>Ask {first(owner)}</Btn>
            <Btn size="sm" onClick={() => record(q)}>Record a video about it</Btn>
          </div>
        </>) : (<>
          <p className={text}><Rich text={res.text} onTime={(t) => open(video?.id ?? res.sources[0]?.id ?? '', t)} /></p>
          {n > 0 && <div className="flex flex-wrap gap-1.5 mt-3">{res.sources.map((s, i) => <SourceChip key={i} n={i + 1} s={s} onOpen={(id, t) => open(id, t)} />)}</div>}
          <div className="flex items-center gap-2 mt-4">
            {play && <Btn size="sm" kind="primary" icon={Play} onClick={() => open(play.id, play.t)}>Play the moment</Btn>}
            <Btn size="sm" onClick={followUp}>Ask a follow-up</Btn>
          </div>
          {more.length > 0 && <div className="flex flex-wrap gap-1.5 mt-4 pt-4 border-t border-divider">{more.map((f) => <Suggestion key={f} label={f} onClick={() => ask(f)} />)}</div>}
        </>)}
        </div>
      </div>
      {res && (res.none ? (res.closest?.length ?? 0) > 0 : related.length > 0) && !video && (<>
        <Label>{res.none ? 'Closest' : 'Related'}</Label>
        {(res.none ? res.closest!.map((i) => ({ id: i.id, title: i.title, img: i.img, kind: i.kind === 'article' ? 'document' : i.entity === 'guide' ? 'guide' : 'video' })) : related.map((h) => ({ id: h.id!, title: h.title, img: h.img, kind: h.kind })))
          .map((r) => {
            const it = byId(r.id)
            return <RowView key={r.id} hover r={{ key: r.id, kind: r.kind as Row['kind'], title: r.title, img: r.img, tag: r.kind === 'guide' ? 'Guide' : r.kind === 'document' ? 'Document' : undefined, meta: it ? `${people[it.owner]?.name ?? ''} · ${it.date}` : undefined, act: () => open(r.id) }} />
          })}
      </>)}
    </div>
  )
}
