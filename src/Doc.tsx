/* Document page + editor (Ihor Dec 15), ported from Version B's note page (src/features/note) into our look:
   Geist, DS tokens, K2 kind colours (document = blue glyph), lucide at 1.75, sentence case, no toasts after creating.
   See docs.ts for the model and the flow. */
import { AnimatePresence, motion } from 'motion/react'
import {
  Bell, BellOff, Check, ChevronDown, ChevronRight, FilePen, Loader2, CopyPlus, Eye, FileText, Globe, Lock, Undo2, Plus, Share, Download, FileDown, FolderInput, Heading, Image as ImageIcon, Link2, List, MoreHorizontal, Pencil, Search, Sparkles, Trash2, Upload, Video, X, History, RotateCcw,
} from 'lucide-react'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { IMG, people, type DocBlock, type Item } from './data'
import { Badge, Btn, Dialog, GuideIcon, Ic, KindIc, Logo, Menu, T, cx, fmt, useToast } from './ui'
import { go, set, updateItem, useStore } from './store'
import { duplicateItem } from './menuActions'
import { SharePopover, startSharePreview } from './Share'
import { Byline, Comments, HeaderCrumbs, ShareSplit } from './Watch'
import { PRESETS, UNTITLED, WRITING_MS, approve, canApprove, changedBlocks, createLinkedDocument, discardChanges, docBody, followers, saveDraft, docState, embeddable, hasChanges, isOut, isShared, linkedTo, markShared, needsApproval, pubAt, pubBody, pubTitle, publish, renameDoc, requestChanges, when, saveDocBody, sendForApproval, titleFocused, wantsTitleFocus, writeDocFromVideo, writeFromVideo, type Preset } from './docs'
import { spaceOf } from './spaceContent'
import { PresenceLayer, PresenceStack, jumpTo, usePresence } from './coedit'
import { CURRENT, RestoreDialog, VersionPanel, VersionView, pickedVersion } from './VersionHistory'
import { ensureHistory, historyOf, previousOf, restoreVersion, undoRestore } from './versions'

type PickOf = Extract<DocBlock, { kind: 'pick' }>['of']
type TextBlock = Extract<DocBlock, { kind: 'h' | 'p' | 'li' }>
const isText = (b: DocBlock): b is TextBlock => b.kind === 'h' || b.kind === 'p' || b.kind === 'li'

