/* Connected sources UI (doc S11, Ihor Dec 18, Figma 1555:76076 C01–C10). Model and seeds: sourcesData.ts.
   - Space settings › Sources tab (admins): C01 nothing connected, C04 importing, C05 connected / broken, C06 row ··· menu
   - Connect: sign in to the source, then pick what to import, where it lands and how often it syncs (C02 Confluence, C03 GitHub)
   - Disconnect: keep the documents as snapshots or send them to Trash (C07)
   - Synced folder cards carry the source logo (C08); synced documents get a bar under the byline (C09, C10 snapshot) */
import { AnimatePresence } from 'motion/react'
import { ChevronDown, Clock, X, ExternalLink, Folder, GitBranch, MoreHorizontal, Pause, Pencil, Play, RefreshCw, Unlink } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { Item } from './data'
import { Badge, Btn, Checkbox, Ic, Menu, Spinner, cx, useToast, type MenuItem } from './ui'
import { get, set, useStore } from './store'
import { foldersOf } from './spacesData'
import {
  COLLECTIONS, INTERVAL_LABEL, SOURCE_HOST, SOURCE_KINDS, SOURCE_NAME, SOURCE_WHAT, collection, folderNameFor, sourceDoc,
  type Connection, type Interval, type SourceKind,
} from './sourcesData'

/* ---------- Brand marks (simple-icons paths, brand colours) ---------- */
const MARK: Record<SourceKind, [string, string]> = {
  github: ['M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12', '#181717'],
  bitbucket: ['M.778 1.213a.768.768 0 00-.768.892l3.263 19.81c.084.5.515.868 1.022.873H19.95a.772.772 0 00.77-.646l3.27-20.03a.768.768 0 00-.768-.891zM14.52 15.53H9.522L8.17 8.466h7.561z', '#0052CC'],
  confluence: ['M.87 18.257c-.248.382-.53.875-.763 1.245a.764.764 0 0 0 .255 1.04l4.965 3.054a.764.764 0 0 0 1.058-.26c.199-.332.454-.763.733-1.221 1.967-3.247 3.945-2.853 7.508-1.146l4.957 2.337a.764.764 0 0 0 1.028-.382l2.364-5.346a.764.764 0 0 0-.382-1 599.851 599.851 0 0 1-4.965-2.361C10.911 10.97 5.224 11.185.87 18.257zM23.131 5.743c.249-.405.531-.875.764-1.25a.764.764 0 0 0-.256-1.034L18.675.404a.764.764 0 0 0-1.058.26c-.195.335-.451.763-.734 1.225-1.966 3.246-3.945 2.85-7.508 1.146L4.437.694a.764.764 0 0 0-1.027.382L1.046 6.422a.764.764 0 0 0 .382 1c1.039.49 3.105 1.467 4.965 2.361 6.698 3.246 12.392 3.029 16.738-4.04z', '#1868DB'],
  gdocs: ['M14.727 6.727H14V0H4.91c-.905 0-1.637.732-1.637 1.636v20.728c0 .904.732 1.636 1.636 1.636h14.182c.904 0 1.636-.732 1.636-1.636V6.727h-6zm-.545 10.455H7.09v-1.364h7.09v1.364zm2.727-3.273H7.091v-1.364h9.818v1.364zm0-3.273H7.091V9.273h9.818v1.363zM14.727 6h6l-6-6v6z', '#4285F4'],
}
export function SourceMark({ kind, size = 16 }: { kind: SourceKind; size?: number }) {
  const [d, fill] = MARK[kind]
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0"><path d={d} fill={fill} /></svg>
}
/* Source logo · Size 32 (rows, dialog headers) and 20 (badge on folder cards) */
export function SourceTile({ kind, size = 32, className }: { kind: SourceKind; size?: 32 | 20; className?: string }) {
  return (
    <span data-tip={SOURCE_NAME[kind]} className={cx('shrink-0 bg-white border border-line flex items-center justify-center', size === 32 ? 'size-8 rounded-[8px]' : 'size-5 rounded-[6px]', className)}>
      <SourceMark kind={kind} size={size === 32 ? 18 : 12} />
    </span>
  )
}

