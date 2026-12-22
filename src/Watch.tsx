import { SkillIcon, SkillPanel } from './skill'
import { AgentApprovalBar } from './agentrec'
import { ancestorsIn } from './tree'
import { ArchivedBanner, openArchive, unarchiveItem } from './archive'
import { Archive, ArchiveRestore } from 'lucide-react'
import { FileCode2 } from 'lucide-react'
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react'
import {
  AudioLines, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, CopyPlus, Download, FileText, FolderInput, Languages, Link2, Lock, Link2Off,
  Link as LinkIcon, Maximize, MessageSquare, Minimize, Monitor, MoreHorizontal, Pencil, Presentation, RotateCcw, RotateCw, Scissors, Share, Trash2, Video, Volume2, VolumeX, X,
  Plus, Bot, Captions, ChevronUp, SmilePlus, Sparkles, Clock, Eye, FileDown, Printer, ImageUp, CopyPlus as CopyIcon, AtSign, UserPlus,
} from 'lucide-react'
import { DocPage, LinkedList, WriteDocDialog } from './Doc'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { IMG, blocksOf, me, people, roleOf, transcriptFor, type Chapter, type Item } from './data'
import { CalloutView, ChapterEditCard } from './ChapterEditor'
import { Avatar, Btn, ChaptersIcon, Dialog, CogIcon, EASE_OUT, GuideIcon, Ic, IconBtn, Kbd, Logo, Menu, PauseIcon, PlayIcon, Ring, Spinner, Swap, T, cx, fmt, tintVars, useInterval, useKey, useToast } from './ui'
import { addChapterAt, autoName, refindChapters, chapterStartsAt, findRestChapters, generateArticle, generateChapters, get, go, makeGuide, remakeSlides, set, stopNaming, updateItem, useStore, type Gate } from './store'
import { SharePopover } from './Share'
import { ChapterManager } from './ChapterManager'
import { AnswerPins } from './ask'
import { spaceAvatar } from './nav'
import { folderById } from './spacesData'
import { spaceOf } from './spaceContent'
import { duplicateItem } from './menuActions'
import { daysLeft, expiryText, isExpiring, keepItem } from './retention'
import { EmptyNote, Prompts } from './empty'
import { gateGuide, openUpgrade, planAllows, useTeam } from './plans'
import { OutdatedBanner, outdatedMenu } from './outdated'
import { ORIGINAL_VOICE, langOf, readerLangs, sourceOf, titleIn } from './languages'
import { OwnerLanguagesMenu, ReaderLanguagesMenu } from './langmenu'
import { AgentMark, AgentPermissionsDialog } from './agents'
import { HelpfulCard, useIsReader } from './helpful'
import { DetectTextIcon, TextLayer } from './detectText'
import { ListenBar, ListenPill, NarrationPage, ScriptsPanel, hasNarrationChoice, narrationVoice, useArticleListen } from './voiceover'

/* Formats (Figma "Watch page · formats" 1008:79443, Ihor Dec 4): Guide = the chapters view, the default.
   Video = no side panel, centred player (VA). Article = A01. Slides = one screenshot per chapter (SA deck + SD present).
   All four share one position (pl.t), so switching keeps the current chapter (D01). */
type Format = 'video' | 'article' | 'guide' | 'slides' | 'skill'
const FORMATS: [Format, string][] = [['guide', 'Guide'], ['video', 'Video'], ['article', 'Article'], ['slides', 'Slides']]
type Player = { t: number; playing: boolean; speed: number; muted: boolean; vol?: number }

/* Review link: ?transcript opens r-export straight into the full-screen transcript (FT07a), once */
let trParam = typeof location !== 'undefined' && new URLSearchParams(location.search).has('transcript')
const takeTrParam = () => { const v = trParam; trParam = false; return v }
const chapterAt = (it: Item, t: number) => { let i = 0; it.chapters.forEach((c, k) => { if (c.start <= t) i = k }); return i }
const chEnd = (it: Item, i: number) => (i < it.chapters.length - 1 ? it.chapters[i + 1].start : it.duration)

export function Watch() {
  const route = useStore((s) => s.route) as { name: 'watch'; id: string; format?: Format; t?: number }
  const it = useStore((s) => s.items.find((i) => i.id === route.id))
  const viewer = useStore((s) => s.sim.viewer)
  const signedOut = useStore((s) => s.sim.signedOut)
  const gate = useStore((s) => s.gate)
  const recipient = viewer || signedOut
  /* Share › Preview (Ihor Dec 16): the owner looking at their own link as a recipient */
  const sharePreview = useStore((s) => (s.sharePreview?.id === route.id ? s.sharePreview : null))
  const linkView = signedOut || !!sharePreview
  /* View as reader (Version B): the owner sees their guide the way a view-only teammate does, with a way back */
  const readerPreview = useStore((s) => s.readerPreview)
  const endPreview = () => set((s) => ({ readerPreview: false, sim: { ...s.sim, viewer: false } }))
  useEffect(() => () => { if (get().readerPreview) endPreview() }, []) // eslint-disable-line
  const retention = useStore((s) => s.retention)
  const hasGuide = useStore((s) => !!it && s.items.some((i) => i.from === it.id && i.entity === 'guide' && !i.trashed))
  const [share, setShare] = useState(false)
  /* Exit preview comes back here with Share open again */
  const reopenShare = useStore((s) => s.shareOpenFor === route.id)
  useEffect(() => { if (reopenShare) { setShare(true); set({ shareOpenFor: null }) } }, [reopenShare])
  const [sheetPad, setSheetPad] = useState(56)
  const [more, setMore] = useState(false)
  const [cmtOpen, setCmtOpen] = useCommentsOpen()
  const [writeDoc, setWriteDoc] = useState(false)
  const [edit, setEdit] = useState(false)
  const genWas = useRef(false)
  /* Trim from the chapter editor (Ihor Dec 9): opens the trim modal on that chapter; the editor stays open underneath */
  const [trimAt, setTrimAt] = useState<number | undefined>()
  useEffect(() => {
    const on = (e: Event) => { setTrimAt((e as CustomEvent<{ index: number }>).detail.index); setEdit(true) }
    window.addEventListener('snaplore:trim-chapter', on); return () => window.removeEventListener('snaplore:trim-chapter', on)
  }, [])
  const [renaming, setRenaming] = useState(false)
  const [pl, setPl] = useState<Player>({ t: route.t ?? 0, playing: false, speed: 1, muted: false })
  const [auto, setAuto] = useState(false)
  const [done, setDone] = useState<number[]>([])
  const [wait, setWait] = useState<number | null>(null) // chapter whose end was reached, waiting for Next / Replay
  const [full, setFull] = useState(false)
  /* Player settings (Ihor Dec 3, P01): Transcript, Captions and Language live in the gear menu inside the player.
     Transcript on = read-along strip under the player (Z02), expand = full-screen transcript (Z03). */
  const [cc, setCc] = useState(true)
  const [trOn, setTrOn] = useState(false)
  const [trFull, setTrFull] = useState(false)
  const [lang, setLang] = useState(LANGS[0])
  /* AI voice-over (doc G3): the reader's Narration choice in player ⚙ (AI voice or the original recording) */
  const [narr, setNarr] = useState<'ai' | 'original'>('ai')
  const [langOpen, setLangOpen] = useState(false)
  /* Languages (Ihor Dec 21): the header Languages menu is the one place for languages and narration; ··· › Languages… and
     Share › link language open it too (the old Languages dialog is gone) */
  const setLangsDlg = (v: boolean) => setLangOpen(v)
  /* Share › link language row (doc G7) opens the same Languages dialog */
  useEffect(() => { const h = () => setLangsDlg(true); window.addEventListener('snaplore:languages', h); return () => window.removeEventListener('snaplore:languages', h) }, [])
  const [agentsDlg, setAgentsDlg] = useState(false)
  /* Review tour (?tour) opens the Agent permissions dialog directly */
  useEffect(() => { const h = () => setAgentsDlg(true); window.addEventListener('snaplore:agents', h); return () => window.removeEventListener('snaplore:agents', h) }, [])
  const [autoLang, setAutoLang] = useState(false)
  useEffect(() => {
    const i = get().items.find((x) => x.id === route.id), rl = get().readerLang
    if (i && linkView && i.entity === 'guide' && i.langAuto !== false && rl && readerLangs(i).includes(rl)) { setLang(rl); setAutoLang(true) }
    else { setLang(LANGS[0]); setAutoLang(false) }
  }, [route.id, linkView]) // eslint-disable-line
  const toast = useToast()
  /* Signing in from a shared link: you become a signed-in teammate with view access (no app nav changes for the owner flows) */
  const signIn = () => { if (sharePreview) { toast({ text: 'Preview only: visitors log in here' }); return } set((s) => ({ signup: null, sim: { ...s.sim, signedOut: false, viewer: true } })); toast({ text: 'Signed in', icon: Check }) }
  /* Ask (Ihor Dec 4): answers come from the top bar field only (no Ask tab in the side panel); an answer pins its moments on the player */
  const [pins, setPins] = useState<{ t: number; label: string }[] | undefined>()

  /* No "Saved to Personal" toast after a recording (Ihor Dec 10: it's obvious). The header crumb shows the space and opens Move. */

  useEffect(() => { const tr = takeTrParam(); setPl({ t: tr ? 52 : route.t ?? 0, playing: false, speed: 1, muted: false }); setDone([]); setWait(null); setFull(false); setTrFull(tr); setPins(undefined) }, [route.id])
  const markDone = (i: number) => setDone((d) => (d.includes(i) ? d : [...d, i]))

  useInterval(() => {
    if (!it) return
    const n = it.chapters.length
    const t0 = pl.t
    let t = t0 + 0.1 * pl.speed
    if (n) {
      const ci = chapterAt(it, t0), end = chEnd(it, ci)
      if (t0 < end && t >= end) {
        markDone(ci)
        if (!auto && ci < n - 1) { setPl((p) => ({ ...p, t: end - 0.05, playing: false })); setWait(ci); return }
      }
    }
    if (t >= it.duration) { t = it.duration; setPl((p) => ({ ...p, t, playing: false })); return }
    setPl((p) => ({ ...p, t }))
  }, pl.playing ? 100 : null)

  // A plain video (no chapters) opens in Video; with chapters it opens as the Guide (Ihor Dec 8)
  const format: Format = route.format ?? (it?.kind === 'article' ? 'article' : it?.chapters.length ? 'guide' : 'video')
  const shared = it?.share ?? { video: true, article: true }
  /* A teammate with view-only access sees every format; a signed-out visitor sees what the link shares */
  /* Share › Preview follows the ticked formats for teammates too, so the owner sees exactly what the link opens */
  const hasVideo = it?.kind !== 'article' && (!linkView || shared.video || !!shared.guide)
  const hasArticle = it?.kind === 'article' || !linkView || shared.article
  const hasSlides = !linkView || !!shared.slides
  /* The new Video/Guide page: ?vpanel (Video) / ?vpanel=guide, or any item that is a Guide (entity: 'guide') */
  const vpG = it?.kind !== 'article' && (VP_GUIDE || it?.entity === 'guide')
  /* The Video page is what everyone sees (Ihor Dec 8 pivot; Dec 10: view-only teammates V01–V03 and signed-out U1 too); ?classic = the old watch page */
  const vp = it?.kind !== 'article' && (VP || vpG || !CLASSIC)
  const format1: Format = format === 'slides' && !hasSlides ? (hasVideo ? 'guide' : 'article') : format
  const view0: Format = format1 !== 'article' && !hasVideo ? (hasArticle ? 'article' : 'slides') : format1 === 'article' && !hasArticle ? (hasVideo ? 'guide' : 'slides') : format1
  /* ?vpanel = a Video page: only the player + side panel. ?vpanel=guide = a Guide: Video (player + panel), Article, Slides */
  const view1: Format = vp && !vpG ? 'guide' : vpG && view0 === 'video' ? 'guide' : view0
  /* Agent skill (doc G5, Ihor Dec 21): a 4th format tab in the top switch, owner only (was a side-panel tab) */
  const skillOk = vpG && !recipient && !signedOut
  const view: Format = view1 === 'skill' && !skillOk ? 'guide' : view1
  const playerView = view === 'guide' || view === 'video'
  /* Comments side panel (Ihor Dec 22): Article, Slides and Skill get it, toggled by the first button of the header group */
  const cmtView = view === 'article' || view === 'slides' || view === 'skill'
  const cmtBtn = cmtView && <CommentsToggle open={cmtOpen} onToggle={() => setCmtOpen(!cmtOpen)} />
  const cmtPanel = cmtView && it && <CommentsAside open={cmtOpen} it={it} signedOut={signedOut} mode={view === 'slides' || view === 'skill' ? view : 'article'} t={pl.t}
    seek={view === 'slides' ? (t) => seek(t, false) : (t) => { setFormat('guide'); seek(t, false) }} onClose={() => setCmtOpen(false)} />
  // Article and Slides are read views: leaving the player pauses it (position is kept for switching back)
  useEffect(() => { if (!playerView) { setPl((p) => (p.playing ? { ...p, playing: false } : p)); setWait(null) } }, [playerView])

  const seek = (t: number, play = true) => { setWait(null); setPl((p) => ({ ...p, t, playing: play })) }
  useKey((e) => {
    if (edit || !playerView || !it) return
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); setWait(null); setPl((p) => ({ ...p, playing: !p.playing })) }
    if (e.key === 'ArrowRight') seek(Math.min(it.duration, pl.t + 5), pl.playing)
    if (e.key === 'ArrowLeft') seek(Math.max(0, pl.t - 5), pl.playing)
    if (e.key === 'Escape' && trFull) setTrFull(false)
    else if (e.key === 'Escape' && full) setFull(false)
    if (e.key === 'f') setFull((f) => !f)
    if (e.key === 'm') setPl((p) => ({ ...p, muted: !p.muted }))
  })
  const langsOk = useStore((s) => planAllows(s.plan, 'languages3'))
  useEffect(() => { const h = () => go({ name: 'watch', id: route.id, format: 'skill' }); window.addEventListener('snaplore:show-skill', h); return () => window.removeEventListener('snaplore:show-skill', h) }, [route.id])
  if (!it) return <div className="p-10">Not found</div>
  /* Doc S8: a visitor opening a public link the owner turned off */
  if (gate || (signedOut && !sharePreview && it.linkOff)) return <GateScreen gate={gate ?? 'off'} it={it} />
  /* Documents have their own page: typed in place by the owner, read by everyone else (Dec 15, from Version B) */
  if (it.kind === 'article') return <DocPage it={it} signedOut={signedOut} viewer={viewer} />

  const setFormat = (f: Format) => go({ name: 'watch', id: it.id, format: f })
  /* No toast when the guide is ready (Ihor Dec 10): the coral checks on the switch say it. The format you're looking at isn't new to you. */
  if (genWas.current && !it.guideGen && it.guideNew?.includes(view as 'article')) {
    const fresh = it.guideNew.filter((x) => x !== view)
    queueMicrotask(() => updateItem(it.id, { guideNew: fresh }))
  }
  genWas.current = !!it.guideGen
  const n = it.chapters.length
  const ci = n ? chapterAt(it, pl.t) : -1
  const next = (i: number) => {
    markDone(i)
    if (i < n - 1) seek(it.chapters[i + 1].start)
    else { setWait(null); setPl((p) => ({ ...p, t: it.duration, playing: false })) }
  }
  const replay = (i: number) => seek(it.chapters[i].start)
  const finished = n > 0 && done.length >= n
  const toVideo = (t: number) => { setFormat('video'); seek(t) }


  /* Version B plans: other languages come with Team */
  /* Languages (doc G2): a Guide offers its own languages (original + every translation that isn't still translating);
     the owner also gets Manage languages… at the bottom. A plain Video keeps translated captions and transcript. */
  const langList = vpG ? readerLangs(it) : LANGS
  const pickLang = (l: string) => { setLang(l); setAutoLang(false) }
  const langBtn = vp && (
    <div className="relative">
      <IconBtn icon={Languages} label={`Language: ${lang}`} outline width={36} active={langOpen} onClick={() => setLangOpen(!langOpen)} />
      <AnimatePresence>{langOpen && (vpG ? (recipient
        ? <ReaderLanguagesMenu it={it} lang={lang} onPick={pickLang} onClose={() => setLangOpen(false)} narr={narr}
            setNarr={(v) => { setNarr(v); toast({ text: v === 'original' ? 'Playing the original recording' : `Narration by ${narrationVoice(it, lang, 'ai')}`, icon: AudioLines }) }} />
        : <OwnerLanguagesMenu it={it} lang={lang} langList={langList} onPick={pickLang} onClose={() => setLangOpen(false)} onScripts={() => window.dispatchEvent(new Event('snaplore:scripts'))} />) : (
        <Menu className="right-0 top-11" width={230} onClose={() => setLangOpen(false)} items={[
          ...langList.map((l, k) => ({ label: l, checked: l === lang, sub: !vpG && k > 0 && !langsOk ? 'Team' : vpG && langOf(it, l)?.state === 'outdated' && !recipient ? 'Out of date' : undefined, onClick: () => (vpG || k === 0 || langsOk ? pickLang(l) : openUpgrade('languages', () => pickLang(l))) })),
        ]} />
      ))}</AnimatePresence>
    </div>
  )
  const translated = vpG && lang !== langList[0]
  const curLang = translated ? langOf(it, lang) : undefined
  return (
    <div className="absolute inset-0 flex bg-white">
      <div className="flex-1 min-w-0 flex flex-col">
      {/* Header (Ihor Dec 7): video pages keep the top bar but without the Ask field; recipients (H1) see the logo only */}
      {/* H2c (Ihor Dec 9): compact 52px top bar with small controls on the Video/Guide pages */}
      <div className="h-[52px] px-6 flex items-center gap-2 border-b border-divider shrink-0 relative">
        {/* Signed out (Figma U1 1305:23953): logo only on the left, no app nav, no path */}
        {signedOut && <span title="Snaplore"><Logo height={21} /></span>}
        {!vp && viewer && <button onClick={() => go({ name: 'library' })} title="Library"><Logo height={22} /></button>}
        {!recipient && hasVideo && !vp && <FormatSwitch value={view} onChange={setFormat} />}
        {/* Video page review (Figma H1/H2 1125:7099): one-line breadcrumb ending with the title; a Guide adds the icon format switch */}
        {vp && !signedOut && <HeaderCrumbs it={it} owner={!recipient} />}
        {vpG && (hasVideo || hasArticle) && <FormatIcons skill={skillOk} value={view} gen={recipient ? undefined : it.guideGen} fresh={recipient ? undefined : it.guideNew}
          only={linkView ? FMT_ICONS.filter((x) => (x.f === 'guide' ? hasVideo : x.f === 'article' ? hasArticle : hasSlides)).map((x) => x.f) : undefined}
          onChange={(f) => { setFormat(f); if (it.guideNew?.includes(f as 'article')) updateItem(it.id, { guideNew: it.guideNew.filter((x) => x !== f) }) }} />}
        {/* C01 (Ihor Dec 9): a video-only page offers to become a guide, muted, where the format switch would be */}
        {vp && !vpG && hasVideo && !recipient && (
          <div className="guide-cta absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30">
            <button onClick={() => gateGuide(() => {
              const gid = makeGuide(it.id)
              if (!gid) return
              go({ name: 'watch', id: gid }) // no toast (Ihor Dec 10)
            })}
              aria-describedby="guide-tip"
              className="press h-8 pl-2.5 pr-3 rounded-[8px] bg-rec-subtle text-rec hover:bg-[#f8d5cf] transition-colors inline-flex items-center gap-1.5 text-[13px] font-medium">
              <Ic icon={GuideIcon} size={16} />Make a guide
            </button>
            <GuideTip />
          </div>
        )}
        <span className="flex-1" />
        {/* Language (Ihor Dec 10): outlined icon button, right after ···, on Video and Guide pages for everyone.
            Same list as the player's settings menu; it sets the language of captions, transcript and the article. */}
        {signedOut && cmtBtn}
        {signedOut && langBtn}
        {signedOut ? (<>
          {/* U1 (Ihor Dec 10): Log in (ghost) + coral Sign up free */}
          <Btn kind="ghost" size="sm" onClick={signIn}>Log in</Btn>
          <Btn kind="primary" size="sm" onClick={() => set({ signup: 'header' })}>Sign up free</Btn>
        </>) : viewer ? (
          /* View-only teammate (Figma V01–V03, Ihor Dec 10): no Make a guide, trim or Share; ··· has Copy link + Download, plus a Copy link button */
          <>
            {cmtBtn}
            <div className="relative">
              <button onClick={() => setMore(!more)} className={cx('press h-8 w-9 rounded-[8px] flex items-center justify-center bg-canvas border border-line-strong hover:bg-subtle hover:border-line-hover', more && 'bg-muted')} aria-label="More"><Ic icon={MoreHorizontal} /></button>
              <AnimatePresence>{more && (
                <Menu className="right-0 top-11" width={200} onClose={() => setMore(false)} items={[
                  { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
                  { label: 'Download', icon: Download, onClick: () => toast({ text: 'Download started', icon: Download }) },
                  /* Version B: readers of a guide get Download PDF and Print */
                  ...(vpG ? [
                    { label: 'Download PDF', icon: FileDown, onClick: () => toast({ text: 'PDF downloaded', icon: Download }) },
                    { label: 'Print', icon: Printer, onClick: () => toast({ text: 'Opening print dialog', icon: Printer }) },
                  ] : []),
                ]} />
              )}</AnimatePresence>
            </div>
            {langBtn}
            {readerPreview
              ? <Btn size="sm" kind="primary" icon={Pencil} onClick={endPreview}>Back to editing</Btn>
              : <Btn size="sm" icon={Link2} onClick={() => toast({ text: 'Link copied', icon: Check })}>Copy link</Btn>}
          </>
        ) : (
          <>
            {cmtBtn}
            <div className="relative">
              {/* Ihor Dec 9: ··· and Trim use the regular secondary CTA border on the Video/Guide pages */}
              <button onClick={() => setMore(!more)} className={cx('press h-8 w-9 rounded-[8px] flex items-center justify-center', vp ? 'bg-canvas border border-line-strong hover:bg-subtle hover:border-line-hover' : 'hover:bg-muted', more && 'bg-muted')} aria-label="More"><Ic icon={MoreHorizontal} /></button>
              <AnimatePresence>{more && (
                <Menu className="right-0 top-11" width={230} onClose={() => setMore(false)} items={it.archived ? [
                  /* Archive (doc S7, Figma AR/Item menu Context=Archived): read-only until it's unarchived */
                  { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
                  { label: 'Download', icon: Download, onClick: () => toast({ text: 'Download started', icon: Download }) },
                  { divider: true, label: '' },
                  { label: 'Unarchive', icon: ArchiveRestore, onClick: () => unarchiveItem(it.id, toast) },
                  { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => { updateItem(it.id, { trashed: true }); go({ name: 'library' }); toast({ text: 'Moved to trash', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } }) } },
                ] : [
                  { label: 'Rename', icon: Pencil, onClick: () => setRenaming(true) },
                  { label: 'Edit chapters and trim', icon: Scissors, onClick: () => setEdit(true) },
                  /* Ihor Dec 10: Find chapters (none yet) or Find chapters again (replaces them, with Undo). Same verb as the panel. */
                  ...(vp ? [it.chapters.length ? {
                    label: 'Find chapters again', sub: 'Replaces the current chapters', glyph: <ChaptersIcon color="currentColor" size={16} />, disabled: it.chaptering || it.finding,
                    onClick: () => { showChapters(); refindChapters(it.id, (before) => toast({ text: 'Chapters found again', action: { label: 'Undo', onClick: () => updateItem(it.id, { chapters: before }) } })) },
                  } : {
                    label: 'Find chapters', glyph: <ChaptersIcon color="currentColor" size={16} />, disabled: it.chaptering,
                    onClick: () => { showChapters(); generateChapters(it.id) },
                  }] : []),
                  /* Version B: Write a note with AI → here a Document, saved next to the video and linked to it */
                  /* Version B: Create another guide, once the video already has one (same flow as Make a guide, no toast) */
                  ...(vp && !vpG && hasGuide ? [{ label: 'Make another guide', icon: GuideIcon, onClick: () => gateGuide(() => { const gid = makeGuide(it.id); if (gid) go({ name: 'watch', id: gid }) }) }] : []),
                  { label: 'Write a document with AI', icon: Sparkles, onClick: () => setWriteDoc(true) },
                  /* Version B guide menu: Regenerate screenshots (= the slide pictures) and View as reader */
                  ...(vpG ? [
                    { label: 'Regenerate screenshots', icon: ImageUp, disabled: !!it.guideGen || !it.chapters.length, onClick: () => { remakeSlides(it.id); setFormat('slides') } },
                    { label: 'View as reader', icon: Eye, onClick: () => set((s) => ({ readerPreview: true, sim: { ...s.sim, viewer: true } })) },
                    { label: 'Agent permissions…', icon: Bot, disabled: !it.chapters.length, onClick: () => setAgentsDlg(true) },
                    { label: it.skill ? 'Agent skill' : 'Make agent skill', icon: FileCode2, disabled: !it.chapters.length, onClick: () => setFormat('skill') },
                    { label: 'Languages…', icon: Languages, sub: it.langs?.length ? `${it.langs.length + 1} languages` : undefined, onClick: () => setLangsDlg(true) },
                    /* Mark as out of date (doc G4, O1) */
                    ...outdatedMenu(it, toast),
                  ] : []),
                  { divider: true, label: '' },
                  { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
                  { label: 'Download', icon: Download, onClick: () => toast({ text: 'Download started', icon: Download }) },
                  ...(vpG ? [
                    { label: 'Download PDF', icon: FileDown, onClick: () => toast({ text: 'PDF downloaded', icon: Download }) },
                    { label: 'Print', icon: Printer, onClick: () => toast({ text: 'Opening print dialog', icon: Printer }) },
                  ] : []),
                  { label: 'Duplicate', icon: CopyPlus, onClick: () => { const nid = duplicateItem(it.id); if (nid) toast({ text: `Duplicated “${it.title}”`, icon: CopyIcon, action: { label: 'Open', onClick: () => go({ name: 'watch', id: nid }) } }) } },
                  { label: 'Move to…', icon: FolderInput, onClick: () => set({ moveFor: [it.id] }) },
                  /* Version B retention: only while it is set to expire */
                  ...(daysLeft(it, retention) !== undefined ? [{ label: 'Keep for the long term', icon: Clock, sub: expiryText(daysLeft(it, retention)!), onClick: () => keepItem(it.id, toast) }] : []),
                  { divider: true, label: '' },
                  { label: 'Archive', icon: Archive, onClick: () => openArchive(it.id) },
                  { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => { updateItem(it.id, { trashed: true }); go({ name: 'library' }); toast({ text: 'Moved to trash', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } }) } },
                ]} />
              )}</AnimatePresence>
            </div>
            {langBtn}
            {/* Video/Guide page (Ihor Dec 9): Edit becomes a scissors-only button that opens trim */}
            {/* Video/Guide page: no Edit button in the header for now (Ihor Dec 9); editing lives on hover and in the chapter editor */}
            {!vp && !it.archived && <Btn icon={Pencil} size="sm" onClick={() => setEdit(true)}>Edit</Btn>}
            {/* Ihor Dec 9 (back): Trim = scissors-only outlined icon button right before Share */}
            {vp && !it.archived && <IconBtn icon={Scissors} label="Trim" outline width={36} onClick={() => setEdit(true)} />}
            <div className="relative">
              {vp ? <ShareSplit onShare={() => setShare(!share)} slug={it.slug} /> : <Btn kind="primary" size="sm" icon={Share} onClick={() => setShare(!share)}>Share</Btn>}
              <AnimatePresence>{share && <SharePopover item={it} guide={vpG} onClose={() => setShare(false)} className="right-0 top-10" />}</AnimatePresence>
            </div>
          </>
        )}
      </div>

      {playerView ? (
        <div className="flex-1 flex min-h-0 relative">
          <AnimatePresence>
            {trFull && <TranscriptFull it={it} pl={pl} setPl={setPl} seek={seek} onClose={() => setTrFull(false)} lang={lang}
              langs={langList} setLang={(l) => { pickLang(l); if (l !== langList[0] && !vpG) toast({ text: `Captions and transcript in ${l}`, icon: Languages }) }} />}
          </AnimatePresence>
          <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
            {/* L1 (Ihor Dec 8, ?vpanel): framed 12px player pinned to the top, 32px padding on all sides; the video scales with the window. */}
            <div className={cx(vp && !full && 'p-8')}>
              {/* Guide an AI agent recorded (doc G5, Figma S5): approval bar above the player, owner only */}
              {vpG && !recipient && !full && <AgentApprovalBar it={it} className="mb-4" />}
            <div className={cx(vp && !full && 'w-full')}>
            {/* Video (VA): no side panel, player centred at 1120 with title and comments on the same column */}
            <div className={cx(view === 'video' && !full && 'max-w-[1120px] mx-auto mt-8 rounded-[12px] overflow-hidden', vp && !full && 'rounded-[12px] overflow-hidden')}>
            <VideoPlayer it={it} pl={pl} setPl={setPl} seek={seek} full={full} setFull={setFull} wait={wait} onNext={next} onReplay={replay} auto={auto} setAuto={(v) => { setAuto(v); if (v && wait != null) next(wait) }}
              cc={cc} setCc={setCc} trOn={trOn} setTrOn={setTrOn} lang={lang} langs={langList} guide={vpG} setLang={(l) => { pickLang(l); if (l !== langList[0] && !vpG) toast({ text: `Captions and transcript in ${l}`, icon: Languages }) }} pins={pins} narr={narr} setNarr={(v) => { setNarr(v); toast({ text: v === 'original' ? 'Playing the original narration' : `Narration by ${it.langVoice}`, icon: AudioLines }) }} />
            </div>
            {trOn && !full && <div className={cx(view === 'video' && 'max-w-[1120px] mx-auto')}><ReadAlong it={it} t={pl.t} seek={(t) => seek(t, pl.playing)} onExpand={() => setTrFull(true)} /></div>}
            {vp && !full && <ReactStrip t={pl.t} signedOut={signedOut} readOnly={recipient && roleOf(it) === 'view'} />}
            <div className={cx(vp ? 'pt-3 pb-8' : 'pt-6', vp ? '' : view === 'video' ? 'max-w-[1120px] mx-auto' : 'px-6 max-w-[900px]')}>
              {!vp && <SpaceCrumbs it={it} />}
              {vp ? (<>
                {/* 02 VB-b final (Ihor Dec 15, Figma 1476:4212): video on top, strip, then title and the two-line byline; no description */}
                {/* Mark as out of date (doc G4, Figma O1 1569:4934): amber banner with the note above the title, Mark up to date for the owner */}
                {vpG && <OutdatedBanner it={it} owner={!recipient} className="mb-4" />}
                {/* Archive (doc S7, Figma AR12/AR14/AR15/AR22): read-only with a banner; a guide's skill is off while archived */}
                {it.archived && <ArchivedBanner it={it} owner={!recipient} className="mb-4" />}
                {!recipient && !it.archived ? (
                  <InlineEdit value={it.title} editing={renaming} setEditing={setRenaming} single onSave={(v) => updateItem(it.id, { title: v || it.title })}
                    className="text-[24px] tracking-[-0.3px] leading-tight font-bold" view={(v, pen) => <h1 title={v} className="line-clamp-2">{translated ? titleIn(v, lang) : v}{pen}</h1>} label="Edit title" />
                ) : <h1 title={it.title} className="text-[24px] tracking-[-0.3px] leading-tight font-bold line-clamp-2">{translated ? titleIn(it.title, lang) : it.title}</h1>}
                {/* Languages (doc G2): reading a translation says so, with a way back to the original */}
                {translated && (
                  <div className="mt-2 text-[13px] text-secondary flex items-center gap-1.5 flex-wrap">
                    <Ic icon={Languages} size={14} />
                    <span>{autoLang ? `Opened in ${lang}, your browser’s language` : `${lang}, translated from ${sourceOf(it)} by Snaplore`}{curLang && narrationVoice(it, lang, narr) ? ` · read by ${curLang.voice}` : ''}</span>
                    <span>·</span><button className="text-link hover:underline" onClick={() => pickLang(langList[0])}>Show original</button>
                    {!recipient && curLang?.state === 'outdated' && <><span>·</span><button className="text-warning font-medium hover:underline" onClick={() => setLangsDlg(true)}>Out of date, update</button></>}
                  </div>
                )}
                <Byline it={it} className="mt-4" meta={<>Updated {it.date} · <ViewsLink it={it} owner={!recipient} /></>} />
                {/* Version B retention: within two weeks of expiring, the owner gets one quiet banner with Keep */}
                {!recipient && isExpiring(it, retention) && (
                  <div className="mt-4 rounded-[12px] border border-line bg-subtle px-4 py-3 flex items-center gap-3">
                    <Ic icon={Clock} className="text-warning shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[14px] font-semibold">{expiryText(daysLeft(it, retention)!)}</div>
                      <div className="text-[13px] text-secondary">Keep it if you’ll still need it after that.</div>
                    </div>
                    <Btn size="sm" onClick={() => keepItem(it.id, toast)}>Keep</Btn>
                  </div>
                )}
                {/* Version B: what's linked to this video or guide, with Add document */}
                {!signedOut && <LinkedList it={it} owner={!recipient} onWrite={() => setWriteDoc(true)} />}
                {/* "Was this helpful?" (doc G9): readers only, never the author */}
                {vpG && recipient && <HelpfulCard it={it} place="page" />}
              </>) : renaming ? (
                <input autoFocus defaultValue={it.title} onBlur={(e) => { updateItem(it.id, { title: e.target.value || it.title }); setRenaming(false) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(false) }}
                  className="w-full h-10 px-2 -mx-2 rounded-[8px] border border-rec-bright text-[24px] font-semibold tracking-[-0.3px] outline-none" />
              ) : (
                <h1 title={vp ? it.title : undefined} className={cx('text-[24px] tracking-[-0.3px] leading-tight', vp ? 'font-bold line-clamp-2' : 'font-semibold')}>{it.title}</h1>
              )}
              {!vp && <>
              <Byline it={it} meta={`Updated ${it.date} · ${it.views} views`} />
              {it.intro && <p className="text-[14px] text-secondary leading-[22px] mt-4">{it.intro}</p>}
              </>}
            </div>
            {/* Section dividers run the full width of the video column. Transcript removed for now (Ihor, Dec 3). */}
            {vp ? null : (<>
            <div className={cx('h-px bg-divider mt-6', view === 'video' && 'max-w-[1120px] mx-auto')} />
            <div className={cx('pt-6 pb-16', view === 'video' ? 'max-w-[1120px] mx-auto' : 'px-6 max-w-[900px]')}>
              <Comments it={it} t={pl.t} seek={(t) => seek(t, false)} signedOut={signedOut} />
            </div>
            </>)}
            </div></div>
          </div>
          {vp ? (
            <aside className="w-[400px] border-l border-divider shrink-0 flex flex-col min-h-0">
              <VideoSidePanel guide={vpG} it={it} pl={pl} ci={ci} done={done} seek={seek} signedOut={signedOut} owner={!recipient} onAdd={recipient ? undefined : () => setEdit(true)} />
            </aside>
          ) : view === 'video' ? null : W03 ? (
            <aside className="w-[400px] border-l border-divider shrink-0 relative overflow-hidden flex flex-col">
              <div className="flex-1 min-h-0 overflow-y-auto thin-scroll" style={{ paddingBottom: sheetPad }}>
                <Panel it={it} pl={pl} ci={ci} done={done} seek={seek}
                  finished={finished} onRestart={() => { setDone([]); seek(0) }}
                  hasArticle={hasArticle} toArticle={() => setFormat('article')} onAdd={recipient ? undefined : () => setEdit(true)} owner={!recipient} />
              </div>
              <TranscriptSheet it={it} t={pl.t} seek={(t) => seek(t, false)} onCover={setSheetPad} />
            </aside>
          ) : (
          <aside className="w-[400px] border-l border-divider overflow-y-auto thin-scroll shrink-0">
            <Panel it={it} pl={pl} ci={ci} done={done} seek={seek}
              finished={finished} onRestart={() => { setDone([]); seek(0) }}
              hasArticle={hasArticle} toArticle={() => setFormat('article')} onAdd={recipient ? undefined : () => setEdit(true)} owner={!recipient} />
          </aside>
          )}
        </div>
      ) : view === 'skill' ? (
        <div className="flex-1 min-h-0 flex">
          <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
            <div className="max-w-[720px] mx-auto px-6 pt-6 pb-16">
              <SkillPanel it={it} toChapters={() => { setFormat('guide'); setTimeout(() => window.dispatchEvent(new Event('snaplore:show-chapters')), 50) }} />
            </div>
          </div>
          {cmtPanel}
        </div>
      ) : view === 'slides' ? (
        <div className="flex-1 min-h-0 flex">
          <div className="flex-1 min-w-0 flex flex-col">
            <SlidesView it={it} t={pl.t} onSlide={(t) => seek(t, false)} onClip={toVideo} owner={!recipient} />
          </div>
          {cmtPanel}
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex">
          <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
            <ArticleView it={it} hasVideo={hasVideo} onClip={toVideo} signedOut={signedOut} owner={!recipient} rate={vpG && recipient} voice={vpG ? narrationVoice(it, lang, narr) : undefined} />
          </div>
          {cmtPanel}
        </div>
      )}

      <AnimatePresence>
        {edit && (
          <ChapterManager initialChapter={trimAt} title={it.title} duration={it.duration} chapters={it.chapters} images={it.chapters.length ? it.chapters.map((c) => c.img) : [it.img, IMG.stripeReporting, IMG.stripeInvoicing, IMG.stripeCheckout]}
            onClose={() => { setEdit(false); setTrimAt(undefined) }}
            onRerecord={() => { setEdit(false); set({ activeTab: 'host', popup: true }); toast({ text: 'Re-record from the extension. Your other chapters stay.', icon: RotateCcw }) }}
            onSave={(r) => {
              updateItem(it.id, { duration: Math.round(r.duration), chapters: r.chapters.map((c, i) => { const old = it.chapters.find((x) => x.title === c.title); return { id: old?.id ?? `e${Date.now()}${i}`, title: c.title, start: c.start, img: c.img, desc: old?.desc, copy: old?.copy, copy2: old?.copy2, blocks: old?.blocks, unnamed: old ? old.unnamed : /^Chapter \d+$/.test(c.title) } }) })
              setEdit(false); setDone([]); setWait(null)
              if (trimAt !== undefined) setTrimAt(undefined) /* back to the page, the chapter editor is still open */
              else setPl((p) => ({ ...p, t: 0, playing: false }))
              toast({ text: 'Changes saved' })
            }} />
        )}
      </AnimatePresence>
      </div>
      {!recipient && <WriteDocDialog video={it} open={writeDoc} onClose={() => setWriteDoc(false)} />}
      {!recipient && vpG && <AgentPermissionsDialog it={it} open={agentsDlg} onClose={() => setAgentsDlg(false)} />}
      {signedOut && <SignUpDialog onDone={(how) => { if (sharePreview) { set({ signup: null }); toast({ text: 'Preview only: visitors sign up here' }); return } set((s) => ({ signup: null, sim: { ...s.sim, signedOut: false, viewer: true } })); toast({ text: how === 'login' ? 'Signed in' : 'Welcome to Snaplore', icon: Check }) }} />}
    </div>
  )
}

