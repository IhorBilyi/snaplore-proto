/* Documents (Ihor Dec 15: "take how document creating works in proto B and implement it here").
   Version B calls them notes. The flow, from B's src/features/note:
   - Create → Document makes an untitled document in the space you're in (Private by default) and opens it with the title
     ready to type over. Enter in the title moves on to the first line.
   - The page is one column of blocks typed in place; "/" at the start of an empty line opens the block menu.
   - Write a document with AI (video page ···) drafts a document from a video with a preset, saves it next to the video,
     linked to it, and opens it. The AI writer block inside a document does the same in place.
   It saves as you type. No toasts after creating (Ihor Dec 10). */
import { people, transcriptFor, type DocBlock, type Item } from './data'
import { get, set, updateItem } from './store'
import { spaceOf } from './spaceContent'
import { MAX_DEPTH, childrenIn, depthIn, descendantIds, heightIn, isDoc } from './tree'

export const UNTITLED = 'Untitled document'

/* The presets of B's "Write a note with AI" dialog, in its order */
export const PRESETS = ['Meeting notes', 'User manual', 'Policy', 'Status report', 'Technical documentation', 'Requirements', 'Custom prompt'] as const
export type Preset = (typeof PRESETS)[number]
export const WRITING_MS = 1500

/* The blocks of a document: its own body, else built from the older sections model */
export function docBody(it: Item): DocBlock[] {
  if (it.body) return it.body
  const out: DocBlock[] = []
  if (it.intro) out.push({ kind: 'p', text: it.intro })
  ;(it.sections ?? []).forEach((s) => {
    out.push({ kind: 'h', text: s.h }, { kind: 'p', text: s.p })
    if (s.img) out.push({ kind: 'img', src: s.img })
  })
  return out
}

/* Body → the fields the rest of the prototype reads (search, Ask, Library thumbnail, read time) */
function derived(body: DocBlock[]): Pick<Item, 'sections' | 'intro' | 'readTime'> {
  const sections: NonNullable<Item['sections']> = []
  const intro: string[] = []
  let words = 0
  for (const b of body) {
    if ('text' in b) words += b.text.split(/\s+/).filter(Boolean).length
    const cur = sections[sections.length - 1]
    if (b.kind === 'h') sections.push({ h: b.text, p: '' })
    else if ('text' in b && b.kind !== 'code' && b.kind !== 'copy' && b.text.trim()) {
      if (cur) cur.p = cur.p ? `${cur.p} ${b.text}` : b.text
      else intro.push(b.text)
    } else if (b.kind === 'img' && cur && !cur.img) cur.img = b.src
  }
  return { sections, intro: intro.join(' ') || undefined, readTime: Math.max(1, Math.round(words / 200)) }
}

export function saveDocBody(id: string, body: DocBlock[]) {
  const it = get().items.find((i) => i.id === id)
  updateItem(id, { body, ...derived(body), date: 'Just now', ...(it ? keepPub(it) : {}) })
}
/* Renaming a shared document is an unpublished change too */
export function renameDoc(id: string, title: string) {
  const it = get().items.find((i) => i.id === id)
  updateItem(id, { title, date: 'Just now', ...(it ? keepPub(it) : {}) })
}

/* The document page focuses (and selects) the title once when it opens a document made a moment ago */
let titleFor: string | null = null
/* Peek, then the title clears it once it really has the focus: a page leaving (exit animation) may render the new id too */
export const wantsTitleFocus = (id: string) => titleFor === id
export const titleFocused = (id: string) => { if (titleFor === id) titleFor = null }

function addDoc(p: Partial<Item> & { space: string }): string {
  const id = `d-new-${Date.now()}`
  const body = p.body ?? []
  const item: Item = {
    id, kind: 'article', title: UNTITLED, owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0,
    date: 'Just now', group: 'This week', slug: `doc-${id.slice(-5)}`, fresh: true, shared: false, ...p, body, ...derived(body),
  }
  set((s) => ({ items: [item, ...s.items.map((i) => (i.fresh ? { ...i, fresh: false } : i))], route: { name: 'watch', id }, moveFor: null }))
  return id
}