/* ============ The page ============ */
export function DocPage({ it, signedOut, viewer }: { it: Item; signedOut: boolean; viewer: boolean }) {
  const owner = !signedOut && !viewer
  const [more, setMore] = useState(false)
  const [share, setShare] = useState(false)
  /* Exit preview (Share › Preview) comes back here with Share open again */
  const reopenShare = useStore((s) => s.shareOpenFor === it.id)
  useEffect(() => { if (reopenShare) { setShare(true); set({ shareOpenFor: null }) } }, [reopenShare])
  const toast = useToast()
  const editorRef = useRef<EditorHandle>(null)
  const from = useStore((s) => (it.from ? s.items.find((i) => i.id === it.from && !i.trashed) : undefined))
  const body = docBody(it)
  const st = docState(it)
  const approvals = needsApproval(it)
  const reviewer = owner && st === 'waiting' && canApprove(it)
  /* Publish changes (Ihor Dec 16, Figma D01–D08): Publish only once it's shared and there are edits the link doesn't show */
  const shared = isShared(it)
  const changes = hasChanges(it)
  const changed = owner ? changedBlocks(it) : new Set<number>()
  const [publishing, setPublishing] = useState(false)
  const [discard, setDiscard] = useState(false)
  const doPublish = (notify = true) => { setPublishing(true); window.setTimeout(() => { publish(it.id, notify); setPublishing(false) }, 700) }
  const space = useStore((s) => s.spaces.find((x) => x.id === spaceOf(it)))
  /* Co-editing A (Ihor Dec 18): who else is in this document, and where their cursors are */
  const here = usePresence(it, owner)
  const bodyWrap = useRef<HTMLDivElement>(null)
  const [pulse, setPulse] = useState<{ i: number; n: number } | null>(null)
  /* Version history (Ihor Dec 18, Figma A1/A2): side panel from ···, a picked version shows read-only with its changes */
  const [hist, setHist] = useState(false)
  const [sel, setSel] = useState(CURRENT)
  const [highlight, setHighlight] = useState(true)
  const [restoring, setRestoring] = useState(false)
  const openHistory = () => { ensureHistory(it.id); setSel(CURRENT); setHist(true) }
  const picked = hist && owner ? pickedVersion(it, sel) : undefined
  const doRestore = () => {
    if (!picked) return
    const label = picked.at
    const before = restoreVersion(it.id, picked.id)
    bumpDiscard(it.id); setRestoring(false); setSel(CURRENT)
    if (before) toast({ text: `Restored the ${label.split(',')[0]} version`, icon: RotateCcw, action: { label: 'Undo', onClick: () => { undoRestore(it.id, before); bumpDiscard(it.id); set((st) => ({ items: [...st.items] })) } } })
  }
  const makeCopy = () => {
    if (!picked) return
    const nid = duplicateItem(it.id)
    if (!nid) return
    updateItem(nid, { title: `${picked.title} (copy)`, body: picked.body, owner: 'marta', shared: false, pub: undefined, state: undefined, versions: undefined, restoredFrom: undefined })
    toast({ text: `Copied the ${picked.at.split(',')[0]} version`, icon: CopyPlus, action: { label: 'Open', onClick: () => go({ name: 'watch', id: nid }) } })
  }

  /* Not out yet: a shared link or a view-only teammate gets nothing to read (Version B: drafts are the author's alone) */
  if (!owner && !isOut(it)) return (
    <div className="absolute inset-0 flex flex-col bg-subtle">
      <div className="h-[52px] px-6 flex items-center bg-white border-b border-divider shrink-0"><Logo height={22} /></div>
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-[420px] bg-white rounded-[16px] border border-line shadow-menu p-8 text-center">
          <span className="mx-auto size-11 rounded-[12px] bg-accent-subtle text-kind-doc flex items-center justify-center"><Ic icon={Lock} size={20} /></span>
          <div className="text-[20px] font-semibold mt-4">This document isn’t shared yet</div>
          <p className="text-[14px] text-secondary leading-[21px] mt-2">{people[it.owner]?.name ?? 'The author'} is still working on it. You can open it once it’s shared with you.</p>
        </div>
      </div>
    </div>
  )

  return (
    <div className="absolute inset-0 flex flex-col bg-white">
      <div className="h-[52px] px-6 flex items-center gap-2 border-b border-divider shrink-0 relative">
        {signedOut ? <span title="Snaplore"><Logo height={21} /></span> : <HeaderCrumbs it={it} owner={owner} />}
        <span className="flex-1" />
        {owner && <PresenceStack here={here} onJump={(i) => { jumpTo(bodyWrap.current, here[i].spot); setPulse((p) => ({ i, n: (p?.n ?? 0) + 1 })) }} />}
        {owner && <PublishStatus shared={shared} changes={changes} publishing={publishing} waiting={st === 'waiting'} at={pubAt(it)} quiet={!!it.pub?.quiet} told={followers(it)} draft={changes ? it.draftAt : undefined} />}
        {!signedOut && (
          <div className="relative">
            <button onClick={() => setMore(!more)} aria-label="More" className={cx('press h-8 w-9 rounded-[8px] flex items-center justify-center bg-canvas border border-line-strong hover:bg-subtle hover:border-line-hover', more && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
            <AnimatePresence>{more && (
              <Menu className="right-0 top-11" width={changes && owner ? 260 : 220} onClose={() => setMore(false)} items={owner ? [
                { label: 'Rename', icon: Pencil, onClick: () => document.getElementById('doc-title')?.focus() },
                { label: 'Copy link', icon: Link2, onClick: () => { markShared(it.id); toast({ text: 'Link copied' }) } },
                ...(changes ? [
                  { label: 'Preview published version', icon: Eye, onClick: () => startSharePreview(it.id, 'link') },
                  { label: 'Discard unpublished changes', icon: Undo2, danger: true, onClick: () => setDiscard(true) },
                ] : []),
                { label: 'Version history', icon: History, onClick: openHistory },
                { label: 'Download PDF', icon: FileDown, onClick: () => toast({ text: 'PDF downloaded', icon: Download }) },
                { label: 'Duplicate', icon: CopyPlus, onClick: () => { const nid = duplicateItem(it.id); if (nid) toast({ text: `Duplicated “${it.title}”`, icon: CopyPlus, action: { label: 'Open', onClick: () => go({ name: 'watch', id: nid }) } }) } },
                { label: 'Move to…', icon: FolderInput, onClick: () => set({ moveFor: [it.id] }) },
                { divider: true, label: '' },
                { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => { updateItem(it.id, { trashed: true }); go({ name: 'library' }); toast({ text: 'Moved to trash', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } }) } },
              ] : [
                { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
                { label: 'Download PDF', icon: FileDown, onClick: () => toast({ text: 'PDF downloaded', icon: Download }) },
              ]} />
            )}</AnimatePresence>
          </div>
        )}
        {owner && (
          <div className="relative flex items-center gap-2">
            {/* One filled button: Publish (or Send for approval) while edits wait, with Share beside it as secondary; Share otherwise */}
            {(changes && st !== 'waiting') || publishing ? (<>
              <Btn size="sm" icon={Share} onClick={() => setShare(!share)}>Share</Btn>
              <PublishSplit approvals={approvals} publishing={publishing} space={space?.id === 'me' ? undefined : space?.name}
                onPublish={(notify) => (approvals ? sendForApproval(it.id) : doPublish(notify))} onDraft={() => saveDraft(it.id)} />
            </>) : <ShareSplit onShare={() => setShare(!share)} onCopy={() => markShared(it.id)} slug={it.slug} />}
            <AnimatePresence>{share && <SharePopover item={it} onClose={() => setShare(false)} onPublish={approvals ? undefined : () => doPublish()} className="right-0 top-10" />}</AnimatePresence>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 flex">
      <div className="flex-1 min-w-0 overflow-y-auto thin-scroll">
        <article className="max-w-[720px] mx-auto px-6 pt-10 pb-24">
          {picked ? <VersionView it={it} x={picked} prev={previousOf(historyOf(it), picked.id)} highlight={highlight} /> : <>
          {owner ? <TitleField it={it} changed={changes && !!it.pub && it.pub.title !== it.title} onEnter={() => editorRef.current?.focusStart()} />
            : <h1 className="text-[36px] font-semibold tracking-[-0.54px] leading-[44px]">{pubTitle(it)}</h1>}
          <Byline it={it} meta={<>
            {owner && st === 'waiting' && <><Badge tone="warning">Waiting for review</Badge>{' '}</>}
            {/* Recipients see the published version's date; you see when you last edited and when it went out */}
            {owner && changes ? <>Edited {when(it.date)} · published {when(pubAt(it))}</> : <>Updated {when(owner ? it.date : pubAt(it))} · {it.readTime ?? 1} min read</>}
            {/* B: a document linked to a video or guide says so in its meta line */}
            {from && !signedOut && <> · Linked to <button onClick={() => go({ name: 'watch', id: from.id })} className="inline-flex items-center gap-1 align-bottom font-medium text-ink hover:underline"><KindIc it={from} size={14} />{from.title}</button></>}
          </>} />
          {reviewer && (
            <div className="mt-6 rounded-[12px] border border-line bg-subtle px-4 py-3 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-semibold">Sent for approval by {people[it.owner]?.id === 'marta' ? 'you' : people[it.owner]?.name}</div>
                <div className="text-[13px] text-secondary mt-0.5">Once approved, everyone who can open {space?.name ?? 'the space'} can see it.</div>
              </div>
              <Btn size="sm" onClick={() => requestChanges(it.id)}>Request changes</Btn>
              <Btn size="sm" onClick={() => approve(it.id)}>Approve</Btn>
            </div>
          )}
          <div ref={bodyWrap} className="mt-8 relative">
            {owner && <PresenceLayer here={here} root={bodyWrap} pulse={pulse} />}
            {owner ? <DocEditor key={`${it.id}:${discardKey(it)}`} ref={editorRef} docId={it.id} body={body} changed={changed} /> : <DocRead blocks={pubBody(it)} />}
          </div>
          <div className="h-px bg-divider my-10" />
          <Comments it={it} t={0} signedOut={signedOut} article />
          </>}
        </article>
      </div>
      <AnimatePresence>{hist && owner && (
        <VersionPanel it={it} sel={sel} onSel={setSel} highlight={highlight} onHighlight={setHighlight}
          onClose={() => { setHist(false); setSel(CURRENT) }} onRestore={() => setRestoring(true)} onCopy={makeCopy} />
      )}</AnimatePresence>
      </div>
      <RestoreDialog it={it} x={picked} open={restoring} onClose={() => setRestoring(false)} onConfirm={doRestore} />
      <Dialog open={discard} onClose={() => setDiscard(false)} width={400}>
        <div className="p-6">
          <div className="text-[18px] font-semibold">Discard unpublished changes?</div>
          <p className="text-[14px] text-secondary leading-[21px] mt-2">The document goes back to the version published {when(pubAt(it))}. Your edits since then are deleted.</p>
          <div className="mt-6 flex justify-end gap-2">
            <Btn onClick={() => setDiscard(false)}>Keep editing</Btn>
            <Btn kind="danger" onClick={() => { discardChanges(it.id); bumpDiscard(it.id); setDiscard(false) }}>Discard</Btn>
          </div>
        </div>
      </Dialog>
    </div>
  )
}

/* The editor keeps its own rows; after Discard it remounts with the published blocks */
const discards = new Map<string, number>()
const discardKey = (it: Item) => discards.get(it.id) ?? 0
const bumpDiscard = (id: string) => discards.set(id, (discards.get(id) ?? 0) + 1)

/* S3 (Ihor Dec 18, old app parity): Publish is a split button. The main half publishes and notifies; the chevron offers
   Publish and notify, Publish without notifying, and Save as draft. In a space with approvals: Send for approval + Save as draft.
   Same shape as ShareSplit: two coral pills, 2px gap, outer corners 8, inner corners 3. */
function PublishSplit({ approvals, publishing, space, onPublish, onDraft }: { approvals: boolean; publishing: boolean; space?: string; onPublish: (notify: boolean) => void; onDraft: () => void }) {
  const [open, setOpen] = useState(false)
  const pill = 'press h-full bg-rec inline-flex items-center justify-center text-[13px] font-medium hover:bg-rec-hover active:bg-rec-pressed disabled:bg-[#e9a497]'
  const who = space ? `Everyone in ${space} gets it in their Inbox` : 'Everyone with access gets it in their Inbox'
  const draft = { label: 'Save as draft', icon: FilePen, sub: 'Only you see the edits for now', onClick: onDraft }
  return (
    <div className="relative">
      <div className="h-8 inline-flex gap-0.5 text-white">
        <button disabled={publishing} onClick={() => onPublish(true)} className={cx(pill, 'pl-3 pr-2.5 rounded-l-[8px] rounded-r-[3px] gap-1.5')}>
          {publishing && <Loader2 size={16} strokeWidth={1.75} absoluteStrokeWidth className="spin" />}{approvals ? 'Send for approval' : 'Publish'}
        </button>
        <button disabled={publishing} onClick={() => setOpen(!open)} aria-label="Publish options" title="Publish options" className={cx(pill, 'w-8 rounded-r-[8px] rounded-l-[3px]', open && 'bg-rec-pressed')}>
          <Ic icon={ChevronDown} size={16} />
        </button>
      </div>
      <AnimatePresence>{open && (
        <Menu className="right-0 top-10" width={300} onClose={() => setOpen(false)} items={approvals ? [
          { label: 'Send for approval', icon: Check, sub: 'An admin reviews it before the link updates', onClick: () => onPublish(true) },
          draft,
        ] : [
          { label: 'Publish and notify', icon: Bell, sub: who, onClick: () => onPublish(true) },
          { label: 'Publish without notifying', icon: BellOff, sub: 'The link updates quietly', onClick: () => onPublish(false) },
          { divider: true, label: '' },
          draft,
        ]} />
      )}</AnimatePresence>
    </div>
  )
}

/* Header status left of ··· (Figma Doc/Publish status 1527:3655): private, published, unpublished changes, publishing */
function PublishStatus({ shared, changes, publishing, waiting, at, quiet, told, draft }: { shared: boolean; changes: boolean; publishing: boolean; waiting: boolean; at: string; quiet: boolean; told: number; draft?: string }) {
  const k = publishing ? 'publishing' : !shared ? 'private' : waiting && changes ? 'waiting' : changes && draft ? 'draft' : changes ? 'changes' : 'published'
  return (
    <div className="mr-2 h-8 flex items-center gap-1.5 text-[13px] text-secondary whitespace-nowrap">
      {k === 'private' && <><Ic icon={Lock} size={16} />Only you · Saved</>}
      {k === 'published' && (at === 'Just now'
        ? <><Ic icon={Check} size={16} className="text-success" />Published just now · {quiet || !told ? 'no one notified' : `${told} ${told === 1 ? 'person' : 'people'} notified`}</>
        : <><Ic icon={Globe} size={16} />Published {when(at)}</>)}
      {k === 'changes' && <><span className="size-4 flex items-center justify-center"><span className="size-2 rounded-full bg-rec-bright" /></span><span className="font-medium text-ink">Unpublished changes</span>· Saved</>}
      {k === 'draft' && <><Ic icon={FilePen} size={16} /><span className="font-medium text-ink">Draft</span>· Saved {when(draft!)}</>}
      {k === 'waiting' && <><span className="size-4 flex items-center justify-center"><span className="size-2 rounded-full bg-warning" /></span><span className="font-medium text-ink">Waiting for review</span></>}
      {k === 'publishing' && <>Publishing…</>}
    </div>
  )
}

/* The title: typed in place, 36px like the article page. A new document opens with it selected (B: R15). Enter → first line. */
function TitleField({ it, changed, onEnter }: { it: Item; changed?: boolean; onEnter: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [v, setV] = useState(it.title === UNTITLED ? '' : it.title)
  useEffect(() => { setV(it.title === UNTITLED ? '' : it.title) }, [it.title])
  useLayoutEffect(() => { const el = ref.current; if (el) { el.style.height = '0px'; el.style.height = el.scrollHeight + 'px' } }, [v])
  useEffect(() => {
    if (!wantsTitleFocus(it.id)) return
    const t = window.setTimeout(() => { const el = ref.current; if (el?.isConnected) { el.focus(); el.select(); if (document.activeElement === el) titleFocused(it.id) } }, 60)
    return () => window.clearTimeout(t)
  }, [it.id])
  const save = () => { const t = v.trim() || UNTITLED; if (t !== it.title) renameDoc(it.id, t) }
  return (
    <div className="relative">
    {changed && <span aria-hidden className="change-bar" style={{ top: 6, bottom: 6 }} />}
    <textarea id="doc-title" ref={ref} rows={1} value={v} placeholder="Untitled" aria-label="Title"
      onChange={(e) => setV(e.target.value.replace(/\n/g, ' '))}
      onBlur={save}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(); onEnter() } }}
      className="block w-full resize-none overflow-hidden bg-transparent outline-none focus-visible:outline-none text-[36px] font-semibold tracking-[-0.54px] leading-[44px] placeholder:text-n400" />
    </div>
  )
}

/* ============ Read-only body (viewers, shared link) ============ */
export function DocRead({ blocks }: { blocks: DocBlock[] }) {
  const parts: ReactNode[] = []
  let list: string[] = []
  const endList = (k: number) => { if (list.length) { parts.push(<ul key={`l${k}`} className={UL}>{list.map((t, i) => <li key={i}>{t}</li>)}</ul>); list = [] } }
  blocks.forEach((b, i) => {
    if (b.kind === 'li') { list.push(b.text); return }
    endList(i)
    if (b.kind === 'h') parts.push(<h2 key={i} className={H2}>{b.text}</h2>)
    else if (b.kind === 'p') parts.push(<p key={i} className={P}>{b.text}</p>)
    else if (b.kind === 'img') parts.push(<Shot key={i} src={b.src} />)
    else if (b.kind === 'embed') parts.push(<Embed key={i} itemId={b.itemId} t={b.t} />)
  })
  endList(blocks.length)
  return <div className={BODY}>{parts}</div>
}

const BODY = 'text-[17px] leading-[28px] text-ink'
const H2 = 'mt-8 mb-1 text-[22px] leading-[30px] tracking-[-0.11px] font-semibold first:mt-0'
const P = 'my-2'
const UL = 'my-2 flex list-disc flex-col gap-1 pl-6 marker:text-n500'

function Shot({ src, onRemove }: { src: string; onRemove?: () => void }) {
  return (
    <WithRemove label="image" onRemove={onRemove}>
      <div className="my-4 aspect-[720/383] rounded-[12px] overflow-hidden border border-line"><img src={src} className="size-full object-cover object-top" draggable={false} /></div>
    </WithRemove>
  )
}

/* An embedded video or guide: opens on its page, at its moment when it has one */
function Embed({ itemId, t, onRemove }: { itemId: string; t?: number; onRemove?: () => void }) {
  const it = useStore((s) => s.items.find((i) => i.id === itemId && !i.trashed))
  if (!it) return <WithRemove label="block" onRemove={onRemove}><p className="my-3 h-[60px] px-4 rounded-[12px] bg-subtle flex items-center text-[14px] text-secondary">This video isn’t here any more</p></WithRemove>
  const guide = it.entity === 'guide'
  return (
    <WithRemove label={guide ? 'guide' : 'video'} onRemove={onRemove}>
      <button contentEditable={false} onClick={() => go({ name: 'watch', id: it.id, t })}
        className={cx('group/e my-3 w-full p-2 pr-4 rounded-[12px] border border-line flex items-center gap-3 text-left transition-colors', guide ? 'hover:bg-kind-guide-hover' : 'hover:bg-kind-video-hover')}>
        <span className="relative w-[120px] aspect-video rounded-[8px] overflow-hidden bg-muted shrink-0">
          <img src={it.img} className="size-full object-cover object-top" draggable={false} />
          <span className="absolute right-1 bottom-1 h-[18px] px-1 rounded-[4px] bg-[#191818cc] text-white text-[11px] font-mono flex items-center">{fmt(t ?? it.duration)}</span>
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5 text-[12px] leading-4 text-secondary"><KindIc it={it} size={14} />{guide ? 'Guide' : 'Video'}{t !== undefined && ` · opens at ${fmt(t)}`}</span>
          <span data-tip={it.title} className="block mt-1 truncate text-[15px] leading-5 font-semibold">{it.title}</span>
          <span className="block mt-0.5 text-[13px] leading-[18px] text-secondary">{people[it.owner]?.name} · {it.chapters.length ? `${it.chapters.length} chapters` : fmt(it.duration)}</span>
        </span>
      </button>
    </WithRemove>
  )
}

function WithRemove({ label, onRemove, children }: { label: string; onRemove?: () => void; children: ReactNode }) {
  if (!onRemove) return <>{children}</>
  return (
    <div className="group/block relative" contentEditable={false}>
      {children}
      <button onClick={onRemove} aria-label={`Remove ${label}`} title={`Remove ${label}`}
        className="absolute -right-10 top-1/2 -translate-y-1/2 size-8 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink opacity-0 group-hover/block:opacity-100 focus-visible:opacity-100 transition-opacity">
        <Ic icon={X} />
      </button>
    </div>
  )
}

/* ============ The editor (B's NoteEditor) ============
   Each text block is typed in place (contentEditable, plain text). Enter starts a new block (an empty list item ends the list,
   at the start of a heading it puts a line above), Backspace at a block's start joins it to the one before, the arrows move
   between blocks, "/" at the start of an empty block opens the block menu. Saves 400ms after typing stops, on leaving a block,
   and at once on any change of structure. */
type Row = { key: string; block: DocBlock }
type Caret = { key: string; at: number | 'end' }
const SAVE_MS = 400
let made = 0
const newKey = () => `b${++made}`
const emptyLine = (): Row => ({ key: newKey(), block: { kind: 'p', text: '' } })
const withLastLine = (rows: Row[]): Row[] => { const last = rows[rows.length - 1]; return last && isText(last.block) ? rows : [...rows, emptyLine()] }
const rowsOf = (body: DocBlock[]): Row[] => withLastLine(body.map((block) => ({ key: newKey(), block: { ...block } })))
const bodyOf = (rows: Row[]): DocBlock[] => { const b = rows.map((r) => r.block); return b.length === 1 && b[0].kind === 'p' && b[0].text === '' ? [] : b }
const HINT: Record<TextBlock['kind'], string> = { p: 'Type / for headings, lists, videos and AI', h: 'Heading', li: 'List' }
const textOf = (el: HTMLElement) => el.textContent ?? ''
function setText(el: HTMLElement, text: string) { el.textContent = text; el.dataset.empty = String(text === '') }
function caretOffset(el: HTMLElement): number | null {
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) return null
  const r = sel.getRangeAt(0)
  if (!el.contains(r.startContainer)) return null
  const before = document.createRange(); before.selectNodeContents(el); before.setEnd(r.startContainer, r.startOffset)
  return before.toString().length
}
function caretAt(el: HTMLElement, where: 'start' | 'end') {
  if (!window.getSelection()?.isCollapsed) return false
  const o = caretOffset(el)
  return o !== null && o === (where === 'start' ? 0 : textOf(el).length)
}
function placeCaret(el: HTMLElement, at: number | 'end') {
  const sel = window.getSelection(); if (!sel) return
  const want = at === 'end' ? textOf(el).length : Math.min(at, textOf(el).length)
  const range = document.createRange()
  let left = want, placed = false
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = w.nextNode(); n && !placed; n = w.nextNode()) {
    const len = n.textContent?.length ?? 0
    if (left <= len) { range.setStart(n, left); placed = true } else left -= len
  }
  if (!placed) range.selectNodeContents(el)
  range.collapse(true)
  sel.removeAllRanges(); sel.addRange(range)
}

