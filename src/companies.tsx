/* ============ Companies (doc S20, Ihor Dec 18: picked W2 + O1, Figma section "Companies · switch or create (S20)") ============
   Several companies per user. W2: the account row shows the current company under your name, and the account menu
   lists every company (check on the current one, "Extension" chip on the one extension recordings go to) + Create company.
   O1: ⌘K lists companies too (type "switch", "company" or a name), and ⌃1–⌃9 switch straight away.
   Prototype: every company shows the same sample library; switching changes the name everywhere and lands on Home. */
import { useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Upload, X } from 'lucide-react'
import { Btn, Dialog, Ic, IconBtn, T, cx, useToast } from './ui'
import { go } from './store'

export type Company = { id: string; name: string; letter: string; color: CompanyColor; role: 'Owner' | 'Admin' | 'Member' | 'Viewer'; members: number; url: string }
type CompanyColor = 'ink' | 'blue' | 'green' | 'purple' | 'teal' | 'amber' | 'pink'
const TILE: Record<CompanyColor, [string, string]> = {
  ink: ['#191818', '#ffffff'], blue: ['#dce3ff', '#1a3bbf'], green: ['#d6efdd', '#166534'], purple: ['#e7e0fa', '#5b3a9e'],
  teal: ['#d1eeea', '#0f7b6c'], amber: ['#fbe9c6', '#a14a06'], pink: ['#fadce8', '#a8355f'],
}
const NEW_COLORS: CompanyColor[] = ['purple', 'teal', 'amber', 'pink']

type S = { list: Company[]; current: string; ext: string; switching: string | null; creating: boolean }
let s: S = {
  list: [
    { id: 'acme', name: 'Acme Inc.', letter: 'A', color: 'ink', role: 'Admin', members: 24, url: 'acme' },
    { id: 'northwind', name: 'Northwind Labs', letter: 'N', color: 'blue', role: 'Member', members: 8, url: 'northwind' },
    { id: 'bloom', name: 'Bloom Studio', letter: 'B', color: 'green', role: 'Owner', members: 3, url: 'bloom' },
  ],
  current: 'acme', ext: 'acme', switching: null, creating: false,
}
const subs = new Set<() => void>()
const put = (p: Partial<S>) => { s = { ...s, ...p }; subs.forEach((f) => f()) }
export function useCompanies<T>(sel: (s: S) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => sel(s))
}
export const companyList = () => s.list
export const currentCompany = () => s.list.find((c) => c.id === s.current)!
export const useCurrentCompany = () => useCompanies((x) => x.list.find((c) => c.id === x.current)!)
export const openCreateCompany = () => put({ creating: true })

/* Switch: short "Switching to …" cover, then Home of that company */
export function switchCompany(id: string) {
  if (id === s.current || !s.list.some((c) => c.id === id)) return
  put({ switching: id })
  setTimeout(() => { put({ current: id, switching: null }); go({ name: 'home' }) }, 450)
}
/* ⌃1–⌃9 (O1) */
export function companyShortcut(e: KeyboardEvent) {
  if (!e.ctrlKey || e.metaKey || e.altKey || !/^[1-9]$/.test(e.key)) return false
  const c = s.list[Number(e.key) - 1]
  if (!c) return false
  e.preventDefault(); switchCompany(c.id); return true
}

export function CompanyTile({ c, size = 24, className }: { c: Company; size?: number; className?: string }) {
  const [bg, fg] = TILE[c.color]
  return (
    <span className={cx('inline-flex items-center justify-center shrink-0 font-semibold', className)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26), background: bg, color: fg, fontSize: size >= 32 ? 14 : size >= 22 ? 12 : size >= 14 ? 10 : 7 }}>
      {c.letter}
    </span>
  )
}

