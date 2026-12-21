import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, RefreshCw, Languages, MessageSquare, Pencil, Check, ChevronDown, Download, ExternalLink, Eye, FileText, Globe, Link2, Lock, MoreHorizontal, Power, Presentation, Printer, QrCode, Trash2, Users, Video, X, Maximize2 } from 'lucide-react'
import { PlanTag, openUpgrade, planAllows } from './plans'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { people, roleOf, type Item, type ShareFormats, type ShareRole } from './data'
import { sourceOf } from './languages'
import { hasChanges, markShared, pubAt, when } from './docs'
import { Avatar, Btn, Dialog, EASE_OUT, Ic, Menu, Swap, T, Logo, PlayIcon, Quote, Spinner, Tabs, Toggle, cx, useOutside, useToast } from './ui'
import { get, go, set, updateItem, useStore } from './store'

/* Share popover B · Tabs (Ihor picked Dec 18, Figma "Share · Holistic redesign" 1597:4525).
   One 440 popover, three tabs: Share (who has access + what the link opens), Embed, Export (QR poster, PDF, print).
   The footer keeps Preview and ··· (turn the link off, reset it) on the left; the primary button follows the tab. */
type Fmt = 'video' | 'guide' | 'article' | 'slides'
const FORMATS: { k: Fmt; label: string; icon: typeof Globe }[] = [
  { k: 'video', label: 'Video', icon: Video },
  { k: 'article', label: 'Article', icon: FileText },
  { k: 'slides', label: 'Slides', icon: Presentation },
]
type Fm = Required<ShareFormats>
const NO_GROUPS: string[] = []
/* Can review (doc G7, R1) */
const ROLES: { r: ShareRole; label: string; sub: string; icon: typeof Globe }[] = [
  { r: 'view', label: 'Can view', sub: 'Watch and read', icon: Eye },
  { r: 'review', label: 'Can review', sub: 'Watch, read and comment', icon: MessageSquare },
  { r: 'edit', label: 'Can edit', sub: 'Change chapters, article and slides', icon: Pencil },
]
const roleLabel = (r: ShareRole) => ROLES.find((x) => x.r === r)!.label
type Access = 'Anyone with the link' | 'Only people at Acme' | 'Only invited people'
const access: { a: Access; icon: typeof Globe; sub: string }[] = [
  { a: 'Anyone with the link', icon: Globe, sub: 'No sign-in needed' },
  { a: 'Only people at Acme', icon: Users, sub: 'Signed in with an @acme.com account' },
  { a: 'Only invited people', icon: Lock, sub: 'Only the people and groups above' },
]
type Tab = 'share' | 'embed' | 'export'
/* Review tour (?tour) can open the popover on a given tab */
let nextShareTab: Tab | null = null
export const openShareOn = (t: Tab) => { nextShareTab = t }