function EditableBlock({ row, lone, register, onKeyDown, onTyped, onLeave }: {
  row: { key: string; block: TextBlock }; lone: boolean
  register: (key: string, el: HTMLElement) => () => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>, key: string) => void
  onTyped: (key: string, el: HTMLElement) => void
  onLeave: () => void
}) {
  const ref = useRef<HTMLElement | null>(null)
  const { key, block } = row
  useLayoutEffect(() => { const el = ref.current; if (!el) return; setText(el, block.text); return register(key, el) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const onPaste = (e: ClipboardEvent<HTMLElement>) => {
    e.preventDefault()
    const text = e.clipboardData.getData('text/plain').replace(/\s*[\r\n]+\s*/g, ' ')
    if (text && document.execCommand('insertText', false, text)) return
  }
  const props = {
    ref: (el: HTMLElement | null) => { ref.current = el },
    contentEditable: true, suppressContentEditableWarning: true, spellCheck: true,
    'data-placeholder': HINT[block.kind], 'data-lone': lone || undefined,
    onInput: (e: FormEvent<HTMLElement>) => { const el = e.currentTarget; el.dataset.empty = String(textOf(el) === ''); onTyped(key, el) },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => onKeyDown(e, key),
    onPaste, onDrop: (e: { preventDefault(): void }) => e.preventDefault(), onBlur: onLeave,
  }
  // The hint shows in an empty block: a heading's and a list item's always, a line's while the cursor is in it (or when it's the only line)
  const hint = 'doc-block whitespace-pre-wrap outline-none focus-visible:outline-none before:pointer-events-none before:text-n400 ' + (block.kind === 'p'
    ? 'focus:data-[empty=true]:before:content-[attr(data-placeholder)] data-lone:data-[empty=true]:before:content-[attr(data-placeholder)]'
    : 'data-[empty=true]:before:content-[attr(data-placeholder)]')
  if (block.kind === 'h') return <h2 {...props} className={cx(H2, hint)} />
  if (block.kind === 'li') return <li {...props} className={hint} />
  return <p {...props} className={cx(P, hint)} />
}

type EditorHandle = { focusStart: () => void }
function DocEditor({ docId, body, changed, ref }: { docId: string; body: DocBlock[]; changed?: Set<number>; ref?: Ref<EditorHandle> }) {
  const [rows, setRows] = useState<Row[]>(() => rowsOf(body))
  const latest = useRef(rows)
  const els = useRef(new Map<string, HTMLElement>())
  const timer = useRef<number | undefined>(undefined)
  const caretAfter = useRef<Caret | null>(null)
  const [slash, setSlash] = useState<{ key: string; anchor: HTMLElement; query: string } | null>(null)
  useLayoutEffect(() => { latest.current = rows }, [rows])

  const register = useCallback((key: string, el: HTMLElement) => {
    els.current.set(key, el)
    return () => { if (els.current.get(key) === el) els.current.delete(key) }
  }, [])
  const read = (): Row[] => latest.current.map((r) => { const el = els.current.get(r.key); return el && isText(r.block) ? { ...r, block: { ...r.block, text: textOf(el) } } : r })
  const save = (list: Row[]) => { window.clearTimeout(timer.current); timer.current = undefined; saveDocBody(docId, bodyOf(list)) }
  const flush = () => { if (timer.current !== undefined) save(read()) }
  const typed = (key: string, el: HTMLElement) => {
    const text = textOf(el)
    latest.current = latest.current.map((r) => (r.key === key && isText(r.block) ? { ...r, block: { ...r.block, text } } : r))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => save(read()), SAVE_MS)
  }
  const flushRef = useRef(flush)
  useLayoutEffect(() => { flushRef.current = flush })
  useEffect(() => () => flushRef.current(), [])

  const change = (next: Row[], caret?: Caret) => {
    const now = withLastLine(next)
    caretAfter.current = caret ?? null
    latest.current = now
    setRows(now)
    save(now)
  }
  useImperativeHandle(ref, () => ({
    focusStart: () => {
      const first = latest.current.find((r) => isText(r.block))
      const el = first && els.current.get(first.key)
      if (el) { el.focus(); placeCaret(el, 0) }
    },
  }), [])
  useLayoutEffect(() => {
    const c = caretAfter.current; caretAfter.current = null
    const el = c && els.current.get(c.key)
    if (c && el) { el.focus(); placeCaret(el, c.at) }
  }, [rows])

  const indexOf = (list: Row[], key: string) => list.findIndex((r) => r.key === key)
  const split = (key: string, el: HTMLElement) => {
    const list = read(), i = indexOf(list, key), row = list[i]
    if (!row || !isText(row.block)) return
    const next = [...list]
    if (row.block.kind === 'li' && row.block.text === '') { next[i] = { key, block: { kind: 'p', text: '' } }; change(next, { key, at: 0 }); return }
    const { text } = row.block
    const at = caretOffset(el) ?? text.length
    if (row.block.kind === 'h' && at === 0 && text !== '') { next.splice(i, 0, emptyLine()); change(next, { key, at: 0 }); return }
    setText(el, text.slice(0, at))
    const added: Row = { key: newKey(), block: { kind: row.block.kind === 'li' ? 'li' : 'p', text: text.slice(at) } }
    next[i] = { key, block: { ...row.block, text: text.slice(0, at) } }
    next.splice(i + 1, 0, added)
    change(next, { key: added.key, at: 0 })
  }
  const joinBack = (key: string): boolean => {
    const list = read(), i = indexOf(list, key), row = list[i]
    if (!row || !isText(row.block)) return false
    const next = [...list]
    if (row.block.kind !== 'p') { next[i] = { key, block: { kind: 'p', text: row.block.text } }; change(next, { key, at: 0 }); return true }
    const before = list[i - 1]
    if (!before) return false
    if (isText(before.block)) {
      const bEl = els.current.get(before.key); if (!bEl) return false
      const joined = before.block.text + row.block.text
      setText(bEl, joined)
      next[i - 1] = { ...before, block: { ...before.block, text: joined } }
      next.splice(i, 1)
      change(next, { key: before.key, at: before.block.text.length })
      return true
    }
    if (row.block.text === '' && i < list.length - 1) { next.splice(i, 1); const f = next.slice(i).find((r) => isText(r.block)); change(next, f ? { key: f.key, at: 0 } : undefined) }
    return true
  }
  const moveTo = (key: string, step: -1 | 1) => {
    const list = latest.current
    for (let i = indexOf(list, key) + step; i >= 0 && i < list.length; i += step) {
      const el = isText(list[i].block) ? els.current.get(list[i].key) : undefined
      if (el) { el.focus(); placeCaret(el, step < 0 ? 'end' : 0); return true }
    }
    return false
  }
  const onKeyDown = (e: KeyboardEvent<HTMLElement>, key: string) => {
    if (e.nativeEvent.isComposing) return
    const el = e.currentTarget, mod = e.metaKey || e.ctrlKey
    if (mod && /^[biu]$/i.test(e.key)) { e.preventDefault(); return } // plain text
    if (e.key === '/' && !mod && !e.altKey && textOf(el) === '') { e.preventDefault(); flush(); setText(el, '/'); setSlash({ key, anchor: el, query: '' }); return }
    if (e.key === 'Enter') { e.preventDefault(); if (!mod) split(key, el); return }
    if (e.key === 'Backspace' && caretAt(el, 'start')) { if (joinBack(key)) e.preventDefault(); return }
    if ((e.key === 'ArrowUp' && caretAt(el, 'start')) || (e.key === 'ArrowDown' && caretAt(el, 'end'))) { if (moveTo(key, e.key === 'ArrowUp' ? -1 : 1)) e.preventDefault() }
  }

  /* Put a block where the empty line was (slash menu) or after the last line (the empty-document starters) */
  const insert = (atKey: string | null, choice: Choice) => {
    const list = read()
    const i = atKey ? indexOf(list, atKey) : list.length - 1
    if (i < 0) return
    const next = [...list]
    const k = atKey ?? list[i].key
    if (choice === 'h' || choice === 'li') { next[i] = { key: k, block: { kind: choice, text: '' } }; change(next, { key: k, at: 0 }); return }
    const empty = isText(list[i].block) && list[i].block.text === ''
    const line = emptyLine()
    next.splice(empty ? i : i + 1, empty ? 1 : 0, { key: newKey(), block: { kind: 'pick', of: choice } }, line)
    change(next)
  }
  const choose = (c: Choice) => { const t = slash; setSlash(null); if (t) { setText(t.anchor, ''); insert(t.key, c) } }
  const closeSlash = (how: 'escape' | 'backspace' | 'outside') => {
    const t = slash; setSlash(null)
    const el = t && els.current.get(t.key)
    if (!t || !el) return
    if (how === 'escape') { el.focus(); placeCaret(el, 'end'); typed(t.key, el); return }
    setText(el, '')
    if (how !== 'outside') el.focus()
  }
  const filterSlash = (q: string) => { if (slash) setText(slash.anchor, `/${q}`); setSlash((s) => (s ? { ...s, query: q } : s)) }
  const remove = (key: string) => {
    const list = read(), i = indexOf(list, key)
    const next = list.filter((r) => r.key !== key)
    const c = next.slice(i).find((r) => isText(r.block)) ?? next.slice(0, i).reverse().find((r) => isText(r.block))
    change(next, c ? { key: c.key, at: 0 } : undefined)
  }
  /* A pick block is done: it becomes the image, the embed or what the AI wrote */
  const resolve = (key: string, blocks: DocBlock[]) => {
    const list = read(), i = indexOf(list, key)
    if (i < 0) return
    const next = [...list]
    next.splice(i, 1, ...blocks.map((block) => ({ key: newKey(), block })))
    const after = next.slice(i + blocks.length).find((r) => isText(r.block))
    change(next, after ? { key: after.key, at: 0 } : undefined)
  }

  const lone = rows.length === 1 && rows[0].block.kind === 'p'
  const empty = lone && (rows[0].block as TextBlock).text === ''
  const textBlock = (row: { key: string; block: TextBlock }) => (
    <EditableBlock key={`${row.key}:${row.block.kind}`} row={row} lone={lone} register={register} onKeyDown={onKeyDown} onTyped={(k, el) => { typed(k, el); if (empty && textOf(el)) setRows((r) => [...r]) }} onLeave={flush} />
  )
  const parts: ReactNode[] = []
  let list: { key: string; block: TextBlock }[] = []
  const endList = () => { if (list.length) { parts.push(<ul key={`ul-${list[0].key}`} className={UL}>{list.map(textBlock)}</ul>); list = [] } }
  for (const row of rows) {
    const b = row.block
    if (b.kind === 'li') { list.push({ key: row.key, block: b }); continue }
    endList()
    if (b.kind === 'img') parts.push(<div key={row.key} data-row={row.key} className="relative"><Shot src={b.src} onRemove={() => remove(row.key)} /></div>)
    else if (b.kind === 'embed') parts.push(<div key={row.key} data-row={row.key} className="relative"><Embed itemId={b.itemId} t={b.t} onRemove={() => remove(row.key)} /></div>)
    else if (b.kind === 'pick') parts.push(<PickBlock key={row.key} of={b.of} docId={docId} onDone={(blocks) => resolve(row.key, blocks)} onRemove={() => remove(row.key)} />)
    else parts.push(textBlock({ key: row.key, block: b }))
  }
  endList()

  /* Changed since the last publish (Figma Doc/Change bar): a coral bar in the margin, owner only */
  const bodyRef = useRef<HTMLDivElement>(null)
  const changedKey = changed ? [...changed].join(',') : ''
  useLayoutEffect(() => {
    const root = bodyRef.current; if (!root) return
    root.querySelectorAll('[data-changed]').forEach((el) => el.removeAttribute('data-changed'))
    rows.forEach((r, i) => {
      if (!changed?.has(i)) return
      const el = els.current.get(r.key) ?? root.querySelector(`[data-row="${r.key}"]`)
      el?.setAttribute('data-changed', '')
    })
  }, [changedKey, rows]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={bodyRef} className={BODY}>
      {parts}
      {slash && <SlashMenu anchor={slash.anchor} query={slash.query} onQuery={filterSlash} onChoose={choose} onClose={closeSlash} />}
    </div>
  )
}

/* ============ Slash menu (B's SlashMenu): Heading, List, Image, Video, Guide, Write with AI ============ */
type Choice = 'h' | 'li' | PickOf
const CHOICES: { value: Choice; label: string; icon: ReactNode }[] = [
  { value: 'h', label: 'Heading', icon: <Ic icon={Heading} /> },
  { value: 'li', label: 'List', icon: <Ic icon={List} /> },
  { value: 'image', label: 'Image', icon: <Ic icon={ImageIcon} /> },
  { value: 'video', label: 'Video', icon: <Ic icon={Video} className="text-kind-video" /> },
  { value: 'guide', label: 'Guide', icon: <GuideIcon className="text-kind-guide" /> },
  { value: 'ai', label: 'Write with AI', icon: <Ic icon={Sparkles} className="text-kind-doc" /> },
]
function named(q: string) {
  if (q === '') return CHOICES
  const t = q.trimEnd().toLowerCase()
  if (!t) return []
  return CHOICES.filter(({ label }) => { const n = label.toLowerCase(); return n.startsWith(t) || n.split(' ').some((w) => w.startsWith(t)) || (t === 'ai' && n.includes('ai')) })
}
function SlashMenu({ anchor, query, onQuery, onChoose, onClose }: { anchor: HTMLElement; query: string; onQuery: (q: string) => void; onChoose: (c: Choice) => void; onClose: (how: 'escape' | 'backspace' | 'outside') => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const shown = named(query)
  const [sel, setSel] = useState(0)
  useEffect(() => setSel(0), [query])
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const box = anchor.getBoundingClientRect()
    const below = box.bottom + 4 + m.offsetHeight <= window.innerHeight - 8
    m.style.top = `${Math.round(below ? box.bottom + 4 : box.top - 4 - m.offsetHeight)}px`
    m.style.left = `${Math.round(Math.min(box.left, window.innerWidth - 8 - m.offsetWidth))}px`
    m.focus()
  }, [anchor, shown.length])
  useEffect(() => {
    const fn = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose('outside') }
    document.addEventListener('pointerdown', fn); return () => document.removeEventListener('pointerdown', fn)
  })
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = shown.length
    if (e.key === 'ArrowDown') setSel((s) => (n ? (s + 1) % n : 0))
    else if (e.key === 'ArrowUp') setSel((s) => (n ? (s - 1 + n) % n : 0))
    else if (e.key === 'Escape') onClose('escape')
    else if (e.key === 'Tab') onClose('outside')
    else if (e.key === 'Backspace') { if (query === '') onClose('backspace'); else onQuery(query.slice(0, -1)) }
    else if (e.key === 'Enter') { if (n) onChoose(shown[sel].value); else onClose('escape') }
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const q = query + e.key
      onQuery(q)
      if (e.key === ' ' && !named(q).length) onClose('escape')
    } else return
    e.preventDefault(); e.stopPropagation()
  }
  return createPortal(
    <motion.div ref={ref} role="menu" aria-label="Insert a block" tabIndex={-1} onKeyDown={onKeyDown}
      initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={T.pop} style={{ transformOrigin: 'top left' }}
      className="fixed z-[80] w-[232px] bg-white rounded-[12px] shadow-menu border border-line p-1 outline-none focus-visible:outline-none">
      {shown.map((c, i) => (
        <button key={c.value} role="menuitem" tabIndex={-1} onClick={() => onChoose(c.value)} onMouseMove={() => setSel(i)}
          className={cx('w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-ink', i === sel && 'bg-muted')}>
          <span className="flex shrink-0 text-secondary">{c.icon}</span>{c.label}
        </button>
      ))}
      {!shown.length && <div className="h-9 px-2.5 flex items-center text-[14px] text-secondary">No blocks match</div>}
    </motion.div>,
    document.getElementById('app-root') ?? document.body)
}

