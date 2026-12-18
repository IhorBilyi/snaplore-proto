import { useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AppWindow, ArrowLeftRight, Check, Code2, Copy, Lock, ShieldCheck, Terminal, Unplug, type LucideIcon } from 'lucide-react'
import { me } from './data'
import { Avatar, Btn, Checkbox, Dialog, Ic, Logo, Quote, Spinner, T, cx, useToast } from './ui'
import { useStore } from './store'
import { PlanTag, openUpgrade, planAllows, planAtLeast } from './plans'

/* Settings › Integrations › AI clients (doc S15): connect an MCP client (Claude Code, Claude Desktop, GitHub Copilot),
   see its status and last use, disconnect it (revokes its tokens). Connecting ends on the OAuth consent page, where the
   person picks which companies the client can see and approves what it can do.
   Plans: Ask Snaplore and MCP come with Pro (your own content) and Team (all spaces you can open), as in the plan table.
   No backend: connections live in this module, so they survive switching tabs and reset on reload. */

export const MCP_URL = 'https://mcp.snaplore.com/mcp'

type ClientId = 'claude-code' | 'claude-desktop' | 'copilot'
type Scope = 'read' | 'ask' | 'drafts' | 'comment'
type Conn = { companies: string[]; scopes: Scope[]; since: string; last: string }

const CLIENTS: { id: ClientId; name: string; by: string; icon: LucideIcon; tile: string }[] = [
  { id: 'claude-code', name: 'Claude Code', by: 'Anthropic · terminal and IDE', icon: Terminal, tile: 'bg-tile-amber text-warning' },
  { id: 'claude-desktop', name: 'Claude Desktop', by: 'Anthropic · Mac and Windows app', icon: AppWindow, tile: 'bg-rec-subtle text-rec' },
  { id: 'copilot', name: 'GitHub Copilot', by: 'GitHub · VS Code agent mode', icon: Code2, tile: 'bg-tile-purple text-pro' },
]

/* Companies you belong to. Acme is the one you're in now. */
const COMPANIES = [
  { id: 'acme', name: 'Acme', letter: 'A', color: '#2e5bff', note: 'You’re here now' },
  { id: 'northwind', name: 'Northwind Studio', letter: 'N', color: '#0f7b6c', note: 'Member' },
]

const SCOPES: { id: Scope; title: string; text: (team: boolean) => string; required?: boolean }[] = [
  { id: 'read', title: 'Search and read', required: true, text: (team) => `Videos, guides and documents in ${team ? 'every space you can open' : 'your own library'}: titles, transcripts, chapters and text.` },
  { id: 'ask', title: 'Ask Snaplore', text: () => 'Ask questions and get answers with links to the exact chapter.' },
  { id: 'drafts', title: 'Create drafts', text: () => 'Write new documents as drafts in Private. It can’t publish or share them.' },
  { id: 'comment', title: 'Comment', text: () => 'Leave comments on videos and guides, shown as you with an AI label.' },
]
const SCOPE_SHORT: Record<Scope, string> = { read: 'Read', ask: 'Ask', drafts: 'Drafts', comment: 'Comment' }

/* ---------- tiny module store (so the consent page can sit outside Settings) ---------- */
type S = { conns: Partial<Record<ClientId, Conn>>; consent: ClientId | null }
const SEED_CONNS: S['conns'] = {
  'claude-code': { companies: ['acme'], scopes: ['read', 'ask'], since: 'Connected Dec 3', last: '4 minutes ago' },
  'claude-desktop': { companies: ['acme', 'northwind'], scopes: ['read', 'ask', 'drafts'], since: 'Connected Nov 21', last: 'Yesterday at 17:12' },
}
let st: S = { conns: SEED_CONNS, consent: null }
const subs = new Set<() => void>()
const put = (p: Partial<S>) => { st = { ...st, ...p }; subs.forEach((f) => f()) }
const useMcp = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => st)

/* Names of the AI clients connected right now (the guide Skill tab lists them) */
export const connectedClientNames = () => CLIENTS.filter((c) => st.conns[c.id]).map((c) => c.name)

/* Review panel jumps */
export const openConsent = (id: ClientId = 'claude-desktop') => put({ consent: id })
export const resetMcp = (connected = true) => put({ consent: null, conns: connected ? SEED_CONNS : {} })

