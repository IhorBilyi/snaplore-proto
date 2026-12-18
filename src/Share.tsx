import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, AppWindow, RefreshCw, Languages, MessageSquare, Pencil, ArrowLeft, Check, ChevronDown, ChevronRight, Download, ExternalLink, Eye, FileText, Globe, Link2, Lock, Presentation, Printer, QrCode, Users, Video, X } from 'lucide-react'
import { PlanTag, openUpgrade, planAllows } from './plans'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { people, roleOf, type Item, type ShareFormats, type ShareRole } from './data'
import { sourceOf } from './languages'
import { hasChanges, markShared, pubAt, when } from './docs'
import { Avatar, Btn, EASE_OUT, Ic, Swap, T, Logo, PlayIcon, Quote, Spinner, Toggle, cx, useOutside, useToast } from './ui'
import { get, go, set, updateItem, useStore } from './store'

/* Share popover v3 (Figma: Share states SH01–SH18). Dec 11: three format chips (Video, Article, Slides) pick what the link opens; a Guide = video + article + slides. */
type Fmt = 'video' | 'guide' | 'article' | 'slides'
const FORMATS: { k: Fmt; label: string; icon: typeof Globe }[] = [
  { k: 'video', label: 'Video', icon: Video },
  { k: 'article', label: 'Article', icon: FileText },
  { k: 'slides', label: 'Slides', icon: Presentation },
]
type Fm = Required<ShareFormats>
const NO_GROUPS: string[] = []
/* Can review (doc G7, R1): one role for everyone who opens the link */
const ROLES: { r: ShareRole; label: string; sub: string; icon: typeof Globe }[] = [
  { r: 'view', label: 'Can view', sub: 'Watch and read', icon: Eye },
  { r: 'review', label: 'Can review', sub: 'Watch, read and comment', icon: MessageSquare },
  { r: 'edit', label: 'Can edit', sub: 'Change chapters, article and slides', icon: Pencil },
]
type Access = 'Anyone with the link' | 'Only people at Acme' | 'Only invited people'
const access: { a: Access; icon: typeof Globe; sub: string }[] = [
  { a: 'Anyone with the link', icon: Globe, sub: 'No sign-in needed' },
  { a: 'Only people at Acme', icon: Users, sub: 'Signed in with an @acme.com account' },
  { a: 'Only invited people', icon: Lock, sub: 'Only the people and groups you add' },
]