/* Create → Document: an untitled, empty document in that space (and folder, when started from an empty folder), opened with its title ready to type over */
export function createDocument(space: string, at: { folder?: string; sfolder?: string } = {}): string {
  const id = addDoc({ space, ...(at.folder ? { folder: at.folder } : {}), ...(at.sfolder ? { sfolder: at.sfolder } : {}) })
  titleFor = id
  return id
}

/* ---------- AI writer (prepared content, like B's sim/noteWriter) ---------- */
const INTROS: Record<Exclude<Preset, 'Custom prompt'>, (t: string) => string> = {
  'Meeting notes': (t) => `Meeting notes from “${t}”, chapter by chapter.`,
  'User manual': (t) => `A user manual written from “${t}”, step by step.`,
  Policy: (t) => `A policy written from “${t}”, part by part.`,
  'Status report': (t) => `A status report written from “${t}”.`,
  'Technical documentation': (t) => `Technical documentation written from “${t}”.`,
  Requirements: (t) => `Requirements written from “${t}”.`,
}

export const docTitle = (video: Item, preset: Preset) => (preset === 'Custom prompt' ? video.title : `${video.title}: ${preset.toLowerCase()}`)

/* A line on what it is, the video embedded, then each chapter as a heading with one line under it.
   A video without chapters gets its transcript, a few lines at a time. */
export function writeFromVideo(video: Item, preset: Preset, prompt = ''): DocBlock[] {
  const intro = preset === 'Custom prompt' ? `Written from your prompt: “${prompt.trim()}”.` : INTROS[preset](video.title)
  const tr = transcriptFor(video)
  const lineIn = (from: number, to: number) => tr.filter((l) => l.t >= from && l.t < to).map((l) => l.text).slice(0, 2).join(' ')
  const ch = [...video.chapters].sort((a, b) => a.start - b.start)
  const parts: DocBlock[] = ch.length
    ? ch.flatMap((c, i): DocBlock[] => {
      const line = c.desc?.trim() || lineIn(c.start, ch[i + 1]?.start ?? Infinity)
      return line ? [{ kind: 'h', text: c.title }, { kind: 'p', text: line }] : [{ kind: 'h', text: c.title }]
    })
    : tr.length
      ? [{ kind: 'h', text: 'What it covers' }, ...tr.slice(0, 6).map((l): DocBlock => ({ kind: 'li', text: l.text }))]
      : [{ kind: 'p', text: video.intro ?? `${people[video.owner]?.name ?? 'Someone'} walks through it on screen.` }]
  return [{ kind: 'p', text: intro }, { kind: 'embed', itemId: video.id }, ...parts]
}

/* Write a document with AI (video page ···): saved next to the video, linked to it, and opened */
export function writeDocFromVideo(videoId: string, preset: Preset, prompt: string): string | undefined {
  const video = get().items.find((i) => i.id === videoId)
  if (!video || video.trashed) return undefined
  return addDoc({ space: spaceOf(video), folder: video.folder, sfolder: video.sfolder, from: video.id, title: docTitle(video, preset), body: writeFromVideo(video, preset, prompt) })
}

/* Videos and guides a document can embed or write from, newest first */
export const embeddable = (items: Item[]) => items.filter((i) => i.kind === 'recording' && !i.trashed && !i.archived && i.folder !== '_states')

/* ---------- Publish changes (Ihor Dec 16, Figma 1527:3630) + approvals (Version B spec 15.3) ----------
   Before a document is shared there is nothing to publish: you just Share. Creating its link (opening Share, or the copy half
   of the Share button) shares it and freezes what the link shows (pub). Later edits save to your own copy; a coral dot +
   Publish appear in the header, and Publish pushes your copy to the link. Discard goes back to what's published.
   In a space with approvals on, Publish becomes Send for approval and an admin's Approve publishes. */
