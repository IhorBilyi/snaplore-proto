import { AnimatePresence, motion } from 'motion/react'
import { Archive, ArrowUp, Check, ChevronDown, Copy, FileText, Folder, MessageSquare, RotateCw, Video, X } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { IMG, people, thumbFor, type Item } from './data'
import { Btn, ChaptersIcon, Checkbox, Ic, PlayIcon, Spinner, cx, fmt, useToast } from './ui'
import { get, go, set, useStore } from './store'
import { has, openUpgrade } from './plans'
import { SearchAiIcon } from './nav'
import { folderCount } from './spaceContent'
import { tokens } from './search'

/* ============ Ask Snaplore (Figma "Ask Snaplore · final" 1009:88231, DS section 1009:85884, Ihor Dec 4) ============
   Top bar: typing shows suggested questions + instant results (AS01); Enter answers in the dropdown (AS02), as a clip for
   how-to questions (AS03), with a thinking state (AS04) and an honest no-answer (AS05).
   Video page: the field is scoped to This video; Enter opens the Ask tab in the side panel and pins the moments on the player (VS01–VS03).
   Rail Ask: a page with one composer, a source picker and answer threads (AP01–AP03). */

export type Moment = { id: string; t: number; title: string; sub: string; img: string }
export type Source = { id: string; title: string; t: number }
export type Answer = {
  none?: boolean
  text: string
  sources: Source[]
  moments: Moment[]
  clip?: { id: string; t: number; label: string; img: string; title: string; by: string }
  followups: string[]
  steps: string[]
  closest?: Item[]
}

