/* Content retention (Version B, Ihor Dec 15): the workspace keeps recordings for a set time (Settings › Retention),
   then they expire. Within two weeks of that, the owner sees it (banner on the page, badge on the card, Home Inbox,
   Library "Expiring" filter) and can keep it for the long term. Forever = nothing expires. */
import type { Item } from './data'
import { get, set, updateItem } from './store'
import { spaceOf } from './spaceContent'

export const RETENTION = [['forever', 'Forever'], ['2y', '2 years'], ['1y', '1 year'], ['90d', '90 days']] as const
export type Retention = (typeof RETENTION)[number][0]
export const EXPIRY_NOTICE_DAYS = 14

/* Days left, or undefined when it doesn't expire (kept, Forever, a document, in Trash) */
export const daysLeft = (it: Item, retention = get().retention): number | undefined =>
  retention === 'forever' || it.kind !== 'recording' || it.trashed || it.expiresIn === undefined || keptBySpace(it) ? undefined : it.expiresIn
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
