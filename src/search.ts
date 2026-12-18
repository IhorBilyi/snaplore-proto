/* Search engine for the ⌘K palette (Figma "AI search · S01 grouped palette", 1391:60845, Ihor Dec 11).
   Runs in the browser over the prototype's real data: videos, guides, documents, chapters, what was said (transcripts),
   document sections, spaces, space folders and people. No backend: ranking, intent and answers are computed here. */
import { people, type Item, type Person } from './data'
import { get, mySpaces } from './store'
import { foldersOf, type Space } from './spacesData'
import { spaceOf } from './spaceContent'
import { cannedAnswer, type Answer, momentFor } from './ask'
import { fmt } from './ui'

export type Kind = 'video' | 'guide' | 'document' | 'chapter' | 'said' | 'section' | 'space' | 'folder' | 'person'
export type Hit = {
  kind: Kind; key: string; title: string; meta?: string; t?: number; img?: string; score: number
  id?: string; person?: Person; space?: Space; folder?: { id: string; space: string }; section?: number
}
export type Intent = 'empty' | 'question' | 'person' | 'action' | 'phrase' | 'lookup'
export type Group = { label: string; hits: Hit[] }

/* ---------- Text ---------- */
const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'for', 'to', 'of', 'in', 'on', 'at', 'by', 'is', 'are', 'be', 'it', 'its', 'my', 'our', 'your', 'we', 'i', 'you', 'me', 'with', 'this', 'that', 'from', 'about', 'into', 'how', 'what', 'who', 'when', 'where', 'why', 'which', 'can', 'could', 'do', 'does', 'did', 'should', 'would', 'will', 'there', 'have', 'has', 'get', 'show', 'tell', 'find', 'video', 'videos', 'please', 'up', 'go', 'goes', 'out', 'say', 'says', 'said', 'talk', 'talked', 'explain', 'explained', 'mention', 'mentioned', 'we', 'us'])
const QUESTION = /^(who|what|when|where|why|how|which|can|could|do|does|did|is|are|should|will|would|explain|show me|tell me)\b/
const ACTION = /^(record|new |create|upload|invite|settings|open settings|go to settings|make a)/

export const tokens = (s: string) => (s.toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) ?? [])
export const stem = (w: string) => {
  if (w.length <= 3) return w
  for (const suf of ['ings', 'ing', 'ers', 'ies', 'ed', 'es', 'er', 'ly', 's']) if (w.endsWith(suf) && w.length - suf.length >= 3) return suf === 'ies' ? w.slice(0, -3) + 'y' : w.slice(0, -suf.length)
  return w
}
/* Words people use for the same thing. A synonym counts, but less than the word itself. */
const SYN: string[][] = [
  ['email', 'mail', 'address', 'inbox'], ['invite', 'add', 'teammate', 'member', 'colleague', 'join'], ['hire', 'onboard', 'onboarding', 'welcome', 'newcomer'],
  ['export', 'download', 'csv', 'report'], ['sso', 'okta', 'saml', 'login', 'signin'], ['billing', 'invoice', 'payment', 'payout', 'stripe', 'plan'],
  ['password', 'reset', 'credential'], ['expense', 'receipt', 'ramp', 'spend'], ['close', 'month', 'books', 'period'], ['delete', 'remove', 'archive', 'trash'],
  ['slack', 'integration', 'connect'], ['role', 'permission', 'access', 'admin'], ['customer', 'client', 'user'],
].map((g) => g.map(stem))
const synOf = (w: string) => { const out = new Set<string>(); for (const g of SYN) if (g.includes(w)) g.forEach((x) => x !== w && out.add(x)); return out }

function near(a: string, b: string) {
  // Damerau-Levenshtein ≤ 1 (≤ 2 for long words): catches typos like "biling" or "okat"
  const max = a.length >= 8 ? 2 : 1
  if (Math.abs(a.length - b.length) > max) return false
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c)
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[a.length][b.length] <= max
}

type Q = { raw: string; low: string; words: { w: string; r: string; syn: Set<string>; last: boolean }[] }
export function parse(raw: string): Q {
  const all = tokens(raw)
  const trailing = /[a-z0-9]$/i.test(raw) // the last word may still be being typed
  const kept = all.map((w, i) => ({ w, i })).filter(({ w }) => !STOP.has(w) || all.length === 1)
  return { raw, low: raw.trim().toLowerCase(), words: kept.map(({ w, i }) => ({ w: stem(w), r: w, syn: synOf(stem(w)), last: trailing && i === all.length - 1 })) }
}