/* ============ Pick blocks: choose the image, the video or guide, or what the AI writes ============ */
const PICK_BOX = 'my-4 rounded-[12px] border border-line bg-white p-4 text-[14px] leading-5'
function PickHead({ icon, title, onRemove }: { icon: ReactNode; title: string; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-2">
      {icon}<span className="flex-1 font-semibold">{title}</span>
      <button onClick={onRemove} aria-label="Remove" title="Remove" className="-m-1 size-7 rounded-[6px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={X} /></button>
    </div>
  )
}
function PickBlock({ of, docId, onDone, onRemove }: { of: PickOf; docId: string; onDone: (b: DocBlock[]) => void; onRemove: () => void }) {
  if (of === 'image') return <PickImage onDone={onDone} onRemove={onRemove} />
  if (of === 'ai') return <AiWriter docId={docId} onDone={onDone} onRemove={onRemove} />
  return <PickVideo guide={of === 'guide'} onDone={onDone} onRemove={onRemove} />
}

function PickImage({ onDone, onRemove }: { onDone: (b: DocBlock[]) => void; onRemove: () => void }) {
  const shots = [IMG.stripeReporting, IMG.stripeInvoicing, IMG.okta, IMG.auth0, IMG.slackPlatform, IMG.linear]
  return (
    <div className={PICK_BOX} contentEditable={false}>
      <PickHead icon={<Ic icon={ImageIcon} className="text-secondary" />} title="Add an image" onRemove={onRemove} />
      <div className="mt-3 text-[13px] text-secondary">Screenshots from your videos</div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {shots.map((src) => (
          <button key={src} onClick={() => onDone([{ kind: 'img', src }])} className="press aspect-video rounded-[8px] overflow-hidden border border-line hover:border-line-hover hover:shadow-[0_2px_8px_rgba(25,24,24,0.08)]">
            <img src={src} className="size-full object-cover object-top" draggable={false} />
          </button>
        ))}
      </div>
      <Btn size="sm" icon={Upload} className="mt-3" onClick={() => onDone([{ kind: 'img', src: IMG.desktop }])}>Upload an image</Btn>
    </div>
  )
}