/* VP/Sign-up dialog (Figma 1305:23917, U1c 1308:19031): a signed-out visitor who wants to comment, or presses Sign up free */
function SignUpDialog({ onDone }: { onDone: (how: 'google' | 'email' | 'login') => void }) {
  const why = useStore((s) => s.signup)
  return (
    <Dialog open={!!why} onClose={() => set({ signup: null })} width={400} bare>
      <div className="px-7 pt-7 pb-6 flex flex-col gap-5">
        <button onClick={() => set({ signup: null })} aria-label="Close" className="press absolute right-4 top-4 size-8 rounded-[8px] border border-line flex items-center justify-center hover:bg-subtle"><Ic icon={X} /></button>
        <Logo height={23} />
        <div className="flex flex-col gap-1.5">
          <h2 className="text-[18px] leading-[23px] font-semibold">{why === 'comment' ? 'Sign up to comment' : 'Sign up to Snaplore'}</h2>
          <p className="text-[14px] leading-[20px] text-secondary">{why === 'comment'
            ? 'Your comment shows up for the author and everyone this video is shared with. Free, no card needed.'
            : 'Record your screen once. Snaplore splits it into chapters and turns it into a guide. Free, no card needed.'}</p>
        </div>
        <div className="flex flex-col gap-2">
          <Btn size="lg" className="w-full" onClick={() => onDone('google')}>Continue with Google</Btn>
          <Btn size="lg" kind="primary" className="w-full" onClick={() => onDone('email')}>Continue with email</Btn>
        </div>
        <p className="text-[13px] text-secondary">Already have an account? <button onClick={() => onDone('login')} className="text-rec hover:text-rec-hover font-medium">Log in</button></p>
      </div>
    </Dialog>
  )
}

export function Byline({ it, meta, className = 'mt-3' }: { it: Item; meta: React.ReactNode; className?: string }) {
  const author = people[it.owner]
  return (
    <div className={cx('flex items-center gap-2.5', className)}>
      <Avatar person={author} size={32} />
      <div><div className="text-[14px] font-semibold">{author.name}</div><div className="text-[12px] text-secondary">
{meta}
      </div></div>
    </div>
  )
}

/* Views in the byline: the owner opens Watching stats in the side panel (Ihor Dec 15, from Loom's Views tab); viewers just see the number */
function ViewsLink({ it, owner }: { it: Item; owner: boolean }) {
  return owner ? <button onClick={() => window.dispatchEvent(new Event('snaplore:stats'))} title="Watching stats" className="hover:text-ink hover:underline underline-offset-2">{it.views} views</button> : <>{it.views} views</>
}

/* Strip under the video (Version B, Ihor Dec 15): one-tap emoji reactions on the left, "Comment at m:ss" on the right.
   The comment button opens the Comments tab with the field ready at the playhead. */
const REACTIONS = ['👍', '❤️', '🎉', '😂', '👀', '🙏', '🔥']
function ReactStrip({ t, signedOut, readOnly }: { t: number; signedOut: boolean; readOnly?: boolean }) {
  const [mine, setMine] = useState<string[]>([])
  const toggle = (e: string) => { if (signedOut) { set({ signup: 'comment' }); return } setMine((m) => (m.includes(e) ? m.filter((x) => x !== e) : [...m, e])) }
  return (
    <div className="mt-3 flex items-center gap-3">
      <div className="h-10 p-[3px] rounded-full border border-line flex items-center gap-0.5">
        {REACTIONS.map((e) => (
          <button key={e} onClick={() => toggle(e)} title={`React ${e}`} aria-pressed={mine.includes(e)}
            className={cx('press h-[32px] min-w-[32px] px-1.5 rounded-full flex items-center justify-center gap-1 text-[16px] transition-colors', mine.includes(e) ? 'bg-rec-subtle' : 'hover:bg-muted')}>
            <span>{e}</span>{mine.includes(e) && <span className="text-[12px] font-medium text-rec">1</span>}
          </button>
        ))}
        <button title="More reactions" aria-label="More reactions" className="press size-8 rounded-full flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={SmilePlus} size={16} /></button>
      </div>
      <span className="flex-1" />
      {!readOnly && <Btn size="sm" icon={MessageSquare} onClick={() => (signedOut ? set({ signup: 'comment' }) : window.dispatchEvent(new Event('snaplore:comment')))}>Comment at {fmt(t)}</Btn>}
    </div>
  )
}

/* Breadcrumbs above the title: the space the video is in (and its folder). They follow a move.
   Owner only; the last crumb has no separator after it (Ihor Dec 1/Dec 8). */
function SpaceCrumbs({ it }: { it: Item }) {
  const sp = useStore((s) => (s.sim.viewer || s.sim.signedOut ? undefined : s.spaces.find((x) => x.id === spaceOf(it))))
  const folder = useStore((s) => (it.folder ? s.items.find((i) => i.kind === 'folder' && i.slug === it.folder) : undefined))
  const sf = folderById(it.sfolder)
  if (!sp) return null
  return (
    <nav aria-label="Breadcrumbs" className="flex items-center gap-1 text-[13px] text-secondary mb-1.5">
      <button onClick={() => go({ name: 'library', space: sp.id })} className="flex items-center gap-1.5 hover:text-ink">
        <Avatar person={spaceAvatar(sp)} size={16} />{sp.name}
      </button>
      {folder && <><span>/</span><button onClick={() => go({ name: 'library', folder: folder.slug })} className="hover:text-ink">{folder.title}</button></>}
      {sf && <><span>/</span><button onClick={() => go({ name: 'library', space: sp.id, sfolder: sf.id })} className="hover:text-ink">{sf.name}</button></>}
    </nav>
  )
}

const showChapters = () => window.dispatchEvent(new Event('snaplore:show-chapters'))
/* Side panel empty states (chapters, transcript, comments, stats) sit in the middle of the panel, a touch above centre */
const MID = 'my-auto pt-6 pb-16'