export function SharePopover({ item, onClose, onPublish, className, guide }: { item: Item; onClose: () => void; onPublish?: () => void; className?: string; guide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  const offline = useStore((s) => s.sim.offline)
  const toast = useToast()
  const [view, setView] = useState<'main' | 'embed' | 'qr'>('main')
  /* Version B plans: QR codes come with Team */
  const qrOk = useStore((s) => planAllows(s.plan, 'qr'))
  const [link, setLink] = useState<'creating' | 'ready' | 'error' | 'copied'>('creating')
  /* Doc S18: groups this item is shared with (also listed in Settings › Groups › Access) */
  const itemGroups = useStore((s) => s.itemGroups[item.id]) ?? NO_GROUPS
  const allGroups = useStore((s) => s.groups)
  const [acc, setAcc] = useState<Access>(() => (get().itemGroups[item.id]?.length ? 'Only invited people' : 'Anyone with the link'))
  const [accOpen, setAccOpen] = useState(false)
  const [roleOpen, setRoleOpen] = useState(false)
  /* Doc S8: the public link can be turned off and reset (new address, the old one stops working) */
  const [resetAsk, setResetAsk] = useState(false)
  const pub = acc === 'Anyone with the link'
  const off = pub && !!item.linkOff
  const resetLink = () => {
    const base = item.slug.replace(/-[a-z0-9]{4}$/, '')
    updateItem(item.id, { slug: `${base}-${Math.random().toString(36).slice(2, 6)}`, linkOff: false })
    setResetAsk(false)
    toast({ text: 'New link ready. The old one no longer works.', icon: RefreshCw })
  }
  const role = roleOf(item)
  const roleLabel = ROLES.find((x) => x.r === role)!.label
  /* Can edit needs a sign-in: an open link drops back to Can review */
  const pickAccess = (a: Access) => { setAcc(a); setAccOpen(false); if (a === 'Anyone with the link' && role === 'edit') updateItem(item.id, { shareRole: 'review' }) }
  /* Version B plans: the “Made with Snaplore” mark is Free's only */
  const pro = useStore((s) => !planAllows(s.plan, 'madeWithMark'))
  const [invite, setInvite] = useState('')
  const [invited, setInvited] = useState<string[]>([])
  const isArticle = item.kind === 'article'
  const fm: Fm = isArticle
    ? { video: false, guide: false, article: true, slides: false }
    : { video: true, article: true, slides: false, ...item.share, guide: false } as Fm
  const none = !FORMATS.some((f) => fm[f.k])
  const toggle = (k: Fmt) => updateItem(item.id, { share: { ...fm, [k]: !fm[k] } })

  useEffect(() => { const t = setTimeout(() => setLink(offline ? 'error' : 'ready'), 700); return () => clearTimeout(t) }, [offline])
  /* Publish changes (Ihor Dec 16): creating a document's link shares it; from then on the link shows what's published */
  useEffect(() => { if (isArticle && link === 'ready') markShared(item.id) }, [isArticle, link, item.id])
  const pending = isArticle && hasChanges(item)
  const url = `snaplore.com/r/${item.slug}${fm.article && !fm.video && !fm.guide && !isArticle ? '?view=article' : ''}`
  const copy = () => { navigator.clipboard?.writeText('https://' + url).catch(() => {}); setLink('copied'); setTimeout(() => setLink('ready'), 2000) }
  const AccIcon = access.find((x) => x.a === acc)!.icon

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -3, scale: 0.98, transition: T.exit }} transition={T.ui}
      style={{ transformOrigin: 'top right' }} onClick={(e) => e.stopPropagation()}
      className={cx('absolute z-[60] bg-white rounded-[16px] shadow-popup border border-line text-left transition-[width] duration-200', view === 'embed' ? 'w-[560px]' : 'w-[400px]', className)}>
      <AnimatePresence mode="wait" initial={false}>
        {view === 'main' ? (
          <motion.div key="main" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18, ease: EASE_OUT }} >
            {/* Preview (Ihor Dec 16): see the link the way a recipient will, with the formats and access picked here */}
            <Header title="Share" onClose={onClose} extra={
              <button disabled={none} onClick={() => { onClose(); startSharePreview(item.id, acc === 'Anyone with the link' ? 'link' : 'teammate') }}
                data-tip={acc === 'Anyone with the link' ? 'See what anyone with the link sees' : 'See what your teammates see'}
                className="press h-8 pl-2 pr-2.5 rounded-[6px] hover:bg-muted flex items-center gap-1.5 text-[13px] font-medium text-ink disabled:opacity-45 disabled:hover:bg-transparent shrink-0">
                <Ic icon={Eye} size={16} />Preview
              </button>
            } />
            <div className="px-4 pt-3 pb-4">
            {/* Share options: format chips + link card, grouped tight */}
            <div className="flex flex-col gap-2">
            {!isArticle && <FormatChips fm={fm} onToggle={toggle} />}
            {/* D04 (Figma Share/Unpublished note 1529:3758): your edits aren't on the link yet */}
            {pending && (
              <div className="rounded-[10px] bg-subtle border border-line p-3 flex items-center gap-3">
                <span className="size-2 rounded-full bg-rec-bright shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold">You have unpublished changes</div>
                  <div className="text-[13px] text-secondary">The link still shows the version published {when(pubAt(item))}.</div>
                </div>
                {onPublish && <Btn size="sm" onClick={() => { onClose(); onPublish() }}>Publish</Btn>}
              </div>
            )}
            {/* Link card */}
            <div className="rounded-[12px] bg-muted p-3">
              <div className="flex items-center gap-3">
                <span className="size-8 rounded-[8px] bg-white border border-line flex items-center justify-center shrink-0"><Ic icon={AccIcon} /></span>
                <div className="relative flex-1 min-w-0">
                  <button onClick={() => setAccOpen(!accOpen)} className="flex items-center gap-1 text-[14px] font-medium hover:text-secondary max-w-full">
                    <span className="truncate">{acc}</span><Ic icon={ChevronDown} size={15} className={cx('transition-transform', accOpen && 'rotate-180')} />
                  </button>
                  <button onClick={() => setRoleOpen(!roleOpen)} aria-label={`People with the link: ${roleLabel}`} className="flex items-center gap-0.5 text-[12px] font-medium hover:text-secondary">
                    {roleLabel}<Ic icon={ChevronDown} size={12} className={cx('text-secondary transition-transform', roleOpen && 'rotate-180')} />
                  </button>
                  <AnimatePresence>{accOpen && <AccessMenu value={acc} onPick={pickAccess} onClose={() => setAccOpen(false)} />}</AnimatePresence>
                  <AnimatePresence>{roleOpen && <RoleMenu value={role} open={acc === 'Anyone with the link'} onPick={(r) => { updateItem(item.id, { shareRole: r }); setRoleOpen(false) }} onClose={() => setRoleOpen(false)} />}</AnimatePresence>
                </div>
                <button disabled={none || off || link === 'creating' || link === 'error'} onClick={copy}
                  className={cx('press h-10 px-[14px] rounded-[8px] flex items-center gap-2 text-[14px] font-medium text-white transition-colors shrink-0',
                    none || off || link === 'error' ? 'bg-[#e9a497] cursor-not-allowed' : link === 'creating' ? 'bg-rec opacity-70' : 'bg-rec hover:bg-rec-hover active:bg-rec-pressed')}>
                  <Swap k={link === 'creating' ? 'c' : link === 'copied' ? 'ok' : 'l'}>{link === 'creating' ? <Spinner size={16} /> : <Ic icon={link === 'copied' ? Check : Link2} size={16} />}</Swap>
                  {link === 'copied' ? 'Copied' : link === 'creating' ? 'Creating link…' : 'Copy link'}
                </button>
              </div>
              {none && <div className="text-[12px] text-secondary mt-2.5">Pick at least one format first.</div>}
              {pub && link !== 'creating' && link !== 'error' && (
                <div className="mt-3 pt-3 border-t border-line flex items-center gap-2.5">
                  <Toggle on={!off} onChange={(v) => { updateItem(item.id, { linkOff: !v }); setResetAsk(false) }} />
                  {resetAsk ? (<>
                    <span className="flex-1 min-w-0 text-[12px] text-secondary">Make a new link? The old one stops working.</span>
                    <button onClick={() => setResetAsk(false)} className="text-[12px] font-medium text-secondary hover:text-ink">Cancel</button>
                    <button onClick={resetLink} className="text-[12px] font-medium text-rec hover:text-rec-hover">Reset</button>
                  </>) : (<>
                    <span className={cx('flex-1 min-w-0 truncate text-[12px]', off ? 'text-secondary' : 'font-mono text-secondary')} title={off ? undefined : 'https://' + url}>{off ? 'Link is off. Nobody can open it.' : url}</span>
                    <button onClick={() => setResetAsk(true)} data-tip="Make a new link. The old one stops working" className="h-7 px-2 rounded-[6px] flex items-center gap-1 text-[12px] font-medium hover:bg-white shrink-0"><Ic icon={RefreshCw} size={13} />Reset link</button>
                  </>)}
                </div>
              )}
              {link === 'error' && !none && (
                <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-danger">
                  <Ic icon={AlertTriangle} size={14} /><span className="flex-1">Couldn’t create a link. Check your connection.</span>
                  <button onClick={() => { setLink('creating'); setTimeout(() => setLink('ready'), 800) }} className="font-medium text-ink hover:underline">Try again</button>
                </div>
              )}
              {acc === 'Only invited people' && (() => {
                const q = invite.trim().toLowerCase()
                const gSugg = q ? allGroups.filter((g) => g.name.toLowerCase().includes(q) && !itemGroups.includes(g.id)).slice(0, 3) : []
                const setGroups = (ids: string[]) => set((s) => ({ itemGroups: { ...s.itemGroups, [item.id]: ids } }))
                const addGroup = (id: string) => { setGroups([...itemGroups, id]); setInvite('') }
                const addTyped = () => { if (!invite.trim()) return; if (gSugg[0] && gSugg[0].name.toLowerCase().startsWith(q)) { addGroup(gSugg[0].id); return } setInvited([...invited, invite.trim()]); setInvite('') }
                return (
                <div className="mt-3">
                  <div className="relative flex gap-2">
                    <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Add people, groups or emails"
                      onKeyDown={(e) => { if (e.key === 'Enter') addTyped() }}
                      className="flex-1 h-9 rounded-[8px] border border-line-strong bg-white px-3 text-[13px] outline-none focus:border-rec-bright min-w-0" />
                    <Btn size="sm" className="h-9" kind={invite.trim() ? 'primary' : 'secondary'} disabled={!invite.trim()} onClick={addTyped}>Invite</Btn>
                    {gSugg.length > 0 && (
                      <div className="absolute left-0 right-0 top-10 z-20 rounded-[10px] border border-line bg-white p-1 shadow-[0_8px_24px_rgba(25,24,24,0.12)]">
                        {gSugg.map((g) => (
                          <button key={g.id} onClick={() => addGroup(g.id)} className="w-full flex items-center gap-2.5 h-10 px-2 rounded-[8px] text-left hover:bg-subtle">
                            <Avatar person={{ initials: '', color: 'grey', icon: Users }} size={24} />
                            <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium truncate">{g.name}</span><span className="block text-[11px] text-secondary truncate">Group · {g.people.length} {g.people.length === 1 ? 'person' : 'people'}</span></span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {(invited.length > 0 || itemGroups.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {itemGroups.map((gid) => { const g = allGroups.find((x) => x.id === gid); return g && (
                        <span key={gid} className="h-6 pl-1 pr-1.5 rounded-full bg-white border border-line flex items-center gap-1.5 text-[12px] font-medium">
                          <Avatar person={{ initials: '', color: 'grey', icon: Users }} size={16} />{g.name}
                          <button aria-label={`Remove ${g.name}`} onClick={() => setGroups(itemGroups.filter((x) => x !== gid))}><Ic icon={X} size={12} /></button>
                        </span>
                      ) })}
                      {invited.map((e, i) => {
                        const p = Object.values(people).find((x) => x.email === e || x.name.toLowerCase().startsWith(e.toLowerCase()))
                        return <span key={i} className="h-6 pl-1 pr-1.5 rounded-full bg-white border border-line flex items-center gap-1.5 text-[12px] font-medium">
                          <Avatar person={p ?? { initials: e[0].toUpperCase(), color: 'grey' }} size={16} />{p?.name ?? e}
                          <button onClick={() => setInvited(invited.filter((_, j) => j !== i))}><Ic icon={X} size={12} /></button>
                        </span>
                      })}
                    </div>
                  )}
                </div>
              )})()}
            </div>
            {/* Link language (doc G7, R1): the same setting as Guide ··· › Languages (item.langAuto) */}
            {(guide ?? item.entity === 'guide') && <LinkLanguage item={item} onManage={() => { onClose(); window.dispatchEvent(new Event('snaplore:languages')) }} />}
            </div>
            </div>
            {/* More ways: grey band, set apart from the link */}
            <div className="bg-subtle border-t border-line-strong rounded-b-[15px] px-1 pt-2 pb-3 flex flex-col">
              <WayRow icon={AppWindow} label="Embed on a website" disabled={none} onClick={() => setView('embed')} />
              <WayRow icon={QrCode} label="Print a QR code" disabled={none} tag={qrOk ? undefined : 'Team'} onClick={() => (qrOk ? setView('qr') : openUpgrade('qr', () => setView('qr')))} />
              {/* Version B Export, for documents: the whole page as a PDF, or on paper */}
              {isArticle && <WayRow icon={Download} label="Download as PDF" onClick={() => toast({ text: `Downloaded ${item.slug}.pdf`, icon: Download })} />}
              {isArticle && <WayRow icon={Printer} label="Print" onClick={() => toast({ text: 'Opening print dialog', icon: Printer })} />}
              <div className="px-3 pt-2"><WatermarkLine pro={pro} onUpgrade={() => openUpgrade('mark')} /></div>
            </div>
          </motion.div>
        ) : view === 'embed' ? (
          <motion.div key="embed" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
            <EmbedView item={item} fm={fm} onToggle={isArticle ? undefined : toggle} pro={pro} onBack={() => setView('main')} onClose={onClose} />
          </motion.div>
        ) : (
          <motion.div key="qr" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
            <QrView item={item} url={url} fm={fm} onToggle={isArticle ? undefined : toggle} onBack={() => setView('main')} onClose={onClose} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* Header (Figma Share/Popover header): full width, padding 12 / 8 / 0 / 16 (8 left with a back button),
   small ghost buttons so the ✕ and ← line up with the 16 content edge. */
const HdrBtn = ({ icon, label, onClick }: { icon: typeof X; label: string; onClick: () => void }) => (
  <button onClick={onClick} className="size-8 rounded-[6px] hover:bg-muted flex items-center justify-center shrink-0" aria-label={label}><Ic icon={icon} className="text-secondary" /></button>
)
function Header({ title, onBack, onClose, extra }: { title: string; onBack?: () => void; onClose: () => void; extra?: ReactNode }) {
  return (
    <div className={cx('pt-3 pr-2 flex items-center gap-2', onBack ? 'pl-2' : 'pl-4')}>
      {onBack && <HdrBtn icon={ArrowLeft} label="Back" onClick={onBack} />}
      <div className="flex-1 text-[18px] font-semibold tracking-[-0.005em] leading-8">{title}</div>
      {extra}
      <HdrBtn icon={X} label="Close" onClick={onClose} />
    </div>
  )
}

/* Format chips (Figma Format chip 630:1452): one row of 3, in the popover and the wider Embed view */
function FormatChips({ fm, onToggle }: { fm: Fm; onToggle: (k: Fmt) => void; row?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {FORMATS.map((f) => <FormatChip key={f.k} on={fm[f.k]} icon={f.icon} label={f.label} onClick={() => onToggle(f.k)} />)}
    </div>
  )
}
function FormatChip({ on, icon, label, onClick }: { on: boolean; icon: typeof Globe; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} role="checkbox" aria-checked={on}
      className={cx('h-10 pl-3 pr-3.5 rounded-[10px] border flex items-center gap-2 text-[14px] font-medium text-ink transition-colors min-w-0',
        on ? 'bg-muted border-transparent hover:bg-muted-hover' : 'bg-white border-line-strong hover:bg-subtle hover:border-line-hover')}>
      <span className={cx('size-4 rounded-[4px] flex items-center justify-center shrink-0 transition-colors', on ? 'bg-rec text-white' : 'bg-white border-[1.5px] border-line-hover')}>
        {on && <Check size={12} strokeWidth={2.5} />}
      </span>
      <Ic icon={icon} className="text-ink shrink-0" /><span className="truncate">{label}</span>
    </button>
  )
}