/* Account menu section (W2) */
export function CompanyList({ close }: { close: () => void }) {
  const { list, current, ext } = useCompanies((x) => x)
  return (
    <>
      <div className="h-6 px-2.5 mt-0.5 flex items-center text-[12px] font-medium text-secondary">Companies</div>
      {list.map((c, i) => (
        <button key={c.id} onClick={() => { close(); switchCompany(c.id) }} data-tip={i < 9 ? `Switch to ${c.name}` : undefined} data-kbd={i < 9 ? `⌃${i + 1}` : undefined}
          className="w-full px-2 py-1.5 rounded-[8px] flex items-center gap-2.5 text-left hover:bg-muted">
          <CompanyTile c={c} size={24} />
          <span className="flex-1 min-w-0">
            <span className="block text-[14px] leading-5 font-medium truncate">{c.name}</span>
            <span className="block text-[12px] leading-4 text-secondary truncate">{c.role} · {c.members} {c.members === 1 ? 'member' : 'members'}</span>
          </span>
          {c.id === ext && <span className="h-5 px-1.5 rounded-[4px] bg-muted text-[12px] font-medium text-secondary flex items-center shrink-0" data-tip="New recordings from the extension go here">Extension</span>}
          <span className="w-4 shrink-0 flex justify-center">{c.id === current && <Ic icon={Check} />}</span>
        </button>
      ))}
    </>
  )
}

/* Switching cover + Create company dialog, mounted once in the app shell */
export function CompaniesHost() {
  const switching = useCompanies((x) => (x.switching ? x.list.find((c) => c.id === x.switching) ?? null : null))
  const creating = useCompanies((x) => x.creating)
  return (
    <>
      <AnimatePresence>
        {switching && (
          <motion.div key="switch" className="absolute inset-0 z-[90] bg-white flex flex-col items-center justify-center gap-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: T.exit }} transition={{ duration: 0.12 }}>
            <CompanyTile c={switching} size={48} />
            <div className="text-[14px] text-secondary">Switching to <span className="text-ink font-medium">{switching.name}</span>…</div>
          </motion.div>
        )}
      </AnimatePresence>
      <CreateCompanyDialog open={creating} onClose={() => put({ creating: false })} />
    </>
  )
}

const slug = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function CreateCompanyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [urlTouched, setUrlTouched] = useState(false)
  const toast = useToast()
  const u = urlTouched ? url : slug(name)
  const taken = s.list.some((c) => c.url === u)
  const ok = name.trim().length > 1 && u.length > 1 && !taken
  const done = () => { setName(''); setUrl(''); setUrlTouched(false); onClose() }
  const create = () => {
    if (!ok) return
    const c: Company = { id: 'c-' + Date.now(), name: name.trim(), letter: name.trim()[0].toUpperCase(), color: NEW_COLORS[s.list.length % NEW_COLORS.length], role: 'Owner', members: 1, url: u }
    put({ list: [...s.list, c] })
    done()
    switchCompany(c.id)
  }
  return (
    <Dialog open={open} onClose={done} width={440}>
      <div className="flex items-center gap-2 -mt-1">
        <h2 className="flex-1 text-[18px] leading-6 font-semibold tracking-[-0.3px]">Create a company</h2>
        <IconBtn icon={X} label="Close" onClick={done} />
      </div>
      <form className="mt-4 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); create() }}>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Company name</span>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Bloom Studio"
            className="h-10 px-3 rounded-[8px] border border-line-strong text-[14px] outline-none focus:border-rec-bright focus:ring-1 focus:ring-rec-bright" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Company URL</span>
          <span className={cx('h-10 px-3 rounded-[8px] border flex items-center text-[14px] focus-within:ring-1', taken ? 'border-danger focus-within:ring-danger' : 'border-line-strong focus-within:border-rec-bright focus-within:ring-rec-bright')}>
            <span className="text-secondary">snaplore.com/</span>
            <input value={u} onChange={(e) => { setUrlTouched(true); setUrl(slug(e.target.value) || e.target.value.toLowerCase()) }} className="flex-1 min-w-0 outline-none bg-transparent" />
          </span>
          {taken && <span className="text-[12px] text-danger">That URL is taken. Try another.</span>}
        </label>
        <button type="button" onClick={() => toast({ text: 'Logo upload (prototype)' })} className="flex items-center gap-3 text-left group">
          <span className="size-12 rounded-[12px] border border-dashed border-line-strong flex items-center justify-center text-secondary group-hover:bg-subtle"><Ic icon={Upload} /></span>
          <span><span className="block text-[13px] font-medium">Logo (optional)</span><span className="block text-[12px] text-secondary">PNG or SVG, at least 128 px</span></span>
        </button>
        <p className="text-[12px] text-secondary">You’ll be the owner. Invite people right after, or later from Members.</p>
        <div className="flex justify-end gap-2">
          <Btn type="button" onClick={done}>Cancel</Btn>
          <Btn kind="primary" type="submit" disabled={!ok}>Create company</Btn>
        </div>
      </form>
    </Dialog>
  )
}