/* ---------- Model helpers ---------- */
const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const patch = (id: string, p: Partial<Connection>) => set((s) => ({ connections: s.connections.map((c) => (c.id === id ? { ...c, ...p } : c)) }))
const connById = (id: string) => get().connections.find((c) => c.id === id)
export const useConnection = (id?: string) => useStore((s) => (id ? s.connections.find((c) => c.id === id) : undefined))
export const useFolderConnection = (folderId?: string) => useStore((s) => (folderId ? s.connections.find((c) => c.folder === folderId) : undefined))
const docsOf = (items: Item[], id: string) => items.filter((i) => i.source?.conn === id && !i.trashed && !i.source.snapshot)
const plural = (k: SourceKind, n: number) => `${n} ${k === 'confluence' ? (n === 1 ? 'page' : 'pages') : k === 'gdocs' ? (n === 1 ? 'doc' : 'docs') : n === 1 ? 'file' : 'files'}`
const docs = (n: number) => `${n} ${n === 1 ? 'document' : 'documents'}`
export const openInSource = (kind: SourceKind, toast: ReturnType<typeof useToast>) => toast({ text: `Opens ${SOURCE_HOST[kind]} in a new tab`, icon: ExternalLink })

/* Import: one connection per picked collection, each fills its own new folder a document at a time (C04) */
function startImport(space: string, kind: SourceKind, labels: string[], interval: Interval, extra: Partial<Connection> = {}) {
  for (const label of labels) {
    const titles = collection(kind, label)?.titles ?? []
    const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
    const folder = { id: `${space}-fsrc${id}`, name: folderNameFor(kind, label), count: 0, updated: 'Today', order: -1 }
    foldersOf(space).unshift(folder)
    const conn: Connection = { id, space, kind, label, folder: folder.id, status: 'importing', synced: 'Just now', interval, done: 0, total: titles.length, ...extra }
    set((s) => ({ connections: [...s.connections, conn] }))
    titles.forEach((t, k) => window.setTimeout(() => {
      if (!connById(id)) return
      set((s) => ({ items: [...s.items, sourceDoc(conn, t)] }))
      patch(id, k === titles.length - 1 ? { status: 'synced', synced: 'Just now', done: undefined, total: undefined } : { done: k + 1 })
    }, 500 + k * 450))
  }
}
/* Sync now: a moment of Syncing…, then anything new in the source comes in (the seeded Confluence space has one new page) */
export function syncNow(id: string) {
  const c = connById(id)
  if (!c || c.status === 'importing' || c.status === 'syncing') return
  patch(id, { status: 'syncing' })
  window.setTimeout(() => {
    const cur = connById(id)
    if (!cur) return
    const [next, ...rest] = cur.pending ?? []
    if (next) set((s) => ({ items: [...s.items, sourceDoc(cur, next)] }))
    patch(id, { status: 'synced', synced: 'Just now', pending: rest, errorSince: undefined })
  }, 1200)
}
const reconnect = (id: string) => { patch(id, { status: 'syncing' }); window.setTimeout(() => patch(id, { status: 'synced', synced: 'Just now', errorSince: undefined }), 1400) }
function disconnect(id: string, keep: boolean) {
  const c = connById(id)
  if (!c) return 0
  const n = docsOf(get().items, id).length
  set((s) => ({
    connections: s.connections.filter((x) => x.id !== id),
    items: s.items.map((i) => (i.source?.conn !== id || i.source.snapshot ? i : keep ? { ...i, source: { ...i.source, snapshot: today() } } : { ...i, trashed: true })),
  }))
  // Remove takes the empty folder with it; Keep leaves the folder with its snapshots
  if (!keep) { const list = foldersOf(c.space), k = list.findIndex((f) => f.id === c.folder); if (k >= 0) list.splice(k, 1) }
  return n
}