/* How well a piece of text covers the query: 0..1 per word, averaged. Exact word 1, prefix of the word being typed .9,
   typo .7, synonym .55. */
function cover(q: Q, text: string) {
  if (!q.words.length || !text) return 0
  const raw = tokens(text), ws = raw.map(stem)
  let sum = 0
  for (const { w, r, syn, last } of q.words) {
    let best = 0
    for (let k = 0; k < ws.length; k++) {
      const x = ws[k]
      if (x === w) { best = 1; break }
      if ((last || w.length >= 4) && w.length >= 2 && x.startsWith(w)) best = Math.max(best, 0.9)
      else if ((w.length >= 4 && near(w, x)) || (r.length >= 5 && near(r, raw[k]))) best = Math.max(best, 0.7)
      else if (syn.has(x)) best = Math.max(best, 0.55)
    }
    sum += best
  }
  return sum / q.words.length
}
function fieldScore(q: Q, text: string | undefined, weight: number) {
  if (!text) return 0
  const c = cover(q, text)
  if (c < (q.words.length === 2 ? 0.34 : 0.5)) return 0
  const phrase = q.low.length >= 3 && text.toLowerCase().includes(q.low) ? 0.6 : 0
  return weight * (c * c + phrase)
}

/* ---------- Data ---------- */
/* Archived items (doc S7) are left out; the palette lists the ones that match under its own "Archived" group */
const library = () => get().items.filter((i) => i.kind !== 'folder' && !i.trashed && !i.archived && i.folder !== '_states')
const kindOf = (i: Item): Kind => (i.kind === 'article' ? 'document' : i.entity === 'guide' ? 'guide' : 'video')
const spaceName = (i: Item) => { const id = spaceOf(i); return id === 'me' ? 'Personal' : get().spaces.find((s) => s.id === id)?.name ?? '' }
export const itemMeta = (i: Item) => {
  const who = people[i.owner]?.name ?? ''
  if (i.kind === 'article') return [who, `${i.readTime ?? 3} min read`, spaceName(i)].filter(Boolean).join(' · ')
  if (i.entity === 'guide') return [who, `Guide · ${i.chapters.length} chapters`, spaceName(i)].filter(Boolean).join(' · ')
  return [who, fmt(i.duration), i.date].filter(Boolean).join(' · ')
}
const chapterAt = (it: Item, t: number) => { let k = -1; it.chapters.forEach((c, i) => { if (c.start <= t) k = i }); return k }

/* ---------- Search ---------- */
export type Result = { q: Q; intent: Intent; groups: Group[]; total: number; best?: Hit; owners: Person[]; named: Person[] }