/* Placeholder for a format that isn't generated yet (article, slides): one primary Generate CTA (Ihor Dec 8).
   While it runs, the same spot shows progress. Chapters have their own empty state in the panel (prompts, Dec 21). */
function GeneratePlaceholder({ icon, title, busyTitle, text, cta, busyCta = 'Generating…', onGenerate, busy, busyText }: {
  icon: React.ReactNode; title: string; busyTitle?: string; busyCta?: string; text: string; cta: string; onGenerate?: () => void; busy?: boolean; busyText: string
}) {
  return (
    <div className="flex flex-col items-center text-center pt-28 px-6">
      <span className="size-9 rounded-[9px] bg-rec-subtle text-rec flex items-center justify-center">{icon}</span>
      <div className="text-[14px] leading-[20px] font-semibold mt-1.5">{busy && busyTitle ? busyTitle : title}</div>
      <div className="text-[13px] leading-[19px] text-secondary max-w-[280px] mt-1.5">{busy ? busyText : text}</div>
      {onGenerate && (
        <div className="mt-4 flex justify-center">
          <Btn kind="primary" loading={busy} disabled={busy} onClick={onGenerate}>{busy ? busyCta : cta}</Btn>
        </div>
      )}
    </div>
  )
}

/* ============ Player ============ */
function VideoPlayer({ it, pl, setPl, seek, full, setFull, wait, onNext, onReplay, auto, setAuto, cc, setCc, trOn, setTrOn, lang, setLang, pins, langs, guide, narr = 'ai', setNarr }: {
  it: Item; pl: Player; setPl: React.Dispatch<React.SetStateAction<Player>>; seek: (t: number, play?: boolean) => void
  full: boolean; setFull: (v: boolean) => void; wait: number | null; onNext: (i: number) => void; onReplay: (i: number) => void
  auto: boolean; setAuto: (v: boolean) => void
  cc: boolean; setCc: (v: boolean) => void; trOn: boolean; setTrOn: (v: boolean) => void; lang: string; setLang: (l: string) => void; langs?: string[]; guide?: boolean
  pins?: { t: number; label: string }[]; narr?: 'ai' | 'original'; setNarr?: (v: 'ai' | 'original') => void
}) {
  const n = it.chapters.length
  const ci = n ? chapterAt(it, pl.t) : -1
  const img = n ? it.chapters[ci].img : it.img
  const [hover, setHover] = useState<number | null>(null)
  const [menu, setMenu] = useState<null | 'main' | 'quality' | 'language' | 'narration'>(null)
  const [speedOpen, setSpeedOpen] = useState(false)
  const [quality, setQuality] = useState('Auto')
  const barRef = useRef<HTMLDivElement>(null)
  const pct = (t: number) => `${(t / it.duration) * 100}%`
  const tFromX = (x: number) => { const r = barRef.current!.getBoundingClientRect(); return Math.max(0, Math.min(it.duration, ((x - r.left) / r.width) * it.duration)) }
  const ended = pl.t >= it.duration - 0.01 && !pl.playing
  const reader = useIsReader()
  const line = useMemo(() => { const tr = transcriptFor(it); let l = tr[0]; for (const x of tr) if (x.t <= pl.t) l = x; return l }, [it, pl.t])
  const toggle = () => { if (ended) seek(0); else setPl((p) => ({ ...p, playing: !p.playing })) }
  /* Detect text (doc S10): pauses and lays the frame's text over it; playing or moving to another frame closes it */
  const [ocr, setOcr] = useState(false)
  useEffect(() => { if (pl.playing) setOcr(false) }, [pl.playing])
  useEffect(() => { setOcr(false) }, [img])
  const detect = () => { if (ocr) { setOcr(false); return } setPl((p) => ({ ...p, playing: false })); setMenu(null); setSpeedOpen(false); setOcr(true) }
  useKey((e) => { if (e.key === 't' && !e.metaKey && !e.ctrlKey && !e.altKey) detect() })
  useEffect(() => { const h = () => detect(); window.addEventListener('snaplore:detect', h); return () => window.removeEventListener('snaplore:detect', h) })

  return (
    <div className={cx('bg-black select-none flex flex-col relative', full && 'absolute inset-0 z-[55]')}>
      <div className={cx('relative w-full cursor-pointer overflow-hidden', full ? 'flex-1' : 'aspect-video max-h-[calc(100vh-290px)] min-h-[360px]')} onClick={() => wait == null && toggle()}>
        <AnimatePresence mode="popLayout">
          <motion.img key={img} src={img} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }} className="absolute inset-0 size-full object-cover object-top" />
        </AnimatePresence>
        {/* fake cursor so it reads like a screen recording */}
        <motion.div className={cx('absolute pointer-events-none', ocr && 'hidden')} animate={{ left: `${30 + 40 * Math.abs(Math.sin(pl.t / 4))}%`, top: `${25 + 45 * Math.abs(Math.cos(pl.t / 5))}%` }} transition={{ ease: 'linear', duration: 0.1 }}>
          <svg width="20" height="22" viewBox="0 0 20 22"><path d="M2 1.5v16l4.3-4 2.8 6.4 2.6-1.1-2.8-6.3H15L2 1.5Z" fill="#111" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" /></svg>
        </motion.div>
        {cc && !pins && !ocr && !(trOn && !full) && line && <div className="absolute left-1/2 -translate-x-1/2 bottom-5 max-w-[80%] px-3 py-1.5 rounded-[6px] bg-[#191818d9] text-white text-[15px] leading-[22px] text-center pointer-events-none">{line.text}</div>}
        <AnimatePresence>
          {wait != null ? (
            <ChapterEndCallout key="end" it={it} i={wait} onNext={() => onNext(wait)} onReplay={() => onReplay(wait)} />
          ) : ended && guide && reader ? (
            /* Completion screen (doc G9): a reader who reaches the end of a guide is asked if it helped */
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="absolute inset-0 bg-[#19181899] backdrop-blur-[2px] flex flex-col items-center justify-center gap-3">
              <HelpfulCard it={it} place="end" />
              <button onClick={(e) => { e.stopPropagation(); seek(0) }} className="press h-9 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[13px] font-medium flex items-center gap-2"><Ic icon={RotateCcw} size={16} />Replay from start</button>
            </motion.div>
          ) : ended ? (
            <motion.div key="replay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="absolute inset-0 bg-[#19181866] flex items-center justify-center">
              <span className="h-11 px-4 rounded-full bg-white text-ink text-[14px] font-medium flex items-center gap-2 shadow-popup"><Ic icon={RotateCcw} />Replay from start</span>
            </motion.div>
          ) : !pl.playing && !ocr && (
            <motion.div key="play" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.08, transition: { duration: 0.14 } }} transition={{ duration: 0.16 }} className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="size-16 rounded-full bg-[#191818cc] flex items-center justify-center"><PlayIcon size={26} /></span>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>{ocr && <TextLayer key={img} img={img} onClose={() => setOcr(false)} />}</AnimatePresence>
      </div>
      {/* Chapter-segmented progress */}
      <div className="bg-inverse px-4 pt-2">
        <div ref={barRef} className="relative h-3 flex items-center cursor-pointer"
          onMouseMove={(e) => setHover(tFromX(e.clientX))} onMouseLeave={() => setHover(null)} onClick={(e) => seek(tFromX(e.clientX), pl.playing)}>
          {(n ? it.chapters : [{ start: 0 } as Chapter]).map((c, i, arr) => {
            const end = i < arr.length - 1 ? arr[i + 1].start : it.duration
            const filled = Math.max(0, Math.min(1, (pl.t - c.start) / (end - c.start)))
            const hov = hover != null && hover >= c.start && hover < end
            return (
              <div key={i} className="absolute h-full flex items-center" style={{ left: `calc(${pct(c.start)} + ${i ? 2 : 0}px)`, width: `calc(${pct(end - c.start)} - ${i ? 2 : 0}px)` }}>
                <div className={cx('w-full rounded-full bg-white/25 overflow-hidden transition-all', hov ? 'h-[6px]' : 'h-[3px]')}>
                  <div className="h-full bg-rec-bright" style={{ width: `${filled * 100}%` }} />
                </div>
              </div>
            )
          })}
          {pins && hover == null && <AnswerPins pins={pins} duration={it.duration} onSeek={(t) => seek(t, false)} />}
          {hover != null && (() => {
            const hi = n ? chapterAt(it, hover) : -1
            return (
              <div className="absolute bottom-5 -translate-x-1/2 pointer-events-none z-10" style={{ left: `clamp(90px, ${pct(hover)}, calc(100% - 90px))` }}>
                <div className="w-[176px] bg-inverse rounded-[10px] p-1.5 shadow-tip text-white">
                  <img src={n ? it.chapters[hi].img : it.img} className="w-full h-[92px] rounded-[6px] object-cover object-top" />
                  <div className="px-1 pt-1.5 pb-0.5">
                    {n > 0 && <div className="text-[13px] font-medium truncate">{hi + 1}. {it.chapters[hi].title}</div>}
                    <div className="font-mono text-[11px] text-white/70 mt-0.5">{fmt(hover)}</div>
                  </div>
                </div>
              </div>
            )
          })()}
        </div>
      </div>
      {/* Controls */}
      <div className="h-12 px-4 flex items-center gap-4 text-white bg-inverse">
        <PTip label={pl.playing ? 'Pause' : 'Play'} k="K" align="start"><button onClick={toggle} aria-label={pl.playing ? 'Pause' : 'Play'} className={CTL}>{pl.playing ? <PauseIcon size={15} /> : <PlayIcon size={15} />}</button></PTip>
        <PTip label="Back 5 seconds" k="←" align="start"><button onClick={() => seek(Math.max(0, pl.t - 5), pl.playing)} aria-label="Back 5 seconds" className={CTL}><Ic icon={RotateCcw} size={16} /></button></PTip>
        <PTip label="Forward 5 seconds" k="→"><button onClick={() => seek(Math.min(it.duration, pl.t + 5), pl.playing)} aria-label="Forward 5 seconds" className={CTL}><Ic icon={RotateCw} size={16} /></button></PTip>
        <VolumeControl pl={pl} setPl={setPl} />
        <span className="font-mono text-[12px] tnum whitespace-nowrap">{fmt(pl.t)} <span className="text-white/60">/ {fmt(it.duration)}</span></span>
        {n > 0 && (
          /* Chapter name: shows where this chapter is in the chapter list (Ihor Dec 3); it no longer skips ahead. */
          <PTip label="Show in chapters" className="min-w-0 -my-2 -ml-2" lift={24}>
            <button className="h-8 px-2 rounded-[8px] text-[14px] font-medium flex items-center min-w-0 max-w-full transition-colors hover:bg-inv-control active:bg-inv-control-pressed"
              onClick={() => window.dispatchEvent(new CustomEvent('snaplore:reveal-chapter'))} aria-label="Show in chapters">
              <span className="truncate">{ci + 1}{it.chapters[ci].title.trim() && ` · ${it.chapters[ci].title}`}</span>
            </button>
          </PTip>
        )}
        <span className="flex-1" />
        {n > 0 && <PTip label={auto ? 'Auto-continue is on' : 'Auto-continue is off'} className="-my-2"><AutoSwitch on={auto} onChange={setAuto} /></PTip>}
        <PTip label="Playback speed" hide={speedOpen} className="relative flex">
          <button onClick={() => { setSpeedOpen(!speedOpen); setMenu(null) }} data-ctl="speed" aria-label="Playback speed" aria-expanded={speedOpen} className={cx(CTL, 'w-auto pl-2 pr-1.5 gap-0.5 text-[13px] font-medium tnum', speedOpen && 'bg-inv-control-pressed')}>{pl.speed}×<Ic icon={ChevronDown} size={14} /></button>
          <AnimatePresence>{speedOpen && <SpeedMenu speed={pl.speed} setSpeed={(v) => setPl((p) => ({ ...p, speed: v }))} onClose={() => setSpeedOpen(false)} />}</AnimatePresence>
        </PTip>
        <PTip label={ocr ? 'Hide detected text' : 'Detect text'} k="T"><button onClick={detect} data-ctl="detect-text" aria-label="Detect text" aria-pressed={ocr} className={cx(CTL, ocr && 'bg-inv-control-pressed')}><Ic icon={DetectTextIcon} size={16} /></button></PTip>
        <PTip label="Settings" hide={!!menu}><button onClick={() => { setMenu(menu ? null : 'main'); setSpeedOpen(false) }} data-ctl="settings" aria-label="Settings" aria-expanded={!!menu} className={cx(CTL, menu && 'bg-inv-control-pressed')}><CogIcon size={16} /></button></PTip>
        <PTip label={full ? 'Exit full screen' : 'Full screen'} k="F" align="end"><button onClick={() => setFull(!full)} aria-label={full ? 'Exit full screen' : 'Full screen'} className={CTL}><Ic icon={full ? Minimize : Maximize} size={16} /></button></PTip>
      </div>
      <AnimatePresence>
        {menu && <SettingsMenu page={menu} setPage={setMenu} cc={cc} setCc={setCc} trOn={trOn} setTrOn={setTrOn} lang={lang} setLang={setLang} langs={langs} guide={guide} quality={quality} setQuality={setQuality} it={guide && setNarr && hasNarrationChoice(it, lang) ? it : undefined} narr={narr} setNarr={setNarr} />}
      </AnimatePresence>
    </div>
  )
}

/* Hover label for every player control (Figma Tooltip 144:336 inside Player control Hover, Ihor Dec 3): name, plus the key when
   there is a shortcut. Sits 24px above the button so it clears the timeline; edge controls align to their outer edge. */
function PTip({ label, k, align = 'center', hide, className, lift = 32, children }: { label: string; k?: string; align?: 'center' | 'start' | 'end'; hide?: boolean; className?: string; lift?: number; children: React.ReactNode }) {
  return (
    <span data-notip className={cx('group/tip relative flex', className)}>
      {children}
      {!hide && (
        <span role="tooltip" className={cx('pointer-events-none absolute z-30 opacity-0 translate-y-0.5 transition-[opacity,transform] duration-100 group-hover/tip:opacity-100 group-hover/tip:translate-y-0 group-hover/tip:delay-300 group-has-[:active]/tip:opacity-0',
          align === 'center' ? 'left-1/2 -translate-x-1/2' : align === 'start' ? '-left-2' : '-right-2')} style={{ bottom: `calc(100% + ${lift}px)` }}>
          <span className="bg-inverse text-white rounded-[8px] px-2.5 py-[7px] text-[13px] font-medium leading-none flex items-center gap-2 whitespace-nowrap shadow-tip">{label}{k && <Kbd dark>{k}</Kbd>}</span>
        </span>
      )}
    </span>
  )
}
const CCIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75 * 24 / size} strokeLinecap="round" strokeLinejoin="round"><path d="M10.2 9.6a2.9 2.9 0 1 0 0 4.8" /><path d="M17.2 9.6a2.9 2.9 0 1 0 0 4.8" /><rect x="2" y="5" width="20" height="14" rx="2.5" /></svg>
)