function PickVideo({ guide, onDone, onRemove }: { guide: boolean; onDone: (b: DocBlock[]) => void; onRemove: () => void }) {
  const items = useStore((s) => s.items)
  const [q, setQ] = useState('')
  const list = embeddable(items).filter((i) => (guide ? i.entity === 'guide' : i.entity !== 'guide') && i.title.toLowerCase().includes(q.toLowerCase())).slice(0, 5)
  return (
    <div className={PICK_BOX} contentEditable={false}>
      <PickHead icon={guide ? <GuideIcon className="text-kind-guide" /> : <Ic icon={Video} className="text-kind-video" />} title={guide ? 'Add a guide' : 'Add a video'} onRemove={onRemove} />
      <label className="mt-3 h-9 px-3 rounded-[8px] border border-line-strong flex items-center gap-2 focus-within:border-rec focus-within:shadow-[0_0_0_3px_var(--color-rec-subtle)]">
        <Ic icon={Search} className="text-secondary" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={guide ? 'Search guides' : 'Search videos'} className="flex-1 min-w-0 bg-transparent outline-none focus-visible:outline-none text-[14px] placeholder:text-n500" />
      </label>
      <div className="mt-2 -mx-1">
        {list.map((i) => (
          <button key={i.id} onClick={() => onDone([{ kind: 'embed', itemId: i.id }])}
            className={cx('w-full h-12 px-1 rounded-[8px] flex items-center gap-3 text-left', guide ? 'hover:bg-kind-guide-hover' : 'hover:bg-kind-video-hover')}>
            <img src={i.img} className="w-[64px] aspect-video rounded-[4px] object-cover object-top border border-line shrink-0" draggable={false} />
            <span data-tip={i.title} className="flex-1 min-w-0 truncate font-medium">{i.title}</span>
            <span className="text-[12px] font-mono text-secondary pr-2">{fmt(i.duration)}</span>
          </button>
        ))}
        {!list.length && <div className="h-12 px-1 flex items-center text-secondary">{guide ? 'No guides match' : 'No videos match'}</div>}
      </div>
    </div>
  )
}