function AccessMenu({ value, onPick, onClose }: { value: Access; onPick: (a: Access) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.99, transition: T.exit }} transition={T.pop} style={{ transformOrigin: 'top left' }}
      className="absolute left-0 top-11 z-10 w-[300px] bg-white rounded-[12px] shadow-menu border border-line p-1">
      {access.map((x) => (
        <button key={x.a} onClick={() => onPick(x.a)} className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] hover:bg-muted text-left">
          <Ic icon={x.icon} className="mt-0.5" />
          <span className="flex-1"><span className="block text-[14px] font-medium">{x.a}</span><span className="block text-[12px] text-secondary">{x.sub}</span></span>
          {x.a === value && <Ic icon={Check} className="text-rec-bright mt-0.5" />}
        </button>
      ))}
    </motion.div>
  )
}

function RoleMenu({ value, open, onPick, onClose }: { value: ShareRole; open: boolean; onPick: (r: ShareRole) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.99, transition: T.exit }} transition={T.pop} style={{ transformOrigin: 'top left' }}
      className="absolute left-0 top-11 z-10 w-[300px] bg-white rounded-[12px] shadow-menu border border-line p-1">
      {ROLES.map((x) => {
        const off = open && x.r === 'edit'
        return (
          <button key={x.r} disabled={off} onClick={() => onPick(x.r)} className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[8px] hover:bg-muted disabled:hover:bg-transparent disabled:text-disabled text-left">
            <Ic icon={x.icon} className="mt-0.5" />
            <span className="flex-1"><span className="block text-[14px] font-medium">{x.label}</span><span className={cx('block text-[12px]', off ? 'text-disabled' : 'text-secondary')}>{off ? 'Only for people at Acme or invited people' : x.sub}</span></span>
            {x.r === value && <Ic icon={Check} className="text-rec-bright mt-0.5" />}
          </button>
        )
      })}
    </motion.div>
  )
}