/* ---------- Space settings › Sources ---------- */
export type SourceFlow = { step: 'signin' | 'pick'; kind: SourceKind; edit?: string } | { step: 'disconnect'; conn: string }
const INTRO = (space: string) => `Bring in docs your team already keeps elsewhere. They arrive as documents in ${space} and stay up to date.`

export function SourcesTab({ space, spaceName, onFlow }: { space: string; spaceName: string; onFlow: (f: SourceFlow) => void }) {
  const all = useStore((s) => s.connections)
  const conns = all.filter((c) => c.space === space)
  const free = SOURCE_KINDS.filter((k) => !conns.some((c) => c.kind === k))
  const connect = (kind: SourceKind) => onFlow({ step: 'signin', kind })
  if (!conns.length || conns.every((c) => c.status === 'importing')) return (
    <div className="flex flex-col">
      <p className="text-[13px] leading-[19px] text-secondary mb-2">{INTRO(spaceName)}</p>
      {conns.map((c) => <ConnRow key={c.id} c={c} onFlow={onFlow} />)}
      {free.map((k) => <KindRow key={k} kind={k} onConnect={() => connect(k)} />)}
    </div>
  )
  return (
    <div className="flex flex-col">
      <div className="text-[12px] font-medium text-secondary pb-1">Connected</div>
      {conns.map((c) => <ConnRow key={c.id} c={c} onFlow={onFlow} />)}
      {free.length > 0 && <>
        <div className="text-[12px] font-medium text-secondary pt-5 pb-1">Add a source</div>
        {free.map((k) => <KindRow key={k} kind={k} onConnect={() => connect(k)} />)}
      </>}
    </div>
  )
}

function Row({ kind, name, detail, danger, children }: { kind: SourceKind; name: string; detail: ReactNode; danger?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-divider">
      <SourceTile kind={kind} />
      <span className="flex-1 min-w-0">
        <span data-tip={name} className="block text-[14px] font-medium truncate">{name}</span>
        <span className={cx('block text-[13px] truncate mt-0.5', danger ? 'text-danger' : 'text-secondary')}>{detail}</span>
      </span>
      <span className="flex items-center gap-1 shrink-0">{children}</span>
    </div>
  )
}
const KindRow = ({ kind, onConnect }: { kind: SourceKind; onConnect: () => void }) => (
  <Row kind={kind} name={SOURCE_NAME[kind]} detail={SOURCE_WHAT[kind]}><Btn size="sm" onClick={onConnect}>Connect</Btn></Row>
)

