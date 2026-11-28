import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft, BarChart3, Check, ChevronLeft, ChevronRight, CopyPlus, Download, Edit3, FolderInput, Link2, Maximize, MoreHorizontal, PanelRight,
  Pencil, RotateCcw, Search, Share, Trash2, Volume2, VolumeX, X, Undo2,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IMG, me, people, type Chapter, type Item } from './data'
import { Avatar, Badge, Btn, ChaptersIcon, Ic, Logo, Menu, PauseIcon, PlayIcon, TipBox, cx, fmt, useInterval, useKey, useToast } from './ui'
import { go, set, updateItem, useStore } from './store'
import { SharePopover } from './Share'
import { ChapterManager } from './ChapterManager'

type Format = 'video' | 'article' | 'guide'
type Player = { t: number; playing: boolean; speed: number; muted: boolean }

export function Watch() {
  const route = useStore((s) => s.route) as { name: 'watch'; id: string; format?: Format }
  const it = useStore((s) => s.items.find((i) => i.id === route.id))
  const viewer = useStore((s) => s.sim.viewer)
  const format: Format = route.format ?? 'video'
  const [panel, setPanel] = useState<'chapters' | 'comments' | null>('chapters')
  const [share, setShare] = useState(false)
  const [more, setMore] = useState(false)
  const [edit, setEdit] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [pl, setPl] = useState<Player>({ t: 0, playing: false, speed: 1, muted: false })
  const toast = useToast()
  useEffect(() => { setPl({ t: 0, playing: false, speed: 1, muted: false }); setPanel(it?.chapters.length ? 'chapters' : 'comments') }, [route.id]) // eslint-disable-line
  useEffect(() => { if (it && !it.chapters.length && panel === 'chapters') setPanel('comments') }, [it?.chapters.length]) // eslint-disable-line
  useInterval(() => setPl((p) => {
    if (!it) return p
    const t = p.t + 0.1 * p.speed
    return t >= it.duration ? { ...p, t: it.duration, playing: false } : { ...p, t }
  }), pl.playing ? 100 : null)
  useKey((e) => {
    if (edit || format !== 'video') return
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); setPl((p) => ({ ...p, playing: !p.playing })) }
    if (e.key === 'ArrowRight') setPl((p) => ({ ...p, t: Math.min(it!.duration, p.t + 5) }))
    if (e.key === 'ArrowLeft') setPl((p) => ({ ...p, t: Math.max(0, p.t - 5) }))
  })
  if (!it) return <div className="p-10">Not found</div>
  const setFormat = (f: Format) => go({ name: 'watch', id: it.id, format: f })
  const seek = (t: number, play = true) => setPl((p) => ({ ...p, t, playing: play }))
  const hasCh = it.chapters.length > 0
  const panelOpen = panel !== null && format !== 'guide'

  return (
    <div className="absolute inset-0 flex flex-col bg-white">
      {/* Header */}
      <div className="h-16 px-6 flex items-center gap-3 border-b border-divider shrink-0">
        <button onClick={() => go({ name: 'library' })} title="Library"><Logo height={22} /></button>
        <span className="text-disabled ml-1">/</span>
        <button onClick={() => go({ name: 'library', folder: it.folder })} className="text-[14px] text-secondary hover:text-ink">{it.folder ? it.folder.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Library'}</button>
        <span className="text-disabled">/</span>
        {renaming ? (
          <input autoFocus defaultValue={it.title} onBlur={(e) => { updateItem(it.id, { title: e.target.value || it.title }); setRenaming(false) }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(false) }}
            className="h-8 px-2 -mx-2 rounded-[6px] border border-rec-bright text-[14px] font-medium outline-none w-[320px]" />
        ) : (
          <button onClick={() => !viewer && setRenaming(true)} className={cx('text-[14px] font-medium truncate max-w-[360px] rounded-[6px] px-1 -mx-1', !viewer && 'hover:bg-muted')}>{it.title}</button>
        )}
        {!viewer && <Badge>Published</Badge>}
        <span className="flex-1" />
        {viewer ? (
          <>
            <button className="size-9 rounded-[8px] hover:bg-muted flex items-center justify-center" title="Download"><Ic icon={Download} size={18} /></button>
            <Btn icon={Link2} onClick={() => toast({ text: 'Link copied' })}>Copy link</Btn>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-[14px] text-secondary mr-2"><Ic icon={BarChart3} />{it.views} views</span>
            <div className="relative">
              <button onClick={() => setMore(!more)} className={cx('size-9 rounded-[8px] hover:bg-muted flex items-center justify-center', more && 'bg-muted')} aria-label="More"><Ic icon={MoreHorizontal} /></button>
              <AnimatePresence>{more && (
                <Menu className="right-0 top-11" width={230} onClose={() => setMore(false)} items={[
                  { label: 'Rename', icon: Pencil, onClick: () => setRenaming(true) },
                  { label: 'Edit chapters and trim', icon: Edit3, onClick: () => setEdit(true) },
                  { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
                  { label: 'Download', icon: Download, onClick: () => toast({ text: 'Download started' }) },
                  { label: 'Duplicate', icon: CopyPlus, onClick: () => toast({ text: `Duplicated “${it.title}”` }) },
                  { label: 'Move to folder', icon: FolderInput },
                  { divider: true, label: '' },
                  { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => { updateItem(it.id, { trashed: true }); go({ name: 'library' }); toast({ text: 'Moved to trash', action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } }) } },
                ]} />
              )}</AnimatePresence>
            </div>
            <Btn icon={Pencil} onClick={() => setEdit(true)}>Edit</Btn>
            <div className="relative">
              <Btn kind="primary" icon={Share} onClick={() => setShare(!share)}>Share</Btn>
              <AnimatePresence>{share && <SharePopover item={it} onClose={() => setShare(false)} className="right-0 top-12" />}</AnimatePresence>
            </div>
          </>
        )}
      </div>
      {/* Tab row */}
      <div className="h-10 border-b border-divider flex shrink-0 relative">
        <div className="flex-1 flex gap-1 px-6">
          {(['video', 'article', 'guide'] as Format[]).map((f) => <TabBtn key={f} active={format === f} onClick={() => setFormat(f)}>{f[0].toUpperCase() + f.slice(1)}</TabBtn>)}
        </div>
        <div className={cx('flex items-stretch', panelOpen && 'w-[400px] border-l border-divider pl-7 pr-4')}>
          {panelOpen && (
            <div className="flex-1 flex gap-1">
              {hasCh && <TabBtn active={panel === 'chapters'} onClick={() => setPanel('chapters')}>Chapters</TabBtn>}
              <TabBtn active={panel === 'comments'} onClick={() => setPanel('comments')}>Comments{it.comments.length ? <span className="text-secondary font-normal ml-1">{it.comments.length}</span> : null}</TabBtn>
            </div>
          )}
          {format !== 'guide' && (
            <button onClick={() => setPanel(panelOpen ? null : hasCh && format === 'video' ? 'chapters' : 'comments')} className={cx('self-center size-8 rounded-[8px] hover:bg-muted flex items-center justify-center', !panelOpen && 'mr-4')} title={panelOpen ? 'Hide panel' : 'Show panel'}>
              <Ic icon={PanelRight} />
            </button>
          )}
        </div>
      </div>
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
          {format === 'video' && <VideoView it={it} pl={pl} setPl={setPl} seek={seek} wide={!panelOpen} />}
          {format === 'article' && <ArticleView it={it} onClip={(t) => { setFormat('video'); seek(t) }} />}
          {format === 'guide' && <GuideView it={it} onAdd={() => setEdit(true)} toVideo={() => setFormat('video')} viewer={viewer} />}
        </div>
        <AnimatePresence initial={false}>
          {panelOpen && (
            <motion.aside initial={{ width: 0 }} animate={{ width: 400 }} exit={{ width: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 45 }}
              className="border-l border-divider overflow-hidden shrink-0">
              <div className="w-[400px] h-full overflow-y-auto thin-scroll">
                {panel === 'chapters' && hasCh ? <ChapterList it={it} t={pl.t} playing={pl.playing} seek={(t) => { if (format !== 'video') setFormat('video'); seek(t) }} />
                  : <Comments it={it} t={pl.t} seek={(t) => { if (format !== 'video') setFormat('video'); seek(t, false) }} />}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {edit && (
          <ChapterManager title={it.title} duration={it.duration} chapters={it.chapters} images={it.chapters.length ? it.chapters.map((c) => c.img) : [it.img, IMG.stripeReporting, IMG.stripeInvoicing, IMG.stripeCheckout]}
            onClose={() => setEdit(false)}
            onRerecord={() => { setEdit(false); set({ activeTab: 'host', popup: true }); toast({ text: 'Re-record from the extension. Your other chapters stay.' }) }}
            onSave={(r) => {
              updateItem(it.id, { duration: Math.round(r.duration), chapters: r.chapters.map((c, i) => ({ id: `e${Date.now()}${i}`, title: c.title, start: c.start, img: c.img, desc: it.chapters.find((x) => x.title === c.title)?.desc })) })
              setEdit(false); setPl((p) => ({ ...p, t: 0, playing: false }))
              toast({ text: 'Changes saved', icon: <Ic icon={Check} size={15} /> })
            }} />
        )}
      </AnimatePresence>
    </div>
  )
}

function TabBtn({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('relative px-1 mr-2.5 text-[14px] font-medium flex items-center', active ? 'text-ink' : 'text-secondary hover:text-ink')}>
      {children}
      {active && <motion.span layoutId={'u' + (['Video', 'Article', 'Guide'].includes(String(children)) ? 'f' : 'p')} className="absolute left-0 right-0 -bottom-px h-[2px] bg-rec-bright" />}
    </button>
  )
}

