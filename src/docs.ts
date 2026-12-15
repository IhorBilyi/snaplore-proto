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
    if (b.kind === 'h' || b.kind === 'p' || b.kind === 'li') words += b.text.split(/\s+/).filter(Boolean).length
    const cur = sections[sections.length - 1]
    if (b.kind === 'h') sections.push({ h: b.text, p: '' })
    else if ((b.kind === 'p' || b.kind === 'li') && b.text.trim()) {
      if (cur) cur.p = cur.p ? `${cur.p} ${b.text}` : b.text
      else intro.push(b.text)
    } else if (b.kind === 'img' && cur && !cur.img) cur.img = b.src
  }
  return { sections, intro: intro.join(' ') || undefined, readTime: Math.max(1, Math.round(words / 200)) }
}

export function saveDocBody(id: string, body: DocBlock[]) {
  updateItem(id, { body, ...derived(body), date: 'Just now' })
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
    date: 'Just now', group: 'This week', slug: `doc-${id.slice(-5)}`, fresh: true, state: 'draft', ...p, body, ...derived(body),
  }
  set((s) => ({ items: [item, ...s.items.map((i) => (i.fresh ? { ...i, fresh: false } : i))], route: { name: 'watch', id }, moveFor: null }))
  return id
}

/* Create → Document: an untitled, empty document in that space, opened with its title ready to type over */
export function createDocument(space: string): string {
  const id = addDoc({ space })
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
export const embeddable = (items: Item[]) => items.filter((i) => i.kind === 'recording' && !i.trashed && i.folder !== '_states')

/* ---------- Draft → Publish, approvals (Version B spec 15.3) ---------- */
export const docState = (it: Item) => it.state ?? 'published'
export const needsApproval = (it: Item) => (get().plan === 'team' || get().plan === 'enterprise') && !!get().spaces.find((s) => s.id === spaceOf(it) && s.id !== 'me')?.approvals
/* You approve what waits in a space you own or run */
export const canApprove = (it: Item) => { const sp = get().spaces.find((s) => s.id === spaceOf(it)); return !!sp && sp.id !== 'me' && (sp.role === 'owner' || sp.role === 'admin') }
/* Others only ever see a document once it's out: drafts are the author's alone, Waiting for review is for them and admins */
export const isOut = (it: Item) => docState(it) === 'published' || docState(it) === 'approved'
export const publish = (id: string) => updateItem(id, { state: 'published' })
export const sendForApproval = (id: string) => updateItem(id, { state: 'waiting' })
export const approve = (id: string) => updateItem(id, { state: 'approved' })
export const requestChanges = (id: string) => updateItem(id, { state: 'draft' })

/* ---------- Linked (Version B LinkedList): guides made from an item and documents linked to it ---------- */
export const linkedTo = (items: Item[], id: string) => items.filter((i) => !i.trashed && i.from === id && i.id !== id && (i.kind === 'article' || i.entity === 'guide'))
/* Add document under a guide: a new untitled document linked to it, next to it */
export function createLinkedDocument(toId: string): string | undefined {
  const it = get().items.find((i) => i.id === toId)
  if (!it) return undefined
  const id = addDoc({ space: spaceOf(it), folder: it.folder, sfolder: it.sfolder, from: it.id, state: 'draft' })
  titleFor = id
  return id
}
