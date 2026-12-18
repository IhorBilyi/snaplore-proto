/* Version history for documents (Ihor Dec 18, Figma "Document · Version history" A1/A2, 1545:6434 + 1545:6536).
   Opened from the document's ··· menu. A side panel lists the versions by day, newest first: the current version on top,
   then saved versions with who made them, autosaves folded under the version they led to, the published one marked.
   Picking a version shows it read-only in the page with what changed since the version before (green added, red removed).
   Restore puts that version back as the current one (the current one stays in history, so it can be undone); on a shared
   document the restore stays an unpublished change until Publish. Make a copy opens a new private document with it.
   The prototype has no real history, so a document gets a believable one the first time the panel opens (seedHistory). */
import { me, people, type DocBlock, type Item } from './data'
import { docBody, hasChanges, isShared, saveDocBody } from './docs'
import { get, updateItem } from './store'

export type DocVersion = {
  id: string
  day: string // group heading: "Today", "Dec 16"
  at: string // "Dec 16, 2:30 PM"
  by: string // person id
  title: string
  body: DocBlock[]
  created?: boolean
  published?: boolean
  restored?: string // "Restored from Dec 14, 4:12 PM"
  /* Autosaves that led up to this version, newest first; folded into one row under it */
  autosaves?: DocVersion[]
}

const isText = (b: DocBlock): b is Extract<DocBlock, { kind: 'h' | 'p' | 'li' }> => b.kind === 'h' || b.kind === 'p' || b.kind === 'li'
const key = (b: DocBlock) => JSON.stringify(b)

/* ---------- Diff: block by block, a changed line shows what stayed, then the old ending (red) and the new one (green) ---------- */
export type DiffRow =
  | { op: 'same'; b: DocBlock }
  | { op: 'add'; b: DocBlock }
  | { op: 'del'; b: DocBlock }
  | { op: 'edit'; kind: 'h' | 'p' | 'li'; keep: string; was: string; now: string }

export function diffBlocks(before: DocBlock[], after: DocBlock[]): DiffRow[] {
  const a = before.map(key), b = after.map(key)
  // LCS table
  const n = a.length, m = b.length
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const raw: DiffRow[] = []
  let i = 0, j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { raw.push({ op: 'same', b: after[j] }); i++; j++ }
    else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { raw.push({ op: 'add', b: after[j] }); j++ }
    else { raw.push({ op: 'del', b: before[i] }); i++ }
  }
  // A removed line followed by an added line of the same kind is one edited line
  const out: DiffRow[] = []
  for (let k = 0; k < raw.length; k++) {
    const r = raw[k]
    if (r.op !== 'del' || !isText(r.b)) { out.push(r); continue }
    let x = k + 1
    while (x < raw.length && raw[x].op === 'del') x++
    const nx = raw[x]
    if (x === k + 1 && nx && nx.op === 'add' && isText(nx.b) && nx.b.kind === r.b.kind) {
      out.push(editOf(r.b.kind, r.b.text, nx.b.text)); k++
    } else out.push(r)
  }
  return out
}

function editOf(kind: 'h' | 'p' | 'li', was: string, now: string): DiffRow {
  const w = was.split(' '), n = now.split(' ')
  let p = 0
  while (p < w.length && p < n.length && w[p] === n[p]) p++
  return { op: 'edit', kind, keep: w.slice(0, p).join(' '), was: w.slice(p).join(' '), now: n.slice(p).join(' ') }
}

export const changeCount = (rows: DiffRow[]) => rows.filter((r) => r.op !== 'same').length

/* ---------- Seeding a believable history ---------- */
/* The older text: the first number in it doubled (14 → 28 days), else without its last sentence */
function older(text: string): string {
  if (/\d/.test(text)) return text.replace(/\d+/, (d) => String(Number(d) * 2))
  const s = text.match(/[^.!?]+[.!?]+/g)
  return s && s.length > 1 ? s.slice(0, -1).join('').trim() : text
}
/* Body without its last heading section (keeps at least the first two blocks) */
function withoutLastSection(body: DocBlock[]): DocBlock[] {
  let at = -1
  body.forEach((b, i) => { if (b.kind === 'h') at = i })
  if (at <= 1) return body.length > 2 ? body.slice(0, Math.max(2, body.length - 1)) : body
  return body.slice(0, at)
}
/* One step back: the first changeable lines get their older wording */
function stepBack(body: DocBlock[], lines: number): DocBlock[] {
  let left = lines
  return body.map((b) => {
    if (left > 0 && (b.kind === 'p' || b.kind === 'li') && older(b.text) !== b.text) { left--; return { ...b, text: older(b.text) } }
    return b
  })
}
/* Apply only the first k changes of a diff (the autosaves on the way from one version to the next) */
function partway(rows: DiffRow[], k: number): DocBlock[] {
  let seen = 0
  const out: DocBlock[] = []
  for (const r of rows) {
    if (r.op === 'same') { out.push(r.b); continue }
    const apply = seen++ < k
    if (r.op === 'add') { if (apply) out.push(r.b) }
    else if (r.op === 'del') { if (!apply) out.push(r.b) }
    else out.push({ kind: r.kind, text: [r.keep, apply ? r.now : r.was].filter(Boolean).join(' ') })
  }
  return out
}

