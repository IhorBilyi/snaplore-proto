/* What sits inside a space or a space folder. One source for both the page and the sidebar tree,
   so the sidebar always lists the same things in the same order as the page (Ihor Dec 8). */
import type { Item } from './data'
import { get } from './store'
import { foldersOf, isSample, type SFolder } from './spacesData'
import { isTopLevel } from './tree'

/* Sub-documents (doc S6) only show under their parent, never on their own on a space or folder page */
const lib = () => { const all = get().items; return all.filter((i) => !i.trashed && !i.archived && i.kind !== 'folder' && i.folder !== '_states' && isTopLevel(all, i)) }
const byLibOrder = (list: Item[]) => { const all = get().items; return [...list].sort((a, b) => all.indexOf(a) - all.indexOf(b)) }

/* Videos and articles directly in a space: the ones saved or moved there (item.space), newest first.
   Sample spaces also get a stable sample slice of the library (items that don't belong to a space). */
const spaceItemCache: Record<string, string[]> = {}
/* Sample content only draws from items nobody placed: no space, no folder */
const unplaced = () => lib().filter((i) => !i.space && !i.folder && !i.sfolder)
export function spaceItems(spaceId: string): Item[] {
  // Directly in the space = saved or moved there and not inside one of its folders
  const own = lib().filter((i) => i.space === spaceId && !i.sfolder && !i.folder)
  if (!isSample(spaceId)) return own
  if (!spaceItemCache[spaceId]) {
    const l = unplaced(), seed = Number(spaceId.slice(1)) || 0, n = Math.min(l.length, 3 + (seed % 4))
    const pick = Array.from({ length: n }, (_, k) => l[(seed * 5 + k * 3) % l.length]).filter((v, i, a) => a.indexOf(v) === i)
    spaceItemCache[spaceId] = byLibOrder(pick).map((i) => i.id)
  }
  const sample = unplaced().filter((i) => spaceItemCache[spaceId].includes(i.id))
  return [...own, ...byLibOrder(sample)]
}
/* What a space row counts in the sidebar */
export const spaceCount = (spaceId: string, fallback: number) => (isSample(spaceId) ? fallback : spaceContents(spaceId).length)

/* Videos and articles inside a space folder: the ones moved there, newest first.
   Generated sample folders (s3-f12) also keep their sample slice; folders you create start empty. */
export function folderItems(folderId: string): Item[] {
  const own = lib().filter((i) => i.sfolder === folderId)
  if (!/^s\d+-f\d{1,3}$/.test(folderId)) return own
  const seed = folderId.length + Number(folderId.split('-f')[1] ?? 0)
  // picked by id, so the slice doesn't reshuffle when something is recorded or moved
  const h = (id: string) => [...id].reduce((a, ch) => a + ch.charCodeAt(0), 0)
  return [...own, ...unplaced().filter((i) => (h(i.id) + seed) % 3 !== 0)]
}
/* Personal keeps the library folders (the Move dialog lists them under Personal too) */
const personalFolders = () => get().items.filter((i) => i.kind === 'folder' && !i.trashed && !!i.slug && !i.slug.startsWith('sf:') && i.slug !== '_states')
/* What a folder card holds, for a space folder or a Personal (library) folder */
export function folderContents(card: Item): Item[] {
  return card.slug?.startsWith('sf:') ? folderItems(card.id) : lib().filter((i) => i.folder === card.slug)
}

/* A space folder as a library folder card; slug "sf:<space>:<folder>" routes to the space folder */
const cardCache: Record<string, { key: string; card: Item }> = {}
export function folderCard(spaceId: string, f: SFolder): Item {
  const inside = folderItems(f.id), key = f.name + '|' + inside.map((i) => i.id).join()
  if (cardCache[f.id]?.key === key) return cardCache[f.id].card
  return (cardCache[f.id] = { key, card: { id: f.id, kind: 'folder', title: f.name, owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: f.updated, group: 'This week', count: inside.length, previews: inside.slice(0, 5).map((i) => i.img).filter(Boolean), slug: `sf:${spaceId}:${f.id}` } }).card
}

/* Counts always come from what is really inside (Ihor Dec 10), never from a seeded number */
export const folderCount = (card: Item) => folderContents(card).length
/* Every video and article in a space: at its root plus inside each of its folders */
export function spaceTotal(spaceId: string): number {
  const inFolders = spaceId === 'me' ? personalFolders().reduce((n, f) => n + folderContents(f).length, 0) : foldersOf(spaceId).reduce((n, f) => n + folderItems(f.id).length, 0)
  return spaceItems(spaceId).length + inFolders
}

/* Everything directly in a space, in the page's default order (folders, then videos and articles) */
export function spaceContents(spaceId: string): Item[] {
  return [...(spaceId === 'me' ? personalFolders() : []), ...foldersOf(spaceId).map((f) => folderCard(spaceId, f)), ...spaceItems(spaceId)]
}

/* Folder cards open their space folder when they belong to a space */
export function folderRoute(it: Item) {
  if (it.slug?.startsWith('sf:')) { const [, space, sfolder] = it.slug.split(':'); return { name: 'library' as const, space, sfolder } }
  return { name: 'library' as const, folder: it.slug }
}

/* Which space a video belongs to, for the Library (all videos from all spaces, Ihor Dec 9):
   its own space, else the first of your spaces whose sample slice holds it, else Personal */
export function spaceOf(it: Item): string {
  if (it.space) return it.space
  if (it.folder) return 'me' // library folders belong to Personal
  const st = get()
  const order = [...new Set([...st.pinnedSpaces, ...st.recentSpaces, ...st.spaces.filter((x) => x.access === 'joined').map((x) => x.id)])]
  for (const id of order) if (id !== 'me' && isSample(id) && spaceItems(id).some((x) => x.id === it.id)) return id
  return 'me'
}