/* ============ Settings › Account › AI clients ============ */
export function AiClients() {
  const plan = useStore((s) => s.plan)
  const { conns } = useMcp()
  const toast = useToast()
  const [setup, setSetup] = useState<ClientId | null>(null)
  const [drop, setDrop] = useState<ClientId | null>(null)
  const allowed = planAllows(plan, 'ask')
  const team = planAtLeast(plan, 'team')
  const name = (id: ClientId) => CLIENTS.find((c) => c.id === id)!.name

  return (
    <section className="w-[640px]">
      <p className="text-[14px] text-secondary">Use Snaplore from your AI assistant over MCP. Each client signs in as you and sees only what you can open{team ? '' : ' in your own library'}.</p>

      {!allowed ? (
        <div className="mt-4 rounded-[12px] border border-line p-5">
          <div className="flex items-center gap-2 text-[14px] font-semibold">Connect AI clients on Pro <PlanTag plan="Pro" /></div>
          <div className="text-[14px] text-secondary mt-1">Use your videos, guides and documents from Claude, Copilot and any other MCP client.</div>
          <Btn kind="primary" className="mt-4" onClick={() => openUpgrade('ask')}>Upgrade</Btn>
        </div>
      ) : <>
        <UrlRow />
        <div className="mt-2">
          {CLIENTS.map((c) => {
            const k = conns[c.id]
            return (
              <div key={c.id} className="flex items-center gap-3 py-3 border-b border-divider">
                <span className={cx('size-9 rounded-[8px] flex items-center justify-center shrink-0', c.tile)}><Ic icon={c.icon} /></span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2 text-[14px] font-medium">{c.name}{k && <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success"><span className="size-1.5 rounded-full bg-success" />Connected</span>}</span>
                  <span className="block text-[12px] text-secondary mt-0.5 truncate">
                    {k ? <>Last used {k.last} · {k.companies.map((id) => COMPANIES.find((x) => x.id === id)!.name).join(', ')} · {k.scopes.map((s) => SCOPE_SHORT[s]).join(', ')}</> : c.by}
                  </span>
                </span>
                {k
                  ? <Btn size="sm" icon={Unplug} onClick={() => setDrop(c.id)}>Disconnect</Btn>
                  : <Btn size="sm" kind="neutral" onClick={() => setSetup(c.id)}>Connect</Btn>}
              </div>
            )
          })}
        </div>
        <p className="text-[12px] text-secondary mt-3">Another MCP client? Add the server address above to it, then sign in when it asks.</p>
      </>}

      <SetupDialog id={setup} onClose={() => setSetup(null)} />

      <Dialog open={!!drop} onClose={() => setDrop(null)}>
        {drop && <>
          <div className="text-[16px] font-semibold">Disconnect {name(drop)}?</div>
          <div className="text-[13px] text-secondary mt-2">{name(drop)} loses access to Snaplore right away and its sign-in is revoked. Chats that already used Snaplore keep what they quoted. To use it again, connect it again.</div>
          <div className="flex justify-end gap-2 mt-5">
            <Btn onClick={() => setDrop(null)}>Cancel</Btn>
            <Btn kind="danger" onClick={() => { const c = { ...st.conns }; delete c[drop]; put({ conns: c }); toast({ text: `${name(drop)} disconnected`, icon: Unplug }); setDrop(null) }}>Disconnect</Btn>
          </div>
        </>}
      </Dialog>
    </section>
  )
}

function CopyBtn({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false)
  return (
    <Btn size="sm" kind="ghost" icon={done ? Check : Copy} className="shrink-0"
      onClick={() => { navigator.clipboard?.writeText(text).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 2000) }}>
      {done ? 'Copied' : label}
    </Btn>
  )
}

function CodeCopy({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button className="h-6 px-2 rounded-[6px] hover:bg-white/10 text-white/80 text-[12px] flex items-center gap-1.5"
      onClick={() => { navigator.clipboard?.writeText(text).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 2000) }}>
      <Ic icon={done ? Check : Copy} size={14} />{done ? 'Copied' : 'Copy'}
    </button>
  )
}

function UrlRow() {
  return (
    <div className="mt-4 h-11 pl-3 pr-1.5 rounded-[10px] bg-subtle border border-line flex items-center gap-3">
      <span className="text-[13px] text-secondary shrink-0">Server address</span>
      <span className="flex-1 min-w-0 truncate font-mono text-[13px]">{MCP_URL}</span>
      <CopyBtn text={MCP_URL} />
    </div>
  )
}