const STOP = new Set(['the', 'and', 'for', 'how', 'what', 'who', 'can', 'does', 'did', 'do', 'our', 'your', 'with', 'this', 'that', 'into', 'from', 'about', 'are', 'was', 'were', 'tell', 'need', 'where', 'when', 'which', 'why', 'there', 'have', 'has', 'video', 'videos', 'find', 'get', 'its', 'it’s', 'i’m'])
const words = (q: string) => (q.toLowerCase().match(/[a-z0-9’']+/g) ?? []).filter((w) => w.length >= 3 && !STOP.has(w))
const stem = (w: string) => w.slice(0, Math.max(3, Math.min(5, w.length - 1)))
const library = () => get().items.filter((i) => i.kind !== 'folder' && !i.trashed && !i.archived && i.folder !== '_states')
const byId = (id: string) => get().items.find((i) => i.id === id)
const chapterIndex = (it: Item, t: number) => { let k = -1; it.chapters.forEach((c, i) => { if (c.start <= t) k = i }); return k }

export function momentFor(id: string, t: number, inVideo = false): Moment {
  const it = byId(id)!
  const k = chapterIndex(it, t)
  const img = it.chapters.length ? thumbFor(it, t) : it.img || IMG.stripeReporting
  if (inVideo) return { id, t, img, title: k >= 0 ? it.chapters[k].title : `Said at ${fmt(t)}`, sub: k >= 0 ? `Chapter ${k + 1} · said at ${fmt(t)}` : 'Transcript' }
  return { id, t, img, title: it.title, sub: k >= 0 ? `Chapter ${k + 1} · ${it.chapters[k].title}` : `Said at ${fmt(t)}` }
}

/* Spoken lines Ask can quote: real transcripts plus chapter titles and descriptions. */
function lines(it: Item) {
  const out: { t: number; text: string; said: boolean }[] = []
  if (it.transcript) out.push(...it.transcript.map((l) => ({ ...l, said: true })))
  it.chapters.forEach((c) => { out.push({ t: c.start, text: c.title, said: false }); if (c.desc) out.push({ t: c.start + 1, text: c.desc, said: false }) })
  return out
}
function hits(q: string, list: Item[]) {
  const ws = words(q).map(stem)
  if (!ws.length) return []
  const res: { it: Item; t: number; text: string; said: boolean; score: number }[] = []
  for (const it of list) for (const l of lines(it)) {
    const low = l.text.toLowerCase()
    const score = ws.filter((w) => low.includes(w)).length
    if (score) res.push({ it, ...l, score })
  }
  return res.sort((a, b) => b.score - a.score)
}

/* ---------- Answers across the library (canned for the demo questions, transcript search for anything else) ---------- */
export function answerAll(q: string): Answer {
  const c = cannedAnswer(q)
  if (c) return c
  return fallbackAnswer(q)
}
/* The demo questions have written answers (they quote real chapters). Anything else is answered from the transcripts. */
export function cannedAnswer(q: string): Answer | null {
  const s = q.toLowerCase()
  const n = library().filter((i) => i.kind === 'recording').length
  const steps = [`Searched ${n} videos`]
  if (/billing.*e-?mail|e-?mail.*billing/.test(s)) return {
    text: 'Only the [account owner] can change the billing email. Open {Settings → Billing}, click [Edit] next to the email and confirm the code sent to the new address. Admins can see the email but not edit it.',
    sources: [{ id: 'r-billing', title: 'Billing settings walkthrough', t: 151 }, { id: 'r-billing', title: 'Billing settings walkthrough', t: 160 }, { id: 'a-billing', title: 'How billing works', t: 65 }],
    moments: [momentFor('r-billing', 151), momentFor('r-billing', 160)],
    followups: ['What if the owner left?', 'Where do invoices go?', 'Change the owner'], steps: [...steps, 'Read 3 chapters in 2 videos'],
  }
  if (/export|monthly report|financial report|csv/.test(s)) {
    const it = byId('r-export')!
    return {
      text: 'Open [Reports], pick the date range and click [Download CSV]. Oleh shows it in under a minute:',
      sources: [{ id: 'r-export', title: it.title, t: 38 }, { id: 'r-export', title: it.title, t: 125 }],
      moments: [momentFor('r-export', 38), momentFor('r-export', 125)],
      clip: { id: 'r-export', t: 38, label: `Chapters 2–4 · ${fmt(38)} – ${fmt(it.duration)}`, img: it.chapters[1].img, title: it.title, by: people[it.owner].name },
      followups: ['Can I schedule it?', 'Export as PDF?'], steps: [...steps, 'Read 4 chapters in 1 video'],
    }
  }
  if (/sso|okta|saml|single sign/.test(s)) return {
    text: 'Create a [SAML app] in Okta, paste Snaplore’s {ACS URL}, map the email attribute, then assign people and run a test sign-in.',
    sources: [{ id: 'r-sso', title: 'Set up SSO with Okta', t: 41 }, { id: 'r-sso', title: 'Set up SSO with Okta', t: 88 }, { id: 'r-sso', title: 'Set up SSO with Okta', t: 250 }],
    moments: [momentFor('r-sso', 41), momentFor('r-sso', 88)],
    followups: ['Which plan includes SSO?', 'Can we use Google instead?'], steps: [...steps, 'Read 6 chapters in 1 video'],
  }
  if (/expense|new hire/.test(s)) return {
    text: 'New hires submit expenses in [Ramp] within {30 days} (1). Anything over [$200] needs their manager’s approval first (2), and travel is booked through the company account, never a personal card (3).',
    sources: [{ id: 'r-onboard', title: 'Onboard a new teammate', t: 192 }, { id: 'r-onboard', title: 'Onboard a new teammate', t: 220 }, { id: 'r-tools', title: 'Set up your tools on day one', t: 65 }],
    moments: [momentFor('r-onboard', 192), momentFor('r-tools', 65)],
    followups: ['Where is the expense policy doc?', 'What about meals?'], steps: ['Searched Onboarding and 3 more', 'Read 3 chapters in 2 videos'],
  }
  return null
}
function fallbackAnswer(q: string): Answer {
  const s = q.toLowerCase()
  const steps = [`Searched ${library().filter((i) => i.kind === 'recording').length} videos`]
  const h = hits(q, library())
  if (!h.length || /refund|paddle/.test(s)) return {
    none: true,
    text: /refund/.test(s) ? `None of your videos cover [refunds${/paddle/.test(s) ? ' in Paddle' : ''}]. The closest ones talk about billing in Stripe.` : `None of your videos answer [${q.replace(/\?$/, '')}]. These are the closest ones.`,
    sources: [], moments: [], followups: [], steps,
    closest: library().filter((i) => ['r-reset', 'a-billing', 'r-billing'].includes(i.id)).slice(0, 2),
  }
  const top = h.slice(0, 3)
  const vids = [...new Set(top.map((x) => x.it.id))]
  return {
    text: `${top[0].said ? `${people[top[0].it.owner].name.split(' ')[0]} says: “${top[0].text}”` : `It’s covered in [${top[0].it.title}]: ${top[0].text}`} {${fmt(top[0].t)}}`,
    sources: top.map((x) => ({ id: x.it.id, title: x.it.title, t: x.t })),
    moments: top.slice(0, 2).map((x) => momentFor(x.it.id, x.t)),
    followups: [], steps: [...steps, `Read ${top.length} moments in ${vids.length} video${vids.length > 1 ? 's' : ''}`],
  }
}

/* ---------- Answers inside one video ---------- */
export function answerVideo(q: string, it: Item): Answer {
  const s = q.toLowerCase()
  const steps = ['Read the transcript and chapters']
  if (it.id.startsWith('r-export')) {
    if (/column/.test(s)) return {
      text: 'Open [Columns] at {1:20} and tick [Fees] and [Payout ID]. Then untick anything you don’t need at {1:36} so the file stays small.',
      sources: [], moments: [momentFor(it.id, 80, true), momentFor(it.id, 96, true)], followups: ['Can I add tax columns?', 'Where does the file go?'], steps,
    }
    if (/starter|plan|role|permission/.test(s)) return {
      text: 'On the [Starter] plan, exports cover the [last 12 months] only, and you need the Admin or Finance role. The CSV lands in Downloads at {2:25}.',
      sources: [], moments: [momentFor(it.id, 145, true), momentFor(it.id, 125, true)], followups: ['Which columns does the finance team need?'], steps,
    }
    if (/where.*(file|csv|download)|downloads/.test(s)) return {
      text: 'The file lands in [Downloads] as {report-2026-10.csv} at {2:25}.',
      sources: [], moments: [momentFor(it.id, 145, true)], followups: ['Which columns does the finance team need?'], steps,
    }
    if (/schedul|automat|every month|pdf/.test(s)) return {
      none: true, text: `This video doesn’t cover [${q.replace(/\?$/, '')}]. Oleh downloads the CSV by hand each month.`, sources: [], moments: [], followups: ['Ask all videos'], steps,
    }
  }
  if (/step|about|cover|summar|overview/.test(s)) {
    if (!it.chapters.length) return { text: `[${it.title}] is a ${fmt(it.duration)} walkthrough with no chapters yet. Ask about a part to jump to it.`, sources: [], moments: [momentFor(it.id, 0, true)], followups: [], steps }
    return {
      text: `It covers [${it.chapters.length} chapters]: ${it.chapters.slice(0, 4).map((c) => c.title).join(', ')}${it.chapters.length > 4 ? ' and more' : ''}.`,
      sources: [], moments: it.chapters.slice(0, 3).map((c) => momentFor(it.id, c.start, true)), followups: [], steps,
    }
  }
  const h = hits(q, [it])
  if (!h.length) return { none: true, text: `This video doesn’t mention [${q.replace(/\?$/, '')}].`, sources: [], moments: [], followups: ['Ask all videos'], steps }
  return { text: `“${h[0].text}” {${fmt(h[0].t)}}`, sources: [], moments: h.slice(0, 2).map((x) => momentFor(it.id, x.t, true)), followups: [], steps }
}

export const GLOBAL_SUGGEST = ['Who can change the billing email?', 'How do I update the billing email in Stripe?', 'How do I export the monthly report?', 'How do we set up SSO with Okta?', 'What did we tell new hires about expenses?', 'How do we handle refunds in Paddle?']
export const videoSuggest = (it: Item) => it.id.startsWith('r-export')
  ? ['Where do I find the CSV if I’m on Starter?', 'Which columns does the finance team need?', 'Can I schedule this export?']
  : ['What does this video cover?', 'What are the steps?']

/* ---------- Building blocks (DS Ask row, Ask label, Ask footer, Ask source, Ask moment, Ask step, Ask suggestion) ---------- */
export function Rich({ text, onTime }: { text: string; onTime?: (t: number) => void }) {
  const parts = text.split(/(\[[^\]]+\]|\{[^}]+\})/g)
  return <>{parts.map((p, i) => {
    if (p.startsWith('[')) return <strong key={i} className="font-semibold">{p.slice(1, -1)}</strong>
    if (p.startsWith('{')) {
      const v = p.slice(1, -1), m = v.match(/^(\d+):(\d\d)$/)
      return m && onTime ? <button key={i} onClick={() => onTime(+m[1] * 60 + +m[2])} className="font-medium text-rec hover:underline">{v}</button> : <span key={i} className="font-medium text-rec">{v}</span>
    }
    return <Fragment key={i}>{p}</Fragment>
  })}</>
}

const TimeChip = ({ t }: { t: number }) => <span className="font-mono text-[12px] leading-4 px-[5px] py-px rounded-[4px] bg-rec-subtle text-rec shrink-0">{fmt(t)}</span>

type Row = { kind: 'question' | 'video' | 'chapter' | 'said' | 'action'; title: string; meta?: string; t?: number; img?: string; article?: boolean; act: () => void }
function AskRow({ r, sel, onHover }: { r: Row; sel: boolean; onHover: () => void }) {
  return (
    <button onMouseEnter={onHover} onMouseDown={(e) => e.preventDefault()} onClick={r.act}
      className={cx('w-full flex items-center gap-3 px-3 py-2 rounded-[8px] text-left', sel && 'bg-muted')}>
      {r.kind === 'question' ? <span className="size-5 flex items-center justify-center shrink-0"><SearchAiIcon size={16} /></span>
        : r.kind === 'video' ? (r.article ? <span className="w-10 h-6 rounded-[4px] bg-muted flex items-center justify-center shrink-0"><Ic icon={FileText} size={14} className="text-secondary" /></span>
          : <img src={r.img} alt="" className="w-10 h-6 rounded-[4px] object-cover object-top shrink-0 border border-line" />)
        : r.kind === 'chapter' ? <span className="size-5 flex items-center justify-center shrink-0"><ChaptersIcon color="#6b6868" /></span>
        : r.kind === 'said' ? <span className="size-5 flex items-center justify-center shrink-0"><Ic icon={MessageSquare} className="text-secondary" /></span>
        : <span className="size-5 flex items-center justify-center shrink-0"><Ic icon={Video} className="text-rec" /></span>}
      <span className="flex-1 min-w-0">
        <span data-tip={r.title} className={cx('block truncate text-[14px] leading-5', r.kind === 'action' && 'font-medium')}>{r.title}</span>
        {r.meta && <span className="block truncate text-[12px] leading-4 text-secondary">{r.meta}</span>}
      </span>
      {r.t != null && <TimeChip t={r.t} />}
      {sel && <span className="text-[12px] text-secondary w-4 text-center shrink-0">↵</span>}
    </button>
  )
}

const Label = ({ children }: { children: React.ReactNode }) => <div className="px-3 pt-2.5 pb-1 text-[12px] leading-4 font-medium text-secondary">{children}</div>
const K = ({ children }: { children: React.ReactNode }) => <span className="h-[18px] min-w-[18px] px-1 rounded-[4px] bg-white border border-line text-[11px] font-medium text-ink flex items-center justify-center">{children}</span>

function Footer({ onContinue }: { onContinue: () => void }) {
  return (
    <div className="h-[34px] px-3 mt-1.5 border-t border-line bg-subtle flex items-center gap-4 text-[12px] text-secondary">
      <span className="flex items-center gap-1.5"><K>↵</K>Open</span>
      <span className="flex items-center gap-1.5"><K>↑↓</K>Move</span>
      <span className="flex-1" />
      <button onMouseDown={(e) => e.preventDefault()} onClick={onContinue} className="flex items-center gap-1.5 hover:text-ink"><K>⌘↵</K>Continue in Ask</button>
    </div>
  )
}

export function SourceChip({ n, s, onOpen }: { n: number; s: Source; onOpen: (id: string, t: number) => void }) {
  return (
    <button onMouseDown={(e) => e.preventDefault()} onClick={() => onOpen(s.id, s.t)} className="h-[26px] pl-1 pr-2.5 rounded-full bg-muted hover:bg-muted-hover flex items-center gap-1.5 text-[12px] font-medium max-w-full">
      <span className="size-[18px] rounded-full bg-white text-[11px] flex items-center justify-center shrink-0">{n}</span>
      <span data-tip={s.title} className="truncate">{s.title}</span><span className="font-mono text-secondary font-normal">{fmt(s.t)}</span>
    </button>
  )
}
export function Suggestion({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button onMouseDown={(e) => e.preventDefault()} onClick={onClick} className="h-[26px] px-2.5 rounded-full border border-line bg-white hover:bg-kind-video-hover hover:border-[#f8d5cf] transition-colors flex items-center gap-1.5 text-[12px] font-medium text-left">
      <SearchAiIcon size={14} /><span className="truncate">{label}</span>
    </button>
  )
}
export function MomentCard({ m, onOpen }: { m: Moment; onOpen: (m: Moment) => void }) {
  return (
    <button onClick={() => onOpen(m)} className="w-full flex items-start gap-3 text-left rounded-[10px] p-1 -m-1 hover:bg-subtle">
      <span className="relative w-24 h-[60px] rounded-[6px] overflow-hidden shrink-0 border border-line">
        <img src={m.img} alt="" className="size-full object-cover object-top" />
        <span className="absolute right-1 bottom-1 px-1 rounded-[4px] bg-inverse text-white font-mono text-[11px] leading-4">{fmt(m.t)}</span>
      </span>
      <span className="min-w-0 pt-0.5">
        <span data-tip={m.title} className="block text-[14px] font-medium leading-5 truncate">{m.title}</span>
        <span className="block text-[12px] text-secondary leading-4 mt-0.5 truncate">{m.sub}</span>
      </span>
    </button>
  )
}
export function Steps({ steps, working }: { steps: string[]; working?: string }) {
  return (
    <div className="flex flex-col gap-1">
      {steps.map((s) => <div key={s} className="flex items-center gap-2 text-[12px] text-secondary"><Ic icon={Check} size={14} className="text-success" />{s}</div>)}
      {working && <div className="flex items-center gap-2 text-[12px] text-secondary"><Spinner size={14} />{working}</div>}
    </div>
  )
}
export function Thinking({ steps }: { steps: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      <Steps steps={steps.slice(0, 1)} working={steps[1]?.replace(/^Read /, 'Reading ') ?? 'Reading chapters'} />
      {[100, 86, 56].map((w) => <motion.span key={w} className="h-2.5 rounded-full bg-muted block" style={{ width: `${w}%` }} animate={{ opacity: [0.6, 1, 0.6] }} transition={{ duration: 1.4, repeat: Infinity }} />)}
    </div>
  )
}

const openAt = (id: string, t: number) => go({ name: 'watch', id, t })
export const remember = (q: string) => set((s) => ({ askHistory: [q, ...s.askHistory.filter((x) => x !== q)].slice(0, 6) }))

/* ---------- Top bar dropdown ---------- */
function useRows(q: string, video: Item | undefined, ask: (q: string) => void, close: () => void) {
  return useMemo(() => {
    const v = q.trim().toLowerCase()
    const sections: { label: string; rows: Row[] }[] = []
    const sugg = video ? videoSuggest(video) : GLOBAL_SUGGEST
    if (!v) { sections.push({ label: video ? 'Ask about this video' : 'Try asking', rows: sugg.slice(0, 3).map((s) => ({ kind: 'question', title: s, act: () => ask(s) })) }); return sections }
    const toks = v.split(/\s+/).filter(Boolean)
    const qs = sugg.filter((s) => toks.every((t) => s.toLowerCase().includes(t))).slice(0, 2)
    sections.push({ label: video ? 'Ask about this video' : 'Ask Snaplore', rows: (qs.length ? qs : [q.trim()]).map((s) => ({ kind: 'question', title: s, act: () => ask(s) })) })
    const full = toks.filter((t) => t.length >= 3)
    const match = (s: string) => full.some((t) => s.toLowerCase().includes(t))
    if (!video) {
      const vids = library().filter((i) => match(i.title)).slice(0, 2)
      if (vids.length) sections.push({ label: 'Videos', rows: vids.map((i) => ({ kind: 'video', title: i.title, img: i.img, article: i.kind === 'article', meta: `${people[i.owner].name} · ${i.kind === 'article' ? 'Document' : fmt(i.duration)} · ${i.date}`, act: () => { close(); go({ name: 'watch', id: i.id }) } })) })
    }
    const chs = (video ? [video] : library()).flatMap((i) => i.chapters.map((c, k) => ({ i, c, k }))).filter(({ c }) => match(c.title)).slice(0, 2)
    if (chs.length) sections.push({ label: 'Chapters', rows: chs.map(({ i, c, k }) => ({ kind: 'chapter', title: `${k + 1}. ${c.title}`, meta: video ? `Chapter ${k + 1} of ${i.chapters.length}` : i.title, t: c.start, act: () => { close(); openAt(i.id, c.start) } })) })
    const said = (video ? [video] : library()).flatMap((i) => (i.transcript ?? []).map((l) => ({ i, ...l }))).filter((l) => match(l.text)).slice(0, 2)
    if (said.length) sections.push({ label: video ? 'Said in this video' : 'Said in videos', rows: said.map((l) => { const k = chapterIndex(l.i, l.t); return { kind: 'said', title: `“…${l.text.replace(/\.$/, '')}…”`, meta: video ? (k >= 0 ? `Chapter ${k + 1} · ${l.i.chapters[k].title}` : '') : `${l.i.title}${k >= 0 ? ` · Chapter ${k + 1}` : ''}`, t: l.t, act: () => { close(); openAt(l.i.id, l.t) } } }) })
    return sections
  }, [q, video, ask, close])
}

/* Field + dropdown. On a video page it is scoped to This video: the answer stays in the dropdown (no Ask tab in the side
   panel, Ihor Dec 4) and its moments are handed to the page (onAnswer) to pin on the player; moments seek (onSeek). */
export function AskBox({ value, onChange, video, onAnswer, onSeek, palette, onClose }: { value?: string; onChange?: (v: string) => void; video?: Item; onAnswer?: (res: Answer | null) => void; onSeek?: (t: number) => void; palette?: boolean; onClose?: () => void }) {
  const [local, setLocal] = useState('')
  const [scoped, setScoped] = useState(!!video)
  const [open, setOpen] = useState(!!palette)
  const [mode, setMode] = useState<'typing' | 'answer'>('typing')
  const [asked, setAsked] = useState('')
  const [res, setRes] = useState<Answer | null>(null)
  const [sel, setSel] = useState(0)
  const run = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const demo = useStore((s) => s.askDemo)
  const v = value ?? local
  const setV = onChange ?? setLocal
  const scope = scoped ? video : undefined

  const close = useRef(() => { setOpen(false); input.current?.blur(); onClose?.() }).current
  const ask = useRef((_q: string) => {}) as React.MutableRefObject<(q: string) => void>
  ask.current = (q: string) => {
    q = q.trim(); if (!q) return
    if (!has('ask')) { const again = q; openUpgrade('ask', () => ask.current(again)); return }
    setV(q); remember(q)
    setAsked(q); setMode('answer'); setOpen(true); setRes(null)
    const id = ++run.current, vid = scope
    setTimeout(() => { if (run.current !== id) return; const r = vid ? answerVideo(q, vid) : answerAll(q); setRes(r); if (vid) onAnswer?.(r) }, vid ? 900 : 1100)
  }
  const askStable = useMemo(() => (q: string) => ask.current(q), [])
  const sections = useRows(v, scope, askStable, close)
  const rows = mode === 'typing' ? sections.flatMap((s) => s.rows) : []
  useEffect(() => setSel(0), [v, mode])

  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setOpen(false); onClose?.() } }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [open])
  useEffect(() => {
    if (palette) return // the nav owns ⌘K when Ask lives in the sidebar
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); setOpen(true) } }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [])
  /* Review panel jumps (store.askDemo) */
  useEffect(() => {
    if (!demo || demo.where !== (video ? 'video' : 'library') || !demo.q) return
    set({ askDemo: null })
    const q = demo.q
    setTimeout(() => {
      if (demo.submit) ask.current(q)
      else { setV(q); setMode('typing'); setOpen(true); input.current?.focus() }
    }, 250)
  }, [demo, video])

  const toAsk = () => { const q = (mode === 'answer' ? asked : v).trim(); setOpen(false); onClose?.(); go({ name: 'ask', q: q || undefined, n: Date.now() }) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { close(); return }
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); toAsk(); return }
    if (mode !== 'typing') { if (e.key === 'Enter') ask.current(v); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setSel((s) => Math.min(rows.length - 1, s + 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
    if (e.key === 'Enter') { e.preventDefault(); if (open && rows[sel]) rows[sel].act(); else ask.current(v) }
  }

  let idx = -1
  return (
    <div ref={box} className={palette ? 'relative w-full' : 'absolute left-1/2 top-3 -translate-x-1/2 w-[560px] max-w-[calc(100%-360px)] z-40'}>
      <div className="h-10 rounded-[10px] border border-line-strong bg-white flex items-center gap-2 pl-3 pr-1.5 focus-within:border-rec-bright focus-within:border-[1.5px] focus-within:pl-[11.5px] focus-within:pr-[5.5px]">
        <SearchAiIcon size={18} />
        {scope && (
          <span className="h-[26px] pl-2 pr-1 rounded-[7px] bg-muted flex items-center gap-1 text-[12px] font-medium shrink-0">
            <Ic icon={Video} size={14} />This video
            <button onClick={() => { setScoped(false); onAnswer?.(null) }} aria-label="Remove scope" className="text-secondary hover:text-ink"><Ic icon={X} size={14} /></button>
          </span>
        )}
        <input id="ask-field" ref={input} value={v} autoComplete="off" autoFocus={palette}
          onChange={(e) => { setV(e.target.value); setMode('typing'); setOpen(true) }}
          onFocus={() => setOpen(true)} onKeyDown={onKey}
          placeholder={scope ? 'Ask about this video' : palette ? 'Search or ask Snaplore' : 'Ask Snaplore'} className="flex-1 min-w-0 outline-none text-[14px] placeholder:text-secondary bg-transparent" />
        {v ? <button onClick={() => { setV(''); setMode('typing'); onAnswer?.(null); input.current?.focus() }} className="size-7 flex items-center justify-center text-secondary hover:text-ink" aria-label="Clear"><Ic icon={X} size={14} /></button>
          : <span className="h-[22px] px-1.5 rounded-[6px] border border-line flex items-center text-[11px] font-medium text-secondary">⌘K</span>}
      </div>
      <AnimatePresence>
        {open && (mode === 'answer' || rows.length > 0) && (
          <motion.div initial={{ opacity: 0, y: -4, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -2, transition: { duration: 0.1 } }} transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: 'top center' }}
            className="absolute left-0 right-0 top-12 bg-white rounded-[12px] border border-line shadow-popup overflow-hidden">
            <div className="p-1.5 pb-0 max-h-[min(560px,calc(100vh-120px))] overflow-y-auto thin-scroll">
              {mode === 'typing' ? sections.map((s) => (
                <div key={s.label}>
                  <Label>{s.label}</Label>
                  {s.rows.map((r) => { idx++; const i = idx; return <AskRow key={s.label + i} r={r} sel={sel === i} onHover={() => setSel(i)} /> })}
                </div>
              )) : (
                <TopAnswer q={asked} res={res} ask={askStable} close={close} video={scope}
                  onSeek={(t) => { close(); onSeek?.(t) }} askAll={() => { setScoped(false); onAnswer?.(null); setTimeout(() => ask.current(asked)) }} />
              )}
            </div>
            <Footer onContinue={toAsk} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function TopAnswer({ q, res, ask, close, video, onSeek, askAll }: { q: string; res: Answer | null; ask: (q: string) => void; close: () => void; video?: Item; onSeek: (t: number) => void; askAll: () => void }) {
  const open = (id: string, t: number) => { close(); openAt(id, t) }
  const toast = useToast()
  return (
    <div>
      <Label>Answer</Label>
      <div className="px-3 pt-2 pb-3.5 flex flex-col gap-3">
        {!res ? <Thinking steps={video ? ['Read the transcript', 'Finding the moments'] : answerAll(q).steps} /> : (<>
          <p className="text-[14px] leading-[21px]"><Rich text={res.text} onTime={video ? onSeek : undefined} /></p>
          {video && res.moments.length > 0 && <div className="flex flex-col gap-2 pt-1">{res.moments.map((m) => <MomentCard key={m.t} m={m} onOpen={() => onSeek(m.t)} />)}</div>}
          {res.clip && (
            <div>
              <button onMouseDown={(e) => e.preventDefault()} onClick={() => open(res.clip!.id, res.clip!.t)} className="relative block w-full h-[240px] rounded-[10px] overflow-hidden border border-line group">
                <img src={res.clip.img} alt="" className="size-full object-cover object-top" />
                <span className="absolute inset-0 bg-[#19181814] group-hover:bg-[#19181826] transition-colors" />
                <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-12 rounded-full bg-[#191818e6] flex items-center justify-center"><PlayIcon size={20} /></span>
                <span className="absolute left-3 bottom-3 px-2 py-1 rounded-[6px] bg-inverse text-white text-[12px] font-medium">{res.clip.label}</span>
              </button>
              <div className="flex items-center gap-2 mt-2">
                <span className="flex-1 min-w-0 truncate text-[12px] text-secondary"><span className="font-semibold text-ink">{res.clip.title}</span> · {res.clip.by}</span>
                <Btn size="sm" onMouseDown={(e: React.MouseEvent) => e.preventDefault()} onClick={() => open(res.clip!.id, res.clip!.t)}>Open video</Btn>
              </div>
            </div>
          )}
          {!res.clip && res.sources.length > 0 && <div className="flex flex-wrap gap-1.5">{res.sources.map((s, i) => <SourceChip key={i} n={i + 1} s={s} onOpen={open} />)}</div>}
          {res.followups.length > 0 && (<>
            {!res.clip && <div className="h-px bg-divider" />}
            <div className="flex flex-wrap gap-1.5">{res.followups.map((f) => <Suggestion key={f} label={f} onClick={() => (f === 'Ask all videos' ? askAll() : ask(f))} />)}</div>
          </>)}
        </>)}
      </div>
      {res?.none && !video && (<>
        <Label>Closest videos</Label>
        {res.closest?.map((i) => <AskRow key={i.id} r={{ kind: 'video', title: i.title, img: i.img, article: i.kind === 'article', meta: `${people[i.owner].name} · ${i.kind === 'article' ? 'Document' : fmt(i.duration)} · ${i.date}`, act: () => { close(); go({ name: 'watch', id: i.id }) } }} sel={false} onHover={() => {}} />)}
        <AskRow r={{ kind: 'action', title: 'Record a video about this', act: () => { close(); set({ activeTab: 'host', popup: true }); toast({ text: 'Start recording from the extension' }) } }} sel={false} onHover={() => {}} />
      </>)}
      {!res && !video && (<>
        <Label>Videos</Label>
        {library().filter((i) => words(q).some((w) => i.title.toLowerCase().includes(w))).slice(0, 2).map((i) => <AskRow key={i.id} r={{ kind: 'video', title: i.title, img: i.img, article: i.kind === 'article', meta: `${people[i.owner].name} · ${i.date}`, act: () => { close(); go({ name: 'watch', id: i.id }) } }} sel={false} onHover={() => {}} />)}
      </>)}
    </div>
  )
}

/* ---------- Composer (Ask page) ---------- */
export function Composer({ placeholder, onSend, scope, autoFocus, initial = '' }: { placeholder: string; onSend: (q: string) => void; scope?: React.ReactNode; autoFocus?: boolean; initial?: string }) {
  const [v, setV] = useState(initial)
  useEffect(() => setV(initial), [initial])
  const send = () => { if (!v.trim()) return; onSend(v.trim()); setV('') }
  return (
    <div className="rounded-[16px] border border-line-strong bg-white pl-4 pr-3 pt-3 pb-2.5 flex flex-col gap-2.5 focus-within:border-rec-bright focus-within:shadow-[0_0_0_0.5px_var(--color-rec-bright)] transition-colors">
      <textarea value={v} autoFocus={autoFocus} rows={1} onChange={(e) => setV(e.target.value)} placeholder={placeholder}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
        className="w-full resize-none outline-none text-[14px] leading-5 placeholder:text-secondary bg-transparent field-sizing-content max-h-40" />
      <div className="flex items-center gap-2">
        {scope}
        <span className="flex-1" />
        <button onClick={send} disabled={!v.trim()} aria-label="Ask" className={cx('size-8 rounded-full flex items-center justify-center transition-colors', v.trim() ? 'bg-rec text-white hover:bg-rec-hover' : 'bg-muted text-disabled')}><Ic icon={ArrowUp} size={16} /></button>
      </div>
    </div>
  )
}

/* ---------- Rail Ask page (AP01–AP03) ---------- */
type Turn = { q: string; res: Answer | null }
export function AskPage() {
  const route = useStore((s) => s.route) as { name: 'ask'; q?: string; n?: number }
  const items = useStore((s) => s.items)
  const history = useStore((s) => s.askHistory)
  const folders = items.filter((i) => i.kind === 'folder' && !i.trashed && !i.folder)
  const [off, setOff] = useState<string[]>([])
  const [menu, setMenu] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const end = useRef<HTMLDivElement>(null)
  const toast = useToast()
  const on = folders.filter((f) => !off.includes(f.slug!))
  const scopeLabel = off.length === 0 ? 'All videos' : on.length === 1 ? on[0].title : `${on.length} folders`

  const ask = (q: string) => {
    if (!has('ask')) { openUpgrade('ask', () => ask(q)); return }
    remember(q)
    setTurns((t) => [...t, { q, res: null }])
    setTimeout(() => setTurns((t) => t.map((x, i) => (i === t.length - 1 && x.q === q && !x.res ? { q, res: scopeSteps(answerAll(q)) } : x))), 1200)
  }
  const scopeSteps = (a: Answer): Answer => (off.length ? { ...a, steps: [`Searched ${on.map((f) => f.title).join(', ')}`, ...a.steps.slice(1)] } : a)
  useEffect(() => { setTurns([]); if (route.q) ask(route.q) }, [route.q, route.n])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [turns])

  const scope = (
    <div className="relative">
      <button onClick={() => setMenu(!menu)} className={cx('h-[26px] pl-2 pr-1.5 rounded-full bg-muted hover:bg-muted-hover flex items-center gap-1.5 text-[12px] font-medium', menu && 'bg-muted-hover')}>
        <Ic icon={Folder} size={14} className="text-secondary" />{scopeLabel}<Ic icon={ChevronDown} size={14} className="text-secondary" />
      </button>
      <AnimatePresence>{menu && <SourcesMenu folders={folders} off={off} setOff={setOff} onClose={() => setMenu(false)} up={turns.length > 0} onPick={() => toast({ text: 'Pick single videos is coming next' })} />}</AnimatePresence>
    </div>
  )

  if (!turns.length) return (
    <div className="absolute inset-0 overflow-y-auto thin-scroll bg-white">
      <div className="max-w-[720px] mx-auto px-6 pt-[18vh] pb-16 flex flex-col gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <SearchAiIcon size={32} />
          <h1 className="text-[24px] font-semibold tracking-[-0.3px] mt-1">Ask Snaplore</h1>
          <p className="text-[14px] text-secondary">Answers from your team’s videos, with the moment it’s said.</p>
        </div>
        <Composer placeholder="Ask anything about your videos" onSend={ask} scope={scope} autoFocus />
        <div className="flex flex-wrap gap-2">{GLOBAL_SUGGEST.filter((_s, i) => i !== 1 && i !== 5).slice(0, 3).map((s) => <Suggestion key={s} label={s} onClick={() => ask(s)} />)}</div>
        {history.length > 0 && (
          <div className="pt-4">
            <Label>Recent questions</Label>
            {history.slice(0, 4).map((h) => <AskRow key={h} r={{ kind: 'question', title: h, act: () => ask(h) }} sel={false} onHover={() => {}} />)}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="absolute inset-0 flex flex-col bg-white">
      <div className="h-[52px] px-6 border-b border-divider flex items-center shrink-0">
        <span className="flex items-center gap-2 text-[14px] font-semibold"><SearchAiIcon size={18} />Ask Snaplore</span>
        <span className="flex-1" />
        <Btn size="sm" icon={RotateCw} onClick={() => go({ name: 'ask', n: Date.now() })}>New question</Btn>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll">
        <div className="max-w-[720px] mx-auto px-6 pt-8 pb-8 flex flex-col gap-10">
          {turns.map((t, i) => <TurnView key={i} t={t} last={i === turns.length - 1} onAsk={ask} />)}
          <div ref={end} />
        </div>
      </div>
      <div className="shrink-0 max-w-[720px] w-full mx-auto px-6 pb-6"><Composer placeholder="Ask a follow-up" onSend={ask} scope={scope} /></div>
    </div>
  )
}

function TurnView({ t, last, onAsk }: { t: Turn; last: boolean; onAsk: (q: string) => void }) {
  const toast = useToast()
  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-end"><div className="max-w-[80%] px-3.5 py-2.5 rounded-[14px] bg-muted text-[14px] font-medium leading-5">{t.q}</div></div>
      {!t.res ? <Thinking steps={answerAll(t.q).steps} /> : (<>
        <Steps steps={t.res.steps} />
        <p className="text-[15px] leading-[24px]"><Rich text={t.res.text} /></p>
        {t.res.sources.length > 0 && <div className="flex flex-wrap gap-1.5">{t.res.sources.map((s, i) => <SourceChip key={i} n={i + 1} s={s} onOpen={openAt} />)}</div>}
        {t.res.moments.length > 0 && <div className="flex flex-col gap-2.5">{t.res.moments.map((m, i) => <MomentCard key={i} m={m} onOpen={(m) => openAt(m.id, m.t)} />)}</div>}
        {t.res.none && t.res.closest && <div className="flex flex-col gap-2.5">{t.res.closest.map((i) => <MomentCard key={i.id} m={{ ...momentFor(i.id, 0), sub: `${people[i.owner].name} · ${i.date}` }} onOpen={(m) => openAt(m.id, 0)} />)}</div>}
        <LeftOut q={t.q} />
        <div className="flex items-center gap-1 -ml-1.5">
          <button onClick={() => { navigator.clipboard?.writeText(t.res!.text.replace(/[[\]{}]/g, '')).catch(() => {}); toast({ text: 'Answer copied' }) }} className="size-7 rounded-[6px] hover:bg-muted flex items-center justify-center text-secondary" title="Copy"><Ic icon={Copy} /></button>
          <button onClick={() => onAsk(t.q)} className="size-7 rounded-[6px] hover:bg-muted flex items-center justify-center text-secondary" title="Ask again"><Ic icon={RotateCw} /></button>
        </div>
        {last && t.res.followups.length > 0 && <div className="flex flex-wrap gap-2">{t.res.followups.map((f) => <Suggestion key={f} label={f} onClick={() => onAsk(f)} />)}</div>}
      </>)}
    </div>
  )
}

function SourcesMenu({ folders, off, setOff, onClose, up, onPick }: { folders: Item[]; off: string[]; setOff: (v: string[]) => void; onClose: () => void; up: boolean; onPick: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element).closest?.('button')?.parentElement?.contains(ref.current)) onClose() }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const t = setTimeout(() => { document.addEventListener('mousedown', down); document.addEventListener('keydown', k) })
    return () => { clearTimeout(t); document.removeEventListener('mousedown', down); document.removeEventListener('keydown', k) }
  }, [onClose])
  const total = library().length
  const all = off.length === 0 ? 'on' : off.length === folders.length ? 'off' : 'mixed'
  const toggle = (slug: string) => setOff(off.includes(slug) ? off.filter((x) => x !== slug) : [...off, slug])
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: up ? 4 : -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.16 }}
      style={{ transformOrigin: up ? 'bottom left' : 'top left' }}
      className={cx('absolute left-0 z-50 w-[320px] bg-white rounded-[12px] border border-line shadow-menu p-1.5', up ? 'bottom-9' : 'top-9')}>
      <Label>Ask reads from</Label>
      <button onClick={() => setOff(all === 'on' ? folders.map((f) => f.slug!) : [])} className="w-full h-9 px-2.5 rounded-[8px] hover:bg-muted flex items-center gap-2.5 text-[14px]">
        <Checkbox state={all} /><span className="flex-1 text-left">All videos</span><span className="text-[12px] text-secondary">{total}</span>
      </button>
      {folders.map((f) => (
        <button key={f.id} onClick={() => toggle(f.slug!)} className="w-full h-9 px-2.5 rounded-[8px] hover:bg-muted flex items-center gap-2.5 text-[14px]">
          <Checkbox state={off.includes(f.slug!) ? 'off' : 'on'} /><span data-tip={f.title} className="flex-1 text-left truncate">{f.title}</span><span className="text-[12px] text-secondary">{folderCount(f)}</span>
        </button>
      ))}
      <div className="h-px bg-line my-1 mx-1" />
      <button onClick={() => { onPick(); onClose() }} className="w-full h-9 px-2.5 rounded-[8px] hover:bg-muted flex items-center gap-2.5 text-[14px]"><Ic icon={Video} className="text-secondary" />Pick single videos…</button>
    </motion.div>
  )
}