function ConnRow({ c, onFlow }: { c: Connection; onFlow: (f: SourceFlow) => void }) {
  const n = useStore((s) => docsOf(s.items, c.id).length)
  const folder = foldersOf(c.space).find((f) => f.id === c.folder)?.name ?? c.label
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const name = `${SOURCE_NAME[c.kind]} · ${c.label}`
  const cycle: Interval[] = ['15m', 'hour', 'day']
  const menu: MenuItem[] = [
    { label: 'Sync now', icon: RefreshCw, onClick: () => syncNow(c.id), disabled: c.status !== 'synced' },
    { label: 'Change what’s imported', icon: Pencil, onClick: () => onFlow({ step: 'pick', kind: c.kind, edit: c.id }) },
    { label: `Sync ${INTERVAL_LABEL[c.interval].toLowerCase()}`, icon: Clock, onClick: () => patch(c.id, { interval: cycle[(cycle.indexOf(c.interval) + 1) % cycle.length] }) },
    c.status === 'paused'
      ? { label: 'Resume syncing', icon: Play, onClick: () => patch(c.id, { status: 'synced', pausedBy: undefined }) }
      : { label: 'Pause syncing', icon: Pause, onClick: () => patch(c.id, { status: 'paused', pausedBy: 'you' }), disabled: c.status === 'error' },
    { label: `Open in ${SOURCE_NAME[c.kind]}`, icon: ExternalLink, onClick: () => openInSource(c.kind, toast) },
    { divider: true, label: '' },
    { label: 'Disconnect…', icon: Unlink, danger: true, onClick: () => onFlow({ step: 'disconnect', conn: c.id }) },
  ]
  const more = (
    <div className="relative">
      <button onClick={() => setOpen(!open)} aria-label="More actions" aria-expanded={open} className={cx('press size-8 rounded-[8px] flex items-center justify-center hover:bg-muted', open && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
      <AnimatePresence>{open && <Menu className="right-0 top-10" width={240} onClose={() => setOpen(false)} items={menu} />}</AnimatePresence>
    </div>
  )
  if (c.status === 'importing') {
    const pct = c.total ? Math.round(((c.done ?? 0) / c.total) * 100) : 0
    return (
      <Row kind={c.kind} name={name} detail={`Importing ${plural(c.kind, 2).split(' ')[1]} into “${folder}”`}>
        <span className="font-mono text-[12px] text-secondary mr-2.5">{c.done ?? 0} of {c.total}</span>
        <span className="w-24 h-1 rounded-full bg-muted overflow-hidden"><span className="block h-full rounded-full bg-rec-bright transition-[width] duration-300" style={{ width: `${Math.max(6, pct)}%` }} /></span>
      </Row>
    )
  }
  if (c.status === 'error') return (
    <Row kind={c.kind} name={name} danger detail={`Access expired on ${c.errorSince}. Reconnect to keep syncing`}>
      <Btn size="sm" className="mr-1" onClick={() => reconnect(c.id)}>Reconnect</Btn>{more}
    </Row>
  )
  if (c.status === 'paused') return (
    <Row kind={c.kind} name={name} detail={`${docs(n)} · Paused by ${c.pausedBy ?? 'you'}`}><span className="mr-1"><Badge tone="neutral">Paused</Badge></span>{more}</Row>
  )
  return (
    <Row kind={c.kind} name={name} detail={c.status === 'syncing' ? `${docs(n)} · Syncing…` : `${docs(n)} · Synced ${c.synced.toLowerCase()}`}>
      <button onClick={() => syncNow(c.id)} disabled={c.status === 'syncing'} aria-label="Sync now" className="press size-8 rounded-[8px] flex items-center justify-center hover:bg-muted disabled:hover:bg-transparent">
        {c.status === 'syncing' ? <Spinner size={16} /> : <Ic icon={RefreshCw} />}
      </button>
      {more}
    </Row>
  )
}

/* ---------- Connect / change / disconnect, shown in place of the settings dialog (C02, C03, C07) ---------- */
export function SourceFlowView({ space, flow, onFlow, onBack }: { space: string; flow: SourceFlow; onFlow: (f: SourceFlow) => void; onBack: () => void }) {
  if (flow.step === 'disconnect') return <DisconnectView id={flow.conn} onBack={onBack} />
  if (flow.step === 'signin') return <SignInView kind={flow.kind} onDone={() => onFlow({ ...flow, step: 'pick' })} onBack={onBack} />
  return <PickView space={space} kind={flow.kind} edit={flow.edit} onBack={onBack} />
}

function Head({ kind, title, onClose }: { kind: SourceKind; title: string; onClose: () => void }) {
  return (
    <div className="flex items-center gap-2.5">
      <SourceTile kind={kind} /><span className="flex-1 text-[18px] font-semibold truncate">{title}</span>
      <button onClick={onClose} aria-label="Back to settings" className="size-8 rounded-[8px] flex items-center justify-center hover:bg-muted"><Ic icon={X} /></button>
    </div>
  )
}

/* Sign-in to the source happens in its own popup; here it's a short wait */
function SignInView({ kind, onDone, onBack }: { kind: SourceKind; onDone: () => void; onBack: () => void }) {
  useEffect(() => { const t = window.setTimeout(onDone, 1100); return () => window.clearTimeout(t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Head kind={kind} title={`Connect ${SOURCE_NAME[kind]}`} onClose={onBack} />
      <div className="min-h-[240px] flex flex-col items-center justify-center gap-3 text-center">
        <Spinner size={20} />
        <div className="text-[14px] font-medium">Waiting for {SOURCE_NAME[kind]}…</div>
        <div className="text-[13px] text-secondary">Approve access in the {SOURCE_NAME[kind]} window that just opened.</div>
      </div>
      <div className="flex justify-end mt-5"><Btn kind="ghost" onClick={onBack}>Cancel</Btn></div>
    </>
  )
}

/* A dropdown that looks like the DS Select (outline) */
function Pick<V extends string>({ icon, value, options, onChange }: { icon: ReactNode; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  const [open, setOpen] = useState(false)
  const label = options.find((o) => o[0] === value)?.[1] ?? value
  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className={cx('w-full h-10 px-3 rounded-[8px] border border-line-strong bg-white flex items-center gap-2 text-[14px] text-left hover:border-line-hover', open && 'border-rec-bright ring-1 ring-rec-bright')}>
        {icon}<span className="flex-1 min-w-0 truncate">{label}</span><Ic icon={ChevronDown} className="text-secondary" />
      </button>
      <AnimatePresence>{open && <Menu className="left-0 top-11" width={240} onClose={() => setOpen(false)} items={options.map(([v, l]) => ({ label: l, checked: v === value, onClick: () => onChange(v) }))} />}</AnimatePresence>
    </div>
  )
}
const FieldL = ({ label, children }: { label: string; children: ReactNode }) => <div className="flex-1 min-w-0 flex flex-col gap-1.5"><span className="text-[13px] font-semibold">{label}</span>{children}</div>
const INTERVALS = Object.entries(INTERVAL_LABEL) as [Interval, string][]

function PickView({ space, kind, edit, onBack }: { space: string; kind: SourceKind; edit?: string; onBack: () => void }) {
  const all = useStore((s) => s.connections)
  const conns = all.filter((c) => c.space === space && c.kind === kind)
  const cur = edit ? conns.find((c) => c.id === edit) : undefined
  const repo = kind === 'github' || kind === 'bitbucket'
  const taken = conns.filter((c) => c.id !== edit).map((c) => c.label)
  const options = COLLECTIONS[kind].filter((c) => !taken.includes(c.label))
  const [picked, setPicked] = useState<string[]>(cur ? [cur.label] : options.length ? [options[0].label] : [])
  const [repoName, setRepoName] = useState(cur?.label ?? options[0]?.label ?? '')
  const [branch, setBranch] = useState(cur?.branch ?? 'main')
  const [path, setPath] = useState(cur?.path ?? 'docs/')
  const [interval, setInterval_] = useState<Interval>(cur?.interval ?? 'hour')
  const unit = kind === 'confluence' ? 'Confluence spaces' : kind === 'gdocs' ? 'Drive folders' : ''
  const total = repo ? (collection(kind, repoName)?.titles.length ?? 0) : picked.reduce((n, l) => n + (collection(kind, l)?.titles.length ?? 0), 0)
  const toggle = (l: string) => !cur && setPicked(picked.includes(l) ? picked.filter((x) => x !== l) : [...picked, l])
  const go = () => {
    if (cur) { patch(cur.id, { interval, ...(repo ? { branch, path } : {}) }); onBack(); return }
    startImport(space, kind, repo ? [repoName] : picked, interval, repo ? { branch, path } : {})
    onBack()
  }
  const account = kind === 'confluence' ? 'Signed in to acme.atlassian.net as Ihor Bilyi' : kind === 'gdocs' ? 'Signed in as ihor@acme.com' : 'Signed in as ihor-acme'
  return (
    <>
      <Head kind={kind} title={cur ? 'Change what’s imported' : `Import from ${SOURCE_NAME[kind]}`} onClose={onBack} />
      <div className="mt-5 flex flex-col gap-4">
        <div className="text-[13px] text-secondary">{account} · <button className="hover:text-ink underline-offset-2 hover:underline">Switch account</button></div>
        {repo ? <>
          <div className="flex gap-3">
            <FieldL label="Repository"><Pick icon={<SourceMark kind={kind} />} value={repoName} onChange={(v) => !cur && setRepoName(v)} options={(cur ? [cur.label] : options.map((o) => o.label)).map((l) => [l, l])} /></FieldL>
            <FieldL label="Branch"><Pick icon={<Ic icon={GitBranch} className="text-secondary" />} value={branch} onChange={setBranch} options={[['main', 'main'], ['develop', 'develop']]} /></FieldL>
          </div>
          <FieldL label="Folder">
            <label className="h-10 px-3 rounded-[8px] border border-line-strong flex items-center gap-2 focus-within:border-rec-bright focus-within:ring-1 focus-within:ring-rec-bright">
              <Ic icon={Folder} className="text-secondary" /><input value={path} onChange={(e) => setPath(e.target.value)} className="flex-1 min-w-0 outline-none text-[14px]" />
            </label>
            <span className="text-[12px] text-secondary">{total} Markdown files found in this folder</span>
          </FieldL>
        </> : (
          <div>
            <div className="text-[13px] font-semibold pb-1">{unit}</div>
            {(cur ? COLLECTIONS[kind].filter((c) => c.label === cur.label) : options).map((c) => (
              <label key={c.label} className={cx('flex items-center gap-3 py-2.5 border-b border-divider', cur ? 'cursor-default' : 'cursor-pointer')} onClick={(e) => { e.preventDefault(); toggle(c.label) }}>
                <Checkbox state={picked.includes(c.label) ? 'on' : 'off'} />
                <span className="flex-1 text-[14px]">{c.label}</span>
                <span className="text-[13px] text-secondary">{plural(kind, c.titles.length)}</span>
              </label>
            ))}
            {!options.length && !cur && <div className="text-[13px] text-secondary py-3">Everything here is already connected.</div>}
          </div>
        )}
        <div className="flex gap-3">
          <FieldL label="Put them in"><Pick icon={<Ic icon={Folder} className="text-secondary" />} value="f" onChange={() => {}} options={[['f', cur ? `“${foldersOf(space).find((f) => f.id === cur.folder)?.name ?? cur.label}”` : repo ? `New folder “${folderNameFor(kind, repoName)}”` : `Folder per ${kind === 'gdocs' ? 'Drive folder' : 'space'}`]]} /></FieldL>
          <FieldL label="Keep in sync"><Pick icon={<Ic icon={Clock} className="text-secondary" />} value={interval} onChange={setInterval_} options={INTERVALS} /></FieldL>
        </div>
        {!repo && !cur && <div className="rounded-[10px] bg-subtle px-3 py-2.5 text-[13px] leading-[19px] text-secondary">Imported {kind === 'confluence' ? 'pages' : 'docs'} are read-only here. Edit them in {SOURCE_NAME[kind]} and the change comes in on the next sync.</div>}
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn kind="ghost" onClick={onBack}>Cancel</Btn>
        <Btn kind="primary" disabled={!cur && !total} onClick={go}>{cur ? 'Save' : `Import ${plural(kind, total)}`}</Btn>
      </div>
    </>
  )
}

function DisconnectView({ id, onBack }: { id: string; onBack: () => void }) {
  const c = useConnection(id)
  const n = useStore((s) => docsOf(s.items, id).length)
  const [keep, setKeep] = useState(true)
  const toast = useToast()
  if (!c) return null
  const folder = foldersOf(c.space).find((f) => f.id === c.folder)?.name ?? c.label
  const choice = (on: boolean, title: string, desc: string, pick: () => void) => (
    <button onClick={pick} className={cx('w-full text-left flex gap-3 p-3.5 rounded-[12px] bg-white', on ? 'border-[1.5px] border-ink' : 'border border-line hover:border-line-hover')}>
      <span className={cx('mt-0.5 size-4 shrink-0 rounded-full bg-white', on ? 'border-[5px] border-rec-bright' : 'border-[1.5px] border-line-strong')} />
      <span className="flex-1"><span className="block text-[14px] font-medium">{title}</span><span className="block text-[13px] leading-[19px] text-secondary mt-0.5">{desc}</span></span>
    </button>
  )
  return (
    <>
      <Head kind={c.kind} title={`Disconnect ${SOURCE_NAME[c.kind]}?`} onClose={onBack} />
      <p className="mt-5 text-[13px] leading-[19px] text-secondary">{docs(n)[0].toUpperCase() + docs(n).slice(1)} in “{folder}” came from {SOURCE_NAME[c.kind]}. What should happen to them?</p>
      <div className="mt-4 flex flex-col gap-3">
        {choice(keep, 'Keep them as snapshots', 'They stay where they are, stop updating and become editable. Each keeps a link to the original.', () => setKeep(true))}
        {choice(!keep, 'Remove them', `All ${n} go to Trash. Shared links to them stop working.`, () => setKeep(false))}
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Btn kind="ghost" onClick={onBack}>Cancel</Btn>
        <Btn kind="danger" onClick={() => { const k = disconnect(id, keep); onBack(); if (!keep) toast({ text: `${docs(k)[0].toUpperCase() + docs(k).slice(1)} moved to Trash` }) }}>Disconnect</Btn>
      </div>
    </>
  )
}

/* ---------- On the space page and the document ---------- */
/* C08: source logo on a synced folder card (hidden while the card shows its checkbox) */
export function FolderSourceBadge({ folderId, hidden }: { folderId: string; hidden?: boolean }) {
  const c = useFolderConnection(folderId)
  if (!c || hidden) return null
  return <SourceTile kind={c.kind} size={20} className="absolute left-4 top-4 z-[5] shadow-[0_1px_3px_rgba(25,24,24,0.12)]" />
}

/* C09 / C10: the bar under a synced document's byline */
export function DocSourceBar({ it, admin }: { it: Item; admin: boolean }) {
  const c = useConnection(it.source?.conn)
  const toast = useToast()
  if (!it.source) return null
  const kind = it.source.kind, name = SOURCE_NAME[kind]
  const snap = it.source.snapshot
  const err = !snap && c?.status === 'error'
  const text = snap ? `Copy from ${name}, disconnected ${snap}. It no longer updates.`
    : err ? `Can’t sync from ${name}: access expired. Showing the version from ${c?.errorSince}.`
    : c?.status === 'paused' ? `Syncing from ${name} is paused. This is the version from ${c.synced.toLowerCase()}.`
    : `Lives in ${name}. Edit it there and changes show up here within ${c?.interval === 'day' ? 'a day' : c?.interval === '15m' ? '15 minutes' : 'an hour'}.`
  return (
    <div className="mt-6 rounded-[10px] bg-subtle pl-3 pr-3.5 py-2.5 flex items-center gap-2.5">
      <SourceMark kind={kind} />
      <span className={cx('flex-1 min-w-0 text-[13px] leading-[19px]', err ? 'text-danger' : 'text-secondary')}>{text}</span>
      {err && admin && c
        ? <button onClick={() => reconnect(c.id)} className="shrink-0 flex items-center gap-1 text-[13px] font-semibold hover:underline underline-offset-2"><Ic icon={RefreshCw} />Reconnect</button>
        : <button onClick={() => openInSource(kind, toast)} className="shrink-0 flex items-center gap-1 text-[13px] font-semibold hover:underline underline-offset-2">{snap ? 'Open original' : `Open in ${name}`}<Ic icon={ExternalLink} /></button>}
    </div>
  )
}
/* Synced (not a snapshot) = read-only here */
export const isSynced = (it: Item) => !!it.source && !it.source.snapshot
export const sourceLabel = (it: Item) => (it.source ? SOURCE_NAME[it.source.kind] : '')