/* ---------- Connect: how to add Snaplore in that client, then wait for its sign-in ---------- */
const SETUP: Record<ClientId, { steps: string[]; code?: string; codeLabel?: string }> = {
  'claude-code': {
    steps: ['Run this in your terminal.', 'In Claude Code, type /mcp, pick snaplore and choose Authenticate.', 'Your browser opens Snaplore. Pick companies and allow access.'],
    code: `claude mcp add --transport http snaplore ${MCP_URL}`, codeLabel: 'Terminal',
  },
  'claude-desktop': {
    steps: ['In Claude Desktop, open Settings › Connectors and choose Add custom connector.', 'Name it Snaplore and paste the server address.', 'Click Connect. Your browser opens Snaplore: pick companies and allow access.'],
    code: MCP_URL, codeLabel: 'Server address',
  },
  copilot: {
    steps: ['In VS Code, add this to .vscode/mcp.json (or run MCP: Add Server).', 'Start the snaplore server from the file or the Copilot chat tools menu.', 'Your browser opens Snaplore. Pick companies and allow access.'],
    code: `{\n  "servers": {\n    "snaplore": {\n      "type": "http",\n      "url": "${MCP_URL}"\n    }\n  }\n}`, codeLabel: '.vscode/mcp.json',
  },
}