/* ---------- Answer pins on the player scrubber (Q09, DS Answer pin Main/Other) ---------- */
export function AnswerPins({ pins, duration, onSeek }: { pins: { t: number; label: string }[]; duration: number; onSeek: (t: number) => void }) {
  return (<>
    {pins.map((p, i) => (
      <div key={p.t} className="absolute bottom-[calc(100%+2px)] -translate-x-1/2 z-10 flex flex-col items-center" style={{ left: `${(p.t / duration) * 100}%` }}>
        {i === 0 && (
          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mb-1.5 px-2.5 py-1.5 rounded-[8px] bg-[#191818e6] text-white flex items-center gap-2 whitespace-nowrap shadow-tip pointer-events-none">
            <span className="font-mono text-[12px]">{fmt(p.t)}</span><span data-tip={p.label} className="text-[12px] font-medium max-w-[320px] truncate">{p.label}</span>
          </motion.div>
        )}
        <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.3, bounce: 0.2, delay: i * 0.06 }}
          onClick={(e) => { e.stopPropagation(); onSeek(p.t) }} title={`${fmt(p.t)} · ${p.label}`}
          className={cx('rounded-full bg-rec-bright ring-2 ring-white shadow-tip', i === 0 ? 'size-3.5' : 'size-2.5')} />
      </div>
    ))}
  </>)
}

/* Archive (doc S7, Figma AR19): Ask never answers from archived items; it says which matching ones it left out */
function LeftOut({ q }: { q: string }) {
  const words = tokens(q).filter((w) => w.length >= 4)
  const hits = get().items.filter((i) => i.archived && !i.archived.with && !i.trashed && i.kind !== 'folder' && words.some((w) => tokens(i.title).some((x) => x.startsWith(w.slice(0, 5)))))
  if (!hits.length) return null
  return (
    <div className="flex items-center gap-1.5 text-[13px] text-secondary flex-wrap">
      <Ic icon={Archive} size={14} />Left out {hits.length} archived {hits.length === 1 ? 'item' : 'items'}:
      {hits.slice(0, 2).map((h, i) => <span key={h.id}>{i > 0 && ', '}<button onClick={() => go({ name: 'watch', id: h.id })} className="text-ink font-medium hover:underline">{h.title}</button></span>)}
    </div>
  )
}
