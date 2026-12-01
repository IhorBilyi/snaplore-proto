import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, AppWindow, ArrowLeft, Check, ChevronDown, ChevronRight, Download, ExternalLink, FileText, Globe, Link2, Lock, Play, Printer, QrCode, Sparkles, Users, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { people, type Item } from './data'
import { Avatar, Btn, EASE_OUT, Ic, Swap, T, Logo, PlayIcon, Quote, Spinner, Toggle, cx, useOutside, useToast } from './ui'
import { updateItem, useStore } from './store'

/* Share popover v2 (Figma: Share states SH01–SH18). Format chips pick what the link opens. */
type Access = 'Anyone with the link' | 'Only people at Acme' | 'Only invited people'
const access: { a: Access; icon: typeof Globe; sub: string }[] = [
  { a: 'Anyone with the link', icon: Globe, sub: 'No sign-in needed' },
  { a: 'Only people at Acme', icon: Users, sub: 'Signed in with an @acme.com account' },
  { a: 'Only invited people', icon: Lock, sub: 'Only people you add by email' },
]

export function SharePopover({ item, onClose, className }: { item: Item; onClose: () => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, onClose)
  const offline = useStore((s) => s.sim.offline)
  const toast = useToast()
  const [view, setView] = useState<'main' | 'embed' | 'qr'>('main')
  const [link, setLink] = useState<'creating' | 'ready' | 'error' | 'copied'>('creating')
  const [acc, setAcc] = useState<Access>('Anyone with the link')
  const [accOpen, setAccOpen] = useState(false)
  const [pro, setPro] = useState(false)
  const [invite, setInvite] = useState('')
  const [invited, setInvited] = useState<string[]>([])
  const isArticle = item.kind === 'article'
  const fm = isArticle ? { video: false, article: true } : item.share ?? { video: true, article: true }
  const none = !fm.video && !fm.article
  const setFm = (p: Partial<typeof fm>) => updateItem(item.id, { share: { ...fm, ...p } })
  const videoLabel = item.chapters.length ? 'Video guide' : 'Video'

  useEffect(() => { const t = setTimeout(() => setLink(offline ? 'error' : 'ready'), 700); return () => clearTimeout(t) }, [offline])
  const url = `snaplore.com/r/${item.slug}${fm.article && !fm.video && !isArticle ? '?view=article' : ''}`
  const copy = () => { navigator.clipboard?.writeText('https://' + url).catch(() => {}); setLink('copied'); setTimeout(() => setLink('ready'), 2000) }
  const AccIcon = access.find((x) => x.a === acc)!.icon

  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -3, scale: 0.98, transition: T.exit }} transition={T.ui}
      style={{ transformOrigin: 'top right' }} onClick={(e) => e.stopPropagation()}
      className={cx('absolute z-[60] w-[400px] bg-white rounded-[16px] shadow-popup border border-line text-left', className)}>
      <AnimatePresence mode="wait" initial={false}>
        {view === 'main' ? (
          <motion.div key="main" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18, ease: EASE_OUT }} >
            <div className="p-5 flex flex-col gap-4">
            <div className="h-6 flex items-center justify-between">
              <div className="text-[16px] font-semibold">Share</div>
              <CloseBtn onClick={onClose} />
            </div>
            {/* Share options: format chips + link card, grouped tight */}
            <div className="flex flex-col gap-2">
            {!isArticle && (
              <div className="flex gap-2">
                <FormatChip on={fm.video} icon={Play} label={videoLabel} onClick={() => setFm({ video: !fm.video })} />
                <FormatChip on={fm.article} icon={FileText} label="Article" onClick={() => setFm({ article: !fm.article })} />
              </div>
            )}
            {/* Link card */}
            <div className="rounded-[12px] bg-subtle p-3">
              <div className="flex items-center gap-3">
                <span className="size-8 rounded-[8px] bg-white border border-line flex items-center justify-center shrink-0"><Ic icon={AccIcon} /></span>
                <div className="relative flex-1 min-w-0">
                  <button onClick={() => setAccOpen(!accOpen)} className="flex items-center gap-1 text-[14px] font-medium hover:text-secondary max-w-full">
                    <span className="truncate">{acc}</span><Ic icon={ChevronDown} size={15} className={cx('transition-transform', accOpen && 'rotate-180')} />
                  </button>
                  <div className="text-[12px] text-secondary">Can view</div>
                  <AnimatePresence>{accOpen && <AccessMenu value={acc} onPick={(a) => { setAcc(a); setAccOpen(false) }} onClose={() => setAccOpen(false)} />}</AnimatePresence>
                </div>
                <button disabled={none || link === 'creating' || link === 'error'} onClick={copy}
                  className={cx('h-9 px-3 rounded-[8px] flex items-center gap-1.5 text-[13px] font-medium text-white transition-colors shrink-0',
                    none || link === 'error' ? 'bg-[#a9bcff] cursor-not-allowed' : link === 'creating' ? 'bg-accent opacity-70' : link === 'copied' ? 'bg-rec' : 'bg-accent hover:bg-accent-hover')}>
                  <Swap k={link === 'creating' ? 'c' : link === 'copied' ? 'ok' : 'l'}>{link === 'creating' ? <Spinner size={15} /> : <Ic icon={link === 'copied' ? Check : Link2} size={15} />}</Swap>
                  {link === 'copied' ? 'Copied' : link === 'creating' ? 'Creating link…' : 'Copy link'}
                </button>
              </div>
              {none && <div className="text-[12px] text-secondary mt-2.5">Pick {videoLabel} or Article first.</div>}
              {link === 'error' && !none && (
                <div className="mt-2.5 flex items-center gap-1.5 text-[12px] text-danger">
                  <Ic icon={AlertTriangle} size={14} /><span className="flex-1">Couldn’t create a link. Check your connection.</span>
                  <button onClick={() => { setLink('creating'); setTimeout(() => setLink('ready'), 800) }} className="font-medium text-ink hover:underline">Try again</button>
                </div>
              )}
              {acc === 'Only invited people' && (
                <div className="mt-3">
                  <div className="flex gap-2">
                    <input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Add people by email"
                      onKeyDown={(e) => { if (e.key === 'Enter' && invite.trim()) { setInvited([...invited, invite.trim()]); setInvite('') } }}
                      className="flex-1 h-9 rounded-[8px] border border-line-strong bg-white px-3 text-[13px] outline-none focus:border-rec-bright min-w-0" />
                    <Btn size="sm" className="h-9" kind={invite.trim() ? 'accent' : 'secondary'} disabled={!invite.trim()} onClick={() => { setInvited([...invited, invite.trim()]); setInvite('') }}>Invite</Btn>
                  </div>
                  {invited.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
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
              )}
            </div>
            </div>
            </div>
            {/* More ways: grey band, set apart from the link */}
            <div className="bg-subtle border-t border-line-strong rounded-b-[15px] px-2 pt-2 pb-3 flex flex-col">
              <WayRow icon={AppWindow} label="Embed on a website" disabled={none} onClick={() => setView('embed')} />
              <WayRow icon={QrCode} label="Print a QR code" disabled={none} onClick={() => setView('qr')} />
              <div className="px-3 pt-2"><WatermarkLine pro={pro} onUpgrade={() => { setPro(true); toast({ text: 'You’re on Pro. Watermark removed.', icon: Sparkles }) }} /></div>
            </div>
          </motion.div>
        ) : view === 'embed' ? (
          <motion.div key="embed" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
            <EmbedView item={item} fm={fm} pro={pro} onBack={() => setView('main')} onClose={onClose} />
          </motion.div>
        ) : (
          <motion.div key="qr" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
            <QrView item={item} url={url} fm={fm} onBack={() => setView('main')} onClose={onClose} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

const CloseBtn = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="size-8 -mr-1.5 rounded-[8px] hover:bg-muted flex items-center justify-center" aria-label="Close"><Ic icon={X} /></button>
)