export function search(raw: string, scope?: Item): Result {
  const q = parse(raw)
  const low = q.low
  /* A teammate's name inside a longer query ("what did Tom say about…") narrows to their work instead of being a word to match */
  const named = new Set<string>()
  if (q.words.length > 1) for (const p of Object.values(people)) {
    const fn = stem(p.name.split(' ')[0].toLowerCase())
    if (q.words.some((w) => w.w === fn)) { named.add(p.id); q.words = q.words.filter((w) => w.w !== fn) }
  }
  const tilt = (owner: string) => (named.size ? (named.has(owner) ? 1.25 : 0.6) : 1)
  if (!low) return { q, intent: 'empty', groups: [], total: 0, owners: [], named: [] }
  const items = library()
  const content: Hit[] = [], moments: Hit[] = []
  const seenSaid = new Set<string>()
  for (const it of items) {
    const k = kindOf(it)
    let inside = 0
    it.chapters.forEach((c, n) => {
      const s = Math.max(fieldScore(q, c.title, 2.2), fieldScore(q, c.desc, 1.3))
      if (s) inside = Math.max(inside, s)
      if (s && !seenSaid.has('c' + c.title + c.start)) { seenSaid.add('c' + c.title + c.start); moments.push({ kind: 'chapter', key: `${it.id}:c${n}`, id: it.id, title: `${n + 1}. ${c.title}`, meta: it.title, t: c.start, img: c.img, score: s }) }
    })
    for (const l of it.transcript ?? []) {
      const s = fieldScore(q, l.text, 1.6)
      if (!s) continue
      inside = Math.max(inside, s)
      const sig = l.text + l.t
      if (seenSaid.has(sig)) continue // a guide repeats its video's transcript
      seenSaid.add(sig)
      const n = chapterAt(it, l.t)
      moments.push({ kind: 'said', key: `${it.id}:s${l.t}`, id: it.id, title: `“${l.text.replace(/\.$/, '')}”`, meta: `${it.title}${n >= 0 ? ` · Chapter ${n + 1}` : ''}`, t: l.t, score: s })
    }
    ;(it.sections ?? []).forEach((sec, n) => {
      const s = Math.max(fieldScore(q, sec.h, 2), fieldScore(q, sec.p, 1.2))
      if (s) { inside = Math.max(inside, s); moments.push({ kind: 'section', key: `${it.id}:p${n}`, id: it.id, title: sec.h, meta: `${it.title} · Section ${n + 1}`, section: n, score: s }) }
    })
    const own = Math.max(fieldScore(q, it.title, 3), fieldScore(q, it.intro, 1.2), fieldScore(q, it.before, 1), fieldScore(q, people[it.owner]?.name, 1.4), fieldScore(q, spaceName(it), 0.8))
    const score = Math.max(own, inside * 0.55) + (own ? Math.min(0.2, Math.log10(1 + it.views) / 20) : 0)
    if (score) content.push({ kind: k, key: it.id, id: it.id, title: it.title, meta: itemMeta(it), img: it.img, score })
  }
  if (named.size) for (const h of [...content, ...moments]) h.score *= tilt(items.find((i) => i.id === h.id)!.owner)
  // Spaces you can open (joined first), and the folders in your spaces
  const st = get()
  const spaces: Hit[] = []
  for (const sp of st.spaces) {
    if (sp.access === 'private' || sp.archived) continue
    const s = Math.max(fieldScore(q, sp.name, 2.6), fieldScore(q, sp.desc, 1))
    if (s) spaces.push({ kind: 'space', key: sp.id, space: sp, title: sp.name, meta: `Space · ${sp.access === 'joined' ? 'joined' : 'open to join'} · ${sp.count} videos`, score: s + (sp.access === 'joined' ? 0.4 : 0) })
  }
  const folders: Hit[] = []
  for (const sp of mySpaces(st)) {
    let n = 0
    for (const f of foldersOf(sp.id)) {
      const s = fieldScore(q, f.name, 2)
      if (s && n < 1) { folders.push({ kind: 'folder', key: f.id, folder: { id: f.id, space: sp.id }, title: f.name, meta: `Folder in ${sp.name} · ${f.count} videos`, score: s - 0.2 }); n++ }
    }
  }
  const peopleHits: Hit[] = Object.values(people).map((p) => {
    const s = Math.max(fieldScore(q, p.name, 3), fieldScore(q, p.email.split('@')[0], 1.5))
    const n = items.filter((i) => i.owner === p.id).length
    return { kind: 'person' as const, key: p.id, person: p, title: p.name, meta: n ? `${n} ${n > 1 ? 'videos and documents' : 'video'} · ${p.email}` : p.email, score: s }
  }).filter((h) => h.score)

  // Who knows about this: owners of the best content
  const tally: Record<string, number> = {}
  for (const h of [...content, ...moments].sort((a, b) => b.score - a.score).slice(0, 8)) { const it = items.find((i) => i.id === h.id); if (it) tally[it.owner] = (tally[it.owner] ?? 0) + h.score }
  const owners = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([id]) => people[id]).filter(Boolean)

  const by = (a: Hit, b: Hit) => b.score - a.score
  content.sort(by); moments.sort(by); spaces.sort(by); folders.sort(by); peopleHits.sort(by)
  // A moment inside the same video as a stronger moment adds little: keep at most 2 per video
  const perVideo: Record<string, number> = {}
  const mom = moments.filter((m) => (perVideo[m.id!] = (perVideo[m.id!] ?? 0) + 1) <= 2)

  const intent: Intent = QUESTION.test(low) || low.endsWith('?') ? 'question'
    : ACTION.test(low) ? 'action'
    : peopleHits[0] && peopleHits[0].score >= 2.5 && (!content[0] || peopleHits[0].score >= content[0].score) ? 'person'
    : q.words.length >= 3 && mom[0] && (!content[0] || mom[0].score >= content[0].score * 0.8) ? 'phrase' : 'lookup'

  const groups: Group[] = []
  const add = (label: string, hits: Hit[], n: number) => { if (hits.length) groups.push({ label, hits: hits.slice(0, n) }) }
  const docs = content.filter((h) => h.kind === 'document')
  const vids = content.filter((h) => h.kind !== 'document')
  const sp = [...spaces.slice(0, 2), ...folders.slice(0, 1)].sort(by)

  if (scope) {
    const inScope = mom.filter((m) => m.id === scope.id)
    add('In this video', inScope, 3)
  }
  if (intent === 'person') {
    const p = peopleHits[0]
    add('People', peopleHits, 2)
    add(`By ${p.person!.name.split(' ')[0]}`, items.filter((i) => i.owner === p.key).map((i) => ({ kind: kindOf(i), key: i.id, id: i.id, title: i.title, meta: itemMeta(i), img: i.img, score: 1 })), 4)
    add('Spaces', sp, 2)
  } else if (intent === 'phrase' || intent === 'question') {
    add('Moments', mom, 3)
    add('Videos and guides', vids, 3)
    add('Documents', docs, 2)
    add('Spaces and people', [...sp, ...peopleHits].sort(by), 2)
  } else {
    const top = [...content, ...spaces, ...folders, ...peopleHits].sort(by)[0]
    const strong = top && top.score >= 2.4
    if (strong) add('Top hit', [top], 1)
    const not = (h: Hit) => !strong || h.key !== top.key
    add('Moments', mom, 3)
    add('Videos and guides', vids.filter(not), 3)
    add('Documents', docs.filter(not), 2)
    add('Spaces and people', [...sp, ...peopleHits].filter(not).sort(by), 3)
  }
  const total = content.length + mom.length + spaces.length + folders.length + peopleHits.length
  return { q, intent, groups, total, best: content[0] ?? mom[0], owners, named: [...named].map((id) => people[id]) }
}