/* ============ Player bar controls (Figma DS "Player control" 972:2556, "Player volume" 972:2591, "Player speed menu" 972:2592) ============ */
const CTL = '-m-2 size-8 shrink-0 rounded-[8px] flex items-center justify-center transition-colors hover:bg-inv-control active:bg-inv-control-pressed'
function VolumeControl({ pl, setPl }: { pl: Player; setPl: React.Dispatch<React.SetStateAction<Player>> }) {
  const vol = pl.muted ? 0 : (pl.vol ?? 0.7)
  const track = useRef<HTMLDivElement>(null)
  const setFromX = (x: number) => { const r = track.current!.getBoundingClientRect(); const v = Math.max(0, Math.min(1, (x - r.left) / r.width)); setPl((p) => ({ ...p, vol: v, muted: v === 0 })) }
  const drag = (e: React.PointerEvent) => {
    e.stopPropagation(); setFromX(e.clientX)
    const move = (ev: PointerEvent) => setFromX(ev.clientX)
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }
  return (
    <div className="group/vol -my-2 flex items-center">
      <PTip label={pl.muted ? 'Unmute' : 'Mute'} k="M"><button onClick={() => setPl((p) => p.muted ? { ...p, muted: false, vol: (p.vol ?? 0.7) || 0.7 } : { ...p, muted: true })} aria-label={pl.muted ? 'Unmute' : 'Mute'} className={CTL}><Ic icon={vol === 0 ? VolumeX : Volume2} size={17} /></button></PTip>
      <div className="w-0 opacity-0 group-hover/vol:w-[72px] group-hover/vol:opacity-100 group-focus-within/vol:w-[72px] group-focus-within/vol:opacity-100 transition-[width,opacity] duration-200 ease-out overflow-hidden">
        <div ref={track} onPointerDown={drag} role="slider" aria-label="Volume" aria-valuenow={Math.round(vol * 100)} aria-valuemin={0} aria-valuemax={100} tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); const v = Math.max(0, Math.min(1, vol + (e.key === 'ArrowRight' ? 0.1 : -0.1))); setPl((p) => ({ ...p, vol: v, muted: v === 0 })) } }}
          className="relative ml-3 w-16 h-8 cursor-pointer outline-none">
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-inv-control-pressed" />
          <div className="absolute left-0 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-white" style={{ width: `${vol * 100}%` }} />
          <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${vol * 100}%` }} />
        </div>
      </div>
    </div>
  )
}
const SPEEDS = [2, 1.75, 1.5, 1.25, 1, 0.75, 0.5]
function SpeedMenu({ speed, setSpeed, onClose }: { speed: number; setSpeed: (v: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest('[data-ctl="speed"]')) onClose() }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key, true)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key, true) }
  }, [onClose])
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
      style={{ transformOrigin: 'bottom center', x: '-50%' }} className="absolute left-1/2 bottom-[calc(100%+16px)] z-20 w-[148px] bg-inverse text-white rounded-[12px] p-1.5 shadow-menu flex flex-col gap-0.5" onClick={(e) => e.stopPropagation()}>
      {SPEEDS.map((v) => (
        <button key={v} onClick={() => { setSpeed(v); onClose() }} className="w-full h-9 px-3 rounded-[8px] flex items-center gap-3 text-left text-[14px] tnum hover:bg-inv-control transition-colors">
          <span className="w-4 flex justify-center">{v === speed && <Ic icon={Check} size={16} />}</span><span>{v}×{v === 1 && <span className="text-white/50"> Normal</span>}</span>
        </button>
      ))}
    </motion.div>
  )
}

/* ============ Player settings menu (Figma DS "Player settings menu" 969:2624; Video player "Settings open") ============ */
const LANGS = ['English (original)', 'Ukrainian', 'German', 'Spanish', 'French', 'Polish']
const QUALITIES: [string, string][] = [['2160p', '4K'], ['1440p', ''], ['1080p', 'HD'], ['720p', ''], ['480p', ''], ['360p', ''], ['Auto', '(1080p)']]
function SettingsMenu({ page, setPage, cc, setCc, trOn, setTrOn, lang, setLang, quality, setQuality, langs = LANGS, guide, it, narr = 'ai', setNarr }: {
  page: 'main' | 'quality' | 'language' | 'narration'; setPage: (p: null | 'main' | 'quality' | 'language' | 'narration') => void
  it?: Item; narr?: 'ai' | 'original'; setNarr?: (v: 'ai' | 'original') => void
  cc: boolean; setCc: (v: boolean) => void; trOn: boolean; setTrOn: (v: boolean) => void; lang: string; setLang: (l: string) => void; langs?: string[]; guide?: boolean
  quality: string; setQuality: (q: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest('[data-ctl="settings"]')) setPage(null) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setPage(null) } }
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key, true)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key, true) }
  }, [setPage])
  const row = 'w-full h-10 px-3 rounded-[8px] flex items-center gap-3 text-left text-[14px] hover:bg-inv-control transition-colors'
  const sw = (on: boolean) => (
    <span className={cx('w-9 h-5 rounded-full p-0.5 transition-colors flex', on ? 'bg-rec-bright justify-end' : 'bg-inv-control-pressed justify-start')}><motion.span layout transition={{ duration: 0.18 }} className="size-4 rounded-full bg-white shadow-knob" /></span>
  )
  const sub = (title: string, items: string[], sel: string, pick: (v: string) => void, note?: string, extra?: (v: string) => string) => (<>
    <button onClick={() => setPage('main')} className="w-full h-10 px-2 flex items-center gap-2 text-[14px] font-semibold rounded-[8px] hover:bg-inv-control"><Ic icon={ChevronLeft} size={16} />{title}</button>
    <div className="h-px bg-inv-control my-0.5" />
    {items.map((v) => (
      <button key={v} onClick={() => { pick(v); setPage('main') }} className={row}>
        <span className="w-4 flex justify-center">{v === sel && <Ic icon={Check} size={16} />}</span><span className="flex-1">{v}{extra?.(v) && <span className="text-white/50"> {extra(v)}</span>}</span>
      </button>
    ))}
    {note && <div className="pl-10 pr-3 py-1.5 text-[12px] leading-[17px] font-medium text-white/50">{note}</div>}
  </>)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
      style={{ transformOrigin: 'bottom right' }} className="absolute right-3 bottom-[56px] z-20 w-[300px] bg-inverse text-white rounded-[12px] p-1.5 shadow-menu flex flex-col gap-0.5" onClick={(e) => e.stopPropagation()}>
      {page === 'main' ? (<>
        <button onClick={() => setTrOn(!trOn)} className={row} role="switch" aria-checked={trOn}>
          <Ic icon={FileText} size={15} /><span className="flex-1">Transcript</span>{sw(trOn)}
        </button>
        <button onClick={() => setCc(!cc)} className={row} role="switch" aria-checked={cc}><CCIcon size={16} /><span className="flex-1">Captions</span>{sw(cc)}</button>
        <button onClick={() => setPage('language')} className={row}><Ic icon={Languages} size={15} /><span className="flex-1">Language</span><span className="text-white/50 truncate max-w-[130px]">{lang}</span><Ic icon={ChevronRight} size={16} className="text-white/50" /></button>
        {/* AI voice-over (doc G3, Figma V4): who reads the guide, the AI voice or the original recording */}
        {it && <button onClick={() => setPage('narration')} className={row}><Ic icon={AudioLines} size={15} /><span className="flex-1">Narration</span><span className="text-white/50 truncate max-w-[140px]">{(() => { const v = narrationVoice(it, lang, narr); return v === ORIGINAL_VOICE ? 'Original' : `AI voice · ${v.split(' · ')[0]}` })()}</span><Ic icon={ChevronRight} size={16} className="text-white/50" /></button>}
        <button onClick={() => setPage('quality')} className={row}><Ic icon={Monitor} size={15} /><span className="flex-1">Quality</span><span className="text-white/50">{quality === 'Auto' ? 'Auto (1080p)' : quality}</span><Ic icon={ChevronRight} size={16} className="text-white/50" /></button>
      </>) : page === 'narration' && it && setNarr ? <NarrationPage it={it} lang={lang} narr={narr} setNarr={setNarr} onBack={() => setPage('main')} row={row} />
        : page === 'quality' ? sub('Quality', QUALITIES.map((q) => q[0]), quality, setQuality, undefined, (v) => QUALITIES.find((q) => q[0] === v)![1])
        : sub('Language', langs, lang, setLang, guide ? 'The chapters, article, slides and captions are translated by Snaplore and read by an AI voice.' : 'Captions and the transcript are translated by Snaplore. The voice stays original.')}
    </motion.div>
  )
}

/* ============ Transcript read-along under the player (Figma "Transcript strip" 969:2903, Z02) ============ */
function ReadAlong({ it, t, seek, onExpand }: { it: Item; t: number; seek: (t: number) => void; onExpand: () => void }) {
  const lines = transcriptFor(it)
  const n = it.chapters.length
  let cur = 0; lines.forEach((l, i) => { if (l.t <= t) cur = i })
  const box = useRef<HTMLDivElement>(null)
  const curRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const b = box.current, c = curRef.current; if (!b || !c) return
    b.scrollTo({ top: Math.max(0, c.offsetTop - 34), behavior: 'smooth' })
  }, [cur])
  if (!lines.length) return <div className="h-[168px] bg-subtle flex items-center justify-center"><NoTranscript it={it} className="py-0" /></div>
  return (
    <div className="h-[168px] bg-subtle flex gap-2 pl-4 pr-2 pt-4">
      <div ref={box} className="flex-1 min-w-0 overflow-y-auto no-scrollbar relative pb-6 [mask-image:linear-gradient(to_bottom,black_80%,transparent)]">
        {(n ? it.chapters.map((c, i) => ({ title: `${i + 1}. ${c.title}`, ls: lines.filter((l) => l.t >= c.start && l.t < chEnd(it, i)) })) : [{ title: '', ls: lines }]).map((g) => (
          <div key={g.title} className="mb-2">
            {g.title && <div className="text-[12px] font-medium text-secondary px-2 mb-1">{g.title}</div>}
            {g.ls.map((l) => { const on = lines.indexOf(l) === cur; return (
              <button key={l.t} ref={on ? curRef : undefined} onClick={() => seek(l.t)} className={cx('w-full flex gap-4 px-2 py-1 rounded-[6px] text-left transition-colors', on ? 'bg-rec-subtle' : 'hover:bg-muted')}>
                <span className={cx('font-mono text-[12px] w-10 shrink-0 pt-[2px] tnum', on ? 'text-rec' : 'text-secondary')}>{fmt(l.t)}</span>
                <span className="text-[14px] leading-[21px]">{l.text}</span>
              </button>) })}
          </div>
        ))}
      </div>
      <button onClick={onExpand} title="Full-screen transcript" className="size-8 shrink-0 rounded-[8px] hover:bg-muted flex items-center justify-center text-secondary"><Ic icon={Maximize} size={16} /></button>
    </div>
  )
}

/* ============ Full-screen transcript (Figma FT07a, Ihor Dec 4) ============
   The app top bar stays. The transcript takes over the page body: a slim Transcript bar (language, close),
   chapters drawn at their real length on the left, each line placed at the moment it was said,
   a coral playhead sliding down through both, and a mini player on the right. */
const TL_SC = 4.6 // px per second
const TL_GAP = 32 // min distance between two lines
function TranscriptFull({ it, pl, setPl, seek, onClose, lang, setLang, langs = LANGS }: { it: Item; pl: Player; setPl: React.Dispatch<React.SetStateAction<Player>>; seek: (t: number, play?: boolean) => void; onClose: () => void; lang: string; setLang: (l: string) => void; langs?: string[] }) {
  const lines = transcriptFor(it)
  const n = it.chapters.length
  const ci = n ? chapterAt(it, pl.t) : -1
  let cur = 0; lines.forEach((l, i) => { if (l.t <= pl.t) cur = i })
  const [langOpen, setLangOpen] = useState(false)
  /* time -> y: every line sits at t * scale, pushed down when it would overlap the one above; time between lines interpolates */
  const anchors = useMemo(() => {
    const a: [number, number][] = [[0, 0]]
    let prev = -TL_GAP
    lines.forEach((l) => { const y = Math.max(Math.round(l.t * TL_SC), prev + TL_GAP); prev = y; if (l.t > a[a.length - 1][0]) a.push([l.t, y]); else a[a.length - 1][1] = y })
    a.push([it.duration, Math.max(Math.round(it.duration * TL_SC), prev + TL_GAP + 8)])
    return a
  }, [lines, it.duration])
  const yAt = (t: number) => { for (let i = 1; i < anchors.length; i++) { const [t0, y0] = anchors[i - 1], [t1, y1] = anchors[i]; if (t <= t1) return t1 === t0 ? y1 : y0 + ((t - t0) / (t1 - t0)) * (y1 - y0) } return anchors[anchors.length - 1][1] }
  const tAt = (y: number) => { for (let i = 1; i < anchors.length; i++) { const [t0, y0] = anchors[i - 1], [t1, y1] = anchors[i]; if (y <= y1) return y1 === y0 ? t1 : t0 + ((y - y0) / (y1 - y0)) * (t1 - t0) } return it.duration }
  const lineY = lines.map((l) => yAt(l.t))
  const H = anchors[anchors.length - 1][1]
  const py = yAt(pl.t)
  const box = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  /* keep the playhead in view while playing (not while the user drags it) */
  useEffect(() => {
    const b = box.current; if (!b || dragging.current) return
    const top = py + 28, view = b.clientHeight
    if (top < b.scrollTop + 40 || top > b.scrollTop + view - 80) b.scrollTo({ top: Math.max(0, top - view * 0.35), behavior: 'smooth' })
  }, [cur, ci])
  const drag = (e: React.PointerEvent) => {
    e.preventDefault(); dragging.current = true
    const move = (ev: PointerEvent) => { const r = area.current?.getBoundingClientRect(); if (!r) return; seek(Math.max(0, Math.min(it.duration - 0.1, tAt(ev.clientY - r.top))), pl.playing) }
    const up = () => { dragging.current = false; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); move(e.nativeEvent)
  }
  const segs = n ? it.chapters.map((c, i) => ({ s: c.start, e: chEnd(it, i) })) : [{ s: 0, e: it.duration }]
  const iconBtn = 'h-8 w-9 rounded-[8px] hover:bg-muted flex items-center justify-center text-secondary hover:text-ink transition-colors'
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.18 }} className="absolute inset-0 z-[56] bg-canvas flex flex-col">
      <div className="h-[52px] shrink-0 border-b border-divider pl-8 pr-6 flex items-center gap-2">
        <span className="text-[14px] font-semibold">Transcript</span><span data-tip={it.title} className="text-[14px] text-secondary truncate flex-1">{it.title}</span>
        <div className="relative">
          <button onClick={() => setLangOpen(!langOpen)} className={cx(iconBtn, langOpen && 'bg-muted text-ink')} title={`Language · ${lang}`}><Ic icon={Languages} /></button>
          <AnimatePresence>{langOpen && (
            <Menu className="right-0 top-10" width={220} onClose={() => setLangOpen(false)} items={langs.map((l) => ({ label: l, icon: l === lang ? Check : undefined, onClick: () => setLang(l) }))} />
          )}</AnimatePresence>
        </div>
        <button onClick={onClose} className={iconBtn} title="Close transcript (Esc)"><Ic icon={X} /></button>
      </div>
      <div className="flex-1 min-h-0 flex">
        <div ref={box} className="flex-1 min-w-0 overflow-y-auto thin-scroll">
          <div ref={area} className="relative ml-8 mt-7 mb-16" style={{ height: H + 40, width: n ? 220 + 24 + 620 + 64 : 620 + 64 }}>
            {/* playhead: behind the lines, from the rail to the end of the text, time chip you can drag */}
            <div className="absolute -left-3 h-px bg-rec pointer-events-none transition-[top] duration-200 ease-linear" style={{ top: py + 4, width: (n ? 220 + 24 : 0) + 620 + 20 }} />
            <button onPointerDown={drag} className="absolute z-[2] h-5 px-1.5 rounded-[4px] bg-rec text-white font-mono text-[12px] font-medium tnum flex items-center cursor-ns-resize transition-[top] duration-200 ease-linear touch-none"
              style={{ top: py + 4 - 10, left: (n ? 220 + 24 : 0) + 620 + 8 }} title="Drag to seek">{fmt(pl.t)}</button>
            {n > 0 && it.chapters.map((c, i) => {
              const top = yAt(c.start), bottom = yAt(chEnd(it, i)), state = i < ci ? 'done' : i === ci ? 'current' : 'next'
              const played = state === 'current' ? Math.max(0, py + 4 - top) : 0
              return (
                <button key={c.id} onClick={() => seek(c.start, pl.playing)} className="group absolute left-0 w-[220px] flex gap-3 text-left" style={{ top, height: bottom - top - 6 }}>
                  <span className={cx('relative w-1 h-full rounded-full overflow-hidden shrink-0', state === 'done' ? 'bg-rec' : 'bg-muted')}>
                    {state === 'current' && <span className="absolute inset-x-0 top-0 bg-rec transition-[height] duration-200 ease-linear" style={{ height: played }} />}
                  </span>
                  <span className="min-w-0 flex flex-col gap-0.5">
                    <span className={cx('text-[13px] leading-[18px] group-hover:text-ink', state === 'current' ? 'font-semibold' : 'font-medium', state === 'next' ? 'text-secondary' : 'text-ink')}>{i + 1}. {c.title}</span>
                    <span className={cx('font-mono text-[11px] tnum', state === 'current' ? 'text-rec' : 'text-secondary')}>{fmt(c.start)} – {fmt(chEnd(it, i))}</span>
                  </span>
                </button>
              )
            })}
            {lines.map((l, i) => { const on = i === cur; return (
              <button key={l.t} onClick={() => seek(l.t, pl.playing)} className={cx('absolute w-[620px] flex gap-3 px-2 py-1 rounded-[8px] text-left transition-colors', on ? 'bg-rec-subtle' : 'hover:bg-subtle')}
                style={{ top: lineY[i] - 3, left: n ? 220 + 24 : 0 }}>
                <span className={cx('font-mono text-[12px] w-9 shrink-0 pt-[2px] tnum', on ? 'text-rec' : 'text-secondary')}>{fmt(l.t)}</span>
                <span className="text-[14px] leading-[20px]">{l.text}</span>
              </button>) })}
          </div>
        </div>
        <aside className="w-[424px] shrink-0 pt-7 pr-8 pl-8">
          <div className="rounded-[12px] overflow-hidden bg-inverse">
            <div className="relative aspect-video cursor-pointer" onClick={() => setPl((p) => ({ ...p, playing: !p.playing }))}>
              <img src={n ? it.chapters[ci].img : it.img} className="absolute inset-0 size-full object-cover object-top" />
            </div>
            <div className="px-3 pt-2.5 flex gap-0.5">
              {segs.map((s, i) => { const w = (s.e - s.s) / it.duration; const p = Math.max(0, Math.min(1, (pl.t - s.s) / (s.e - s.s))); return (
                <button key={i} onClick={() => seek(s.s, pl.playing)} className="h-1 rounded-full bg-inv-control-hover overflow-hidden" style={{ flexGrow: w, flexBasis: 0 }}>
                  <span className="block h-full bg-rec-bright" style={{ width: `${p * 100}%` }} />
                </button>) })}
            </div>
            <div className="h-11 px-1.5 flex items-center gap-1 text-white">
              <button onClick={() => setPl((p) => ({ ...p, playing: !p.playing }))} className="size-8 rounded-[8px] hover:bg-inv-control-hover flex items-center justify-center" title={pl.playing ? 'Pause' : 'Play'}>{pl.playing ? <PauseIcon /> : <PlayIcon />}</button>
              <span className="font-mono text-[12px] tnum shrink-0">{fmt(pl.t)} / {fmt(it.duration)}</span>
              <span className="text-[12px] font-medium text-white/60 truncate flex-1 ml-1">{n ? `${ci + 1} · ${it.chapters[ci].title}` : ''}</span>
              <button onClick={onClose} className="size-8 rounded-[8px] hover:bg-inv-control-hover flex items-center justify-center" title="Back to the video"><Ic icon={Maximize} size={16} /></button>
            </div>
          </div>
          <p className="text-[12px] text-secondary mt-3">Scroll the page to scrub. Drag the playhead to seek.</p>
        </aside>
      </div>
    </motion.div>
  )
}

/* ============ Side panel: In this video ============ */
function Panel({ it, pl, ci, done, seek, finished, onRestart, hasArticle, toArticle, onAdd, owner, bare, details, guide }: {
  it: Item; pl: Player; ci: number; done: number[]; seek: (t: number) => void
  finished: boolean; onRestart: () => void
  hasArticle: boolean; toArticle: () => void; onAdd?: () => void; owner: boolean
  /* bare (Video page review, ?vpanel): no panel header and no chapter details, just the chapter rows */
  bare?: boolean; details?: boolean
  /* a Guide: the editor gets the AI agents field and rows show a non-Auto agent permission (doc G6) */
  guide?: boolean
}) {
  const n = it.chapters.length
  /* U2 (Ihor Dec 3, under review): coral only on the playing tile outline; details sit in a 1px grey card. */
  const u2 = useStore((s) => s.playStyle) === 'u2'
  /* No chapter search in the panel: the only search is Ask in the top bar (Ihor, Dec 3). */
  const q = ''
  const toast = useToast()
  const list = it.chapters.map((c, i) => ({ c, i })).filter(({ c }) => c.title.toLowerCase().includes(q.toLowerCase()))
  /* R1 editor (Ihor Dec 9): the pencil opens one chapter for editing right where its row is */
  const [editing, setEditing] = useState<string | null>(null)
  /* Add chapter (Ihor Dec 10, C02/C17): a new chapter at the playhead, opened right away in the editor */
  const addHere = () => { const id = addChapterAt(it.id, pl.t); if (id) setEditing(id) }
  const findRest = () => findRestChapters(it.id, (added, before) => {
    if (added) toast({ text: `Added ${added} chapter${added > 1 ? 's' : ''}`, action: { label: 'Undo', onClick: () => updateItem(it.id, { chapters: before, scanned: false }) } })
  })
  const activeRef = useRef<HTMLDivElement>(null)
  /* The chapter name in the player bar points here: bring the playing chapter into view and pulse it once (Ihor Dec 3). */
  useEffect(() => {
    const go = () => { const el = activeRef.current; if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.animate([{ boxShadow: '0 0 0 0 rgba(224,80,58,0)' }, { boxShadow: '0 0 0 4px rgba(224,80,58,.18)' }, { boxShadow: '0 0 0 0 rgba(224,80,58,0)' }], { duration: 900, delay: 250, easing: 'ease-out' }) }
    window.addEventListener('snaplore:reveal-chapter', go); return () => window.removeEventListener('snaplore:reveal-chapter', go)
  }, [])
  /* Anchored glide (Ihor Dec 3, playground 5): details fold and unfold with the same curve, and when the change comes from
     a click, the clicked row stays where it is while a chapter above it closes (we scroll by however much it moved).
     Changes from playback scroll the new chapter into view once the glide has settled. */
  const anchor = useRef<{ el: HTMLElement; top: number } | null>(null)
  useLayoutEffect(() => {
    const a = anchor.current
    anchor.current = null
    if (!a) {
      const id = setTimeout(() => activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 280)
      return () => clearTimeout(id)
    }
    const sc = a.el.closest('.overflow-y-auto') as HTMLElement | null
    if (!sc) return
    const end = performance.now() + 450
    let raf = 0
    const tick = () => {
      const d = a.el.getBoundingClientRect().top - a.top
      if (Math.abs(d) > 0.5) sc.scrollTop += d
      if (performance.now() < end) raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [ci])

  return (
    <div className={cx('px-4 pb-8', bare ? 'pt-1' : 'pt-5', bare && n === 0 && 'flex-1 flex flex-col')}>
      {!bare && <div className="flex items-center gap-3 pl-2">
        <div className="flex-1 min-w-0">
          {n ? (
            <div className="flex items-baseline gap-2"><span className="text-[18px] leading-[23px] font-semibold">Chapters</span><span className="text-[14px] text-secondary tnum">{n}</span></div>
          ) : (<>
            <div className="text-[16px] leading-[21px] font-semibold">In this video</div>
            <div className="text-[12px] leading-4 text-secondary mt-0.5">No chapters · {fmt(it.duration)}</div>
          </>)}
          {owner && <NamingLine it={it} />}
        </div>
      </div>}

      <AnimatePresence initial={false}>
        {finished && !bare && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.24, ease: [0.77, 0, 0.175, 1] }} className="overflow-hidden">
            <div className="mt-4 rounded-[12px] bg-success-subtle p-4">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-success"><span className="size-5 rounded-full bg-success text-white flex items-center justify-center"><Ic icon={Check} size={13} /></span>You finished all {n} chapters</div>
              {hasArticle && <div className="text-[13px] text-ink mt-1.5">{it.articleNote ? `Want the details? The article ${it.articleNote}.` : 'Want it in writing? The article has every step.'}</div>}
              <div className="flex gap-2 mt-3">
                <Btn size="sm" icon={RotateCcw} onClick={onRestart}>Replay from start</Btn>
                {hasArticle && <Btn size="sm" kind="ghost" icon={FileText} onClick={toArticle}>Read the article</Btn>}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>


      {n === 0 ? (
        /* No chapters = only the video (Ihor Dec 8). Ihor Dec 21 (empty states D9): the owner gets the two ways to make them as
           prompts, Find chapters first (Snaplore marks and names them) and Add a chapter at the playhead. While it looks, the
           first prompt shows progress and the second waits, so nothing in the panel moves. Everyone else sees an example of
           a chapter (D8). */
        owner ? (
          <EmptyNote className={bare ? MID : 'pt-6 pb-2'} title="No chapters yet" text="Chapters let viewers jump to the part they need.">
            <Prompts className="-mt-1" items={[
              { accent: true, icon: <Swap k={it.chaptering ? 'busy' : 'idle'}>{it.chaptering ? <Ring size={16} /> : <ChaptersIcon color="currentColor" size={16} />}</Swap>, label: it.chaptering ? 'Finding chapters…' : 'Find chapters',
                sub: 'Snaplore marks and names them.', busy: it.chaptering, onClick: () => generateChapters(it.id) },
              ...(onAdd ? [{ icon: <Ic icon={Plus} />, label: `Add a chapter at ${fmt(pl.t)}`, sub: 'Mark this moment yourself.', disabled: it.chaptering, onClick: addHere }] : []),
            ]} />
          </EmptyNote>
        ) : (
          <EmptyNote example="chapter" className={bare ? MID : 'pt-6 pb-2'} title="No chapters yet" text="When the owner adds chapters, you can jump straight to the part you need." />
        )
      ) : (
        <>
          <div className="mt-2 flex flex-col">
            {list.map(({ c, i }) => {
              /* One structure for every chapter so switching never remounts or shifts anything. Every item carries the
                 same border + padding (transparent unless it's the playing card) and -mx-1 so rows keep their position;
                 resting rows overlap their transparent padding (-my-1) and the playing card glides that space open. */
              const on = i === ci && !q
              const blocks = blocksOf(c)
              const hasD = (!bare || !!details) && !!(c.desc || blocks.length)
              if (editing === c.id && owner) return (
                <ChapterEditCard key={c.id} it={it} i={i} guide={guide} onClose={() => setEditing(null)}
                  thumb={<Thumb it={it} c={c} i={i} done={false} />} />
              )
              const card = on && hasD
              const outlined = on && (u2 || !hasD)
              const gap = card ? 'mt-2 first:mt-0 mb-2' : '-my-1'
              const row = (
                <div key={c.id} ref={on ? activeRef : undefined} data-fit={card ? 'fill' : undefined}
                  style={{ '--ink': TILE_INK[i % 4] } as React.CSSProperties}
                  className={cx('ch-item relative -mx-1 rounded-[12px]', u2 ? 'border p-[3px]' : 'border-2 p-0.5', !bare && gap,
                    /* data-fit="fill": the playing card's hover wash grows out to its stroke, no gap (Ihor Dec 3) */
                    card ? cx('bg-white', u2 ? 'border-line' : 'border-rec') : 'border-transparent', bare && 'flex-1 min-w-0')}>
                  <button onClick={(e) => { if (!on) anchor.current = { el: e.currentTarget, top: e.currentTarget.getBoundingClientRect().top }; seek(c.start) }}
                    className="ch-row w-full flex items-center gap-[14px] p-1 text-left rounded-[var(--r)]" aria-current={on ? 'true' : undefined} title={on ? (pl.playing ? 'Playing' : 'Paused') : undefined}
                    style={{ '--tint': TILE_TINT[i % 4], '--r': card ? '8px' : '12px' } as React.CSSProperties}>
                    {/* Hover wash doubles as a mask: it carries the rest of the screenshot down to its bottom edge (Ihor Dec 3) */}
                    <span className="ch-wash" aria-hidden="true">{!outlined && <span className="ch-bleed"><img src={c.img} alt="" className={SHOT} /></span>}</span>
                    <Thumb it={it} c={c} i={i} done={done.includes(i)} playing={outlined} />
                    <div className={cx('min-w-0', owner && 'pr-9')}>
                      <ChapterTitle it={it} c={c} i={i} q={q} active={on} noNum={bare} />
                      <Time it={it} c={c} i={i} swap extra={guide && owner ? <AgentMark c={c} /> : undefined} />
                    </div>
                  </button>
                  {/* E1 (Ihor Dec 9): owner sees a pencil on row hover, tinted toward the row's tile colour */}
                  {owner && (
                    <button onClick={() => setEditing(c.id)} title="Edit chapter" aria-label={`Edit chapter ${i + 1}`}
                      className="ch-edit press absolute right-2 top-[40px] -translate-y-1/2 size-8 rounded-[8px] grid place-items-center">
                      <Ic icon={Pencil} size={16} />
                    </button>
                  )}
                  {hasD && <div className="ch-det" data-open={on} inert={!on}><div className="min-h-0 overflow-hidden"><div className="ch-det-pad px-2 pt-2 pb-3 flex flex-col gap-4">
                    {c.desc && <p className="text-[14px] leading-[21px] text-ink whitespace-pre-line">{c.desc}</p>}
                    {blocks.map((cp) => cp.kind === 'callout' ? <CalloutView key={cp.id} tone={cp.tone} text={cp.text} /> : (
                      <div key={cp.id}>
                        <div className="text-[13px] leading-[19px] text-secondary">{cp.label}</div>
                        <div className="mt-2 h-12 rounded-[8px] bg-muted flex items-center pl-3 pr-2 gap-2">
                          <span className="flex-1 font-mono text-[13px] truncate">{cp.value}</span>
                          <button onClick={() => { navigator.clipboard?.writeText(cp.value).catch(() => {}); toast({ text: 'Copied' }) }} className="size-8 rounded-[6px] hover:bg-muted-hover flex items-center justify-center" title="Copy"><Ic icon={Copy} size={16} /></button>
                        </div>
                      </div>
                    ))}
                  </div></div></div>}
                </div>
              )
              if (!bare) return row
              /* 02 VB-b (Ihor Dec 15, from Version B): the number sits in its own mono column left of the row, coral while playing */
              return (
                <div key={c.id} className={cx('flex items-start gap-1', gap)}>
                  <span className={cx('w-5 shrink-0 pt-[24px] font-mono text-[12px] leading-4 tnum', on ? 'text-rec' : 'text-secondary')}>{String(i + 1).padStart(2, '0')}</span>
                  {row}
                </div>
              )
            })}
          </div>
          {/* C10: Find the rest running: your chapters stay, the new ones load after them */}
          {it.finding && (
            <div aria-live="polite">
              <div className="flex items-center gap-2 px-2 pt-3 pb-1 text-[13px] text-secondary"><Ring size={14} />Finding the rest of the chapters…</div>
              {[0.8, 0.55, 0.3].map((o, k) => (
                <div key={k} className="flex items-center gap-3 p-1" style={{ opacity: o }} aria-hidden>
                  <span className="w-[104px] h-[58px] rounded-[8px] bg-muted shrink-0" />
                  <span className="flex flex-col gap-2"><span className="h-3 w-[150px] rounded-full bg-muted" /><span className="h-2.5 w-10 rounded-full bg-muted" /></span>
                </div>
              ))}
            </div>
          )}
          {/* C12: nothing else to find */}
          {owner && it.findNote === 'none' && !it.finding && (
            <div className="mt-3 flex items-start gap-2.5 rounded-[10px] bg-subtle px-3 py-2.5">
              <span className="mt-0.5"><ChaptersIcon color="var(--color-secondary)" size={16} /></span>
              <div className="flex-1 text-[13px] leading-[19px]"><div className="font-medium">No other chapters found</div><div className="text-secondary">Your chapters already cover this video.</div></div>
              <button onClick={() => updateItem(it.id, { findNote: undefined })} aria-label="Dismiss" className="size-6 -mr-1 rounded-[6px] grid place-items-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={X} size={14} /></button>
            </div>
          )}
          {owner && onAdd && !editing && !it.finding && (
            <ChapterAddControl it={it} t={pl.t} manual={it.scanned === false} onAdd={addHere} onFindRest={findRest} />
          )}
        </>
      )}
    </div>
  )
}

/* Add chapter under the list (Ihor Dec 10, Figma C01–C23, VP/Add chapter split 1301:14775).
   Chapters marked by hand → Secondary split, 32px like the top-bar Share split: Add at the playhead | ⌄ menu with Find the rest.
   Once Snaplore has looked through the video → a quiet Ghost "Add chapter". Last item of the list; it sticks to the bottom
   of the panel when the list scrolls (C19–C21). Off when a chapter already starts at the playhead (C09). */
function ChapterAddControl({ it, t, manual, onAdd, onFindRest }: { it: Item; t: number; manual: boolean; onAdd: () => void; onFindRest: () => void }) {
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false) /* opens upward when pinned to the panel bottom (C20) */
  const taken = chapterStartsAt(it, t)
  const tip = taken ? `A chapter already starts at ${fmt(t)}` : `Add chapter at ${fmt(t)}`
  return (
    <div className="sticky bottom-0 z-10 -mx-4 px-4 pt-2 pb-3 mt-1 bg-white">
      {manual ? (
        <div className="relative inline-flex gap-0.5 h-8">
          <button onClick={onAdd} disabled={taken} title={tip}
            className="press h-full inline-flex items-center gap-1.5 pl-3 pr-2.5 rounded-l-[8px] rounded-r-[3px] border border-line-strong bg-canvas text-[13px] font-medium text-ink hover:bg-subtle hover:border-line-hover disabled:text-disabled disabled:border-line disabled:hover:bg-canvas">
            <Ic icon={Plus} size={16} />Add chapter
          </button>
          <button onClick={(e) => { setUp(window.innerHeight - e.currentTarget.getBoundingClientRect().bottom < 180); setOpen((v) => !v) }} aria-expanded={open} aria-label="More ways to add chapters" title="More options"
            className={cx('press h-full w-9 grid place-items-center rounded-r-[8px] rounded-l-[3px] border border-line-strong text-ink hover:bg-subtle hover:border-line-hover', open ? 'bg-muted' : 'bg-canvas')}>
            <Ic icon={open ? ChevronUp : ChevronDown} size={16} />
          </button>
          <AnimatePresence>
            {open && <Menu className={up ? 'left-0 bottom-10' : 'left-0 top-10'} width={280} onClose={() => setOpen(false)} items={[
              { label: `Add chapter at ${fmt(t)}`, icon: Plus, disabled: taken, onClick: onAdd },
              { label: 'Find the rest', glyph: <ChaptersIcon color="currentColor" size={16} />, sub: 'Snaplore adds the chapters you haven’t marked. Yours stay as they are.', onClick: onFindRest },
            ]} />}
          </AnimatePresence>
        </div>
      ) : (
        <Btn size="sm" kind="ghost" icon={Plus} onClick={onAdd} disabled={taken} title={tip} className="-ml-1 !text-secondary hover:!text-ink">Add chapter</Btn>
      )}
    </div>
  )
}

/* ---------- Chapter names (A2): progress while AI names chapters, then a link if any chapter is still unnamed ---------- */
function NamingLine({ it, className }: { it: Item; className?: string }) {
  const n = it.chapters.length
  const left = it.chapters.filter((c) => c.unnamed).length
  const state = !n ? null : it.naming ? 'naming' : left ? 'idle' : null
  return (
    <AnimatePresence initial={false} mode="popLayout">
      {state && (
        <motion.div key={state} initial={{ opacity: 0, y: 2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className={cx('mt-1 h-[18px] flex items-center gap-1.5 text-[12px]', className)} data-naming={state}>
          {state === 'naming' ? (
            <><Ring /><span className="text-secondary tnum">Naming chapters, {n - left} of {n} ·</span>
              <button onClick={() => stopNaming(it.id)} className="font-medium underline underline-offset-2 decoration-[#19181840] hover:decoration-ink">Stop</button></>
          ) : (
            <button onClick={() => autoName(it.id)} className="flex items-center gap-1.5 font-medium underline underline-offset-2 decoration-[#19181840] hover:decoration-ink">
              Auto-name chapters
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ChapterTitle({ it, c, i, q = '', active, noNum }: { it: Item; c: Chapter; i: number; q?: string; active?: boolean; noNum?: boolean }) {
  return (
    <div className={cx('text-[14px] line-clamp-2', active ? 'font-semibold' : 'font-medium', c.unnamed && 'text-secondary')}>
      {!noNum && <><span className="tnum">{i + 1}.</span> </>}<Hl text={c.title} q={q} />{c.unnamed && it.naming && <Ring className="inline-block ml-1.5 -mt-0.5 align-middle" />}
    </div>
  )
}

/* Chapter tile (Figma DS Chapter tile 891:8106): soft tint cycling by chapter number, screenshot at a fixed
   scale cropped by the tile. Playing = 2px coral outline. */
const TILE = ['bg-tile-blue', 'bg-tile-amber', 'bg-tile-green', 'bg-tile-purple']
/* Row hover = its tile tint, settling in (opacity + scale .97 to 1); time line swaps to "Play from" (Ihor Dec 3, playground 03 + 18). CSS: .ch-row in index.css */
/* Pencil tint on row hover: icon/secondary mixed 35% with the tile hue (Figma color/chapter-tile/*-ink) */
const TILE_INK = ['#56649D', '#7E5E46', '#4D6756', '#66587B']
const TILE_TINT = ['var(--color-tile-blue)', 'var(--color-tile-amber)', 'var(--color-tile-green)', 'var(--color-tile-purple)']
const SHOT = 'absolute left-[10px] top-[9px] w-[128px] h-[72px] max-w-none rounded-[4px] object-cover object-top shadow-[0_2px_8px_-2px_rgba(25,24,24,0.10),0_0_0_1px_rgba(25,24,24,0.06)]'
function Thumb({ c, i, done, playing }: { it: Item; c: Chapter; i: number; done: boolean; playing?: boolean }) {
  return (
    <div className={cx('relative w-[104px] h-16 rounded-[8px] overflow-hidden shrink-0', TILE[i % 4])}>
      <img src={c.img} className={SHOT} />
      {playing && <span className="absolute inset-0 rounded-[8px] ring-2 ring-inset ring-rec" />}
      {done && !playing && <span className="absolute left-1 top-1 size-5 rounded-[6px] bg-rec-bright text-white flex items-center justify-center"><Ic icon={Check} size={12} /></span>}
    </div>
  )
}

/* Chapter end, Auto-continue off (Figma: Video player 609:28174 State=Chapter end, from B05 1016:91805).
   Video dims (ink 32%) and softly blurs; a white callout points at where the next chapter starts on the scrubber.
   Motion: dim fades in (180ms), card follows 40ms later and grows out of its pointer (scale .96 + 6px rise,
   220ms strong ease-out). Exit is faster (120ms) and together, so Next / Replay feel instant. */
function ChapterEndCallout({ it, i, onNext, onReplay }: { it: Item; i: number; onNext: () => void; onReplay: () => void }) {
  const nx = it.chapters[i + 1]
  const f = nx ? nx.start / it.duration : 1
  const px = `calc(16px + (100% - 32px) * ${f})` // scrubber has 16px side padding
  const W = 288
  const out = { opacity: 0, transition: { duration: 0.12, ease: EASE_OUT } }
  return (
    <motion.div className="absolute inset-0 cursor-default" onClick={(e) => e.stopPropagation()} exit={{ opacity: 1 }} transition={{ duration: 0.12 }}>
      <motion.div className="absolute inset-0 bg-[#19181852]"
        initial={{ opacity: 0, backdropFilter: 'blur(0px)' }} animate={{ opacity: 1, backdropFilter: 'blur(6px)' }} exit={{ ...out, backdropFilter: 'blur(0px)' }}
        transition={{ duration: 0.18, ease: EASE_OUT }} />
      <motion.div className="absolute inset-0 pointer-events-none" style={{ transformOrigin: `${px} calc(100% - 12px)` }}
        initial={{ opacity: 0, scale: 0.96, y: 6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ ...out, scale: 0.98 }}
        transition={{ duration: 0.22, ease: EASE_OUT, delay: 0.04 }}>
        <span className="absolute bottom-3 size-3 bg-canvas rotate-45 -translate-x-1/2 translate-y-1/2" style={{ left: px }} />
        <div className="absolute bottom-3 bg-canvas rounded-[12px] shadow-popup p-3 flex flex-col gap-3 pointer-events-auto"
          style={{ width: W, left: `clamp(12px, calc(${px} - 24px), calc(100% - ${W + 12}px))` }}>
          <div className="flex items-center gap-1.5 text-[12px] leading-4 font-medium text-secondary"><Ic icon={Check} size={16} className="text-rec" />Chapter {i + 1} done</div>
          {nx && (
            <div className="flex items-center gap-3 min-w-0">
              <Thumb it={it} c={nx} i={i + 1} done={false} />
              <div className="min-w-0">
                <div className="text-[11px] leading-[14px] font-semibold tracking-[0.04em] text-secondary">UP NEXT</div>
                <div data-tip={nx.title} className="text-[14px] leading-[18px] font-semibold mt-[3px] truncate">{nx.title}</div>
                <div className="text-[12px] leading-4 text-secondary mt-[3px] tnum">Chapter {i + 2} · {fmt(chEnd(it, i + 1) - nx.start)}</div>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <Btn kind="primary" size="sm" className="flex-1" onClick={onNext}><PlayIcon size={12} />Play next</Btn>
            <Btn size="sm" icon={RotateCcw} onClick={onReplay}>Replay</Btn>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

/* Chapter time line: start · length, plain caption text. */
function Time({ it, c, i, swap, extra }: { it: Item; c: Chapter; i: number; swap?: boolean; extra?: React.ReactNode }) {
  const t = <>{fmt(c.start)} · {fmt(chEnd(it, i) - c.start)}{extra}</>
  if (!swap) return <div className="mt-[5px] text-[12px] leading-4 text-secondary tnum">{t}</div>
  return (
    <div className="ch-time mt-[5px] text-[12px] leading-4 text-secondary tnum">
      <span className="ch-time-a">{t}</span>
      <span className="ch-time-b text-ink font-medium" aria-hidden="true"><PlayIcon size={11} color="currentColor" />Play from {fmt(c.start)}</span>
    </div>
  )
}

/* Auto-continue switch in the player control bar (YouTube style). Figma: DS Autoplay switch 872:19232. */
function AutoSwitch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} aria-label={on ? 'Auto-continue is on' : 'Auto-continue is off'} className="relative w-11 h-8 shrink-0">
      <span className={cx('absolute left-1.5 top-[9px] w-8 h-3.5 rounded-full transition-colors duration-200', on ? 'bg-rec' : 'bg-[#4D4A4A]')} />
      <motion.span initial={false} animate={{ x: on ? 18 : 0 }} transition={T.ui} className="absolute left-1 top-[7px] size-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.25)] flex items-center justify-center text-ink">
        {/* Off = play, On = pause; the triangle's two halves morph into the two bars as the knob slides (Ihor Dec 3) */}
        <svg width="8" height="9" viewBox="0 0 8 9">
          <motion.path initial={false} animate={{ d: on ? 'M1 1 L3 1 L3 8 L1 8 Z' : 'M1 1 L4 2.9 L4 6.1 L1 8 Z' }} transition={T.ui} fill="currentColor" />
          <motion.path initial={false} animate={{ d: on ? 'M5 1 L7 1 L7 8 L5 8 Z' : 'M4 2.9 L7 4.5 L7 4.5 L4 6.1 Z' }} transition={T.ui} fill="currentColor" />
        </svg>
      </motion.span>
    </button>
  )
}

const Hl = ({ text, q }: { text: string; q: string }) => {
  if (!q) return <>{text}</>
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark className="bg-rec-subtle text-ink rounded-[2px]">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

/* ============ Video page review (?vpanel): Video = video + chapters; chapters, transcript and comments share the right panel.
   Figma S2a 1117:6215 (page "Video page · side panel"): title left, rounded icon-only switch right (VP/Panel switch 1117:5765). ============ */
const VP = typeof location !== 'undefined' && new URLSearchParams(location.search).has('vpanel')
const CLASSIC = typeof location !== 'undefined' && new URLSearchParams(location.search).has('classic')
const VP_GUIDE = VP && new URLSearchParams(location.search).get('vpanel') === 'guide'
/* Header breadcrumb (VP/Header title 1125:7093): "Space / Title", no space icon, title semibold and cut to one line */
/* Share split button (Ihor Dec 8, VP/Share split button 1165:3026): Share opens the popover, the link half copies instantly. */
export function ShareSplit({ onShare, onCopy, slug }: { onShare: () => void; onCopy?: () => void; slug?: string }) {
  const [copied, setCopied] = useState(false)
  const toast = useToast()
  const copy = () => {
    navigator.clipboard?.writeText(`https://snaplore.com/r/${slug ?? ''}`).catch(() => {})
    onCopy?.()
    setCopied(true); toast({ text: 'Link copied', icon: Check }); setTimeout(() => setCopied(false), 2000)
  }
  return (
    /* B04 (Ihor Dec 9): two coral pills with a 2px gap, outer corners 8, inner corners 3 (no divider line) */
    <div className="h-8 inline-flex gap-0.5 text-white">
      <button onClick={onShare} className="press h-full pl-3 pr-2.5 rounded-l-[8px] rounded-r-[3px] bg-rec inline-flex items-center gap-1.5 text-[13px] font-medium hover:bg-rec-hover active:bg-rec-pressed"><Ic icon={Share} size={16} />Share</button>
      <button onClick={copy} aria-label="Copy link" title="Copy link" data-copied={copied} className="split-copy press h-full w-9 rounded-r-[8px] rounded-l-[3px] bg-rec inline-flex items-center justify-center hover:bg-rec-hover active:bg-rec-pressed">
        {/* Light 14px link; on hover it morphs into a copy icon (blur cross-fade, 150ms ease-out); after copying, a check */}
        <span className="copy-swap">
          <span className="is-link"><LinkIcon size={14} strokeWidth={1.5} absoluteStrokeWidth /></span>
          <span className="is-copy"><Copy size={14} strokeWidth={1.5} absoluteStrokeWidth /></span>
          <span className="is-check"><Check size={14} strokeWidth={1.75} absoluteStrokeWidth /></span>
        </span>
      </button>
    </div>
  )
}
/* S04 (Ihor Dec 8): the header holds only the path (space / folder); the title lives under the video, 2 lines max.
   Each crumb caps at 160px. */