function LinkLanguage({ item, onManage }: { item: Item; onManage: () => void }) {
  const langs = (item.langs ?? []).map((l) => l.name)
  const none = langs.length === 0
  const on = !none && item.langAuto !== false
  const list = [...langs, sourceOf(item)]
  const sub = none ? 'No translations yet.' : on ? `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}, from their browser` : `Everyone gets ${sourceOf(item)}`
  return (
    <div className="rounded-[12px] border border-line px-3 py-2.5 flex items-center gap-3">
      <Ic icon={Languages} className="text-secondary" />
      <div className="flex-1 min-w-0 text-[13px] leading-[18px]">
        <div className={cx('font-medium', none && 'text-secondary')}>Open in the reader’s language</div>
        <div className="text-[12px] text-secondary">{sub}{!on && <> <button onClick={onManage} className="text-rec font-medium hover:text-rec-hover">{none ? 'Add a language' : 'Languages…'}</button></>}</div>
      </div>
      <Toggle on={on} disabled={none} onChange={(v) => updateItem(item.id, { langAuto: v })} />
    </div>
  )
}

function WayRow({ icon, label, onClick, disabled, tag }: { icon: typeof Globe; label: string; onClick: () => void; disabled?: boolean; tag?: string }) {
  return (
    <button disabled={disabled} onClick={onClick} className="h-12 px-3 rounded-[10px] flex items-center gap-3 hover:bg-muted disabled:opacity-45 disabled:hover:bg-transparent text-left">
      <span className="size-8 rounded-[8px] bg-white border border-line flex items-center justify-center"><Ic icon={icon} /></span>
      <span className="flex-1 text-[14px] font-medium">{label}</span>
      {tag && <PlanTag plan={tag} />}
      <Ic icon={ChevronRight} className="text-secondary" />
    </button>
  )
}