function SubHeader({ title, onBack, onClose }: { title: string; onBack: () => void; onClose: () => void }) {
  return (
    <div className="h-6 flex items-center gap-2">
      <button onClick={onBack} className="size-8 -ml-1.5 rounded-[8px] hover:bg-muted flex items-center justify-center" aria-label="Back"><Ic icon={ArrowLeft} /></button>
      <div className="text-[16px] font-semibold flex-1">{title}</div>
      <CloseBtn onClick={onClose} />
    </div>
  )
}

/* Checkbox chip: picks which formats the link opens */
function FormatChip({ on, icon, label, onClick }: { on: boolean; icon: typeof Play; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} role="checkbox" aria-checked={on}
      className={cx('h-9 px-3 rounded-[10px] border flex items-center gap-2 text-[14px] font-medium transition-colors',
        on ? 'bg-subtle border-transparent text-ink' : 'bg-white border-line-strong text-secondary hover:border-line-hover')}>
      <span className={cx('size-4 rounded-[4px] flex items-center justify-center shrink-0 transition-colors', on ? 'bg-accent text-white' : 'bg-white border-[1.5px] border-line-hover')}>
        {on && <Check size={12} strokeWidth={2.5} />}
      </span>
      <Ic icon={icon} size={15} className={on ? 'text-ink' : 'text-secondary'} />{label}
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

function WayRow({ icon, label, onClick, disabled }: { icon: typeof Globe; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button disabled={disabled} onClick={onClick} className="h-12 px-3 rounded-[10px] flex items-center gap-3 hover:bg-muted disabled:opacity-45 disabled:hover:bg-transparent text-left">
      <span className="size-8 rounded-[8px] bg-white flex items-center justify-center"><Ic icon={icon} /></span>
      <span className="flex-1 text-[14px] font-medium">{label}</span>
      <Ic icon={ChevronRight} className="text-secondary" />
    </button>
  )
}

function WatermarkLine({ pro, onUpgrade }: { pro: boolean; onUpgrade: () => void }) {
  return pro
    ? <div className="text-[12px] text-secondary"><span className="text-pro font-medium">Pro</span> · no watermark on shared videos</div>
    : <div className="text-[12px] text-secondary">Watermark on · <button onClick={onUpgrade} className="text-link font-medium hover:underline">Upgrade</button> to remove it</div>
}

/* ---------- Embed ---------- */
function EmbedView({ item, fm, pro, onBack, onClose }: { item: Item; fm: { video: boolean; article: boolean }; pro: boolean; onBack: () => void; onClose: () => void }) {
  const [chapters, setChapters] = useState(true)
  const [fit, setFit] = useState(true)
  const [copied, setCopied] = useState(false)
  const kind = fm.video && fm.article ? 'both' : fm.video ? 'video' : 'article'
  const n = item.chapters.length
  const code = `<iframe src="https://snaplore.com/embed/${item.slug}?view=${kind}${chapters ? '' : '&chapters=0'}" ${fit ? 'width="100%"' : 'width="640"'} style="aspect-ratio:16/9" allowfullscreen></iframe>`
  return (
    <div className="p-5 flex flex-col gap-4">
      <SubHeader title="Embed on a website" onBack={onBack} onClose={onClose} />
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
                <div className="bg-white px-2.5 py-2 flex items-center gap-1.5 text-[11px] font-medium"><Ic icon={FileText} size={12} /><span className="flex-1 truncate">Read the article</span><Ic icon={ExternalLink} size={11} className="text-secondary" /></div>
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
                <div className="text-[12px] font-semibold truncate">{item.title}</div>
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
          className={cx('px-3 flex items-center gap-1.5 text-[13px] font-medium text-white transition-colors', copied ? 'bg-rec' : 'bg-accent hover:bg-accent-hover')}>
          <Swap k={copied ? 'y' : 'n'} className="gap-1.5"><Ic icon={copied ? Check : Link2} size={15} />{copied ? 'Copied' : 'Copy code'}</Swap>
        </button>
      </div>
      <div className="flex flex-col gap-3">
        {n > 0 && <label className="flex items-center justify-between text-[14px]">{kind === 'article' ? 'Show contents' : 'Show chapters'}<Toggle on={chapters} onChange={setChapters} /></label>}
        <label className="flex items-center justify-between text-[14px]">Fit to page width<Toggle on={fit} onChange={setFit} /></label>
      </div>
    </div>
  )
}

/* ---------- QR poster ---------- */
function QrView({ item, url, fm, onBack, onClose }: { item: Item; url: string; fm: { video: boolean; article: boolean }; onBack: () => void; onClose: () => void }) {
  const toast = useToast()
  const opens = fm.video && fm.article ? 'the video guide and the article' : fm.video ? 'the video guide' : 'the article'
  return (
    <div className="p-5 flex flex-col gap-4">
      <SubHeader title="Print a QR code" onBack={onBack} onClose={onClose} />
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
        <Btn kind="accent" icon={Download} onClick={() => toast({ text: 'Downloaded qr-poster.pdf', icon: Download })}>Download PDF</Btn>
      </div>
    </div>
  )
}

/* Decorative QR: finder squares + seeded modules, with the coloured quote mark on a white tile in the centre */
function QrCodeArt({ seed, size }: { seed: string; size: number }) {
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
