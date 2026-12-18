/* Nested documents (doc S6, Ihor Dec 18): pure helpers over the items list, shared by the store and the UI.
   A document can sit under another (item.parent), two levels deep at most. Sibling order = order in the items list. */
import type { Item } from './data'

export const MAX_DEPTH = 2
export type DocGroup = { id: string; name: string; space: string; sfolder?: string }
export const SEED_GROUPS: DocGroup[] = [{ id: 'g-billing', name: 'Billing', space: 's2' }]

/* 0 = top level, 1 = sub-document, 2 = its sub-document */
export function depthIn(items: Item[], it: Item): number {
  let d = 0, p = it.parent
  const seen = new Set<string>()
  while (p && !seen.has(p)) { seen.add(p); const up = items.find((i) => i.id === p); if (!up) break; d++; p = up.parent }
  return d
}
/* A sub-document archived on its own (doc S7) leaves the tree; one archived together with its parent stays under it */
export const childrenIn = (items: Item[], id: string) => items.filter((i) => i.parent === id && !i.trashed && !(i.archived && !i.archived.with))
export function descendantIds(items: Item[], id: string): string[] {
  const out: string[] = []
  const walk = (pid: string) => { for (const k of childrenIn(items, pid)) if (!out.includes(k.id)) { out.push(k.id); walk(k.id) } }
  walk(id)
  return out
}
/* How many levels sit under it (0 = none) */
export function heightIn(items: Item[], id: string): number {
  const kids = childrenIn(items, id)
  return kids.length ? 1 + Math.max(...kids.map((k) => heightIn(items, k.id))) : 0
}
/* Parent first, top level last reversed: [top, …, parent] */
export function ancestorsIn(items: Item[], it: Item): Item[] {
  const out: Item[] = []
  let p = it.parent
  while (p && !out.some((x) => x.id === p)) { const up = items.find((i) => i.id === p); if (!up) break; out.unshift(up); p = up.parent }
  return out
}
/* Shown on its own (Library, space pages)? A sub-document only shows under its parent, unless the parent is gone */
export const isTopLevel = (items: Item[], it: Item) => !it.parent || !items.some((i) => i.id === it.parent)
export const isDoc = (it: Item) => it.kind === 'article' && it.entity !== 'guide'