/* The AI writer inside a document: B's presets, written from one of your videos, in place */
function AiWriter({ docId, onDone, onRemove }: { docId: string; onDone: (b: DocBlock[]) => void; onRemove: () => void }) {
  const items = useStore((s) => s.items)
  const doc = items.find((i) => i.id === docId)
  const videos = embeddable(items).filter((i) => i.chapters.length || i.transcript)
  // Default source: what the document was made from, else the last video it embeds, else your newest video
  const embedded = [...(doc?.body ?? [])].reverse().find((b): b is Extract<DocBlock, { kind: 'embed' }> => b.kind === 'embed' && videos.some((v) => v.id === b.itemId))
  const [src, setSrc] = useState((doc?.from && videos.some((v) => v.id === doc.from) ? doc.from : embedded?.itemId) ?? videos[0]?.id)
  const [preset, setPreset] = useState<Preset>('User manual')
  const [prompt, setPrompt] = useState('')
  const [writing, setWriting] = useState(false)
  const [pickSrc, setPickSrc] = useState(false)
  const video = videos.find((v) => v.id === src)
  const ready = !!video && (preset !== 'Custom prompt' || !!prompt.trim())
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const write = () => {
    if (!ready || writing || !video) return
    setWriting(true)
    timer.current = window.setTimeout(() => {
      if (!doc?.from) updateItem(docId, { from: video.id })
      onDone(writeFromVideo(video, preset, prompt))
    }, WRITING_MS)
  }
  return (
    <div className={cx(PICK_BOX, 'bg-kind-doc-hover border-[#dce3ff]')} contentEditable={false}>
      <PickHead icon={<Ic icon={Sparkles} className="text-kind-doc" />} title="Write with AI" onRemove={onRemove} />
      <div className="mt-3 flex items-center gap-2 text-[13px]">
        <span className="text-secondary w-[52px] shrink-0">From</span>
        <div className="relative min-w-0">
          <button disabled={writing} onClick={() => setPickSrc(!pickSrc)} className="h-8 max-w-[440px] pl-2 pr-2.5 rounded-[8px] border border-line-strong bg-white hover:border-line-hover inline-flex items-center gap-2 text-[13px] font-medium">
            {video ? <><KindIc it={video} size={14} /><span data-tip={video.title} className="truncate">{video.title}</span></> : 'Pick a video'}
          </button>
          <AnimatePresence>{pickSrc && (
            <Menu className="left-0 top-9" width={320} onClose={() => setPickSrc(false)}
              items={videos.slice(0, 8).map((v) => ({ label: v.title, glyph: <KindIc it={v} />, checked: v.id === src, onClick: () => setSrc(v.id) }))} />
          )}</AnimatePresence>
        </div>
      </div>
      <div className="mt-2 flex items-start gap-2 text-[13px]">
        <span className="text-secondary w-[52px] shrink-0 h-8 flex items-center">Write</span>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button key={p} disabled={writing} onClick={() => setPreset(p)} aria-pressed={preset === p}
              className={cx('h-8 px-2.5 rounded-[8px] border text-[13px] font-medium transition-colors', preset === p ? 'bg-white border-kind-doc text-kind-doc' : 'bg-white/60 border-line-strong text-ink hover:border-line-hover')}>{p}</button>
          ))}
        </div>
      </div>
      {preset === 'Custom prompt' && (
        <textarea autoFocus disabled={writing} value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} placeholder="What should it say?"
          className="mt-2 ml-[60px] block w-[calc(100%-60px)] resize-none rounded-[8px] border border-line-strong bg-white px-3 py-2 text-[14px] outline-none focus-visible:outline-none focus:border-rec focus:shadow-[0_0_0_3px_var(--color-rec-subtle)] placeholder:text-n500" />
      )}
      <div className="mt-3 flex justify-end">
        <Btn size="sm" kind="accent" icon={writing ? undefined : Sparkles} loading={writing} disabled={!ready} onClick={write} className="disabled:opacity-50">{writing ? 'Writing…' : 'Write'}</Btn>
      </div>
    </div>
  )
}