/* ---------- Answers ---------- */
/* Written answers for the demo questions; otherwise an extractive answer built from the strongest moments and document
   sections. If nothing covers the question, say so (none) and point at who could know. */
export function answer(raw: string): Answer & { owner?: Person } {
  const r = search(raw)
  const owner = r.named[0] ?? r.owners[0]
  const canned = cannedAnswer(raw)
  if (canned) return { ...canned, owner }
  const items = library()
  const n = items.filter((i) => i.kind === 'recording').length
  const steps = [`Searched ${n} videos and ${items.filter((i) => i.kind === 'article').length} documents`]
  const moms = r.groups.flatMap((g) => g.hits).filter((h) => (h.kind === 'said' || h.kind === 'chapter' || h.kind === 'section') && h.score >= 0.8)
  const uniq = moms.filter((h, i) => moms.findIndex((x) => x.key === h.key) === i).sort((a, b) => b.score - a.score).slice(0, 3)
  if (!uniq.length) {
    const closest = r.groups.flatMap((g) => g.hits).filter((h) => h.id).map((h) => items.find((i) => i.id === h.id)!).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 2)
    return { none: true, text: `None of your videos or documents answer [${raw.trim().replace(/\?$/, '')}].${closest.length ? ' These are the closest.' : ''}`, sources: [], moments: [], followups: [], steps, closest, owner }
  }
  const lineOf = (h: Hit) => {
    const it = items.find((i) => i.id === h.id)!
    if (h.kind === 'said') return `${people[it.owner].name.split(' ')[0]} says ${h.title} {${fmt(h.t!)}}`
    if (h.kind === 'section') return `[${it.title}]: ${it.sections![h.section!].p}`
    const k = it.chapters.findIndex((c) => c.start === h.t), c = it.chapters[k]
    return `${people[it.owner].name.split(' ')[0]} covers this in [${it.title}], chapter ${k + 1} “${c?.title}” {${fmt(h.t!)}}.${c?.desc ? ` ${c.desc}` : ''}`
  }
  const text = uniq.slice(0, 2).map(lineOf).join(' ')
  const vids = new Set(uniq.map((h) => h.id))
  return {
    text,
    sources: uniq.filter((h) => h.t != null).map((h) => ({ id: h.id!, title: items.find((i) => i.id === h.id)!.title, t: h.t! })),
    moments: uniq.filter((h) => h.t != null).slice(0, 2).map((h) => momentFor(h.id!, h.t!)),
    followups: [], steps: [...steps, `Read ${uniq.length} moment${uniq.length > 1 ? 's' : ''} in ${vids.size} ${vids.size > 1 ? 'items' : 'item'}`], owner,
  }
}