export function SharePopover({ item, onClose, onPublish, className, guide }: { item: Item; onClose: () => void; onPublish?: () => void; className?: string; guide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  /* the reset confirm and the larger embed preview use the "upgrade" layer: they stand in front of this popover and clicks in them don't close it */
  useOutside(ref, onClose)
  const offline = useStore((s) => s.sim.offline)
  const toast = useToast()
  const [tab, setTab] = useState<Tab>(() => { const t = nextShareTab ?? 'share'; nextShareTab = null; return t })
  /* Version B plans: QR codes come with Team */
  const qrOk = useStore((s) => planAllows(s.plan, 'qr'))
  const [link, setLink] = useState<'creating' | 'ready' | 'error' | 'copied'>('creating')
  /* Doc S18: groups this item is shared with (also listed in Settings › Groups › Access) */
  const itemGroups = useStore((s) => s.itemGroups[item.id]) ?? NO_GROUPS
  const allGroups = useStore((s) => s.groups)
  const setGroups = (ids: string[]) => set((s) => ({ itemGroups: { ...s.itemGroups, [item.id]: ids } }))
  const [acc, setAcc] = useState<Access>(() => (get().itemGroups[item.id]?.length ? 'Only invited people' : 'Anyone with the link'))
  const [moreOpen, setMoreOpen] = useState(false)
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
  /* Can edit needs a sign-in: an open link drops back to Can review */
  const pickAccess = (a: Access) => { setAcc(a); if (a === 'Anyone with the link' && role === 'edit') updateItem(item.id, { shareRole: 'review' }) }
  /* Version B plans: the “Made with Snaplore” mark is Free's only */
  const pro = useStore((s) => !planAllows(s.plan, 'madeWithMark'))
  /* People and groups with their own role (B: "Who has access" list) */
  const [invited, setInvited] = useState<string[]>([])
  const [roles, setRoles] = useState<Record<string, ShareRole>>({})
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

  /* Embed settings live here so the footer's Copy code uses them */
  const [chapters, setChapters] = useState(true)
  const [size, setSize] = useState<'responsive' | 'fixed'>('responsive')
  const [dim, setDim] = useState({ w: 640, h: 360 })
  const [codeCopied, setCodeCopied] = useState(false)
  const vid = fm.video || fm.guide
  const kind = vid && fm.article ? 'both' : vid ? 'video' : 'article'
  const code = `<iframe src="https://snaplore.com/embed/${item.slug}?view=${kind}${chapters ? '' : '&chapters=0'}" ${size === 'responsive' ? 'width="100%" style="aspect-ratio:16/9"' : `width="${dim.w}" height="${dim.h}"`} allowfullscreen></iframe>`
  const copyCode = () => { navigator.clipboard?.writeText(code).catch(() => {}); setCodeCopied(true); setTimeout(() => setCodeCopied(false), 2000) }

  const download = () => {
    if (isArticle) { toast({ text: `Downloaded ${item.slug}.pdf`, icon: Download }); return }
    const go = () => toast({ text: 'Downloaded qr-poster.pdf', icon: Download })
    if (qrOk) go(); else openUpgrade('qr', go)
  }

  const linkBusy = link === 'creating' || link === 'error'
  const primary = tab === 'share'
    ? <Btn kind="primary" disabled={none || off || linkBusy} onClick={copy} className={cx(link === 'creating' && 'opacity-70')}>
        <Swap k={link === 'creating' ? 'c' : link === 'copied' ? 'ok' : 'l'}>{link === 'creating' ? <Spinner size={16} /> : <Ic icon={link === 'copied' ? Check : Link2} size={16} />}</Swap>
        {link === 'copied' ? 'Copied' : link === 'creating' ? 'Creating link…' : 'Copy link'}
      </Btn>
    : tab === 'embed'
    ? <Btn kind="primary" disabled={none} onClick={copyCode}><Swap k={codeCopied ? 'y' : 'n'}><Ic icon={codeCopied ? Check : Link2} size={16} /></Swap>{codeCopied ? 'Copied' : 'Copy code'}</Btn>
    : <Btn kind="primary" icon={Download} disabled={!isArticle && none} onClick={download}>Download PDF</Btn>

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -3, scale: 0.98, transition: T.exit }} transition={T.ui}
      style={{ transformOrigin: 'top right' }} onClick={(e) => e.stopPropagation()}
      className={cx('absolute z-[60] w-[440px] bg-white rounded-[16px] shadow-popup border border-line text-left', className)}>
      {/* Header + T1 tabs */}
      <div className="pt-3 pl-5 pr-3 flex items-center">
        <div className="flex-1 text-[18px] font-semibold tracking-[-0.005em] leading-8">Share</div>
        <button onClick={onClose} className="size-8 rounded-[6px] hover:bg-muted flex items-center justify-center shrink-0" aria-label="Close"><Ic icon={X} className="text-secondary" /></button>
      </div>
      <Tabs className="px-5 mt-1" value={tab} onChange={setTab} items={[['share', 'Share'], ['embed', 'Embed'], ['export', 'Export']] as const} />

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.14, ease: EASE_OUT }}>
          {tab === 'share' ? (
            <div className="px-5 pt-4 pb-5 flex flex-col gap-4">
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
              <InviteField allGroups={allGroups} itemGroups={itemGroups} invited={invited}
                onGroup={(id) => setGroups([...itemGroups, id])} onPerson={(e) => setInvited([...invited, e])} />

              <div>
                <div className="text-[13px] font-medium text-secondary mb-1">Who has access</div>
                <div className="flex flex-col">
                  <OwnerRow item={item} />
                  {itemGroups.map((gid) => { const g = allGroups.find((x) => x.id === gid); return g && (
                    <PersonRow key={gid} avatar={<Avatar person={{ initials: '', color: 'grey', icon: Users }} size={32} />}
                      name={g.name} sub={`Group · ${g.people.length} ${g.people.length === 1 ? 'person' : 'people'}`}
                      role={roles[gid] ?? 'review'} onRole={(r) => setRoles({ ...roles, [gid]: r })} onRemove={() => setGroups(itemGroups.filter((x) => x !== gid))} />
                  ) })}
                  {invited.map((e, i) => {
                    const p = Object.values(people).find((x) => x.email === e || x.name.toLowerCase().startsWith(e.toLowerCase()))
                    return <PersonRow key={e + i} avatar={<Avatar person={p ?? { initials: e[0].toUpperCase(), color: 'grey' }} size={32} />}
                      name={p?.name ?? e} sub={p?.email ?? 'Invited · gets an email'}
                      role={roles[e] ?? 'review'} onRole={(r) => setRoles({ ...roles, [e]: r })} onRemove={() => setInvited(invited.filter((_, j) => j !== i))} />
                  })}
                  <GeneralRow acc={acc} off={off} role={role} onAccess={pickAccess} onRole={(r) => updateItem(item.id, { shareRole: r })}
                    onTurnOn={() => updateItem(item.id, { linkOff: false })} />
                </div>
                {link === 'error' && !none && (
                  <div className="mt-2 flex items-center gap-1.5 text-[12px] text-danger">
                    <Ic icon={AlertTriangle} size={14} /><span className="flex-1">Couldn’t create a link. Check your connection.</span>
                    <button onClick={() => { setLink('creating'); setTimeout(() => setLink('ready'), 800) }} className="font-medium text-ink hover:underline">Try again</button>
                  </div>
                )}
              </div>

              {!isArticle && (
                <div className="pt-4 border-t border-line">
                  <div className="text-[13px] font-medium text-secondary mb-2">The link opens</div>
                  <FormatChips fm={fm} onToggle={toggle} />
                  {none && <div className="text-[12px] text-secondary mt-2">Pick at least one format first.</div>}
                </div>
              )}
              {/* Link language (doc G7, R1): the same setting as Guide ··· › Languages (item.langAuto) */}
              {(guide ?? item.entity === 'guide') && <LinkLanguage item={item} onManage={() => { onClose(); window.dispatchEvent(new Event('snaplore:languages')) }} />}
            </div>
          ) : tab === 'embed' ? (
            <EmbedTab item={item} fm={fm} onToggle={isArticle ? undefined : toggle} pro={pro} kind={kind} code={code}
              chapters={chapters} setChapters={setChapters} size={size} setSize={setSize} dim={dim} setDim={setDim} />
          ) : (
            <ExportTab item={item} url={url} fm={fm} qrOk={qrOk} isArticle={isArticle} />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Footer: Preview + ··· on the left, the tab's primary on the right */}
      <div className="h-[64px] px-3 pr-5 border-t border-line flex items-center gap-1">
        {/* Preview (Ihor Dec 16): see the link the way a recipient will, with the formats and access picked here */}
        <Btn kind="ghost" size="sm" icon={Eye} disabled={none} className="disabled:text-disabled disabled:hover:bg-transparent"
          data-tip={pub ? 'See what anyone with the link sees' : 'See what your teammates see'}
          onClick={() => { onClose(); startSharePreview(item.id, pub ? 'link' : 'teammate') }}>Preview</Btn>
        {pub && (
          <div className="relative">
            <button aria-label="More link options" onClick={() => setMoreOpen(!moreOpen)}
              className={cx('press size-8 rounded-[6px] flex items-center justify-center hover:bg-muted', moreOpen && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
            <AnimatePresence>{moreOpen && (
              <Menu className="left-0 bottom-10" width={232} onClose={() => setMoreOpen(false)} items={[
                off ? { label: 'Turn link on', icon: Power, onClick: () => updateItem(item.id, { linkOff: false }) }
                    : { label: 'Turn link off', icon: Power, sub: 'Nobody can open it. People above still can.', onClick: () => updateItem(item.id, { linkOff: true }) },
                { label: 'Reset link…', icon: RefreshCw, sub: 'Make a new link. The old one stops working.', onClick: () => setResetAsk(true) },
              ]} />
            )}</AnimatePresence>
          </div>
        )}
        <span className="flex-1" />
        {primary}
      </div>

      {/* Reset confirm (borrowed from A3b) */}
      {createPortal(<Dialog layer="upgrade" open={resetAsk} onClose={() => setResetAsk(false)} width={400}>
        <div className="text-[18px] font-semibold">Reset this link?</div>
        <div className="text-[14px] text-secondary mt-2">Anyone using <span className="font-mono text-[13px] text-ink">snaplore.com/r/{item.slug}</span> loses access. Embeds and printed QR posters stop working too. You get a new link to share.</div>
        <div className="flex justify-end gap-2 mt-6">
          <Btn onClick={() => setResetAsk(false)}>Cancel</Btn>
          <Btn kind="danger" onClick={resetLink}>Reset link</Btn>
        </div>
      </Dialog>, document.getElementById('app-root') ?? document.body)}
    </motion.div>
  )
}

/* Invite field: people, groups or emails. Group names autocomplete. */
function InviteField({ allGroups, itemGroups, invited, onGroup, onPerson }: { allGroups: { id: string; name: string; people: string[] }[]; itemGroups: string[]; invited: string[]; onGroup: (id: string) => void; onPerson: (e: string) => void }) {
  const [invite, setInvite] = useState('')
  const q = invite.trim().toLowerCase()
  const gSugg = q ? allGroups.filter((g) => g.name.toLowerCase().includes(q) && !itemGroups.includes(g.id)).slice(0, 3) : []
  const pSugg = q ? Object.values(people).filter((p) => p.id !== 'marta' && !invited.includes(p.email) && (p.name.toLowerCase().includes(q) || p.email.startsWith(q))).slice(0, 3) : []
  const addTyped = () => {
    if (!q) return
    if (gSugg[0] && gSugg[0].name.toLowerCase().startsWith(q)) { onGroup(gSugg[0].id); setInvite(''); return }
    if (pSugg[0]) { onPerson(pSugg[0].email); setInvite(''); return }
    onPerson(invite.trim()); setInvite('')
  }
  const open = gSugg.length + pSugg.length > 0
  return (
    <div className="relative flex gap-2">
      <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Add people, groups or emails"
        onKeyDown={(e) => { if (e.key === 'Enter') addTyped() }}
        className="flex-1 h-10 rounded-[8px] border border-line-strong bg-white px-3 text-[14px] outline-none focus:border-rec-bright min-w-0" />
      <Btn kind={q ? 'primary' : 'secondary'} disabled={!q} onClick={addTyped}>Invite</Btn>
      {open && (
        <div className="absolute left-0 right-0 top-11 z-20 rounded-[10px] border border-line bg-white p-1 shadow-menu">
          {gSugg.map((g) => (
            <button key={g.id} onClick={() => { onGroup(g.id); setInvite('') }} className="w-full flex items-center gap-2.5 h-11 px-2 rounded-[8px] text-left hover:bg-muted">
              <Avatar person={{ initials: '', color: 'grey', icon: Users }} size={28} />
              <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium truncate">{g.name}</span><span className="block text-[12px] text-secondary truncate">Group · {g.people.length} {g.people.length === 1 ? 'person' : 'people'}</span></span>
            </button>
          ))}
          {pSugg.map((p) => (
            <button key={p.id} onClick={() => { onPerson(p.email); setInvite('') }} className="w-full flex items-center gap-2.5 h-11 px-2 rounded-[8px] text-left hover:bg-muted">
              <Avatar person={p} size={28} />
              <span className="flex-1 min-w-0"><span className="block text-[13px] font-medium truncate">{p.name}</span><span className="block text-[12px] text-secondary truncate">{p.email}</span></span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function OwnerRow({ item }: { item: Item }) {
  const p = people[item.owner] ?? people.marta
  return (<>
    <div className="h-12 flex items-center gap-3">
      <Avatar person={p} size={32} />
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-medium truncate">{p.name}{p.id === 'marta' && <span className="text-secondary font-normal"> (you)</span>}</div>
        <div className="text-[12px] text-secondary truncate">{p.email}</div>
      </div>
      <span className="text-[13px] text-secondary pr-2">Owner</span>
    </div>
    {/* sharing someone else's item: you're on the list too */}
    {p.id !== 'marta' && (
      <div className="h-12 flex items-center gap-3">
        <Avatar person={people.marta} size={32} />
        <div className="flex-1 min-w-0">
          <div className="text-[14px] font-medium truncate">{people.marta.name}<span className="text-secondary font-normal"> (you)</span></div>
          <div className="text-[12px] text-secondary truncate">{people.marta.email}</div>
        </div>
        <span className="text-[13px] text-secondary pr-2">Can edit</span>
      </div>
    )}
  </>)
}

function PersonRow({ avatar, name, sub, role, onRole, onRemove }: { avatar: ReactNode; name: string; sub: string; role: ShareRole; onRole: (r: ShareRole) => void; onRemove: () => void }) {
  return (
    <div className="h-12 flex items-center gap-3">
      {avatar}
      <div className="flex-1 min-w-0">
        <div data-tip={name} className="text-[14px] font-medium truncate">{name}</div>
        <div className="text-[12px] text-secondary truncate">{sub}</div>
      </div>
      <RoleSelect value={role} onPick={onRole} onRemove={onRemove} />
    </div>
  )
}

/* Role select: quiet text button, menu with the three roles (+ Remove access for people and groups) */
function RoleSelect({ value, onPick, onRemove, openLink }: { value: ShareRole; onPick: (r: ShareRole) => void; onRemove?: () => void; openLink?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative shrink-0">
      <button onClick={() => setOpen(!open)} aria-label={`Role: ${roleLabel(value)}`}
        className={cx('h-8 pl-2.5 pr-1.5 rounded-[6px] flex items-center gap-1 text-[13px] font-medium hover:bg-muted', open && 'bg-muted')}>
        {roleLabel(value)}<Ic icon={ChevronDown} size={14} className={cx('text-secondary transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence>{open && (
        <Menu className="right-0 top-9" width={272} onClose={() => setOpen(false)} items={[
          ...ROLES.map((x) => {
            const dis = openLink && x.r === 'edit'
            return { label: x.label, icon: x.icon, sub: dis ? 'Only for people at Acme or invited people' : x.sub, checked: x.r === value, disabled: dis, onClick: () => onPick(x.r) }
          }),
          ...(onRemove ? [{ label: '', divider: true }, { label: 'Remove access', icon: Trash2, danger: true, onClick: onRemove }] : []),
        ]} />
      )}</AnimatePresence>
    </div>
  )
}

/* General access: who else can open the link. Last row of "Who has access". */
function GeneralRow({ acc, off, role, onAccess, onRole, onTurnOn }: { acc: Access; off: boolean; role: ShareRole; onAccess: (a: Access) => void; onRole: (r: ShareRole) => void; onTurnOn: () => void }) {
  const [open, setOpen] = useState(false)
  const a = access.find((x) => x.a === acc)!
  return (
    <div className="min-h-12 py-1 flex items-center gap-3">
      <span className={cx('size-8 rounded-full flex items-center justify-center shrink-0', off ? 'bg-subtle text-disabled' : 'bg-muted')}><Ic icon={off ? Link2 : a.icon} /></span>
      <div className="relative flex-1 min-w-0">
        {off ? (<>
          <div className="text-[14px] font-medium">Link is off</div>
          <div className="text-[12px] text-secondary">Nobody can open it. People above still can.</div>
        </>) : (<>
          <button onClick={() => setOpen(!open)} className="flex items-center gap-1 text-[14px] font-medium hover:text-secondary max-w-full">
            <span className="truncate">{acc}</span><Ic icon={ChevronDown} size={14} className={cx('text-secondary transition-transform', open && 'rotate-180')} />
          </button>
          <div className="text-[12px] text-secondary truncate">{a.sub}</div>
        </>)}
        <AnimatePresence>{open && <AccessMenu value={acc} onPick={(x) => { onAccess(x); setOpen(false) }} onClose={() => setOpen(false)} />}</AnimatePresence>
      </div>
      {off ? <Btn size="sm" onClick={onTurnOn}>Turn on</Btn>
        : acc !== 'Only invited people' && <RoleSelect value={role} onPick={onRole} openLink={acc === 'Anyone with the link'} />}
    </div>
  )
}

/* Format chips (Figma Format chip 630:1452): one row of 3 */
function FormatChips({ fm, onToggle }: { fm: Fm; onToggle: (k: Fmt) => void }) {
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
      className="absolute left-0 top-6 z-30 w-[300px] bg-white rounded-[12px] shadow-menu border border-line p-1">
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

function LinkLanguage({ item, onManage }: { item: Item; onManage: () => void }) {
  const langs = (item.langs ?? []).map((l) => l.name)
  const none = langs.length === 0
  const on = !none && item.langAuto !== false
  const list = [...langs, sourceOf(item)]
  const sub = none ? 'No translations yet.' : on ? `${list.slice(0, -1).join(', ')} or ${list[list.length - 1]}, from their browser` : `Everyone gets ${sourceOf(item)}`
  return (
    <div className="flex items-center gap-3">
      <span className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0"><Ic icon={Languages} /></span>
      <div className="flex-1 min-w-0 text-[13px] leading-[18px]">
        <div className={cx('text-[14px] font-medium', none && 'text-secondary')}>Open in the reader’s language</div>
        <div className="text-[12px] text-secondary">{sub}{!on && <> <button onClick={onManage} className="text-rec font-medium hover:text-rec-hover">{none ? 'Add a language' : 'Languages…'}</button></>}</div>
      </div>
      <Toggle on={on} disabled={none} onChange={(v) => updateItem(item.id, { langAuto: v })} />
    </div>
  )
}

function WatermarkLine({ pro }: { pro: boolean }) {
  return pro
    ? <div className="text-[12px] text-secondary">No Snaplore watermark on the player.</div>
    : <div className="text-[12px] text-secondary">Free plan · Snaplore watermark shows on the player. <button onClick={() => openUpgrade('mark')} className="text-rec font-medium hover:underline">Upgrade</button></div>
}

/* ---------- Embed tab ---------- */
function EmbedPreview({ item, kind, chapters, pro }: { item: Item; kind: string; chapters: boolean; pro: boolean }) {
  const n = item.chapters.length
  return kind !== 'article' ? (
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
          <div className="text-[9px] font-semibold text-secondary">Contents</div>
          {item.chapters.slice(0, 4).map((c, i) => <div key={c.id} className={cx('text-[9px] truncate pl-1 border-l', i === 0 ? 'border-rec-bright text-ink' : 'border-transparent text-secondary')}>{i + 1}. {c.title}</div>)}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div data-tip={item.title} className="text-[12px] font-semibold truncate">{item.title}</div>
        <div className="h-1.5 rounded bg-muted mt-2 w-[92%]" /><div className="h-1.5 rounded bg-muted mt-1.5 w-[80%]" /><div className="h-1.5 rounded bg-muted mt-1.5 w-[86%]" />
        {(n > 0 || item.img) && <div className="mt-2 aspect-[16/7] rounded-[4px] overflow-hidden border border-line"><img src={n ? item.chapters[0].img : item.img} className="size-full object-cover object-top" /></div>}
      </div>
    </div>
  )
}

function EmbedTab({ item, fm, onToggle, pro, kind, code, chapters, setChapters, size, setSize, dim, setDim }: {
  item: Item; fm: Fm; onToggle?: (k: Fmt) => void; pro: boolean; kind: string; code: string
  chapters: boolean; setChapters: (v: boolean) => void; size: 'responsive' | 'fixed'; setSize: (v: 'responsive' | 'fixed') => void
  dim: { w: number; h: number }; setDim: (d: { w: number; h: number }) => void
}) {
  const [large, setLarge] = useState(false)
  const n = item.chapters.length
  return (
    <div className="px-5 pt-4 pb-5 flex flex-col gap-4">
      {onToggle && <FormatChips fm={fm} onToggle={onToggle} />}
      <div className="relative rounded-[12px] bg-subtle p-3">
        <div className={cx('mx-auto transition-all', size === 'responsive' ? 'w-full' : 'w-[78%]')}><EmbedPreview item={item} kind={kind} chapters={chapters} pro={pro} /></div>
        {/* "Open larger preview" (borrowed from C) */}
        <button onClick={() => setLarge(true)} aria-label="Open larger preview"
          className="press absolute right-2 top-2 size-7 rounded-[6px] bg-white border border-line flex items-center justify-center hover:bg-subtle"><Ic icon={Maximize2} size={14} /></button>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="flex-1 text-[14px]">Size</span>
          {size === 'fixed' && (
            <span className="flex items-center gap-1 text-[13px] text-secondary">
              <input aria-label="Width" value={dim.w} onChange={(e) => setDim({ ...dim, w: +e.target.value.replace(/\D/g, '') || 0 })} className="w-14 h-8 rounded-[6px] border border-line-strong px-2 text-[13px] text-ink outline-none focus:border-rec-bright" />
              ×
              <input aria-label="Height" value={dim.h} onChange={(e) => setDim({ ...dim, h: +e.target.value.replace(/\D/g, '') || 0 })} className="w-14 h-8 rounded-[6px] border border-line-strong px-2 text-[13px] text-ink outline-none focus:border-rec-bright" />
            </span>
          )}
          <div className="h-8 p-[3px] rounded-[8px] bg-muted flex gap-0.5" role="radiogroup" aria-label="Size">
            {(['responsive', 'fixed'] as const).map((k) => (
              <button key={k} role="radio" aria-checked={size === k} onClick={() => setSize(k)}
                className={cx('h-[26px] px-2.5 rounded-[6px] text-[13px] font-medium transition-colors', size === k ? 'bg-white text-ink shadow-[0_1px_2px_rgba(25,24,24,0.08)]' : 'text-secondary hover:text-ink')}>
                {k === 'responsive' ? 'Responsive' : 'Fixed'}
              </button>
            ))}
          </div>
        </div>
        {n > 0 && <label className="flex items-center justify-between text-[14px]">{kind === 'article' ? 'Show contents' : 'Show chapters'}<Toggle on={chapters} onChange={setChapters} /></label>}
      </div>
      <div className="rounded-[8px] bg-subtle border border-line px-3 py-2.5 font-mono text-[12px] leading-[18px] text-secondary break-all line-clamp-3">{code}</div>
      <WatermarkLine pro={pro} />
      {createPortal(<Dialog layer="upgrade" open={large} onClose={() => setLarge(false)} width={860}>
        <div className="flex items-center mb-4">
          <div className="flex-1 text-[18px] font-semibold">Embed preview</div>
          <button onClick={() => setLarge(false)} className="size-8 rounded-[6px] hover:bg-muted flex items-center justify-center" aria-label="Close"><Ic icon={X} className="text-secondary" /></button>
        </div>
        <div className="rounded-[12px] bg-subtle p-6">
          <div className="h-2 w-40 rounded bg-line mb-2" /><div className="h-2 w-72 rounded bg-line mb-5" />
          <div className={cx('mx-auto', size === 'responsive' ? 'w-full' : '')} style={size === 'fixed' ? { width: Math.min(dim.w, 760) } : undefined}><EmbedPreview item={item} kind={kind} chapters={chapters} pro={pro} /></div>
          <div className="h-2 w-64 rounded bg-line mt-5" /><div className="h-2 w-52 rounded bg-line mt-2" />
        </div>
        <div className="text-[12px] text-secondary mt-3">On a sample page · {size === 'responsive' ? 'fills the page width' : `${dim.w} × ${dim.h}`}</div>
      </Dialog>, document.getElementById('app-root') ?? document.body)}
    </div>
  )
}

/* ---------- Export tab: QR poster (Team), plus PDF and print for documents ---------- */
function ExportTab({ item, url, fm, qrOk, isArticle }: { item: Item; url: string; fm: Fm; qrOk: boolean; isArticle: boolean }) {
  const toast = useToast()
  const picked = isArticle ? ['the document'] : FORMATS.filter((f) => fm[f.k]).map((f) => f.label)
  const opens = picked.length ? picked.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'nothing yet'
  const printPoster = () => { const p = () => toast({ text: 'Opening print dialog', icon: Printer }); if (qrOk) p(); else openUpgrade('qr', p) }
  return (
    <div className="px-5 pt-4 pb-5 flex flex-col gap-4">
      <div className="rounded-[12px] bg-subtle p-4 flex justify-center">
        <div className="w-[188px] bg-white rounded-[10px] shadow-menu px-4 pt-3.5 pb-4 flex flex-col items-center text-center">
          <Logo height={12} />
          <div className="text-[14px] font-semibold mt-3 leading-tight">Scan for a quick guide</div>
          <div className="mt-2.5 p-1.5 rounded-[8px] border border-line"><QrCodeArt seed={item.slug} size={112} /></div>
          <div className="text-[12px] font-medium mt-2.5 line-clamp-2">{item.title}</div>
          <div className="text-[10px] text-secondary font-mono mt-1 truncate max-w-full">{url}</div>
        </div>
      </div>
      <div className="flex flex-col">
        <ExportRow icon={QrCode} label="QR code poster" sub={`A4, opens ${opens}`} tag={qrOk ? undefined : 'Team'}>
          <Btn size="sm" icon={Printer} onClick={printPoster}>Print</Btn>
        </ExportRow>
        {isArticle && (
          <ExportRow icon={Printer} label="Print the document" sub="The published version, without comments">
            <Btn size="sm" icon={Printer} onClick={() => toast({ text: 'Opening print dialog', icon: Printer })}>Print</Btn>
          </ExportRow>
        )}
      </div>
      <div className="text-[12px] text-secondary">{isArticle ? 'Download PDF saves the document.' : 'Download PDF saves the poster.'}</div>
    </div>
  )
}
function ExportRow({ icon, label, sub, tag, children }: { icon: typeof Globe; label: string; sub: string; tag?: string; children: ReactNode }) {
  return (
    <div className="h-14 flex items-center gap-3">
      <span className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0"><Ic icon={icon} /></span>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-medium flex items-center gap-2">{label}{tag && <PlanTag plan={tag} />}</div>
        <div className="text-[12px] text-secondary truncate">{sub}</div>
      </div>
      {children}
    </div>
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