/* ============ Write a document with AI (video page ···), B's WriteNoteDialog ============ */
export function WriteDocDialog({ video, open, onClose }: { video: Item; open: boolean; onClose: () => void }) {
  const [preset, setPreset] = useState<Preset>('Meeting notes')
  const [prompt, setPrompt] = useState('')
  const [writing, setWriting] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const space = useStore((s) => s.spaces.find((x) => x.id === spaceOf(video)))
  useEffect(() => { if (!open) { window.clearTimeout(timer.current); setWriting(false) } }, [open])
  const ready = preset !== 'Custom prompt' || !!prompt.trim()
  const write = () => {
    if (!ready || writing) return
    setWriting(true)
    timer.current = window.setTimeout(() => { setWriting(false); onClose(); writeDocFromVideo(video.id, preset, prompt) }, WRITING_MS)
  }
  return (
    <Dialog open={open} onClose={onClose} width={440}>
      <div className="flex items-center gap-2">
        <span className="size-8 rounded-[8px] bg-accent-subtle text-kind-doc flex items-center justify-center"><Ic icon={Sparkles} /></span>
        <h2 className="flex-1 text-[18px] font-semibold">Write a document with AI</h2>
        <button onClick={onClose} aria-label="Close" className="-mr-1 size-8 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={X} /></button>
      </div>
      <div className="mt-5 text-[13px] font-medium text-secondary">Write it as</div>
      <div role="radiogroup" className="mt-1 -mx-2 flex flex-col">
        {PRESETS.map((p) => (
          <label key={p} className={cx('h-9 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] font-medium', writing ? 'text-disabled cursor-not-allowed' : 'cursor-pointer hover:bg-kind-doc-hover')}>
            <input type="radio" name="doc-preset" checked={preset === p} disabled={writing} onChange={() => setPreset(p)} className="size-3.5 accent-[#2e5bff]" />{p}
          </label>
        ))}
      </div>
      {preset === 'Custom prompt' && (
        <textarea autoFocus value={prompt} disabled={writing} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder="What should the document say?"
          className="mt-1.5 ml-6 block w-[calc(100%-24px)] resize-none rounded-[8px] border border-line-strong px-3 py-2 text-[14px] outline-none focus-visible:outline-none focus:border-rec focus:shadow-[0_0_0_3px_var(--color-rec-subtle)] placeholder:text-n500" />
      )}
      <div className="mt-6 flex items-center gap-3">
        <span className="flex-1 min-w-0 text-[13px] leading-[18px] text-secondary">Saves next to the video, in <span className="font-medium text-ink">{space?.name ?? 'Private'}</span></span>
        <Btn onClick={onClose} disabled={writing} className="shrink-0">Cancel</Btn>
        <Btn kind="accent" loading={writing} disabled={!ready} onClick={write} className="shrink-0 disabled:opacity-50 min-w-[136px]">{writing ? 'Writing…' : 'Write document'}</Btn>
      </div>
    </Dialog>
  )
}