/* M1 (Ihor Dec 9): for the owner the space crumb opens the existing Move dialog (no separate menu). Hover uses the space tint. */
/* Breadcrumbs = the path only (Ihor Dec 9): space (Move dialog trigger for the owner) / folder(s), no video title */
export function HeaderCrumbs({ it, owner }: { it: Item; owner: boolean }) {
  const sp = useStore((s) => s.spaces.find((x) => x.id === spaceOf(it)))
  const folder = useStore((s) => (it.folder ? s.items.find((i) => i.kind === 'folder' && i.slug === it.folder) : undefined))
  const moving = useStore((s) => !!s.moveFor?.includes(it.id))
  const sf = folderById(it.sfolder)
  const team = useTeam()
  const items = useStore((s) => s.items)
  const ups = it.parent ? ancestorsIn(items, it) : []
  // Free and Pro have no spaces: the path starts at Library (Move to… stays in the ··· menu)
  if (!team) return (
    <nav aria-label="Breadcrumbs" className="min-w-0 max-w-[calc(50%-120px)] flex items-center gap-2 text-[14px] text-secondary whitespace-nowrap">
      <button onClick={() => go({ name: 'library' })} className="hover:text-ink">Library</button>
      {folder && <><span>/</span><button onClick={() => go({ name: 'library', folder: folder.slug })} className="max-w-[160px] truncate hover:text-ink">{folder.title}</button></>}
      {ups.length > 0 && <><span>/</span><DocTrail ups={ups} /></>}
    </nav>
  )
  return (
    <nav aria-label="Breadcrumbs" className="min-w-0 max-w-[calc(50%-120px)] flex items-center gap-2 text-[14px] text-secondary whitespace-nowrap">
      {sp && (owner ? (
        <button onClick={() => set({ moveFor: [it.id] })} aria-haspopup="dialog" title="Move to…" style={tintVars(sp.color)}
          className={cx('-ml-1 h-7 pl-1 pr-1.5 rounded-[6px] min-w-0 flex items-center gap-1.5 hover:bg-[var(--tint)] hover:text-ink', moving && 'bg-[var(--tint)] text-ink')}>
          <Avatar person={spaceAvatar(sp)} size={20} className="nav-tile shrink-0" /><span data-tip={sp.name} className="max-w-[160px] truncate">{sp.name}</span><Ic icon={ChevronDown} size={14} />
        </button>
      ) : <button onClick={() => go({ name: 'library', space: sp.id })} className="min-w-0 flex items-center gap-2 hover:text-ink"><Avatar person={spaceAvatar(sp)} size={20} className="nav-tile shrink-0" /><span data-tip={sp.name} className="max-w-[160px] truncate">{sp.name}</span></button>)}
      {folder && <><span>/</span><button onClick={() => go({ name: 'library', folder: folder.slug })} className="max-w-[160px] truncate hover:text-ink">{folder.title}</button></>}
      {sf && sp && <><span>/</span><button onClick={() => go({ name: 'library', space: sp.id, sfolder: sf.id })} className="max-w-[160px] truncate hover:text-ink">{sf.name}</button></>}
      {/* Nested documents (doc S6): the documents it sits under */}
      {ups.length > 0 && <><span>/</span><DocTrail ups={ups} /></>}
    </nav>
  )
}
/* Sub-document trail (Figma I3, page 1611:3683, Ihor Dec 21): the parent documents sit together in one grey pill
   with › between them, so they read as "inside a document" while space / folders keep "/" */
function DocTrail({ ups }: { ups: Item[] }) {
  return (
    <span className="min-w-0 h-[26px] pl-2 pr-2.5 rounded-[6px] bg-muted flex items-center gap-1.5">
      <Ic icon={FileText} size={14} className="shrink-0" />
      {ups.map((u, i) => <span key={u.id} className="contents">
        {i > 0 && <Ic icon={ChevronRight} size={14} className="shrink-0" />}
        <button onClick={() => go({ name: 'watch', id: u.id })} data-tip={u.title} className="max-w-[200px] truncate hover:text-ink">{u.title}</button>
      </span>)}
    </span>
  )
}
/* Guide formats as rounded icons (VP/Format switch · icons 1125:7092): Video, Article, Slides */
const FMT_ICONS: { f: Format; label: string; icon: typeof Video }[] = [
  { f: 'guide', label: 'Video', icon: Video }, { f: 'article', label: 'Article', icon: FileText }, { f: 'slides', label: 'Slides', icon: Presentation },
  { f: 'skill', label: 'Skill', icon: SkillIcon },
]
/* Ihor Dec 8: labelled segment (VP/Format segment · labels 1142:8699) centred in the top bar, full names for every format.
   Ihor Dec 9: 40px tall (34px segments), same as the panel switch on the right. */
/* While a guide is being made (Figma VP/Format segment · generating, P01) the switch carries the progress:
   Article/Slides show a spinner while being made, a dashed circle while waiting, a check once done; label stays secondary.
   When it's all ready, formats not opened yet get a coral dot (P10). */