let vid = 0
const v = (p: Omit<DocVersion, 'id'>): DocVersion => ({ id: `v${++vid}`, ...p })

export function seedHistory(it: Item): DocVersion[] {
  const live = docBody(it)
  const mate = it.owner === me.id ? 'daniel' : me.id
  const changes = hasChanges(it)
  // What the link shows, or (nothing waiting) the live body a step back, so the current version has something to show too
  const top = changes ? it.pub!.body : stepBack(live, 1)
  const dec14b = withoutLastSection(stepBack(top, 2))
  const dec14a = withoutLastSection(dec14b)
  const created = dec14a.slice(0, Math.min(2, dec14a.length))
  const auto = diffBlocks(dec14b, top)
  const autos = [3, 2, 1].map((k, i) => v({ day: 'Dec 16', at: ['Dec 16, 1:58 PM', 'Dec 16, 1:41 PM', 'Dec 16, 1:15 PM'][i], by: it.owner, title: it.title, body: partway(auto, Math.min(k, changeCount(auto))) }))
  const shared = isShared(it)
  return [
    v({ day: 'Dec 16', at: 'Dec 16, 2:30 PM', by: mate, title: changes ? it.pub!.title : it.title, body: top, published: shared && changes, autosaves: autos }),
    v({ day: 'Dec 14', at: 'Dec 14, 4:12 PM', by: it.owner, title: it.title, body: dec14b }),
    v({ day: 'Dec 14', at: 'Dec 14, 11:05 AM', by: it.owner, title: it.title, body: dec14a }),
    v({ day: 'Dec 11', at: 'Dec 11, 9:20 AM', by: it.owner, title: it.title, body: created, created: true }),
  ]
}

export function historyOf(it: Item): DocVersion[] {
  return it.versions ?? []
}
/* The first time the panel opens on a document, it gets its seeded history (kept on the item so it stays put) */
export function ensureHistory(id: string) {
  const it = get().items.find((i) => i.id === id)
  if (it && !it.versions) updateItem(id, { versions: seedHistory(it) })
}

const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
export const nowLabel = () => `Today, ${clock()}`
export const currentTime = clock

/* The version before this one (for its diff): the next entry down, through autosaves */
export function flat(list: DocVersion[]): DocVersion[] {
  return list.flatMap((x) => [x, ...(x.autosaves ?? [])])
}
/* A version compares with the saved version under it (past its own autosaves); an autosave with the next one down */
export function previousOf(list: DocVersion[], id: string): DocVersion | undefined {
  const top = list.findIndex((x) => x.id === id)
  if (top >= 0) return list[top + 1]
  const f = flat(list)
  const i = f.findIndex((x) => x.id === id)
  return i >= 0 ? f[i + 1] : undefined
}

/* Restore: the current version goes into history first, then the picked one becomes current.
   saveDocBody keeps the published copy, so on a shared document the restore waits for Publish. */
export function restoreVersion(id: string, versionId: string): DocVersion | undefined {
  const it = get().items.find((i) => i.id === id)
  if (!it) return undefined
  const list = historyOf(it)
  const ver = flat(list).find((x) => x.id === versionId)
  if (!ver) return undefined
  const before = v({ day: 'Today', at: nowLabel(), by: me.id, title: it.title, body: docBody(it), published: (isShared(it) && !hasChanges(it)) || undefined })
  updateItem(id, { versions: [before, ...list] })
  saveDocBody(id, ver.body)
  // The current version says where it came from
  updateItem(id, { title: ver.title, restoredFrom: ver.at })
  return before
}
/* Undo a restore: back to the version saved just before it, and drop that entry */
export function undoRestore(id: string, before: DocVersion) {
  const it = get().items.find((i) => i.id === id)
  if (!it) return
  saveDocBody(id, before.body)
  updateItem(id, { title: before.title, restoredFrom: undefined, versions: historyOf(it).filter((x) => x.id !== before.id) })
}

export const nameOf = (pid: string) => (pid === me.id ? 'You' : people[pid]?.name ?? 'Someone')
export const fullName = (pid: string) => people[pid]?.name ?? 'Someone'