export const docState = (it: Item) => it.state ?? 'published'
export const needsApproval = (it: Item) => (get().plan === 'team' || get().plan === 'enterprise') && !!get().spaces.find((s) => s.id === spaceOf(it) && s.id !== 'me')?.approvals
/* You approve what waits in a space you own or run */
export const canApprove = (it: Item) => { const sp = get().spaces.find((s) => s.id === spaceOf(it)); return !!sp && sp.id !== 'me' && (sp.role === 'owner' || sp.role === 'admin') }
export const isShared = (it: Item) => it.shared !== false
/* What the link shows: the published copy, or the document itself when nothing waits */
export const pubTitle = (it: Item) => it.pub?.title ?? it.title
export const pubBody = (it: Item) => it.pub?.body ?? docBody(it)
export const pubAt = (it: Item) => it.pub?.at ?? it.date
/* "Just now"/"Today" read lower-case mid-sentence; "Dec 14" keeps its capital */
export const when = (at: string) => (/^[A-Z][a-z]{2} \d/.test(at) ? at : at.toLowerCase())
const norm = (b: DocBlock[]) => { const out = [...b]; while (out.length && out[out.length - 1].kind === 'p' && !(out[out.length - 1] as { text: string }).text.trim()) out.pop(); return out }
/* Others only ever see a document once it's shared (and, if it's waiting for its first approval, approved) */
export const isOut = (it: Item) => isShared(it) && (!!it.pub || docState(it) !== 'waiting')
export const hasChanges = (it: Item) => isShared(it) && !!it.pub && (it.pub.title !== it.title || JSON.stringify(norm(it.pub.body)) !== JSON.stringify(norm(docBody(it))))
/* First edit after sharing: freeze what the link shows before the edit lands */
function keepPub(it: Item): Partial<Item> {
  return isShared(it) && !it.pub ? { pub: { title: it.title, body: docBody(it), at: it.date } } : {}
}
const snapshot = (it: Item, at = 'Just now'): Item['pub'] => ({ title: it.title, body: docBody(it), at })
/* Creating the link shares it: from now on the link shows this version */
export function markShared(id: string) {
  const it = get().items.find((i) => i.id === id)
  if (!it || it.kind !== 'article' || isShared(it)) return
  updateItem(id, { shared: true, pub: snapshot(it, 'Just now') })
}
/* S3 (Ihor Dec 18, old app parity): Publish has three options: publish and notify (default), publish without notifying, save as draft */
export function publish(id: string, notify = true) {
  const it = get().items.find((i) => i.id === id)
  if (!it) return
  updateItem(id, { pub: { ...snapshot(it)!, quiet: !notify }, state: undefined, shared: true, draftAt: undefined })
}
/* Save as draft: nothing goes out; the edits stay yours and the link keeps showing what's published */
export const saveDraft = (id: string) => updateItem(id, { draftAt: 'Just now' })
/* Who gets told when you publish and notify: everyone else in the document's space */
export const followers = (it: Item) => Math.max(0, (get().spaces.find((s) => s.id === spaceOf(it))?.members ?? 1) - 1)
export function discardChanges(id: string) {
  const it = get().items.find((i) => i.id === id)
  if (!it?.pub) return
  updateItem(id, { title: it.pub.title, body: it.pub.body, ...derived(it.pub.body), date: it.pub.at, state: undefined, draftAt: undefined })
}
export const sendForApproval = (id: string) => updateItem(id, { state: 'waiting' })
export const approve = (id: string) => publish(id)
export const requestChanges = (id: string) => updateItem(id, { state: undefined })
/* Which blocks changed since the last publish (owner only, coral bar in the margin): by position, text or kind */
export function changedBlocks(it: Item): Set<number> {
  const out = new Set<number>()
  if (!hasChanges(it)) return out
  const was = it.pub!.body.map((b) => JSON.stringify(b))
  const left = new Map<string, number>(); was.forEach((k) => left.set(k, (left.get(k) ?? 0) + 1))
  docBody(it).forEach((b, i) => { const k = JSON.stringify(b); const n = left.get(k) ?? 0; if (n > 0) left.set(k, n - 1); else out.add(i) })
  return out
}