function SetupDialog({ id, onClose }: { id: ClientId | null; onClose: () => void }) {
  const c = id ? CLIENTS.find((x) => x.id === id)! : null
  const s = id ? SETUP[id] : null
  return (
    <Dialog open={!!id} onClose={onClose} width={520}>
      {c && s && <>
        <div className="flex items-center gap-3">
          <span className={cx('size-9 rounded-[8px] flex items-center justify-center shrink-0', c.tile)}><Ic icon={c.icon} /></span>
          <div className="text-[16px] font-semibold">Connect {c.name}</div>
        </div>
        <ol className="mt-5 flex flex-col gap-3">
          {s.steps.map((t, i) => (
            <li key={i} className="flex gap-3 text-[14px]">
              <span className="size-5 rounded-full bg-muted text-[12px] font-semibold flex items-center justify-center shrink-0 mt-px">{i + 1}</span>
              <span className="flex-1 min-w-0">
                {t}
                {i === 0 && s.code && (
                  <div className="mt-2 rounded-[10px] bg-inverse text-white">
                    <div className="h-8 pl-3 pr-1 flex items-center text-[12px] text-white/55">
                      <span className="flex-1">{s.codeLabel}</span>
                      <CodeCopy text={s.code} />
                    </div>
                    <pre className="px-3 pb-3 font-mono text-[12.5px] leading-[1.55] whitespace-pre overflow-x-auto thin-scroll">{s.code}</pre>
                  </div>
                )}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 pt-4 border-t border-divider flex items-center gap-2.5">
          <Spinner size={14} className="text-secondary" />
          <span className="flex-1 text-[13px] text-secondary">Waiting for {c.name} to sign in…</span>
          {/* Prototype: stands in for the client opening the browser */}
          <Btn size="sm" onClick={() => { onClose(); setTimeout(() => openConsent(c.id), 160) }}>Open sign-in page (demo)</Btn>
        </div>
      </>}
    </Dialog>
  )
}

/* ============ OAuth consent page: what opens in the browser when a client signs in ============ */
export function ConsentHost() {
  const { consent } = useMcp()
  const host = typeof document !== 'undefined' ? document.getElementById('app-root') : null
  if (!host) return null
  return createPortal(<AnimatePresence>{consent && <Consent key={consent} id={consent} />}</AnimatePresence>, host)
}

function Consent({ id }: { id: ClientId }) {
  const plan = useStore((s) => s.plan)
  const toast = useToast()
  const c = CLIENTS.find((x) => x.id === id)!
  const team = planAtLeast(plan, 'team')
  const prev = st.conns[id]
  const [companies, setCompanies] = useState<string[]>(prev?.companies ?? ['acme'])
  const [scopes, setScopes] = useState<Scope[]>(prev?.scopes ?? ['read', 'ask'])
  const [phase, setPhase] = useState<'ask' | 'busy' | 'done'>('ask')
  const flip = <X,>(l: X[], x: X) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])

  const allow = () => {
    setPhase('busy')
    setTimeout(() => {
      put({ conns: { ...st.conns, [id]: { companies, scopes, since: 'Connected just now', last: 'just now' } } })
      setPhase('done')
    }, 700)
  }
  const deny = () => { put({ consent: null }); toast({ text: `${c.name} wasn’t connected` }) }
  const back = () => { put({ consent: null }); toast({ text: `${c.name} connected`, icon: Check }) }

  return (
    <motion.div className="absolute inset-0 z-[96] bg-subtle overflow-y-auto thin-scroll" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={T.ui}>
      <div className="min-h-full flex flex-col items-center px-6 py-10">
        <Logo height={22} />
        <motion.div initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={T.modal}
          className="mt-8 w-[480px] bg-white rounded-[16px] border border-line shadow-[0_1px_2px_rgba(25,24,24,0.04),0_8px_24px_rgba(25,24,24,0.06)] overflow-hidden">
          {phase === 'done' ? (
            <div className="px-8 py-10 flex flex-col items-center text-center">
              <span className="size-12 rounded-full bg-success-subtle text-success flex items-center justify-center"><Ic icon={Check} size={22} /></span>
              <div className="mt-4 text-[20px] font-semibold tracking-[-0.2px]">{c.name} is connected</div>
              <div className="mt-1.5 text-[14px] text-secondary">You can close this tab and go back to {c.name}.</div>
              <Btn className="mt-6" onClick={back}>Back to Snaplore settings</Btn>
            </div>
          ) : <>
            <div className="px-8 pt-8 pb-6 flex flex-col items-center text-center">
              <div className="flex items-center gap-3">
                <span className={cx('size-12 rounded-[12px] flex items-center justify-center', c.tile)}><Ic icon={c.icon} size={22} /></span>
                <Ic icon={ArrowLeftRight} className="text-disabled" />
                <span className="size-12 rounded-[12px] bg-rec-subtle flex items-center justify-center"><Quote size={22} /></span>
              </div>
              <h1 className="mt-5 text-[20px] font-semibold tracking-[-0.2px] leading-[1.3]">{c.name} wants to use your Snaplore account</h1>
              <div className="mt-3 h-8 pl-1 pr-3 rounded-full bg-muted flex items-center gap-2 text-[13px]">
                <Avatar person={me} size={24} /><span className="font-medium">{me.name}</span><span className="text-secondary">{me.email}</span>
              </div>
            </div>

            <div className="px-8 pb-2">
              <div className="text-[13px] font-semibold">Companies it can see</div>
              <div className="mt-2 rounded-[10px] border border-line divide-y divide-divider">
                {COMPANIES.map((co) => (
                  <label key={co.id} className="h-12 px-3 flex items-center gap-3 cursor-pointer hover:bg-subtle first:rounded-t-[10px] last:rounded-b-[10px]">
                    <Checkbox state={companies.includes(co.id) ? 'on' : 'off'} onClick={(e) => { e.preventDefault(); setCompanies(flip(companies, co.id)) }} />
                    <span className="size-6 rounded-[6px] text-white text-[12px] font-semibold flex items-center justify-center" style={{ background: co.color }}>{co.letter}</span>
                    <span className="flex-1 text-[14px] font-medium">{co.name}</span>
                    <span className="text-[12px] text-secondary">{co.note}</span>
                  </label>
                ))}
              </div>
              {companies.length === 0 && <div className="mt-1.5 text-[12px] text-danger">Pick at least one company.</div>}

              <div className="mt-5 text-[13px] font-semibold">What it can do</div>
              <div className="mt-2 flex flex-col">
                {SCOPES.map((sc) => {
                  const on = sc.required || scopes.includes(sc.id)
                  return (
                    <label key={sc.id} className={cx('flex gap-3 py-2.5', !sc.required && 'cursor-pointer')}>
                      <span className="pt-0.5">{sc.required
                        ? <span className="size-4 rounded-[4px] bg-muted text-secondary flex items-center justify-center" data-tip="Needed to connect"><Ic icon={Lock} size={11} /></span>
                        : <Checkbox state={on ? 'on' : 'off'} onClick={(e) => { e.preventDefault(); setScopes(flip(scopes, sc.id)) }} />}</span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center gap-1.5 text-[14px] font-medium">{sc.title}</span>
                        <span className="block text-[13px] text-secondary mt-0.5">{sc.text(team)}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="mx-8 mt-3 mb-6 px-3 py-2.5 rounded-[10px] bg-subtle flex gap-2.5 text-[12.5px] text-secondary leading-[1.45]">
              <Ic icon={ShieldCheck} className="shrink-0 mt-px" />
              <span>It can’t change sharing, delete anything or see your password. It only sees what you can open. Disconnect it any time in Settings › AI clients.</span>
            </div>

            <div className="px-8 py-4 border-t border-divider flex items-center gap-2">
              <span className="flex-1 text-[12px] text-secondary truncate">Redirects to {c.name}</span>
              <Btn onClick={deny} disabled={phase === 'busy'}>Cancel</Btn>
              <Btn kind="primary" onClick={allow} loading={phase === 'busy'} disabled={companies.length === 0 || phase === 'busy'}>Allow access</Btn>
            </div>
          </>}
        </motion.div>
        {phase !== 'done' && <div className="mt-5 text-[12px] text-secondary">Not you? <button className="text-ink font-medium hover:underline underline-offset-2" onClick={deny}>Use another account</button></div>}
      </div>
    </motion.div>
  )
}