const chapterAt = (it: Item, t: number) => { let i = 0; it.chapters.forEach((c, k) => { if (c.start <= t) i = k }); return i }
const chEnd = (it: Item, i: number) => (i < it.chapters.length - 1 ? it.chapters[i + 1].start : it.duration)

/* ============ Video ============ */
function VideoView({ it, pl, setPl, seek, wide }: { it: Item; pl: Player; setPl: React.Dispatch<React.SetStateAction<Player>>; seek: (t: number, play?: boolean) => void; wide: boolean }) {
  const hasCh = it.chapters.length > 0
  const ci = hasCh ? chapterAt(it, pl.t) : -1
  const img = hasCh ? it.chapters[ci].img : it.img
  const [hover, setHover] = useState<number | null>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const carRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  const perPage = wide ? 6 : 4
  useEffect(() => { if (hasCh) { const pg = Math.floor(ci / perPage); setPage(pg) } }, [ci, perPage, hasCh])
  const pct = (t: number) => `${(t / it.duration) * 100}%`
  const tFromX = (x: number) => { const r = barRef.current!.getBoundingClientRect(); return Math.max(0, Math.min(it.duration, ((x - r.left) / r.width) * it.duration)) }
  const atStart = pl.t === 0 && !pl.playing

  return (
    <div>
      <div className="bg-black select-none">
        <div className="relative aspect-video max-h-[calc(100vh-300px)] min-h-[360px] w-full cursor-pointer overflow-hidden" onClick={() => setPl((p) => ({ ...p, playing: !p.playing }))}>
          <AnimatePresence mode="popLayout">
            <motion.img key={img} src={img} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="absolute inset-0 size-full object-cover object-top" />
          </AnimatePresence>
          {/* fake cursor so it reads like a screen recording */}
          <motion.div className="absolute pointer-events-none" animate={{ left: `${30 + 40 * Math.abs(Math.sin(pl.t / 4))}%`, top: `${25 + 45 * Math.abs(Math.cos(pl.t / 5))}%` }} transition={{ ease: 'linear', duration: 0.1 }}>
            <svg width="20" height="22" viewBox="0 0 20 22"><path d="M2 1.5v16l4.3-4 2.8 6.4 2.6-1.1-2.8-6.3H15L2 1.5Z" fill="#111" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" /></svg>
          </motion.div>
          <AnimatePresence>{(atStart || !pl.playing) && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} className="absolute inset-0 flex items-center justify-center">
              <span className="size-16 rounded-full bg-[#191818cc] flex items-center justify-center"><PlayIcon size={26} /></span>
            </motion.div>
          )}</AnimatePresence>
        </div>
        {/* Scrubber */}
        <div className="px-4 pt-2">
          <div ref={barRef} className="relative h-4 flex items-center cursor-pointer group"
            onMouseMove={(e) => setHover(tFromX(e.clientX))} onMouseLeave={() => setHover(null)} onClick={(e) => seek(tFromX(e.clientX), pl.playing)}>
            {(hasCh ? it.chapters : [{ start: 0 } as Chapter]).map((c, i, arr) => {
              const end = i < arr.length - 1 ? arr[i + 1].start : it.duration
              const filled = Math.max(0, Math.min(1, (pl.t - c.start) / (end - c.start)))
              const hov = hover != null && hover >= c.start && hover < end
              return (
                <div key={i} className="absolute h-full flex items-center" style={{ left: `calc(${pct(c.start)} + ${i ? 2 : 0}px)`, width: `calc(${pct(end - c.start)} - ${i ? 2 : 0}px)` }}>
                  <div className={cx('w-full rounded-full bg-white/25 overflow-hidden transition-all', hov ? 'h-[6px]' : 'h-[4px]')}>
                    <div className="h-full bg-rec-bright" style={{ width: `${filled * 100}%` }} />
                  </div>
                </div>
              )
            })}
            <div className="absolute size-3.5 rounded-full bg-white -translate-x-1/2 shadow pointer-events-none" style={{ left: pct(pl.t) }} />
            {hover != null && (
              <div className="absolute bottom-6 -translate-x-1/2 pointer-events-none" style={{ left: pct(hover) }}>
                <TipBox className="flex-col items-start gap-1 py-2">
                  {hasCh && <span>{it.chapters[chapterAt(it, hover)].title}</span>}
                  <span className="font-mono text-[11px] text-white/70">{fmt(hover)}</span>
                </TipBox>
              </div>
            )}
          </div>
        </div>
        {/* Controls */}
        <div className="h-12 px-4 flex items-center gap-4 text-white">
          <button onClick={() => setPl((p) => ({ ...p, playing: !p.playing }))} aria-label="Play">{pl.playing ? <PauseIcon /> : <PlayIcon />}</button>
          <button onClick={() => seek(Math.max(0, pl.t - 10), pl.playing)} title="Back 10 s"><Ic icon={RotateCcw} size={17} /></button>
          <button onClick={() => setPl((p) => ({ ...p, muted: !p.muted }))}><Ic icon={pl.muted ? VolumeX : Volume2} size={17} /></button>
          <span className="font-mono text-[13px] tnum">{fmt(pl.t)} <span className="text-white/60">/ {fmt(it.duration)}</span></span>
          {hasCh && <button className="text-[14px] font-medium flex items-center gap-1 truncate" onClick={() => seek(it.chapters[Math.min(ci + 1, it.chapters.length - 1)].start, pl.playing)} title="Next chapter">· {ci + 1} · {it.chapters[ci].title}<Ic icon={ChevronRight} size={15} /></button>}
          <span className="flex-1" />
          <button onClick={() => setPl((p) => ({ ...p, speed: p.speed === 2 ? 0.5 : p.speed === 0.5 ? 1 : p.speed + 0.5 }))} className="text-[13px] font-semibold w-9 tnum">{pl.speed}×</button>
          <button><Ic icon={Maximize} size={17} /></button>
        </div>
      </div>
      {hasCh ? (
        <div className="px-6 pt-6 pb-10">
          <div className="flex items-center">
            <div className="text-[20px] font-semibold">Chapters <span className="text-secondary font-normal text-[16px] ml-1">{it.chapters.length}</span></div>
            <span className="flex-1" />
            {it.chapters.length > perPage && (
              <div className="flex items-center gap-2">
                <span className="text-[13px] text-secondary mr-2">Chapter {ci + 1} of {it.chapters.length}</span>
                <button disabled={page === 0} onClick={() => setPage(page - 1)} className="size-8 rounded-[8px] border border-line-strong flex items-center justify-center disabled:text-disabled hover:bg-subtle"><Ic icon={ChevronLeft} /></button>
                <button disabled={(page + 1) * perPage >= it.chapters.length} onClick={() => setPage(page + 1)} className="size-8 rounded-[8px] border border-line-strong flex items-center justify-center disabled:text-disabled hover:bg-subtle"><Ic icon={ChevronRight} /></button>
              </div>
            )}
          </div>
          <div ref={carRef} className="mt-4 overflow-hidden">
            <motion.div className="flex gap-4" animate={{ x: `calc(${-page * 100}% - ${page * 16}px)` }} transition={{ type: 'spring', stiffness: 300, damping: 35 }}>
              {it.chapters.map((c, i) => {
                const active = i === ci
                const prog = active ? (pl.t - c.start) / (chEnd(it, i) - c.start) : 0
                return (
                  <button key={c.id} onClick={() => seek(c.start)} className="text-left shrink-0 group" style={{ width: `calc((100% - ${(perPage - 1) * 16}px) / ${perPage})` }}>
                    <div className={cx('relative aspect-[236/150] rounded-[10px] overflow-hidden border', active ? 'border-rec-bright ring-1 ring-rec-bright p-1' : 'border-line')}>
                      <div className={cx('relative size-full overflow-hidden', active ? 'rounded-[7px]' : '')}>
                        <img src={c.img} className="absolute inset-0 size-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300" />
                        <span className="absolute left-2 top-2 size-6 rounded-[6px] bg-inverse text-white text-[12px] font-medium flex items-center justify-center" style={{ background: active ? '#cf432d' : undefined }}>{i + 1}</span>
                        <span className="absolute right-2 bottom-2.5 h-5 px-1.5 rounded-[4px] bg-[#191818cc] text-white font-mono text-[12px] leading-5">{fmt(chEnd(it, i) - c.start)}</span>
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                          <span className="size-10 rounded-full bg-[#191818cc] items-center justify-center hidden group-hover:flex"><PlayIcon /></span>
                        </span>
                        {active && <span className="absolute left-0 right-0 bottom-0 h-1 bg-white/40"><span className="block h-full bg-rec-bright" style={{ width: `${prog * 100}%` }} /></span>}
                      </div>
                    </div>
                    <div className="text-[15px] font-medium mt-2.5 truncate">{c.title}</div>
                    <div className={cx('text-[13px] mt-0.5 tnum', active ? 'text-rec' : 'text-secondary')}>{active && pl.playing ? `Playing · ${fmt(c.start)}` : active ? `Paused · ${fmt(c.start)}` : fmt(c.start)}</div>
                  </button>
                )
              })}
            </motion.div>
          </div>
        </div>
      ) : (
        <div className="px-6 pt-6 pb-10 max-w-[720px]">
          <div className="text-[20px] font-semibold">{it.title}</div>
          <div className="text-[14px] text-secondary mt-1.5">{people[it.owner].name} · {it.date} · {fmt(it.duration)}</div>
          <div className="mt-5 rounded-[12px] border border-dashed border-line-strong p-4 flex items-center gap-3">
            <span className="size-9 rounded-[8px] bg-rec-subtle flex items-center justify-center"><ChaptersIcon color="#cf432d" /></span>
            <div className="flex-1"><div className="text-[14px] font-medium">No chapters in this recording</div><div className="text-[13px] text-secondary">Add chapters to split it into parts people can jump between.</div></div>
          </div>
        </div>
      )}
    </div>
  )
}