/* ---------- Linked (Version B LinkedList): guides made from an item and documents linked to it ---------- */
export const linkedTo = (items: Item[], id: string) => items.filter((i) => !i.trashed && i.from === id && i.id !== id && (i.kind === 'article' || i.entity === 'guide'))
/* Add document under a guide: a new untitled document linked to it, next to it */
export function createLinkedDocument(toId: string): string | undefined {
  const it = get().items.find((i) => i.id === toId)
  if (!it) return undefined
  const id = addDoc({ space: spaceOf(it), folder: it.folder, sfolder: it.sfolder, from: it.id })
  titleFor = id
  return id
}

/* Review panel: a shared document with edits waiting (two blocks changed, one section added) */
export function demoUnpublished(id: string) {
  const it = get().items.find((i) => i.id === id)
  if (!it) return
  const was = docBody(it)
  const body = was.map((b, i) => (i === 2 && (b.kind === 'p' || b.kind === 'li') ? { ...b, text: `${b.text} Admins can also invite people in bulk from a CSV.` } : b))
  body.splice(Math.min(4, body.length), 0, { kind: 'h', text: 'Before you invite' }, { kind: 'p', text: 'Check your plan has free seats. Each person you invite takes one, and the invite stays open for 7 days.' })
  updateItem(id, { shared: true, pub: { title: it.title, body: was, at: it.date }, body, ...derived(body), date: 'Just now', state: undefined })
}

/* ---------- Drafts (Ihor Dec 18, doc S4 "Drafts page") ----------
   A draft is a document that isn't out as it stands: never shared yet, shared with edits waiting to publish, or sent for
   approval. You see your own drafts, plus others' that wait for you to approve. */
export type DraftStatus = 'new' | 'changes' | 'waiting'
export function draftStatus(it: Item): DraftStatus | null {
  if (it.kind !== 'article' || it.trashed || it.archived || it.folder === '_states') return null
  if (docState(it) === 'waiting' && needsApproval(it)) return 'waiting'
  if (!isShared(it)) return 'new'
  if (hasChanges(it)) return 'changes'
  return null
}
export const draftsFor = (items: Item[]) => items.filter((it) => {
  const st = draftStatus(it)
  return !!st && (it.owner === 'marta' || (st === 'waiting' && canApprove(it)))
})

/* ---------- Nested documents (doc S6, Ihor Dec 18: keep sub-documents as documents, not chapters) ----------
   From the old app's sidebar menu: Create sub-article (2 levels), Create group (rename, ungroup), Reorder, Merge, Copy link.
   Here: ··· on a document row in the sidebar tree and on the document page. Each sub-document keeps its own link, sharing,
   publish state and history. Sibling order is the order of the items list, so the sidebar and the space page always agree. */
const itemsNow = () => get().items
const findDoc = (id: string) => itemsNow().find((i) => i.id === id)
const snap = () => { const s = get(); return { items: s.items, docGroups: s.docGroups } }
const undoTo = (b: ReturnType<typeof snap>) => () => set({ items: b.items, docGroups: b.docGroups })

export const canAddSub = (it: Item) => isDoc(it) && depthIn(itemsNow(), it) < MAX_DEPTH

/* A new, empty sub-document, last under its parent, opened with its title ready to type over */
export function createSubDocument(parentId: string): string | undefined {
  const p = findDoc(parentId)
  if (!p || !canAddSub(p)) return undefined
  const id = addDoc({ space: spaceOf(p), sfolder: p.sfolder, folder: p.folder, parent: p.id })
  set((s) => { const it = s.items.find((i) => i.id === id)!; return { items: [...s.items.filter((i) => i.id !== id), it] } })
  titleFor = id
  return id
}