type Gen = NonNullable<Item['guideGen']>
const ORDER = { chapters: 0, article: 1, slides: 2 } as const
function genState(f: Format, gen?: Gen): 'working' | 'waiting' | 'done' | undefined {
  if (!gen || f === 'guide' || f === 'skill') return undefined
  const mine = f === 'article' ? 1 : 2, now = ORDER[gen.phase]
  return now === mine || (mine === 1 && now === 0) ? (mine === 1 ? 'working' : 'waiting') : now < mine ? 'waiting' : 'done'
}
function StepIcon({ s }: { s: 'working' | 'waiting' | 'done' }) {
  if (s === 'working') return <Ring size={16} />
  if (s === 'done') return <span className="size-4 rounded-full bg-rec flex items-center justify-center text-white"><Check size={10} strokeWidth={3} /></span>
  return <svg width={16} height={16} viewBox="0 0 16 16" className="shrink-0 text-disabled" aria-hidden><circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2.2" /></svg>
}
function FormatIcons({ value, onChange, gen, fresh, only, skill }: { value: Format; onChange: (f: Format) => void; gen?: Gen; fresh?: Item['guideNew']; only?: Format[]; skill?: boolean }) {
  const list = (only ? FMT_ICONS.filter((x) => only.includes(x.f)) : FMT_ICONS).filter((x) => x.f !== 'skill' || skill)
  if (list.length < 2) return null
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-10 p-[3px] rounded-full bg-muted flex gap-0.5" role="tablist" aria-label="Format">
      {list.map((x) => {
        const on = value === x.f
        return (
          <button key={x.f} role="tab" aria-selected={on} onClick={() => onChange(x.f)}
            className={cx('h-[34px] pl-3 pr-3.5 relative rounded-full flex items-center gap-1.5 text-[14px] font-medium transition-colors', on ? 'text-ink' : 'text-secondary hover:text-ink')}>
            {on && <motion.span layoutId="fmt-icon-pill" transition={T.ui} className="absolute inset-0 rounded-full bg-white shadow-segment" />}
            {/* Ihor Dec 9: ready but not opened yet = check in place of the icon (same 16px, the segment never changes width) */}
            <span className="relative flex">{genState(x.f, gen) ? <StepIcon s={genState(x.f, gen)!} /> : fresh?.includes(x.f as 'article') ? <span aria-label="New" className="flex"><StepIcon s="done" /></span> : <Ic icon={x.icon} size={16} />}</span>
            <span className={cx('relative', genState(x.f, gen) && !on && 'text-secondary')}>{x.label}</span>
          </button>
        )
      })}
    </div>
  )
}
type VTab = 'chapters' | 'transcript' | 'comments' | 'skill'
const VTABS: { id: VTab; label: string; icon: (on: boolean) => React.ReactNode }[] = [
  { id: 'chapters', label: 'Chapters', icon: (on) => <ChaptersIcon color={on ? '#191818' : '#6B6868'} /> },
  { id: 'transcript', label: 'Transcript', icon: () => <Ic icon={FileText} size={16} /> },
  { id: 'comments', label: 'Comments', icon: () => <Ic icon={MessageSquare} size={16} /> },
  /* Agent skill (doc G5, S1): only for the guide's owner */
  { id: 'skill', label: 'Skill', icon: () => <Ic icon={SkillIcon} size={16} /> },
]
/* 02 VB-b (Ihor Dec 15): every segment carries its name next to the icon, like Make a guide; the panel heading is gone */
/* Ihor Dec 22: fills the panel's width, 24 px on both sides, so the tabs share it equally */
/* With the owner's 4th tab (Skill, doc G5) there isn't room for four labels: only the open tab keeps its name, the rest are icons with a tooltip */
function IconSwitch({ value, onChange, skill }: { value: VTab; onChange: (v: VTab) => void; skill?: boolean }) {
  const tabs = VTABS.filter((x) => x.id !== 'skill' || skill)
  const compact = tabs.length > 3
  return (
    <div className="w-full h-10 p-[3px] rounded-full bg-muted flex gap-0.5" role="tablist" aria-label="Panel">
      {tabs.map((x) => (
        <button key={x.id} role="tab" aria-selected={value === x.id} onClick={() => onChange(x.id)} aria-label={x.label}
          className={cx('h-[34px] relative rounded-full flex items-center justify-center gap-1.5 text-[13px] font-medium transition-colors', compact && value !== x.id ? 'w-10' : 'flex-1 pl-3 pr-3.5', value === x.id ? 'text-ink' : 'text-secondary hover:text-ink')}>
          {value === x.id && <motion.span layoutId="vp-pill" transition={T.ui} className="absolute inset-0 rounded-full bg-white shadow-segment" />}
          <span className="relative flex">{x.icon(value === x.id)}</span>
          {(!compact || value === x.id) && <span className="relative">{x.label}</span>}
        </button>
      ))}
    </div>
  )
}
function VideoSidePanel({ guide, it, pl, ci, done, seek, signedOut, owner, onAdd }: {
  guide: boolean; it: Item; pl: Player; ci: number; done: number[]; seek: (t: number, play?: boolean) => void; signedOut: boolean; owner: boolean; onAdd?: () => void
}) {
  /* Ihor Dec 21: no Narration bar on the Chapters panel. Languages menu › Edit scripts / Edit what is said opens them here, Done goes back */
  const [scripts, setScripts] = useState(false)
  const narration = guide && owner && !signedOut && it.chapters.length > 0
  useEffect(() => { const h = () => setScripts(true); window.addEventListener('snaplore:scripts', h); return () => window.removeEventListener('snaplore:scripts', h) }, [])
  const [tab, setTab] = useState<VTab>(it.chapters.length ? 'chapters' : 'transcript') // Ihor Dec 8: no chapters → Transcript first
  const skillTab = false // Ihor Dec 21: Skill moved to the top format switch
  useEffect(() => { if (!skillTab && tab === 'skill') setTab('chapters') }, [skillTab, tab])
  /* ··· → Find chapters brings the Chapters tab forward so you see them load */
  useEffect(() => { const h = () => setTab('chapters'); window.addEventListener('snaplore:show-chapters', h); return () => window.removeEventListener('snaplore:show-chapters', h) }, [])
  const finding = it.guideGen?.phase === 'chapters'
  useEffect(() => { if (finding) setTab('chapters') }, [finding])
  // "Comment at m:ss" under the video opens Comments with the field focused
  const [focusN, setFocusN] = useState(0)
  useEffect(() => { const h = () => { setTab('comments'); setFocusN((n) => n + 1) }; window.addEventListener('snaplore:comment', h); return () => window.removeEventListener('snaplore:comment', h) }, [])
  // "128 views" in the byline swaps the panel to Watching stats (Figma 02 VB-c); × or any tab jump goes back
  const [stats, setStats] = useState(false)
  useEffect(() => { const h = () => setStats(true); window.addEventListener('snaplore:stats', h); return () => window.removeEventListener('snaplore:stats', h) }, [])
  useEffect(() => { const h = () => setStats(false); window.addEventListener('snaplore:comment', h); window.addEventListener('snaplore:show-chapters', h); return () => { window.removeEventListener('snaplore:comment', h); window.removeEventListener('snaplore:show-chapters', h) } }, [])
  if (scripts && narration) return <ScriptsPanel it={it} onDone={() => setScripts(false)} />
  if (stats) return (<>
    <div className="shrink-0 h-14 pl-6 pr-4 flex items-center justify-between">
      <h2 className="text-[17px] font-semibold tracking-[-0.2px]">Watching stats</h2>
      <IconBtn icon={X} label="Close" onClick={() => setStats(false)} />
    </div>
    <PanelStats it={it} seek={(t) => seek(t, false)} />
  </>)
  // Ihor Dec 8: no counters anywhere on the side panel
  return (<>
    <div className="shrink-0 px-6 pt-3 pb-1">
      <IconSwitch value={tab} onChange={setTab} skill={skillTab} />
    </div>
    {tab === 'chapters' && it.guideGen?.phase === 'chapters' ? (
      /* P08: no chapters yet → rows load first, the article and slides are made from them */
      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-4 pt-1">
        <div className="flex items-center gap-2 px-2 py-2 text-[13px] text-secondary"><Ring size={14} />Finding chapters in your video…</div>
        {[1, 0.8, 0.6, 0.4].map((o, i) => (
          <div key={i} className="flex items-center gap-3 p-2" style={{ opacity: o }} aria-hidden>
            <span className="w-[104px] h-[58px] rounded-[8px] bg-muted shrink-0" />
            <span className="flex flex-col gap-2"><span className="h-3 w-[150px] rounded-full bg-muted" /><span className="h-2.5 w-10 rounded-full bg-muted" /></span>
          </div>
        ))}
      </div>
    ) : tab === 'chapters' ? (
      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll flex flex-col">
        <Panel it={it} pl={pl} ci={ci} done={done} seek={seek} finished={false} onRestart={() => {}} hasArticle={false} toArticle={() => {}} onAdd={onAdd} owner={owner} bare details guide={guide} />
      </div>
    ) : tab === 'skill' && skillTab ? (
      <SkillPanel it={it} toChapters={() => setTab('chapters')} />
    ) : tab === 'transcript' ? (
      <PanelTranscript it={it} t={pl.t} seek={(t) => seek(t, pl.playing)} />
    ) : (
      <PanelComments it={it} t={pl.t} seek={(t) => seek(t, false)} signedOut={signedOut} focusN={focusN} />
    )}
  </>)
}
/* Watching stats, after Loom's Views tab: totals, how far viewers got (by chapter, our twist), who watched. Sample numbers. */
const STAT_VIEWERS: { who: string; pct: number; ago: string; extra?: string }[] = [
  { who: 'daniel', pct: 100, ago: '2 hours ago', extra: '👍' },
  { who: 'priya', pct: 82, ago: 'Yesterday', extra: '1 comment' },
  { who: 'tom', pct: 100, ago: 'Yesterday' },
  { who: 'sofia', pct: 61, ago: 'Nov 26', extra: '🎉' },
  { who: 'guest', pct: 34, ago: 'Nov 25' },
]
const GUEST = { id: 'guest', name: 'Guest with the link', initials: 'G', color: 'grey', email: '' }
function PanelStats({ it, seek }: { it: Item; seek: (t: number) => void }) {
  const toast = useToast()
  const viewers = Math.max(STAT_VIEWERS.length, Math.round(it.views / 3))
  const parts = it.chapters.length
    ? it.chapters.map((c, i) => ({ key: c.id, label: c.title, at: c.start, n: i }))
    : [0, 1, 2, 3].map((i) => ({ key: 'q' + i, label: `${fmt(Math.round((it.duration * i) / 4))} – ${fmt(Math.round((it.duration * (i + 1)) / 4))}`, at: Math.round((it.duration * i) / 4), n: i }))
  const reach = (i: number) => (parts.length < 2 ? 100 : Math.round(100 - (42 * i) / (parts.length - 1)))
  if (!it.views) return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll flex flex-col">
      <EmptyNote example="viewer" className={MID} title="No views yet" text="Share the link. You’ll see who watched and where they stopped.">
        <Btn size="sm" icon={Link2} onClick={() => toast({ text: 'Link copied', icon: Link2 })}>Copy link</Btn>
      </EmptyNote>
    </div>
  )
  return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-6 pt-3 pb-6 flex flex-col gap-7">
      <div className="flex gap-2">
        {[[String(it.views), 'Views'], [String(viewers), 'Viewers'], ['68%', 'Avg. watched']].map(([v, l]) => (
          <div key={l} className="flex-1 rounded-[10px] border border-line px-3 py-2.5">
            <div className="text-[18px] font-semibold tnum leading-6">{v}</div>
            <div className="text-[12px] text-secondary">{l}</div>
          </div>
        ))}
      </div>
      <section>
        <h3 className="text-[14px] font-semibold">Where viewers stop</h3>
        <p className="text-[12px] text-secondary">{it.chapters.length ? 'How many viewers reached each chapter' : 'How many viewers reached each part of the video'}</p>
        <div className="mt-2 flex flex-col">
          {parts.map((p) => (
            <button key={p.key} onClick={() => seek(p.at)} title={`Play from ${fmt(p.at)}`} className="-mx-2 px-2 py-1.5 rounded-[6px] text-left hover:bg-subtle">
              <span className="flex items-center gap-2 text-[13px]">
                {it.chapters.length > 0 && <span className="font-mono text-[12px] text-secondary tnum">{String(p.n + 1).padStart(2, '0')}</span>}
                <span data-tip={p.label} className="flex-1 truncate">{p.label}</span>
                <span className="font-mono text-[12px] text-secondary tnum">{reach(p.n)}%</span>
              </span>
              <span className="mt-1.5 block h-1 rounded-full bg-muted overflow-hidden"><span className="block h-full rounded-full bg-rec" style={{ width: `${reach(p.n)}%` }} /></span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h3 className="text-[14px] font-semibold mb-1">Viewers</h3>
        {STAT_VIEWERS.map((v) => {
          const per = v.who === 'guest' ? GUEST : people[v.who]
          return (
            <div key={v.who} className="flex items-center gap-2.5 py-1.5">
              <Avatar person={per} size={24} />
              <span className="flex-1 min-w-0">
                <span data-tip={per.name} className="block text-[13px] font-medium truncate">{per.name}</span>
                <span className="block text-[12px] text-secondary">Watched {v.pct}% · {v.ago}</span>
              </span>
              {v.extra && <span className="text-[12px] text-secondary">{v.extra}</span>}
            </div>
          )
        })}
        <button onClick={() => toast({ text: 'Full viewer list: not in the prototype yet' })} className="mt-1 text-[13px] text-secondary underline underline-offset-2 hover:text-ink">Show all {viewers} viewers</button>
      </section>
    </div>
  )
}
function PanelTranscript({ it, t, seek }: { it: Item; t: number; seek: (t: number) => void }) {
  const lines = transcriptFor(it)
  let cur = 0; lines.forEach((l, i) => { if (l.t <= t) cur = i })
  const curRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { curRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [cur])
  if (!lines.length) return <div className="flex-1 min-h-0 overflow-y-auto thin-scroll flex flex-col"><NoTranscript it={it} className={MID} /></div>
  return (
    /* Ihor Dec 10: tighter — rows touch, 4px vertical padding, 10px between time and text */
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-4 pt-2 pb-6 flex flex-col">
      {lines.map((l, i) => (
        <button key={l.t} ref={i === cur ? curRef : undefined} onClick={() => seek(l.t)}
          className={cx('w-full flex gap-2.5 px-2 py-1 rounded-[6px] text-left transition-colors', i === cur ? 'bg-rec-subtle' : 'hover:bg-subtle')}>
          <span className={cx('font-mono text-[12px] w-9 shrink-0 pt-[2px] tnum', i === cur ? 'text-rec' : 'text-secondary')}>{fmt(l.t)}</span>
          <span className="text-[14px] leading-[20px]">{l.text}</span>
        </button>
      ))}
    </div>
  )
}
/* No speech found: nothing to read. The owner can run it again (say, after replacing the audio). */
function NoTranscript({ it, className }: { it: Item; className?: string }) {
  const toast = useToast()
  const owner = useStore((s) => it.owner === me.id && !s.sim.viewer && !s.sim.signedOut)
  return (
    <EmptyNote icon={Captions} className={className} title="No transcript" text="Snaplore didn’t hear anyone speaking in this video.">
      {owner && <Btn size="sm" onClick={() => toast({ text: 'Listening again. This takes a minute.' })}>Try again</Btn>}
    </EmptyNote>
  )
}
type CommentsMode = 'video' | 'article' | 'slides' | 'skill' | 'doc'
function PanelComments({ it, t, seek, signedOut, focusN = 0, mode = 'video' }: { it: Item; t: number; seek: (t: number) => void; signedOut: boolean; focusN?: number; mode?: CommentsMode }) {
  /* Same list on every page (Ihor Dec 22): the chip says where a comment points. Video/Article = time, Slides = slide, Document = none */
  const slideNo = (at: number) => chapterAt(it, at) + 1
  const where = mode === 'slides' ? ` on slide ${slideNo(t)}` : mode === 'video' ? ` at ${fmt(t)}` : ''
  /* A comment left on Skill has a Skill chip instead of a time. Only the guide's team sees the skill, so readers don't get those */
  const reader = useStore((s) => s.sim.viewer || s.sim.signedOut)
  const list = reader ? it.comments.filter((c) => c.on !== 'skill') : it.comments
  const what = mode === 'doc' ? 'this document' : mode === 'skill' ? 'this skill' : mode === 'slides' ? 'any slide' : mode === 'article' ? 'this guide' : 'any moment of the video'
  /* Can view on the share link (doc G7): comments are read-only for recipients */
  const readOnly = useStore((s) => (s.sim.viewer || s.sim.signedOut) && roleOf(it) === 'view')
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<HTMLInputElement>(null)
  useEffect(() => { if (focusN) setTimeout(() => fieldRef.current?.focus(), 60) }, [focusN])
  const post = () => {
    if (!text.trim()) return
    updateItem(it.id, { comments: [...it.comments, { id: 'k' + Date.now(), who: me.id, at: t, text, ago: 'now', ...(mode === 'skill' ? { on: 'skill' as const } : {}) }], commentCount: it.commentCount + 1 })
    setText(''); setLead(null)
    setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }), 50)
  }
  /* Empty state prompts (Ihor Dec 21, D9): each one puts you in the field with its own start */
  const [lead, setLead] = useState<string | null>(null)
  const start = (how: 'ask' | 'note' | 'mention') => {
    setLead(how === 'ask' ? 'Ask a question' : how === 'note' ? 'Leave a note' : 'Add a comment')
    if (how === 'mention' && !text.startsWith('@')) setText('@' + text)
    fieldRef.current?.focus()
  }
  return (<>
    <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto thin-scroll px-4 pt-3 pb-4 flex flex-col gap-5">
      {list.length === 0 && (readOnly ? (
        <EmptyNote example="comment" className={MID} title="No comments yet" text="Only reviewers can comment here." />
      ) : (
        <EmptyNote className={MID} title="No comments yet" text={signedOut ? `Sign up to ask a question or leave a note on ${what}.` : `Ask a question or leave a note on ${what}.`}>
          <Prompts className="-mt-1" items={signedOut ? [{ icon: <Ic icon={UserPlus} />, label: 'Sign up to comment', onClick: () => set({ signup: 'comment' }) }] : [
            { icon: <Ic icon={MessageSquare} />, label: 'Ask a question', onClick: () => start('ask') },
            { icon: <Ic icon={Clock} />, label: mode === 'video' ? <>Leave a note at <span className="tnum">{fmt(t)}</span></> : mode === 'slides' ? `Leave a note on slide ${slideNo(t)}` : 'Leave a note', onClick: () => start('note') },
            { icon: <Ic icon={AtSign} />, label: 'Mention a teammate', onClick: () => start('mention') },
          ]} />
        </EmptyNote>
      ))}
      <AnimatePresence initial={false}>
        {list.map((c) => (
          <motion.div key={c.id} layout initial={{ opacity: 0, y: -6, filter: 'blur(2px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }} className="flex gap-3 px-2">
            <Avatar person={people[c.who]} size={32} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold">{people[c.who].name}</span>
                {mode !== 'doc' && <button onClick={() => (c.on === 'skill' ? window.dispatchEvent(new Event('snaplore:show-skill')) : seek(c.at))} className="h-5 px-1.5 rounded-[4px] bg-rec-subtle text-rec font-mono text-[12px] hover:bg-[#f8d5cf]">{c.on === 'skill' ? 'Skill' : mode === 'slides' ? `Slide ${slideNo(c.at)}` : fmt(c.at)}</button>}
                <span className="flex-1" />
                <span className="text-[12px] text-secondary">{c.ago}</span>
              </div>
              {c.quote && <div className="mt-1 pl-2.5 border-l-2 border-warning/40 text-[13px] leading-[18px] text-secondary line-clamp-2">{c.quote}</div>}
                  <div className="text-[14px] mt-1 leading-[20px]">{c.text}</div>
              {!signedOut && !readOnly && <button className="text-[12px] text-rec mt-1.5 hover:text-rec-hover font-medium">Reply</button>}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
    {/* Comment field pinned to the bottom (VP/Comment composer 1113:2976); the time follows the playhead */}
    <div className="shrink-0 border-t border-divider p-4">
      {readOnly ? <div data-readonly="comments" className="flex items-center gap-2.5 text-[13px] text-secondary"><Ic icon={Lock} size={15} /><span>Only reviewers can comment here.</span></div> : signedOut ? (
        /* VP/Comment gate · Field (Figma U1b 1305:24134): looks like the comment field; clicking it opens the sign-up dialog */
        <button onClick={() => set({ signup: 'comment' })} className="w-full h-10 pl-3 pr-1 rounded-[8px] border border-line flex items-center gap-2 text-left hover:border-line-hover transition-colors">
          <span className="flex-1 text-[14px] text-secondary">Sign up to leave a comment…</span>
          <span className="h-8 px-[10px] rounded-[6px] bg-rec text-white text-[13px] font-medium inline-flex items-center">Sign up</span>
        </button>
      ) : (
        <input ref={fieldRef} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') post() }}
          placeholder={`${lead ?? 'Add a comment'}${where}…`}
          className="w-full h-10 px-3 rounded-[8px] border border-line text-[14px] outline-none placeholder:text-secondary focus:border-rec-bright transition-colors" />
      )}
    </div>
  </>)
}

/* ============ Comments side panel on Documents and Guide › Article / Slides / Skill (Ihor Dec 22, Figma D1/A1/S1 1636:3683) ============ */
/* Same look as the Video page's Comments tab. A comment icon button at the start of the header's button group opens and
   closes it; the choice is remembered. Comments no longer sit under the content. */
const CMT_KEY = 'snaplore-comments-open'
export function useCommentsOpen() {
  const [open, setOpenS] = useState(() => { try { return localStorage.getItem(CMT_KEY) !== '0' } catch { return true } })
  const setOpen = (v: boolean) => { setOpenS(v); try { localStorage.setItem(CMT_KEY, v ? '1' : '0') } catch { /* ignore */ } }
  useEffect(() => { const h = () => setOpenS(true); window.addEventListener('snaplore:comments', h); return () => window.removeEventListener('snaplore:comments', h) }, [])
  return [open, setOpen] as const
}
export function CommentsToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return <IconBtn icon={MessageSquare} label={open ? 'Hide comments' : 'Comments'} outline width={36} active={open} onClick={onToggle} />
}
/* Open and close (Ihor Dec 22, Emil's skill): the panel's width animates, so the page beside it glides to its new place in
   step with the panel's edge instead of jumping. Soft start and a long settle (movement on
   screen = ease-in-out), 450 ms in and 360 ms out, reversible mid-way. No motion on
   page load or when switching formats, and none with reduced motion. */
const EASE_PANEL = [0.4, 0, 0.1, 1] as const
type CommentsAsideProps = { it: Item; signedOut: boolean; mode: CommentsMode; t?: number; seek?: (t: number) => void; onClose: () => void }
export function CommentsAside({ open, ...p }: CommentsAsideProps & { open: boolean }) {
  return <AnimatePresence initial={false}>{open && <CommentsDrawer key="comments" {...p} />}</AnimatePresence>
}
function CommentsDrawer({ it, signedOut, mode, t = 0, seek = () => {}, onClose }: CommentsAsideProps) {
  const still = useReducedMotion()
  const here = useIsPresent()
  const enter = { duration: still ? 0 : 0.45, ease: EASE_PANEL }
  const leave = { duration: still ? 0 : 0.36, ease: EASE_PANEL }
  return (
    <motion.aside initial={{ width: 0 }} animate={{ width: 400, transition: enter }} exit={{ width: 0, transition: leave }}
      inert={!here} className="shrink-0 min-h-0 overflow-hidden bg-white" aria-label="Comments">
      <div className="w-[400px] h-full border-l border-divider flex flex-col min-h-0">
        <div className="h-12 shrink-0 pl-6 pr-3 flex items-center gap-2">
          <span className="flex-1 text-[15px] font-semibold">Comments</span>
          <IconBtn icon={X} label="Close comments" onClick={onClose} />
        </div>
        <PanelComments it={it} t={t} seek={seek} signedOut={signedOut} mode={mode} />
      </div>
    </motion.aside>
  )
}

/* ============ W03 review page (?w03): transcript peek bar that opens as a sheet over the chapters (Figma 957:66359 / 957:66599) ============ */
const W03 = typeof location !== 'undefined' && new URLSearchParams(location.search).has('w03')
function TranscriptSheet({ it, t, seek, onCover }: { it: Item; t: number; seek: (t: number) => void; onCover: (px: number) => void }) {
  const [open, setOpen] = useState(false)
  /* Draggable split (Ihor Dec 3): drag the sheet's header to set how much of the panel the transcript takes. Click the chevron to close. */
  const [frac, setFrac] = useState(0.5)
  const [dragging, setDragging] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; h: number; H: number } | null>(null)
  useEffect(() => {
    const H = sheetRef.current?.parentElement?.clientHeight ?? 0
    onCover(open ? Math.round(H * frac) : 56)
  }, [open, frac, onCover])
  const onDown = (e: React.PointerEvent) => {
    const H = sheetRef.current?.parentElement?.clientHeight ?? 0
    drag.current = { y: e.clientY, h: frac * H, H }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d || !d.H) return
    const h = Math.min(d.H - 120, Math.max(120, d.h + (d.y - e.clientY)))
    setFrac(h / d.H)
  }
  const onUp = () => { drag.current = null; setDragging(false) }
  const lines = transcriptFor(it)
  const n = it.chapters.length
  let cur = 0; lines.forEach((l, i) => { if (l.t <= t) cur = i })
  const curRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (open) curRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [cur, open])
  const groups = n
    ? it.chapters.map((c, i) => ({ title: `${i + 1}. ${c.title}`, lines: lines.filter((l) => l.t >= c.start && l.t < chEnd(it, i)) }))
    : [{ title: '', lines }]
  return (<>
    {/* Closed: one bar, full-width divider, "Transcript" + chevron. Nothing else. */}
    <button onClick={() => setOpen(true)} className="absolute inset-x-0 bottom-0 h-14 bg-canvas border-t border-divider px-4 flex items-center gap-3 text-left hover:bg-subtle transition-colors">
      <span className="flex-1 pl-2 text-[14px] font-semibold">Transcript</span>
      <span className="size-8 flex items-center justify-center text-secondary"><Ic icon={ChevronDown} className="rotate-180" /></span>
    </button>
    <AnimatePresence>
      {open && (
        <motion.div key="sheet" ref={sheetRef} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          style={{ height: `${frac * 100}%` }}
          className={cx('absolute inset-x-0 bottom-0 bg-canvas flex flex-col', dragging && 'select-none')}>
          {/* Just a full-width divider, no shadow (Ihor Dec 3). The divider is the drag handle: it darkens on hover and while dragging. */}
          <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className="group absolute inset-x-0 -top-[5px] h-[11px] z-10 cursor-ns-resize touch-none">
            <div className={cx('absolute inset-x-0 top-[5px] h-px transition-colors', dragging ? 'bg-line-hover' : 'bg-divider group-hover:bg-line-hover')} />
          </div>
          <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            className={cx('h-14 shrink-0 px-4 flex items-center gap-3 touch-none select-none', dragging ? 'cursor-grabbing' : 'cursor-ns-resize')}>
            <span className="flex-1 pl-2 text-[14px] font-semibold">Transcript</span>
            <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setOpen(false)} className="size-8 rounded-[8px] hover:bg-muted flex items-center justify-center text-secondary cursor-pointer" title="Close transcript"><Ic icon={ChevronDown} /></button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto thin-scroll px-4 pb-6">
            {groups.map((g) => (
              <div key={g.title} className="mb-3">
                {g.title && <div className="text-[12px] font-medium px-2 pt-1 mb-1 text-secondary">{g.title}</div>}
                {g.lines.map((l) => {
                  const on = lines.indexOf(l) === cur
                  return (
                    <button key={l.t} ref={on ? curRef : undefined} onClick={() => seek(l.t)} className={cx('w-full flex gap-4 px-2 py-1.5 rounded-[6px] text-left transition-colors', on ? 'bg-rec-subtle' : 'hover:bg-subtle')}>
                      <span className={cx('font-mono text-[12px] w-10 shrink-0 pt-[2px] tnum', on ? 'text-rec' : 'text-secondary')}>{fmt(l.t)}</span>
                      <span className="text-[14px] leading-[21px]">{l.text}</span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  </>)
}

/* ============ Transcript: not shown for now (Ihor, Dec 3), kept for when it gets a new place ============ */
export { Transcript, TranscriptLoading }
const languages = ['English (original)', 'Ukrainian', 'German', 'Spanish', 'French']
type Line = { t: number; text: string }
function Transcript({ it, t, seek }: { it: Item; t: number; seek: (t: number) => void }) {
  const lines = transcriptFor(it)
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState(languages[0])
  const [langMenu, setLangMenu] = useState(false)
  const [translating, setTranslating] = useState(false)
  const toast = useToast()
  const n = it.chapters.length
  const ci = n ? chapterAt(it, t) : -1
  let cur = 0; lines.forEach((l, i) => { if (l.t <= t) cur = i })
  const inChapter = (l: Line, i: number) => l.t >= it.chapters[i].start && l.t < chEnd(it, i)
  const shown = n ? lines.filter((l) => inChapter(l, ci)) : open ? lines : lines.slice(0, 4)
  const pick = (l: string) => { setLang(l); if (l !== languages[0]) { setTranslating(true); setTimeout(() => setTranslating(false), 900) } }
  const row = (l: Line) => {
    const on = lines.indexOf(l) === cur
    return (
      <button key={l.t} onClick={() => seek(l.t)} className={cx('w-full flex gap-4 px-2 py-1.5 rounded-[6px] text-left transition-colors', on ? 'bg-rec-subtle' : 'hover:bg-subtle')}>
        <span className={cx('font-mono text-[12px] w-10 shrink-0 pt-[2px] tnum', on ? 'text-rec' : 'text-secondary')}>{fmt(l.t)}</span>
        <span className="text-[14px] leading-[21px]">{l.text}</span>
      </button>
    )
  }
  return (
    <section>
      <div className="flex items-center gap-1">
        <h2 className="text-[18px] font-semibold flex-1">Transcript</h2>
        <div className="relative">
          <button onClick={() => setLangMenu(!langMenu)} className={cx('h-8 px-2 rounded-[8px] hover:bg-muted flex items-center gap-1.5 text-[13px]', langMenu && 'bg-muted')} title="Translate">
            <Ic icon={Languages} />{lang !== languages[0] && <span className="font-medium">{lang}</span>}
          </button>
          <AnimatePresence>{langMenu && <Menu className="right-0 top-9" width={200} onClose={() => setLangMenu(false)} items={languages.map((l) => ({ label: l, checked: l === lang, onClick: () => pick(l) }))} />}</AnimatePresence>
        </div>
        <button onClick={() => { navigator.clipboard?.writeText(lines.map((l) => `${fmt(l.t)} ${l.text}`).join('\n')).catch(() => {}); toast({ text: 'Transcript copied' }) }} className="size-8 rounded-[8px] hover:bg-muted flex items-center justify-center" title="Copy transcript"><Ic icon={Copy} /></button>
      </div>
      {lang !== languages[0] && (
        <div className="mt-2 text-[12px] text-secondary flex items-center gap-1.5">
          {translating ? <><Spinner size={13} />Translating to {lang}…</> : <>Translated from English by Snaplore · <button className="text-link" onClick={() => setLang(languages[0])}>Show original</button></>}
        </div>
      )}
      <div className={cx('mt-3 -mx-2 transition-opacity', translating && 'opacity-40')}>
        {open && n ? it.chapters.map((c, i) => (
          <div key={c.id} className="mb-3">
            <div className={cx('text-[12px] font-medium px-2 mb-1', i === ci ? 'text-rec' : 'text-secondary')}>{i + 1}. {c.title}</div>
            {lines.filter((l) => inChapter(l, i)).map(row)}
          </div>
        )) : (
          <>
            {n > 0 && <div className="text-[12px] font-medium px-2 mb-1 text-rec">{ci + 1}. {it.chapters[ci].title}</div>}
            {shown.map(row)}
          </>
        )}
      </div>
      <button onClick={() => setOpen(!open)} className="mt-2 h-8 flex items-center gap-1.5 text-[13px] font-medium text-secondary hover:text-ink">
        <Ic icon={ChevronDown} className={cx('transition-transform', open && 'rotate-180')} />{open ? 'Show less' : 'Show full transcript'}
      </button>
    </section>
  )
}

/* Text arriving word by word with a coral caret (P06). Caret blinks once typing stops. */
function TypeIn({ text }: { text: string }) {
  const words = text.split(' ')
  const [k, setK] = useState(0)
  useInterval(() => setK((v) => Math.min(words.length, v + 1)), k < words.length ? 90 : null)
  return <>{words.slice(0, k).join(' ')}<span className={cx('type-caret', k >= words.length && 'blink')} aria-hidden /></>
}
function Skeleton({ widths, time }: { widths: number[]; time?: boolean }) {
  return (
    <div className="flex flex-col">
      {widths.map((w, i) => (
        <div key={i} className="h-6 flex items-center gap-4">
          {time && <span className="w-8 h-3 rounded-full bg-muted shrink-0" />}
          <span className="h-3 rounded-full bg-muted" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  )
}

function TranscriptLoading() {
  return (
    <section>
      <div className="flex items-center gap-1">
        <h2 className="text-[18px] font-semibold flex-1">Transcript</h2>
        <span className="size-8 flex items-center justify-center text-disabled" title="Available when the transcript is ready"><Ic icon={Languages} /></span>
        <span className="size-8 flex items-center justify-center text-disabled" title="Available when the transcript is ready"><Ic icon={Copy} /></span>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[14px] text-secondary"><Ring size={14} />Generating the transcript. This usually takes under a minute.</div>
      <div className="mt-3"><Skeleton time widths={[60, 76, 52, 68]} /></div>
    </section>
  )
}

/* ============ Comments (under the video and the article) ============ */
export function Comments({ it, t, seek, signedOut, article }: { it: Item; t: number; seek?: (t: number) => void; signedOut: boolean; article?: boolean }) {
  const readOnly = useStore((s) => (s.sim.viewer || s.sim.signedOut) && roleOf(it) === 'view')
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const [replyTo, setReplyTo] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [replies, setReplies] = useState<Record<string, { id: string; text: string }[]>>({})
  const toast = useToast()
  const post = () => {
    if (!text.trim()) return
    updateItem(it.id, { comments: [...it.comments, { id: 'k' + Date.now(), who: me.id, at: t, text, ago: 'now' }], commentCount: it.commentCount + 1 })
    setText('')
  }
  const sendReply = (id: string) => { if (!reply.trim()) return; setReplies((rs) => ({ ...rs, [id]: [...(rs[id] ?? []), { id: 'r' + Date.now(), text: reply }] })); setReplyTo(null) }
  const count = it.comments.length
  /* Empty state prompts (Ihor Dec 21, D9): each one puts you in the field with its own start */
  const fieldRef = useRef<HTMLTextAreaElement>(null)
  const [lead, setLead] = useState<string | null>(null)
  const start = (line: string, mention?: boolean) => { setLead(line); if (mention && !text.startsWith('@')) setText('@' + text); fieldRef.current?.focus() }
  return (
    <section>
      <h2 className="text-[18px] font-semibold">Comments <span className="text-secondary font-normal">{count}</span></h2>
      {readOnly ? <div className="mt-3 rounded-[12px] bg-subtle p-4"><div data-readonly="comments" className="flex items-center gap-2.5 text-[13px] text-secondary"><Ic icon={Lock} size={15} /><span>Only reviewers can comment here.</span></div></div> : signedOut ? (
        <div className="mt-3 rounded-[12px] bg-subtle p-4 flex items-center gap-3">
          <span className="flex-1 text-[14px] text-secondary">Sign up to leave a comment.</span>
          <Btn size="sm" kind="primary" onClick={() => set({ signup: 'comment' })}>Sign up</Btn>
        </div>
      ) : (
        <div className={cx('mt-3 rounded-[12px] border p-3 transition-colors', focus ? 'border-rec-bright' : 'border-line-strong')}>
          <textarea ref={fieldRef} value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) post() }}
            placeholder={article ? `${lead ?? 'Add a comment'}…` : `${lead ?? 'Add a comment'} at ${fmt(t)}…`} rows={3} className="w-full outline-none resize-none text-[14px] placeholder:text-secondary" />
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-secondary flex items-center gap-1.5"><Avatar person={me} size={18} />{!article && <>at <span className="font-mono text-rec">{fmt(t)}</span></>}</span>
            <Btn size="sm" kind={text.trim() ? 'accent' : 'secondary'} disabled={!text.trim()} onClick={post}>Comment</Btn>
          </div>
        </div>
      )}
      {count === 0 && !signedOut && !readOnly && (
        <div data-empty="starter" className="mt-4">
          <div className="es-in text-[14px] text-secondary">No comments yet. Start with one of these.</div>
          <Prompts row from={1} className="mt-1.5" items={[
            { icon: <Ic icon={MessageSquare} />, label: 'Ask a question', onClick: () => start('Ask a question') },
            article ? { icon: <Ic icon={Pencil} />, label: 'Suggest a change', onClick: () => start('Suggest a change') }
              : { icon: <Ic icon={Clock} />, label: <>Leave a note at <span className="tnum">{fmt(t)}</span></>, onClick: () => start('Leave a note') },
            { icon: <Ic icon={AtSign} />, label: 'Mention a teammate', onClick: () => start('Add a comment', true) },
          ]} />
        </div>
      )}
      {count > 0 && (
        <div className="mt-5 flex flex-col gap-5">
          <AnimatePresence initial={false}>
            {it.comments.map((c) => (
              <motion.div key={c.id} layout initial={{ opacity: 0, y: -6, filter: 'blur(2px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }} className="flex gap-3">
                <Avatar person={people[c.who]} size={32} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold">{people[c.who].name}</span>
                    {seek && <button onClick={() => seek(c.at)} className="h-5 px-1.5 rounded-[4px] bg-rec-subtle text-rec font-mono text-[12px] hover:bg-[#f8d5cf]">{fmt(c.at)}</button>}
                    <span className="text-[12px] text-secondary">{c.ago}</span>
                    <span className="flex-1" />
                    {c.who === me.id && !signedOut && (
                      <div className="relative">
                        <button onClick={() => setMenu(menu === c.id ? null : c.id)} className="size-7 rounded-[6px] hover:bg-muted flex items-center justify-center" aria-label="Comment menu"><Ic icon={MoreHorizontal} /></button>
                        <AnimatePresence>{menu === c.id && (
                          <Menu className="right-0 top-8" width={160} onClose={() => setMenu(null)} items={[
                            { label: 'Edit', icon: Pencil, onClick: () => { setText(c.text); updateItem(it.id, { comments: it.comments.filter((x) => x.id !== c.id) }) } },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => { const before = { comments: it.comments, commentCount: it.commentCount }; updateItem(it.id, { comments: it.comments.filter((x) => x.id !== c.id), commentCount: Math.max(0, it.commentCount - 1) }); toast({ text: 'Comment deleted', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, before) } }) } },
                          ]} />
                        )}</AnimatePresence>
                      </div>
                    )}
                  </div>
                  {c.quote && <div className="mt-1 pl-2.5 border-l-2 border-warning/40 text-[13px] leading-[18px] text-secondary line-clamp-2">{c.quote}</div>}
                  <div className="text-[14px] mt-1 leading-[20px]">{c.text}</div>
                  {!signedOut && !readOnly && <button onClick={() => { setReplyTo(replyTo === c.id ? null : c.id); setReply('') }} className="text-[12px] text-rec mt-1.5 hover:text-rec-hover font-medium">Reply</button>}
                  {(replies[c.id] ?? []).map((r) => (
                    <div key={r.id} className="flex gap-2.5 mt-3">
                      <Avatar person={me} size={24} />
                      <div><span className="text-[13px] font-semibold">{me.name}</span> <span className="text-[12px] text-secondary">now</span><div className="text-[14px] leading-[20px]">{r.text}</div></div>
                    </div>
                  ))}
                  {replyTo === c.id && (
                    <div className="mt-2 flex gap-2">
                      <input autoFocus value={reply} onChange={(e) => setReply(e.target.value)} placeholder={`Reply to ${people[c.who].name.split(' ')[0]}…`}
                        onKeyDown={(e) => { if (e.key === 'Enter') sendReply(c.id); if (e.key === 'Escape') setReplyTo(null) }}
                        className="flex-1 h-9 rounded-[8px] border border-line-strong px-3 text-[14px] outline-none focus:border-rec-bright" />
                      <Btn size="sm" kind={reply.trim() ? 'accent' : 'secondary'} disabled={!reply.trim()} className="h-9" onClick={() => sendReply(c.id)}>Reply</Btn>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </section>
  )
}

/* ============ Article ============ */
/* Figma F02: four-part format switch in the header left (Segmented control, 336 x 40). */
function FormatSwitch({ value, onChange }: { value: Format; onChange: (f: Format) => void }) {
  return (
    <div className="w-[336px] h-10 p-[3px] rounded-[10px] bg-muted flex gap-0.5 relative z-10" role="tablist" aria-label="Format">
      {FORMATS.map(([f, label]) => (
        <button key={f} role="tab" aria-selected={value === f} onClick={() => onChange(f)}
          className={cx('flex-1 relative rounded-[8px] text-[14px] font-medium flex items-center justify-center transition-colors', value === f ? 'text-ink' : 'text-secondary hover:text-ink')}>
          {value === f && <motion.span layoutId="format-pill" transition={T.ui} className="absolute inset-0 rounded-[8px] bg-white shadow-segment" />}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  )
}

function ArticleView({ it, hasVideo, onClip, owner, rate, voice }: { it: Item; hasVideo: boolean; onClip: (t: number) => void; signedOut: boolean; owner: boolean; rate?: boolean; voice?: string }) {
  const n = it.chapters.length
  /* AI voice-over (doc G3, Figma V5): a guide's chapters can be listened to from the Article, one after another */
  const listen = useArticleListen(it)
  const [cur, setCur] = useState(0)
  const refs = useRef<(HTMLElement | null)[]>([])
  const root = useRef<HTMLDivElement>(null)
  const sections = [...(it.before ? ['Before you start'] : []), ...it.chapters.map((c, i) => `${i + 1}. ${c.title}`)]
  useEffect(() => {
    const sc = root.current?.closest('.overflow-y-auto') as HTMLElement | null
    if (!sc) return
    const fn = () => { let c = 0; refs.current.forEach((r, i) => { if (r && r.getBoundingClientRect().top < sc.getBoundingClientRect().top + 160) c = i }); setCur(c) }
    sc.addEventListener('scroll', fn); return () => sc.removeEventListener('scroll', fn)
  }, [])
  if (it.kind === 'article') return <ArticleOnly it={it} />
  if (it.article === false && !it.writing) return (
    <GeneratePlaceholder icon={<Ic icon={FileText} size={18} />} title="No article yet" busyText=""
      text={owner ? 'Snaplore can write a step-by-step article from this video, with a screenshot for each part.' : 'This video doesn’t have an article.'}
      cta="Generate article" onGenerate={owner ? () => generateArticle(it.id) : undefined} />
  )
  const intro = [it.intro, hasVideo && n ? it.clipNote : null].filter(Boolean).join(' ')
  const off = it.before ? 1 : 0
  /* P06: while the guide is being made, finished sections show, the current one types in, the rest is skeleton */
  const gen = it.guideGen
  const written = gen?.phase === 'article' ? gen.done : n
  const reg = (idx: number) => (el: HTMLElement | null) => { refs.current[idx] = el }

  return (
    /* Article centred in the content area; "On this page" sits in the left gutter, which gives way first when the comments
       panel opens, so the text glides over without rewrapping (from a 1440 window up). No "Watch the video" card (Ihor, Dec 3). */
    <div ref={root} className="grid grid-cols-[minmax(200px,1fr)_minmax(0,720px)_minmax(0,1fr)] px-6">
      {n > 0 ? (
        <nav className="w-full max-w-[244px] pr-6 justify-self-start sticky top-0 self-start pt-12">
          <div className="text-[11px] font-semibold tracking-[0.6px] text-secondary pl-3">ON THIS PAGE</div>
          {owner && <NamingLine it={it} className="pl-3" />}
          <div className="mt-2">
            {sections.map((s, i) => {
              const c = it.chapters[i - off]
              return (
                <button key={i} onClick={() => refs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className={cx('flex items-center gap-1.5 w-full text-left text-[14px] py-1.5 pl-3 border-l-2', i === cur ? 'border-rec-bright text-ink font-medium' : 'border-line text-secondary hover:text-ink')}>
                  <span className="truncate">{s}</span>{c?.unnamed && it.naming && <Ring />}
                </button>
              )
            })}
          </div>
        </nav>
      ) : <div />}
      <article className="pt-10 pb-24 min-w-0">
        {/* no space above the title (Ihor Dec 10): the header already carries the path */}
        {it.entity === 'guide' && <OutdatedBanner it={it} owner={owner} className="mb-6" />}
        <h1 className="text-[36px] font-semibold tracking-[-0.54px] leading-[44px]">{it.title}</h1>
        <Byline it={it} meta={`Updated ${it.date} · ${it.views} views`} />
        <p className="text-[16px] text-secondary leading-[26px] mt-5">{intro || 'A written version of the recording.'}</p>
        {it.before && (
          <section ref={reg(0)} className="mt-8 rounded-[12px] bg-subtle p-5 scroll-mt-6">
            <div className="text-[14px] font-semibold">Before you start</div>
            <p className="text-[14px] leading-[22px] mt-1.5">{it.before}</p>
          </section>
        )}
        {it.writing || gen?.phase === 'chapters' ? (
          <div className="mt-10">
            <div className="flex items-center gap-2 text-[14px] text-secondary"><Ring size={14} />{gen ? 'Finding the chapters first. Then each one becomes a section.' : 'Writing the article from your recording. About a minute.'}</div>
            {[0, 1, 2].map((k) => <div key={k} className="mt-5"><Skeleton time widths={[60, 100, 52, 70]} /></div>)}
          </div>
        ) : (n ? it.chapters : [{ id: 'all', title: '', start: 0, img: it.img } as Chapter]).map((c, i) => i > written ? (
          <section key={c.id} className="mt-10" aria-hidden>
            <div className="h-5 w-1/3 rounded-full bg-muted" />
            <div className="mt-5"><Skeleton widths={[92, 100, 64]} /></div>
            <div className="mt-4 aspect-[720/383] rounded-[12px] bg-subtle" />
          </section>
        ) : i === written && gen ? (
          <section key={c.id} className="mt-10">
            <h2 className="text-[22px] leading-[30px] tracking-[-0.11px] font-semibold flex items-center gap-3"><span className="size-7 rounded-[6px] bg-rec-subtle text-rec text-[14px] flex items-center justify-center">{i + 1}</span>{c.title}</h2>
            <p className="text-[17px] leading-[28px] mt-3"><TypeIn key={c.id} text={c.desc ?? 'Follow along on screen, then move on to the next part.'} /></p>
            <div className="flex items-center gap-2 text-[13px] text-secondary mt-4"><Ring size={14} />Writing section {i + 1} of {n}</div>
          </section>
        ) : (
          <section key={c.id} ref={n ? reg(off + i) : undefined} className="mt-10 scroll-mt-6">
            {n > 0 && <h2 className="text-[22px] leading-[30px] tracking-[-0.11px] font-semibold flex items-center gap-3"><span className="size-7 rounded-[6px] bg-rec-subtle text-rec text-[14px] flex items-center justify-center">{i + 1}</span>{c.title}
              {voice && hasVideo && <ListenPill playing={listen.ci === i && !listen.paused} t={listen.ci === i ? listen.t : 0} onClick={() => listen.toggle(i)} />}</h2>}
            <p className={cx('text-[17px] leading-[28px] mt-3 transition-[padding,border-color]', voice && listen.ci === i && 'border-l-2 border-rec-bright pl-3.5')}>{c.desc ?? (n ? 'Follow along on screen, then move on to the next part.' : 'This recording has no chapters, so the article is one section.')}</p>
            {blocksOf(c).map((b) => b.kind === 'callout' ? <div key={b.id} className="mt-3"><CalloutView tone={b.tone} text={b.text} /></div> : (
              <div key={b.id} className="mt-3 rounded-[8px] bg-subtle border border-line px-3 py-2.5">
                <div className="text-[13px] text-secondary">{b.label}</div>
                <div className="font-mono text-[13px] mt-1">{b.value}</div>
              </div>
            ))}
            <div className="relative mt-4 aspect-[720/383] rounded-[12px] overflow-hidden border border-[#19181829]">
              <img src={c.img} className="size-full object-cover object-top" />
              {hasVideo && (
                <button onClick={() => onClip(c.start)} className="absolute left-3 bottom-3 h-7 pl-2 pr-2.5 rounded-full bg-inverse text-white text-[12px] font-medium flex items-center gap-1.5 hover:bg-inverse-hover">
                  <PlayIcon size={14} />Play clip · {fmt((n ? chEnd(it, i) : it.duration) - c.start)}
                </button>
              )}
            </div>
          </section>
        ))}
        {rate && <div className="mt-10"><HelpfulCard it={it} place="article" /></div>}
      </article>
      {voice && <ListenBar it={it} l={listen} voice={voice} />}
    </div>
  )
}

/* ============ Slides (Figma SA 1009:85205 deck viewer, SD 1009:85493 present) ============ */
/* One chapter = one slide (the chapter's screenshot). Moving through slides moves the shared position,
   so switching back to Guide or Video lands on the same chapter. ← → keys, P to present, Esc to leave. */
function SlidesView({ it, t, onSlide, onClip, owner }: { it: Item; t: number; onSlide: (t: number) => void; onClip: (t: number) => void; owner: boolean }) {
  const n = it.chapters.length
  if (it.guideGen) return <SlidesMaking it={it} />
  if (!n) return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll">
      <GeneratePlaceholder icon={<Ic icon={Presentation} size={18} />} title="No slides yet" busyTitle="Generating slides"
        text={owner ? 'Snaplore can make one slide per chapter. It finds the chapters first.' : 'This video doesn’t have slides.'}
        cta="Generate slides" busy={it.chaptering} busyText="Finding the chapters in your video…" onGenerate={owner ? () => generateChapters(it.id) : undefined} />
    </div>
  )
  return <Slides it={it} t={t} onSlide={onSlide} onClip={onClip} />
}
/* P07: slides fill in one by one while the guide is being made. Made = real slide, current = skeleton + spinner,
   the rest wait. Before the slides start (chapters / article) every tile waits. */
function SlidesMaking({ it }: { it: Item }) {
  const gen = it.guideGen!
  const n = it.chapters.length
  const made = gen.phase === 'slides' ? gen.done : 0
  const tiles = n ? it.chapters : Array.from({ length: 4 }, (_, i) => ({ id: `w${i}`, title: '', img: '' }) as unknown as Chapter)
  const note = gen.phase === 'slides' ? `${made} of ${n} ready` : gen.phase === 'article' ? 'Starts after the article' : 'Starts after the chapters'
  return (
    <div className="flex-1 min-h-0 overflow-y-auto thin-scroll">
      <div className="max-w-[960px] px-12 pt-10 pb-16">
        <div className="flex items-baseline gap-2.5"><h2 className="text-[24px] font-bold tracking-[-0.3px]">Slides</h2><span className="font-mono text-[12px] text-secondary">{note}</span></div>
        <div className="grid grid-cols-3 gap-4 mt-6">
          {tiles.map((c, i) => {
            const st = gen.phase === 'slides' && i < made ? 'ready' : gen.phase === 'slides' && i === made ? 'working' : 'waiting'
            return (
              <div key={c.id} className={cx('relative aspect-video rounded-[10px] border border-line overflow-hidden', st === 'ready' ? 'bg-white' : 'bg-subtle')}>
                {st === 'ready' ? (
                  <motion.div initial={{ opacity: 0, filter: 'blur(4px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.3, ease: EASE_OUT }} className="absolute inset-0">
                    <img src={c.img} className="size-full object-cover object-top" />
                    <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-black/60 to-transparent text-white text-[13px] font-medium truncate">{i + 1}. {c.title}</div>
                  </motion.div>
                ) : st === 'working' ? (
                  <div className="absolute inset-0 p-5 flex flex-col gap-2.5">
                    <span className="h-3.5 w-3/5 rounded-full bg-muted" /><span className="h-2 w-2/5 rounded-full bg-muted mt-2" /><span className="h-2 w-1/2 rounded-full bg-muted" /><span className="h-2 w-1/3 rounded-full bg-muted" />
                    <span className="absolute right-3 bottom-3"><Ring size={16} /></span>
                  </div>
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center"><StepIcon s="waiting" /></span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
function Slides({ it, t, onSlide, onClip }: { it: Item; t: number; onSlide: (t: number) => void; onClip: (t: number) => void }) {
  const n = it.chapters.length
  const slides = n
    ? it.chapters.map((c, i) => ({ title: c.title, start: c.start, len: chEnd(it, i) - c.start, img: c.img, desc: c.desc }))
    : [{ title: it.title, start: 0, len: it.duration, img: it.img, desc: it.intro }]
  const i = n ? chapterAt(it, t) : 0
  const s = slides[i]
  const [present, setPresent] = useState(false)
  const [dir, setDir] = useState(1)
  const toast = useToast()
  const goTo = (k: number) => { if (k < 0 || k >= slides.length || k === i) return; setDir(k > i ? 1 : -1); onSlide(slides[k].start) }
  useKey((e) => {
    if (e.key === 'ArrowRight' || (present && e.key === ' ')) { e.preventDefault(); goTo(i + 1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(i - 1) }
    if (e.key === 'p') setPresent((v) => !v)
    if (e.key === 'Escape' && present) setPresent(false)
  })
  const author = people[it.owner]
  const Img = ({ className }: { className?: string }) => (
    <AnimatePresence mode="popLayout" initial={false} custom={dir}>
      <motion.img key={s.img + i} src={s.img} alt={s.title} custom={dir}
        initial={{ opacity: 0, x: dir * 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -24, transition: { duration: 0.12 } }}
        transition={T.ui} className={cx('absolute inset-0 size-full object-cover object-top', className)} />
    </AnimatePresence>
  )
  /* Slides layout (Ihor Dec 11, SL1): a narrow 140px rail on the LEFT lists every slide as a 112px thumb with its
     number in a badge (coral + coral ring = current). The current slide fills the rest. ← → still step through them. */
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => { listRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [i])
  return (
    <div className="flex-1 min-h-0 flex">
      <aside className="w-[140px] shrink-0 border-r border-divider flex flex-col min-h-0" aria-label="Slides">
        <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto thin-scroll px-[14px] pt-4 pb-6 flex flex-col gap-3">
          {slides.map((x, k) => (
            <button key={k} onClick={() => goTo(k)} aria-label={`Slide ${k + 1}: ${x.title}`} title={x.title} aria-current={k === i}
              className="group press relative shrink-0 w-[112px] aspect-video rounded-[6px] bg-muted">
              <img src={x.img} alt="" className="absolute inset-0 size-full rounded-[6px] object-cover object-top" />
              <span className={cx('absolute rounded-[6px] pointer-events-none transition-shadow', k === i ? '-inset-[2px] rounded-[8px] shadow-[inset_0_0_0_2px_var(--color-rec)]' : 'inset-0 shadow-[inset_0_0_0_1px_var(--color-line)] group-hover:shadow-[inset_0_0_0_1px_var(--color-line-strong)]')} />
              <span className={cx('absolute left-1 bottom-1 min-w-4 h-4 px-1 rounded-[4px] grid place-items-center text-[11px] leading-none font-medium tnum',
                k === i ? 'bg-rec text-white' : 'bg-canvas text-ink shadow-[inset_0_0_0_1px_var(--color-line)]')}>{k + 1}</span>
            </button>
          ))}
        </div>
      </aside>
      <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
        {/* Slide scales with the page (Ihor Dec 11): as wide as fits, but never taller than the space left under the
            meta row and above the title/description, so the whole block fills the screen without scrolling. */}
        <div className="mx-auto px-8 pt-6 pb-8" style={{ maxWidth: 'max(624px, calc((100dvh - 258px) * 16 / 9 + 64px))' }}>
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div data-tip={it.title} className="text-[14px] font-semibold truncate">{it.title}</div>
              <div className="text-[12px] text-secondary mt-0.5">{slides.length} {slides.length === 1 ? 'slide' : 'slides'} · {author.name} · Updated {it.date}</div>
            </div>
            <Btn icon={Download} onClick={() => toast({ text: 'PDF download started', icon: Download })}>Download PDF</Btn>
            <Btn icon={Maximize} onClick={() => setPresent(true)} data-tip="Present" data-kbd="P">Present</Btn>
          </div>
          <div className="relative mt-5 aspect-video rounded-[12px] overflow-hidden border border-line bg-subtle shadow-[0_1px_2px_rgb(15_18_26/0.06),0_4px_12px_rgb(15_18_26/0.06)]">
            <Img />
          </div>
          <div className="flex items-start gap-6 mt-5">
            <div className="flex-1 min-w-0">
              <div className="text-[12px] text-secondary">Slide {i + 1} of {slides.length}</div>
              <div className="text-[18px] font-semibold mt-1.5">{s.title}</div>
              {s.desc && <p className="text-[14px] leading-[22px] text-secondary mt-1.5 max-w-[640px]">{s.desc}</p>}
            </div>
            <div className="flex items-center gap-2">
              <Btn size="sm" onClick={() => onClip(s.start)} className="gap-1.5"><PlayIcon size={12} color="currentColor" />Play clip · {fmt(s.len)}</Btn>
              {slides.length > 1 && <>
                <button aria-label="Previous slide" title="Previous slide (←)" disabled={i === 0} onClick={() => goTo(i - 1)}
                  className="press h-8 w-9 rounded-[8px] border border-line-strong bg-canvas grid place-items-center hover:bg-subtle disabled:opacity-40 disabled:pointer-events-none"><Ic icon={ChevronLeft} size={16} /></button>
                <button aria-label="Next slide" title="Next slide (→)" disabled={i === slides.length - 1} onClick={() => goTo(i + 1)}
                  className="press h-8 w-9 rounded-[8px] border border-line-strong bg-canvas grid place-items-center hover:bg-subtle disabled:opacity-40 disabled:pointer-events-none"><Ic icon={ChevronRight} size={16} /></button>
              </>}
            </div>
          </div>
        </div>
      </div>
      <AnimatePresence>
        {present && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={T.ui}
            className="absolute inset-0 z-[60] bg-inverse flex flex-col items-center justify-center gap-8 p-10">
            <div className="relative w-full max-w-[1280px] aspect-video rounded-[8px] overflow-hidden max-h-[calc(100%-96px)]">
              <Img />
            </div>
            <div className="flex items-center gap-1 h-11 px-2 rounded-[12px] bg-inv-control text-white">
              <PTip label="Previous slide" k="←"><button disabled={i === 0} onClick={() => goTo(i - 1)} className={CTL_P} aria-label="Previous slide"><Ic icon={ChevronLeft} /></button></PTip>
              <span className="font-mono text-[14px] font-semibold tabular-nums px-1">{i + 1} / {slides.length}</span>
              <PTip label="Next slide" k="→"><button disabled={i === slides.length - 1} onClick={() => goTo(i + 1)} className={CTL_P} aria-label="Next slide"><Ic icon={ChevronRight} /></button></PTip>
              <span className="w-px h-5 bg-white/25 mx-1.5" />
              <span data-tip={s.title} className="text-[13px] font-medium px-1 max-w-[320px] truncate">{s.title}</span>
              <span className="w-px h-5 bg-white/25 mx-1.5" />
              <PTip label="Play clip"><button onClick={() => { setPresent(false); onClip(s.start) }} className={CTL_P} aria-label="Play clip"><PlayIcon size={14} /></button></PTip>
              <PTip label="Exit" k="Esc" align="end"><button onClick={() => setPresent(false)} className={CTL_P} aria-label="Exit present"><Ic icon={Minimize} /></button></PTip>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
const CTL_P = 'press size-8 rounded-[8px] flex items-center justify-center hover:bg-inv-control-hover active:bg-inv-control-pressed disabled:opacity-40 disabled:pointer-events-none'

function ArticleOnly({ it }: { it: Item }) {
  return (
    <article className="max-w-[720px] mx-auto px-6 pt-10 pb-24">
      <h1 className="text-[36px] font-semibold tracking-[-0.54px] leading-[44px]">{it.title}</h1>
      <Byline it={it} meta={`Updated ${it.date} · ${it.readTime ?? 3} min read`} />
      {it.intro && <p className="text-[16px] text-secondary leading-[26px] mt-5">{it.intro}</p>}
      {it.sections ? it.sections.map((x, i) => (
        <section key={x.h} className="mt-10">
          <h2 className="text-[22px] leading-[30px] tracking-[-0.11px] font-semibold flex items-center gap-3"><span className="size-7 rounded-[6px] bg-rec-subtle text-rec text-[14px] flex items-center justify-center">{i + 1}</span>{x.h}</h2>
          <p className="text-[17px] leading-[28px] mt-3">{x.p}</p>
          {x.img && <div className="mt-4 aspect-[720/383] rounded-[12px] overflow-hidden border border-[#19181829]"><img src={x.img} className="size-full object-cover object-top" /></div>}
        </section>
      )) : ['How plans are billed', 'Changing seats mid-cycle', 'Invoices and receipts'].map((h, i) => (
        <div key={h} className="mt-8"><h2 className="text-[22px] leading-[30px] font-semibold">{h}</h2>
          <p className="text-[17px] leading-[28px] mt-3">{['Every plan is billed per seat, monthly or yearly. The first invoice covers the seats you start with; later changes are prorated to the day.', 'Add a seat and you pay for the rest of the cycle right away. Remove one and the credit shows up on your next invoice.', 'Invoices are emailed to the billing contact and stay in Settings › Billing as PDFs.'][i]}</p></div>
      ))}
    </article>
  )
}

/* ============ What a recipient sees when the link is limited or off ============ */
function GateScreen({ gate, it }: { gate: NonNullable<Gate>; it: Item }) {
  const [sent, setSent] = useState(false)
  const owner = people[it.owner]
  const copy = {
    signin: { icon: Lock, title: 'Sign in to view this guide', body: 'Only people at Acme can open this link. Sign in with your work account to continue.' },
    noaccess: { icon: Lock, title: 'You need access to this guide', body: `You’re signed in as sam@gmail.com. Ask ${owner.name} for access, or switch to the account that was invited.` },
    off: { icon: Link2Off, title: 'This link no longer works', body: 'The owner turned off this link, or the guide was moved. Ask them for a new one.' },
  }[gate]
  const enter = () => set((s) => ({ gate: null, sim: { ...s.sim, viewer: true, signedOut: false } }))
  return (
    <div className="absolute inset-0 flex flex-col bg-subtle">
      <div className="h-[52px] px-6 flex items-center bg-white border-b border-divider shrink-0"><Logo height={22} /></div>
      <div className="flex-1 flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }} className="w-[420px] bg-white rounded-[16px] border border-line shadow-menu p-8 text-center">
          <span className="mx-auto size-11 rounded-[12px] bg-muted flex items-center justify-center"><Ic icon={copy.icon} size={20} /></span>
          <div className="text-[20px] font-semibold mt-4">{copy.title}</div>
          <p className="text-[14px] text-secondary leading-[21px] mt-2">{copy.body}</p>
          <div className="flex flex-col gap-2 mt-6">
            {gate === 'signin' && <><Btn kind="primary" onClick={enter}>Sign in</Btn><Btn onClick={enter}>Use another account</Btn></>}
            {gate === 'noaccess' && (sent
              ? <div className="h-10 rounded-[8px] bg-success-subtle text-success text-[14px] font-medium flex items-center justify-center gap-2"><Ic icon={Check} />Request sent to {owner.name.split(' ')[0]}</div>
              : <><Btn kind="primary" onClick={() => setSent(true)}>Request access</Btn><Btn onClick={enter}>Switch account</Btn></>)}
            {gate === 'off' && <Btn kind="primary" onClick={() => { set({ gate: null }); go({ name: 'library' }) }}>Go to Snaplore</Btn>}
          </div>
        </motion.div>
      </div>
    </div>
  )
}

/* "What is a guide" tooltip on the Make a guide button (Figma VP/Guide tooltip T1b, Ihor Dec 9):
   bare glyphs (play, Aa, slide dots) on a grey stage + one title + one line. Shown on hover/focus after 300ms (.guide-tip in index.css). */
function GuideTip() {
  const glyphs: [string, React.ReactNode][] = [
    ['Video', (
      <span className="size-8 rounded-full bg-inverse grid place-items-center">
        {/* triangle centred on its bounding box, nudged right 8% of its width so it reads optically centred */}
        <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden><path d="M12.5 11.6 L20.4 16 L12.5 20.4 Z" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" /></svg>
      </span>
    )],
    ['Article', <span className="text-[28px] leading-none font-semibold tracking-[-0.04em] text-ink">Aa</span>],
    ['Slides', (
      <span className="flex items-center gap-1.5">
        <span className="size-[7px] rounded-full bg-n300" /><span className="size-[7px] rounded-full bg-ink" /><span className="size-[7px] rounded-full bg-n300" />
      </span>
    )],
  ]
  return (
    <div id="guide-tip" role="tooltip" className="guide-tip absolute left-1/2 top-full mt-2 w-[300px] -ml-[150px] bg-canvas border border-line rounded-[12px] shadow-popup p-3 flex flex-col gap-3 text-left">
      <div className="bg-subtle rounded-[8px] pt-[18px] pb-3.5 px-3 flex justify-center">
        {glyphs.map(([label, g]) => (
          <div key={label} className="w-[84px] flex flex-col items-center gap-2">
            <span className="h-10 grid place-items-center">{g}</span>
            <span className="text-[12px] font-medium text-secondary">{label}</span>
          </div>
        ))}
      </div>
      <div className="px-1 pb-1 flex flex-col gap-1">
        <div className="text-[14px] font-semibold text-ink">One recording, three formats</div>
        <div className="text-[13px] leading-[18px] text-secondary">A guide adds an article and slides, made from your chapters. Share whichever fits.</div>
      </div>
    </div>
  )
}

/* Hover-to-edit text (Video page, Ihor Dec 9). Rest: plain text. Hover: soft wash + pencil at the end. Click: the same text
   becomes a field in place (coral focus ring), Enter saves (⌘↵ for multi-line), Esc cancels, clicking away saves. */
function InlineEdit({ value, onSave, view, className, placeholder, single, label, editing: ext, setEditing: setExt }: {
  value: string; onSave: (v: string) => void; view: (v: string, pen: React.ReactNode) => React.ReactNode; className?: string; placeholder?: string; single?: boolean; label: string
  editing?: boolean; setEditing?: (v: boolean) => void
}) {
  const [own, setOwn] = useState(false)
  const editing = ext ?? own
  const setEditing = setExt ?? setOwn
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (editing) { setDraft(value); requestAnimationFrame(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) } }) } }, [editing]) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const el = ref.current; if (el) { el.style.height = '0px'; el.style.height = el.scrollHeight + 'px' } }, [draft, editing])
  const done = (save: boolean) => { if (save && draft.trim() !== value) onSave(draft.trim()); setEditing(false) }
  if (editing) return (
    <textarea ref={ref} rows={1} value={draft} aria-label={label} placeholder={placeholder}
      onChange={(e) => setDraft(single ? e.target.value.replace(/\n/g, ' ') : e.target.value)}
      onBlur={() => done(true)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') { e.preventDefault(); done(false) }
        if (e.key === 'Enter' && (single || e.metaKey || e.ctrlKey)) { e.preventDefault(); done(true) }
      }}
      className={cx('block w-full resize-none overflow-hidden -mx-2 px-2 py-1 -my-1 rounded-[8px] bg-white outline-none border border-rec shadow-[0_0_0_3px_var(--color-rec-subtle)] text-ink', className)} style={{ width: 'calc(100% + 16px)' }} />
  )
  return (
    <button type="button" onClick={() => setEditing(true)} aria-label={label}
      className={cx('inline-edit relative block w-full text-left -mx-2 px-2 py-1 -my-1 rounded-[8px] cursor-pointer', className)} style={{ width: 'calc(100% + 16px)' }}>
      {/* Hover (Ihor Dec 9): quiet 1px outline where the field will be + coral text, pointer cursor. No pencil. */}
      {value ? view(value, null) : <span className="text-n400">{placeholder}</span>}
    </button>
  )
}
