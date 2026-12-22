/* Content retention (Version B, Ihor Dec 15): the workspace keeps recordings for a set time (Settings › Retention),
   then they expire. Within two weeks of that, the owner sees it (banner on the page, badge on the card, Home Notifications,
   Library "Expiring" filter) and can keep it for the long term. Forever = nothing expires. */
import type { Item } from './data'
import { get, set, updateItem } from './store'
import { spaceOf } from './spaceContent'
import { planAtLeast } from './plans'

export const RETENTION = [['forever', 'Forever'], ['2y', '2 years'], ['1y', '1 year'], ['90d', '90 days']] as const
export type Retention = (typeof RETENTION)[number][0]
export const EXPIRY_NOTICE_DAYS = 14

/* Days left, or undefined when it doesn't expire (kept, Forever, a document, in Trash) */
export const daysLeft = (it: Item, retention = get().retention): number | undefined =>
  retention === 'forever' || !retentionOn() || it.kind !== 'recording' || it.trashed || it.expiresIn === undefined || keptBySpace(it) ? undefined : it.expiresIn
/* Doc S12: a space set to keep videos for the long term overrides the workspace retention */
const keptBySpace = (it: Item) => { const id = spaceOf(it); return id !== 'me' && !!get().spaces.find((s) => s.id === id)?.keepLong }
export const isExpiring = (it: Item, retention = get().retention) => { const d = daysLeft(it, retention); return d !== undefined && d <= EXPIRY_NOTICE_DAYS }
export const expiryText = (d: number) => (d === 0 ? 'Expires today' : d === 1 ? 'Expires tomorrow' : `Expires in ${d} days`)

/* Keep for the long term: it stops expiring. Undo puts the date back. */
export function keepItem(id: string, toast: (t: { text: string; action?: { label: string; onClick: () => void } }) => void) {
  const it = get().items.find((i) => i.id === id)
  if (!it || it.expiresIn === undefined) return
  const was = it.expiresIn
  updateItem(id, { expiresIn: undefined })
  toast({ text: "Kept. It won't expire now.", action: { label: 'Undo', onClick: () => updateItem(id, { expiresIn: was }) } })
}
export const setRetention = (r: Retention) => set({ retention: r })

/* Doc G11 (Figma R1): retention is set by admins on Team and up. On Free and Pro recordings never expire
   and Trash keeps things for 30 days. */
export const retentionOn = () => planAtLeast(get().plan, 'team')
export const TRASH_DAYS = [7, 14, 30, 60, 90] as const
export type TrashDays = (typeof TRASH_DAYS)[number]
export const trashDays = (): number => (retentionOn() ? get().trashDays : 30)
/* Days until an item in Trash is deleted forever */
export const daysToDelete = (it: Item, days = trashDays()) => Math.max(0, days - (it.trashedAgo ?? 0))
export const deleteText = (d: number) => (d === 0 ? 'Deleted forever today' : d === 1 ? 'Deleted forever tomorrow' : `Deleted forever in ${d} days`)
/* Items that have been in Trash at least this long: a shorter setting deletes them forever right away */
export const overdueIn = (days: number) => get().items.filter((i) => i.trashed && (i.trashedAgo ?? 0) >= days)
export function setTrashDays(days: TrashDays) {
  const gone = new Set(overdueIn(days).map((i) => i.id))
  set((s) => ({ trashDays: days, items: s.items.filter((i) => !gone.has(i.id)) }))
  return gone.size
}