/* Drag in the sidebar tree: before or after another row (same level as it), or onto a document (inside it, last) */
export type Place = 'before' | 'after' | 'inside'
export function canPlace(id: string, targetId: string, where: Place): boolean {
  const items = itemsNow(), it = findDoc(id), t = findDoc(targetId)
  if (!it || !t || id === targetId || descendantIds(items, id).includes(targetId)) return false
  if (where === 'inside') return isDoc(t) && isDoc(it) && depthIn(items, t) + 1 + heightIn(items, id) <= MAX_DEPTH
  if (t.parent && !isDoc(it)) return false
  return depthIn(items, t) + heightIn(items, id) <= MAX_DEPTH
}
export function placeDoc(id: string, targetId: string, where: Place): (() => void) | undefined {
  if (!canPlace(id, targetId, where)) return undefined
  const before = snap(), t = findDoc(targetId)!
  const fam = [id, ...descendantIds(itemsNow(), id)]
  const loc = { space: spaceOf(t), sfolder: t.sfolder, folder: t.folder }
  const rel = where === 'inside' ? { parent: t.id, dgroup: undefined } : { parent: t.parent, dgroup: t.dgroup }
  set((s) => {
    const moved = s.items.map((i) => (i.id === id ? { ...i, ...loc, ...rel } : fam.includes(i.id) ? { ...i, ...loc } : i))
    const me = moved.find((i) => i.id === id)!
    const rest = moved.filter((i) => i.id !== id)
    const ti = rest.findIndex((i) => i.id === targetId)
    rest.splice(where === 'inside' ? rest.length : where === 'before' ? ti : ti + 1, 0, me)
    return { items: rest }
  })
  return undoTo(before)
}
/* Move up / Move down among its siblings (keyboard-free version of dragging) */
export function siblingsOf(it: Item, list?: Item[]): Item[] {
  const items = itemsNow()
  if (it.parent) return childrenIn(items, it.parent)
  return (list ?? []).filter((x) => x.dgroup === it.dgroup)
}
export function nudgeDoc(id: string, dir: -1 | 1, list?: Item[]) {
  const it = findDoc(id)
  if (!it) return
  const sib = siblingsOf(it, list), i = sib.findIndex((x) => x.id === id), t = sib[i + dir]
  if (t) placeDoc(id, t.id, dir < 0 ? 'before' : 'after')
}

/* Groups: a named heading in a space's tree that holds top-level documents. Ungroup keeps the documents where they are. */
export function groupDoc(id: string): string | undefined {
  const it = findDoc(id)
  if (!it || it.parent) return undefined
  const g = { id: `g-${Date.now()}`, name: 'New group', space: spaceOf(it), sfolder: it.sfolder }
  set((s) => ({ docGroups: [...s.docGroups, g], items: s.items.map((i) => (i.id === id ? { ...i, dgroup: g.id } : i)) }))
  return g.id
}
export const renameGroup = (gid: string, name: string) => set((s) => ({ docGroups: s.docGroups.map((g) => (g.id === gid ? { ...g, name: name.trim() || g.name } : g)) }))
export function ungroup(gid: string) {
  const before = snap()
  set((s) => ({ docGroups: s.docGroups.filter((g) => g.id !== gid), items: s.items.map((i) => (i.dgroup === gid ? { ...i, dgroup: undefined } : i)) }))
  return undoTo(before)
}
export const setDocGroup = (id: string, gid: string | undefined) => updateItem(id, { dgroup: gid })

/* Merge into…: its text goes to the end of the other document under its title; its sub-documents move there; it goes to Trash */
export function mergeTargets(id: string): Item[] {
  const items = itemsNow(), it = findDoc(id)
  if (!it) return []
  const fam = new Set([id, ...descendantIds(items, id)])
  const h = heightIn(items, id)
  return items.filter((t) => isDoc(t) && !t.trashed && !t.archived && !fam.has(t.id) && t.folder !== '_states' && !t.source && spaceOf(t) === spaceOf(it) && depthIn(items, t) + h <= MAX_DEPTH)
}
export function mergeInto(id: string, targetId: string): (() => void) | undefined {
  const it = findDoc(id), t = findDoc(targetId)
  if (!it || !t) return undefined
  const before = snap()
  saveDocBody(t.id, [...docBody(t), { kind: 'h', level: 1, text: it.title }, ...docBody(it)])
  set((s) => ({ items: s.items.map((i) => (i.parent === id ? { ...i, parent: t.id } : i.id === id ? { ...i, trashed: true, trashedAgo: 0 } : i)) }))
  return undoTo(before)
}