/* ============ Linked (Version B LinkedList), under a video's or guide's byline ============
   Guides made from the video and documents linked to it, each opening its page. Owners get Add document: under a video it
   opens Write a document with AI, under a guide it makes an untitled document linked to it. */
export function LinkedList({ it, owner, onWrite }: { it: Item; owner: boolean; onWrite: () => void }) {
  const items = useStore((s) => s.items)
  const guide = it.entity === 'guide'
  const list = linkedTo(items, it.id).filter((i) => owner || i.kind !== 'article' || isOut(i))
  if (!list.length && !owner) return null
  return (
    <section className="mt-6">
      <h2 className="text-[13px] font-medium text-secondary">{guide ? 'Linked documents' : 'Linked'}</h2>
      {list.length > 0 && (
        <ul className="mt-1">
          {list.map((i) => (
            <li key={i.id} className="border-t border-divider first:border-t-0">
              <button onClick={() => go({ name: 'watch', id: i.id })}
                className={cx('group w-full h-10 -mx-2 px-2 rounded-[8px] flex items-center gap-2.5 text-left text-[14px]', i.kind === 'article' ? 'hover:bg-kind-doc-hover' : 'hover:bg-kind-guide-hover')} style={{ width: 'calc(100% + 16px)' }}>
                <KindIc it={i} />
                <span data-tip={i.title} className="min-w-0 truncate font-medium">{i.title}</span>
                <span className="shrink-0 text-[13px] text-secondary">{i.kind === 'article' ? 'Linked document' : 'Guide made from this video'}</span>
                <span className="flex-1" />
                <Ic icon={ChevronRight} className="text-n500" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!list.length && <p data-empty="note" className="mt-1.5 text-[13px] text-secondary">{guide ? 'No documents linked yet. Add one for the details that don’t fit in the guide.' : 'Nothing linked yet. Guides made from this video and documents about it show up here.'}</p>}
      {owner && (
        <button onClick={() => (guide ? createLinkedDocument(it.id) : onWrite())}
          className="mt-1 -ml-2 h-8 px-2 rounded-[8px] inline-flex items-center gap-1.5 text-[13px] font-medium text-secondary hover:bg-kind-doc-hover hover:text-ink">
          <Ic icon={Plus} size={14} /><Ic icon={FileText} size={14} className="text-kind-doc" />Add document
        </button>
      )}
    </section>
  )
}