function ChapterList({ it, t, playing, seek }: { it: Item; t: number; playing: boolean; seek: (t: number) => void }) {
  const [q, setQ] = useState('')
  const ci = chapterAt(it, t)
  const many = it.chapters.length > 8
  const list = it.chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.title.toLowerCase().includes(q.toLowerCase()))
  const activeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [ci])
  return (
    <div className="pt-4 px-4 pb-8">
      {many && (
        <div className="h-10 rounded-[8px] border border-line-strong flex items-center gap-2.5 px-3 mb-3 focus-within:border-rec-bright">
          <Ic icon={Search} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${it.chapters.length} chapters`} className="flex-1 outline-none text-[14px] placeholder:text-secondary" />
          {q && <button onClick={() => setQ('')}><Ic icon={X} size={14} /></button>}
        </div>
      )}
      <div className="text-[13px] text-secondary px-1 mb-2">{q ? `${list.length} of ${it.chapters.length} chapters` : `${it.chapters.length} chapters · ${fmt(it.duration)}`}</div>
      {list.length === 0 && <div className="text-[13px] text-secondary px-1 py-6">No chapter matches “{q}”.</div>}
      <div className="flex flex-col gap-1">
        {list.map(({ c, i }) => (
          <button key={c.id} ref={i === ci ? activeRef : undefined} onClick={() => seek(c.start)}
            className={cx('flex items-center gap-4 p-2 rounded-[12px] text-left transition-colors', i === ci ? 'ring-1 ring-line-strong bg-white' : 'hover:bg-subtle')}>
            <div className="relative w-[102px] h-[58px] rounded-[6px] overflow-hidden border border-line shrink-0">
              <img src={c.img} className="size-full object-cover object-top" />
              <span className="absolute left-1 top-1 min-w-5 h-5 px-1 rounded-[4px] bg-white text-[11px] font-medium flex items-center justify-center">{i + 1}</span>
              <span className="absolute right-1 bottom-1 h-[18px] px-1 rounded-[4px] bg-[#191818cc] text-white font-mono text-[11px] leading-[18px]">{fmt(chEnd(it, i) - c.start)}</span>
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-medium truncate"><Hl text={c.title} q={q} /></div>
              <div className={cx('text-[13px] mt-1 tnum', i === ci ? 'text-rec' : 'text-secondary')}>{i === ci && playing ? 'Playing · ' : ''}{fmt(c.start)}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
const Hl = ({ text, q }: { text: string; q: string }) => {
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark className="bg-rec-subtle text-ink rounded-[2px]">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

function Comments({ it, t, seek }: { it: Item; t: number; seek: (t: number) => void }) {
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const post = () => {
    if (!text.trim()) return
    updateItem(it.id, { comments: [...it.comments, { id: 'k' + Date.now(), who: 'marta', at: t, text, ago: 'now' }], commentCount: it.commentCount + 1 })
    setText('')
  }
  return (
    <div className="p-4">
      <div className={cx('rounded-[12px] border p-3 transition-colors', focus ? 'border-rec-bright' : 'border-line-strong')}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) post() }}
          placeholder={`Add a comment at ${fmt(t)}…`} rows={3} className="w-full outline-none resize-none text-[14px] placeholder:text-secondary" />
        <div className="flex items-center justify-between">
          <span className="text-[12px] text-secondary flex items-center gap-1.5"><Avatar person={me} size={18} />at <span className="font-mono text-rec">{fmt(t)}</span></span>
          <Btn size="sm" kind={text.trim() ? 'accent' : 'secondary'} disabled={!text.trim()} onClick={post}>Comment</Btn>
        </div>
      </div>
      {it.comments.length === 0 ? (
        <div className="text-center text-[13px] text-secondary pt-12">No comments yet. Pause anywhere and leave one at that moment.</div>
      ) : (
        <div className="mt-5 flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {it.comments.map((c) => (
              <motion.div key={c.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                <Avatar person={people[c.who]} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold">{people[c.who].name}</span>
                    <button onClick={() => seek(c.at)} className="h-5 px-1.5 rounded-[4px] bg-rec-subtle text-rec font-mono text-[12px] hover:bg-[#f8d5cf]">{fmt(c.at)}</button>
                    <span className="flex-1" /><span className="text-[12px] text-secondary">{c.ago}</span>
                  </div>
                  <div className="text-[14px] mt-1 leading-[20px]">{c.text}</div>
                  <button className="text-[12px] text-secondary mt-1.5 hover:text-ink">Reply</button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}

/* ============ Article ============ */
function ArticleView({ it, onClip }: { it: Item; onClip: (t: number) => void }) {
  const hasCh = it.chapters.length > 0
  const [cur, setCur] = useState(0)
  const refs = useRef<(HTMLDivElement | null)[]>([])
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const root = scroller.current?.closest('.overflow-y-auto') as HTMLElement | null
    if (!root) return
    const fn = () => { let c = 0; refs.current.forEach((r, i) => { if (r && r.getBoundingClientRect().top < root.getBoundingClientRect().top + 160) c = i }); setCur(c) }
    root.addEventListener('scroll', fn); return () => root.removeEventListener('scroll', fn)
  }, [])
  const author = people[it.owner]
  if (it.kind === 'article' && !hasCh) return <ArticleOnly it={it} />
  return (
    <div ref={scroller} className="flex">
      {hasCh && (
        <nav className="w-[220px] shrink-0 sticky top-0 self-start pt-10 pl-6">
          {it.chapters.map((c, i) => (
            <button key={c.id} onClick={() => refs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className={cx('block w-full text-left text-[13px] py-1.5 pl-3 border-l-2 truncate', i === cur ? 'border-rec-bright text-ink font-medium' : 'border-transparent text-secondary hover:text-ink')}>{i + 1}. {c.title}</button>
          ))}
        </nav>
      )}
      <article className={cx('flex-1 max-w-[760px] px-10 pt-10 pb-24', !hasCh && 'mx-auto')}>
        <h1 className="text-[34px] font-semibold tracking-[-0.5px] leading-tight">{it.title}</h1>
        <div className="flex items-center gap-2.5 mt-4"><Avatar person={author} size={32} /><div><div className="text-[13px] font-medium">{author.name}</div><div className="text-[12px] text-secondary">Updated {it.date} · {Math.max(1, Math.round(it.duration / 60))} min read{hasCh ? ` · ${it.chapters.length} chapters` : ''}</div></div></div>
        <p className="text-[17px] text-secondary leading-[28px] mt-5">{it.intro ?? 'A written version of the recording. Every section links back to its moment in the video.'}</p>
        {(hasCh ? it.chapters : [{ id: 'all', title: '', start: 0, img: it.img, desc: undefined } as Chapter]).map((c, i) => (
          <div key={c.id} ref={(el) => { refs.current[i] = el }} className="mt-10 scroll-mt-6">
            {hasCh && <h2 className="text-[20px] font-semibold flex items-center gap-3"><span className="size-7 rounded-[6px] bg-rec-subtle text-rec text-[13px] flex items-center justify-center">{i + 1}</span>{c.title}</h2>}
            <p className="text-[16px] leading-[26px] mt-3">{c.desc ?? (hasCh ? 'Describe what happens in this chapter. People can read it, or play just this part of the recording.' : 'This recording has no chapters, so the article is one section. Add chapters to split it into steps.')}</p>
            <div className="relative mt-4 aspect-[720/383] rounded-[12px] overflow-hidden border border-[#19181829]">
              <img src={c.img} className="size-full object-cover object-top" />
              <button onClick={() => onClip(c.start)} className="absolute left-3 bottom-3 h-7 pl-2 pr-2.5 rounded-full bg-inverse text-white text-[12px] font-medium flex items-center gap-1.5 hover:bg-inverse-hover">
                <PlayIcon size={14} />Play clip · {fmt(chEnd(it, i) - c.start)}
              </button>
            </div>
          </div>
        ))}
      </article>
    </div>
  )
}

function ArticleOnly({ it }: { it: Item }) {
  const author = people[it.owner]
  return (
    <article className="max-w-[720px] mx-auto px-10 pt-10 pb-24">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.6px] text-pro"><span className="size-1.5 rounded-full bg-pro" />ARTICLE</div>
      <h1 className="text-[34px] font-semibold tracking-[-0.5px] mt-2">{it.title}</h1>
      <div className="flex items-center gap-2.5 mt-4"><Avatar person={author} size={32} /><div className="text-[13px]"><b className="font-medium">{author.name}</b><div className="text-[12px] text-secondary">{it.date} · {it.readTime} min read</div></div></div>
      {['How plans are billed', 'Changing seats mid-cycle', 'Invoices and receipts'].map((h, i) => (
        <div key={h} className="mt-8"><h2 className="text-[20px] font-semibold">{h}</h2>
          <p className="text-[16px] leading-[26px] mt-3">{['Every plan is billed per seat, monthly or yearly. The first invoice covers the seats you start with; later changes are prorated to the day.', 'Add a seat and you pay for the rest of the cycle right away. Remove one and the credit shows up on your next invoice.', 'Invoices are emailed to the billing contact and stay in Settings › Billing as PDFs.'][i]}</p></div>
      ))}
    </article>
  )
}

/* ============ Guide ============ */
function GuideView({ it, onAdd, toVideo, viewer }: { it: Item; onAdd: () => void; toVideo: () => void; viewer: boolean }) {
  const [step, setStep] = useState(0)
  const [done, setDone] = useState<number[]>([])
  const [pt, setPt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const n = it.chapters.length
  const finished = done.length === n && n > 0 && step >= n
  useEffect(() => { setPt(0); setPlaying(false) }, [step])
  const c = it.chapters[Math.min(step, n - 1)]
  const len = c ? chEnd(it, Math.min(step, n - 1)) - c.start : 0
  useInterval(() => setPt((p) => { if (p + 0.1 >= len) { setPlaying(false); return len } return p + 0.1 }), playing ? 100 : null)
  const descFor = (ch: Chapter, i: number) => ch.desc ?? `Step ${i + 1} of the walkthrough.`
  if (!n) return (
    <div className="max-w-[560px] mx-auto pt-[200px] px-6">
      <div className="text-[12px] text-rec font-medium">Guide</div>
      <div className="text-[22px] font-semibold mt-2">This recording has no chapters yet</div>
      <div className="text-[16px] text-secondary leading-[28px] mt-2">A guide is built from chapters. Mark chapters in the recording and each one becomes a step here.</div>
      {!viewer && <Btn kind="primary" className="mt-5" onClick={onAdd}><ChaptersIcon />Add chapters</Btn>}
    </div>
  )
  const markDone = () => { setDone((d) => (d.includes(step) ? d : [...d, step])); setStep(step + 1) }
  return (
    <div className="flex min-h-full">
      <aside className="w-[348px] border-r border-divider p-6 pt-6 shrink-0">
        <div className="flex items-center justify-between"><span className="text-[15px] font-semibold">Your progress</span><span className="text-[12px] text-secondary">{done.length} of {n} done</span></div>
        <div className="h-1.5 rounded-full bg-muted mt-3 overflow-hidden"><motion.div className="h-full bg-rec rounded-full" animate={{ width: `${(done.length / n) * 100}%` }} /></div>
        <div className="mt-6 flex flex-col gap-1 -mx-2">
          {it.chapters.map((ch, i) => (
            <button key={ch.id} onClick={() => setStep(i)} className={cx('flex gap-3 p-2 rounded-[12px] text-left', i === step && !finished ? 'ring-1 ring-line-strong' : 'hover:bg-subtle')}>
              <div className="relative w-16 h-10 rounded-[6px] overflow-hidden border border-line shrink-0">
                <img src={ch.img} className="size-full object-cover object-top" />
                {done.includes(i) && <span className="absolute inset-0 bg-rec/80 flex items-center justify-center text-white"><Ic icon={Check} size={18} /></span>}
              </div>
              <div className="min-w-0">
                <div className={cx('text-[14px] font-semibold truncate', done.includes(i) && 'text-secondary')}>{i + 1}. {ch.title}</div>
                <div className="text-[12px] text-secondary mt-0.5">{fmt(ch.start)}</div>
                <div className="text-[12px] text-secondary mt-0.5 line-clamp-1">{descFor(ch, i)}</div>
              </div>
            </button>
          ))}
        </div>
      </aside>
      <div className="flex-1 min-w-0 px-[106px] pt-10 pb-16">
        <AnimatePresence mode="wait">
          {finished ? (
            <motion.div key="fin" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="text-[12px] text-rec font-medium">Guide complete</div>
              <div className="text-[22px] font-semibold mt-2">You’re all set</div>
              <div className="text-[16px] text-secondary mt-2">You finished all {n} chapters.</div>
              <div className="flex mt-6 max-w-[880px]">
                <Btn icon={Undo2} onClick={() => { setDone([]); setStep(0) }}>Start over</Btn><span className="flex-1" />
                <Btn kind="primary" onClick={toVideo}><PlayIcon size={14} />Back to video</Btn>
              </div>
            </motion.div>
          ) : (
            <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="max-w-[880px]">
              <div className="text-[12px] text-rec font-medium">Chapter {step + 1} of {n}</div>
              <div className="text-[22px] font-semibold mt-2">{c.title}</div>
              <div className="text-[16px] text-secondary mt-2 leading-[26px]">{descFor(c, step)}</div>
              <div className="mt-6 rounded-[12px] overflow-hidden border border-line bg-black">
                <div className="relative aspect-[880/488] cursor-pointer" onClick={() => setPlaying(!playing)}>
                  <img src={c.img} className="absolute inset-0 size-full object-cover object-top" />
                  {!playing && <span className="absolute inset-0 flex items-center justify-center"><span className="size-14 rounded-full bg-[#191818cc] flex items-center justify-center"><PlayIcon size={22} /></span></span>}
                </div>
                <div className="px-4 pt-2"><div className="h-1 rounded-full bg-white/25"><div className="h-full bg-rec-bright rounded-full" style={{ width: `${(pt / len) * 100}%` }} /></div></div>
                <div className="h-11 px-4 flex items-center gap-4 text-white">
                  <button onClick={() => setPlaying(!playing)}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
                  <button onClick={() => setPt(0)}><Ic icon={RotateCcw} size={16} /></button>
                  <span className="font-mono text-[12px] tnum">{fmt(pt)} / {fmt(len)}</span><span className="text-[13px] font-medium">· {c.title}</span>
                  <span className="flex-1" /><span className="text-[12px] font-semibold">1×</span><Ic icon={Maximize} size={16} />
                </div>
              </div>
              <div className="flex items-center mt-5">
                <Btn icon={ArrowLeft} disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Btn><span className="flex-1" />
                <Btn kind="primary" icon={Check} onClick={markDone}>{step === n - 1 ? 'Done, finish guide' : 'Done, next chapter'}</Btn>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