function WatermarkLine({ pro, onUpgrade }: { pro: boolean; onUpgrade: () => void }) {
  return pro
    ? <div className="text-[12px] text-secondary">No watermark on shared videos</div>
    : <div className="text-[12px] text-secondary">Watermark on · <button onClick={onUpgrade} className="text-rec font-medium hover:underline">Upgrade</button> to remove it</div>
}

/* ---------- Embed ---------- */
function EmbedView({ item, fm, onToggle, pro, onBack, onClose }: { item: Item; fm: Fm; onToggle?: (k: Fmt) => void; pro: boolean; onBack: () => void; onClose: () => void }) {
  const [chapters, setChapters] = useState(true)
  const [fit, setFit] = useState(true)
  const [copied, setCopied] = useState(false)
  const vid = fm.video || fm.guide
  const kind = vid && fm.article ? 'both' : vid ? 'video' : 'article'
  const n = item.chapters.length
  const code = `<iframe src="https://snaplore.com/embed/${item.slug}?view=${kind}${chapters ? '' : '&chapters=0'}" ${fit ? 'width="100%"' : 'width="640"'} style="aspect-ratio:16/9" allowfullscreen></iframe>`
  return (
    <>
    <Header title="Embed" onBack={onBack} onClose={onClose} />
    <div className="px-4 pt-3 pb-4 flex flex-col gap-4">
      {onToggle && <FormatChips fm={fm} onToggle={onToggle} row />}
      <div className="rounded-[12px] bg-subtle p-3">
        <div className={cx('mx-auto transition-all', fit ? 'w-full' : 'w-[78%]')}>
          {kind !== 'article' ? (
            <div className="rounded-[8px] overflow-hidden border border-line bg-black">
              <div className="relative aspect-video">
                <img src={n ? item.chapters[0].img : item.img} className="absolute inset-0 size-full object-cover object-top" />
                <span className="absolute inset-0 flex items-center justify-center"><span className="size-9 rounded-full bg-[#191818cc] flex items-center justify-center"><PlayIcon size={14} /></span></span>
                {!pro && <span className="absolute left-1.5 bottom-1.5 bg-white rounded-[3px] px-1 py-[2px]"><img src="./logo.svg" className="h-[6px]" /></span>}
              </div>
              <div className="h-5 px-2 flex items-center gap-[2px] bg-inverse">
                {(chapters && n ? item.chapters : [item.chapters[0]]).map((_, i) => <span key={i} className={cx('h-[2px] flex-1 rounded-full', i === 0 ? 'bg-rec-bright' : 'bg-white/30')} />)}
              </div>
              {kind === 'both' && (
                <div className="bg-white px-2.5 py-2 flex items-center gap-1.5 text-[11px] font-medium"><Ic icon={FileText} size={12} /><span className="flex-1 truncate">{item.kind === 'article' ? 'Read the document' : 'Read the article'}</span><Ic icon={ExternalLink} size={11} className="text-secondary" /></div>
              )}
            </div>
          ) : (
            <div className="rounded-[8px] border border-line bg-white p-3 flex gap-3">
              {chapters && n > 0 && (
                <div className="w-[90px] shrink-0 border-r border-line pr-2 flex flex-col gap-1">
                  <div className="text-[8px] font-semibold tracking-[0.4px] text-secondary">CONTENTS</div>
                  {item.chapters.slice(0, 4).map((c, i) => <div key={c.id} className={cx('text-[9px] truncate pl-1 border-l', i === 0 ? 'border-rec-bright text-ink' : 'border-transparent text-secondary')}>{i + 1}. {c.title}</div>)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div data-tip={item.title} className="text-[12px] font-semibold truncate">{item.title}</div>
                <div className="h-1.5 rounded bg-muted mt-2 w-[92%]" /><div className="h-1.5 rounded bg-muted mt-1.5 w-[80%]" /><div className="h-1.5 rounded bg-muted mt-1.5 w-[86%]" />
                <div className="mt-2 aspect-[16/7] rounded-[4px] overflow-hidden border border-line"><img src={n ? item.chapters[0].img : item.img} className="size-full object-cover object-top" /></div>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="h-10 rounded-[8px] border border-line-strong flex items-stretch overflow-hidden">
        <div className="flex-1 flex items-center px-3 font-mono text-[12px] truncate min-w-0 text-secondary">{code}</div>
        <button onClick={() => { navigator.clipboard?.writeText(code).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
          className="px-3 flex items-center gap-1.5 text-[13px] font-medium text-white transition-colors bg-rec hover:bg-rec-hover active:bg-rec-pressed">
          <Swap k={copied ? 'y' : 'n'} className="gap-1.5"><Ic icon={copied ? Check : Link2} size={15} />{copied ? 'Copied' : 'Copy code'}</Swap>
        </button>
      </div>
      <div className="flex flex-col gap-3">
        {n > 0 && <label className="flex items-center justify-between text-[14px]">{kind === 'article' ? 'Show contents' : 'Show chapters'}<Toggle on={chapters} onChange={setChapters} /></label>}
        <label className="flex items-center justify-between text-[14px]">Fit to page width<Toggle on={fit} onChange={setFit} /></label>
      </div>
    </div>
    </>
  )
}

/* ---------- QR poster ---------- */
function QrView({ item, url, fm, onToggle, onBack, onClose }: { item: Item; url: string; fm: Fm; onToggle?: (k: Fmt) => void; onBack: () => void; onClose: () => void }) {
  const toast = useToast()
  const picked = FORMATS.filter((f) => fm[f.k]).map((f) => f.label)
  const opens = picked.length ? picked.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'nothing yet'
  return (
    <>
    <Header title="QR code" onBack={onBack} onClose={onClose} />
    <div className="px-4 pt-3 pb-4 flex flex-col gap-4">
      {onToggle && <FormatChips fm={fm} onToggle={onToggle} />}
      <div className="rounded-[12px] bg-subtle p-4 flex justify-center">
        <div className="w-[220px] bg-white rounded-[10px] shadow-menu px-5 pt-4 pb-5 flex flex-col items-center text-center">
          <Logo height={14} />
          <div className="text-[15px] font-semibold mt-4 leading-tight">Scan for a quick guide</div>
          <div className="mt-3 p-2 rounded-[8px] border border-line"><QrCodeArt seed={item.slug} size={132} /></div>
          <div className="text-[12px] font-medium mt-3 line-clamp-2">{item.title}</div>
          <div className="text-[10px] text-secondary font-mono mt-1 truncate max-w-full">{url}</div>
        </div>
      </div>
      <div className="text-[12px] text-secondary -mt-1">The code opens {opens}. A4 poster, ready to print.</div>
      <div className="grid grid-cols-2 gap-2">
        <Btn icon={Printer} onClick={() => toast({ text: 'Opening print dialog', icon: Printer })}>Print</Btn>
        <Btn kind="primary" icon={Download} disabled={!picked.length} onClick={() => toast({ text: 'Downloaded qr-poster.pdf', icon: Download })}>Download PDF</Btn>
      </div>
    </div>
    </>
  )
}

/* Decorative QR: finder squares + seeded modules, with the coloured quote mark on a white tile in the centre */
export function QrCodeArt({ seed, size }: { seed: string; size: number }) {
  const N = 25
  const cells = useMemo(() => {
    let h = 2166136261
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
    const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000 }
    const out: [number, number][] = []
    const finder = (x: number, y: number) => x < 8 && y < 8
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (finder(x, y) || finder(N - 1 - x, y) || finder(x, N - 1 - y)) continue
      if (x >= 9 && x <= 15 && y >= 9 && y <= 15) continue
      if (rnd() > 0.52) out.push([x, y])
    }
    return out
  }, [seed])
  const m = size / N
  const Finder = ({ x, y }: { x: number; y: number }) => (
    <g transform={`translate(${x * m} ${y * m})`}>
      <rect width={7 * m} height={7 * m} rx={m * 1.6} fill="#191818" />
      <rect x={m} y={m} width={5 * m} height={5 * m} rx={m} fill="#fff" />
      <rect x={2 * m} y={2 * m} width={3 * m} height={3 * m} rx={m * 0.7} fill="#191818" />
    </g>
  )
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x * m + 0.4} y={y * m + 0.4} width={m - 0.8} height={m - 0.8} rx={m * 0.3} fill="#191818" />)}
        <Finder x={0} y={0} /><Finder x={N - 7} y={0} /><Finder x={0} y={N - 7} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center"><span className="size-8 rounded-[7px] bg-white flex items-center justify-center"><Quote size={18} /></span></span>
    </div>
  )
}

/* ---------- Share › Preview (Ihor Dec 16) ----------
   The owner opens the shared item as a recipient: "Anyone with the link" = a signed-out visitor (Figma U1),
   people at Acme / invited = a view-only teammate (V01–V03). Only the formats ticked in Share are shown.
   A bar on top says it's a preview, lets them switch who they look at it as, and Exit preview reopens Share. */
const PREVIEW_AS: { as: 'link' | 'teammate'; label: string }[] = [
  { as: 'link', label: 'Anyone with the link' },
  { as: 'teammate', label: 'A teammate' },
]
const simFor = (as: 'link' | 'teammate') => ({ viewer: as === 'teammate', signedOut: as === 'link' })

export function startSharePreview(id: string, as: 'link' | 'teammate') {
  const s = get()
  set({ sharePreview: { id, as, back: s.route, was: { viewer: s.sim.viewer, signedOut: s.sim.signedOut } }, readerPreview: false, signup: null, sim: { ...s.sim, ...simFor(as) } })
  if (!(s.route.name === 'watch' && s.route.id === id)) go({ name: 'watch', id })
}
export function setPreviewAs(as: 'link' | 'teammate') {
  set((s) => (s.sharePreview ? { sharePreview: { ...s.sharePreview, as }, signup: null, sim: { ...s.sim, ...simFor(as) } } : {}))
}
export function endSharePreview() {
  const p = get().sharePreview
  if (!p) return
  set((s) => ({ sharePreview: null, signup: null, sim: { ...s.sim, ...p.was }, shareOpenFor: p.back.name === 'watch' ? p.id : null }))
  go(p.back)
}

export function SharePreviewBar() {
  const p = useStore((s) => s.sharePreview)
  const it = useStore((s) => s.items.find((i) => i.id === s.sharePreview?.id))
  const toast = useToast()
  useEffect(() => {
    if (!p) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !get().signup) endSharePreview() }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [p])
  if (!p || !it) return null
  const isArticle = it.kind === 'article'
  const fm = it.share ?? { video: true, article: true }
  const shows = isArticle ? ['Document'] : FORMATS.filter((f) => fm[f.k]).map((f) => f.label)
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={T.ui}
      className="h-12 shrink-0 px-4 flex items-center gap-3 bg-ink text-white relative z-[70]" role="status">
      <span className="size-7 rounded-[8px] bg-white/10 flex items-center justify-center shrink-0"><Ic icon={Eye} size={16} /></span>
      <div className="min-w-0 flex items-baseline gap-2">
        <span className="text-[14px] font-medium whitespace-nowrap">Preview</span>
        <span className="text-[13px] text-white/60 truncate">Shows {shows.join(', ')} · nothing you do here is saved</span>
      </div>
      <span className="flex-1" />
      <span className="text-[13px] text-white/60 whitespace-nowrap">View as</span>
      <div className="h-8 p-[3px] rounded-[8px] bg-white/10 flex gap-0.5" role="tablist" aria-label="View as">
        {PREVIEW_AS.map((x) => {
          const on = p.as === x.as
          return (
            <button key={x.as} role="tab" aria-selected={on} onClick={() => setPreviewAs(x.as)}
              className={cx('h-[26px] px-2.5 rounded-[6px] text-[13px] font-medium relative transition-colors', on ? 'text-ink' : 'text-white/70 hover:text-white')}>
              {on && <motion.span layoutId="preview-as-pill" transition={T.ui} className="absolute inset-0 rounded-[6px] bg-white" />}
              <span className="relative">{x.label}</span>
            </button>
          )
        })}
      </div>
      <button onClick={() => { navigator.clipboard?.writeText(`https://snaplore.com/r/${it.slug}`).catch(() => {}); toast({ text: 'Link copied', icon: Check }) }}
        className="press h-8 px-3 rounded-[8px] border border-white/20 hover:bg-white/10 flex items-center gap-1.5 text-[13px] font-medium"><Ic icon={Link2} size={16} />Copy link</button>
      <button onClick={endSharePreview} data-tip="Exit preview" data-kbd="Esc"
        className="press h-8 px-3 rounded-[8px] bg-white text-ink hover:bg-n100 flex items-center gap-1.5 text-[13px] font-medium"><Ic icon={X} size={16} />Exit preview</button>
    </motion.div>
  )
}
