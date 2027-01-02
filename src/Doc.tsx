/* Document page + editor (Ihor Dec 15), ported from Version B's note page (src/features/note) into our look:
   Geist, DS tokens, K2 kind colours (document = blue glyph), lucide at 1.75, sentence case, no toasts after creating.
   See docs.ts for the model and the flow. */
import { AnimatePresence, motion } from 'motion/react'
import {
  Archive, ArchiveRestore, Bell, BellOff, Check, ChevronDown, ChevronRight, Copy, CopyPlus, Eye, PencilRuler, FileSpreadsheet, FilePlus2, FileText, Globe, Merge, GripVertical, History, Lightbulb, Loader2, Lock, RotateCcw, Undo2, Plus, Share, Download, FileDown, FolderInput, Heading, Image as ImageIcon, ImagePlus, PenLine, Link2, List, ListOrdered, ListTodo, MessageSquare, MoreHorizontal, Paperclip, Pencil, Search, SeparatorHorizontal, Smile, Sparkles, SquareCode, Table, TextQuote, Trash2, Upload, Video, X,
} from 'lucide-react'
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { IMG, people, type DocBlock, type Item, type TextKind } from './data'
import { Badge, Btn, Dialog, GuideIcon, Ic, KIND_TINT, KindIc, Logo, Menu, T, cx, fmt, useToast, type MenuItem } from './ui'
import { get, go, set, updateItem, useStore } from './store'
import { EmojiMenu, SelectionBubble, formatShortcut, type Turn } from './rte'
import { AI_MS, IMAGE_STYLES, continuation, generateImage, type ImageStyle } from './aiText'
import { duplicateItem } from './menuActions'
import { SharePopover, startSharePreview } from './Share'
import { Byline, CommentsAside, CommentsToggle, HeaderCrumbs, ShareSplit, useCommentsOpen } from './Watch'
import { SubDocList } from './subdocs'
import { PRESETS, UNTITLED, WRITING_MS, approve, canAddSub, createSubDocument, canApprove, changedBlocks, createLinkedDocument, discardChanges, docBody, followers, saveDraft, docState, embeddable, hasChanges, isOut, isShared, linkedTo, markShared, needsApproval, pubAt, pubBody, pubTitle, publish, renameDoc, requestChanges, when, saveDocBody, sendForApproval, titleFocused, wantsTitleFocus, writeDocFromVideo, writeFromVideo, type Preset } from './docs'
import { spaceOf } from './spaceContent'
import { PresenceLayer, PresenceStack, usePresence } from './coedit'
import { CURRENT, RestoreDialog, VersionPanel, VersionView, pickedVersion } from './VersionHistory'
import { ensureHistory, historyOf, previousOf, restoreVersion, undoRestore } from './versions'
import { DocSourceBar, isSynced, openInSource, sourceLabel, useConnection } from './sources'
import { canManage } from './spacesData'
import { ArchivedBanner, openArchive, unarchiveItem } from './archive'

type PickOf = Extract<DocBlock, { kind: 'pick' }>['of']
type TextBlock = Extract<DocBlock, { text: string }>
const isText = (b: DocBlock): b is TextBlock => 'text' in b

/* ============ The page ============ */
export function DocPage({ it, signedOut, viewer }: { it: Item; signedOut: boolean; viewer: boolean }) {
  const owner = !signedOut && !viewer
  /* Connected sources (doc S11): a synced document is read-only here; it's edited in its source. A snapshot is editable. */
  const synced = isSynced(it)
  /* Archive (doc S7): an archived document is read-only for everyone, with a banner; Unarchive to edit it again */
  const archived = !!it.archived
  const edit = owner && !synced && !archived
  const conn = useConnection(it.source?.conn)
  const [more, setMore] = useState(false)
  const [share, setShare] = useState(false)
  /* Comments side panel (Ihor Dec 22, Figma D1/D2): first button of the header group, right of the publish status */
  const [cmtOpen, setCmtOpen] = useCommentsOpen()
  /* Exit preview (Share › Preview) comes back here with Share open again */
  const reopenShare = useStore((s) => s.shareOpenFor === it.id)
  useEffect(() => { if (reopenShare) { setShare(true); set({ shareOpenFor: null }) } }, [reopenShare])
  const toast = useToast()
  const editorRef = useRef<EditorHandle>(null)
  const from = useStore((s) => (it.from ? s.items.find((i) => i.id === it.from && !i.trashed) : undefined))
  const parentDoc = useStore((s) => (it.parent ? s.items.find((i) => i.id === it.parent && !i.trashed) : undefined))
  const body = docBody(it)
  const st = docState(it)
  const approvals = needsApproval(it)
  const reviewer = owner && st === 'waiting' && canApprove(it) && !archived
  /* Publish changes (Ihor Dec 16, Figma D01–D08): Publish only once it's shared and there are edits the link doesn't show */
  const shared = isShared(it)
  const changes = hasChanges(it)
  const changed = owner ? changedBlocks(it) : new Set<number>()
  const [publishing, setPublishing] = useState(false)
  const [discard, setDiscard] = useState(false)
  const doPublish = (notify = true) => { setPublishing(true); window.setTimeout(() => { publish(it.id, notify); setPublishing(false) }, 700) }
  const space = useStore((s) => s.spaces.find((x) => x.id === spaceOf(it)))
  /* Co-editing A (Ihor Dec 18): who else is in this document, and where their cursors are */
  const here = usePresence(it, owner && !archived)
  const bodyWrap = useRef<HTMLDivElement>(null)
  const [pulse] = useState<{ i: number; n: number } | null>(null)
  /* Version history (Ihor Dec 18, Figma A1/A2): side panel from ···, a picked version shows read-only with its changes */
  const [hist, setHist] = useState(false)
  const [sel, setSel] = useState(CURRENT)
  const [highlight, setHighlight] = useState(true)
  const [restoring, setRestoring] = useState(false)
  const openHistory = () => { ensureHistory(it.id); setSel(CURRENT); setHist(true) }
  /* Review tour (?tour) opens Version history directly */
  useEffect(() => { const h = () => openHistory(); window.addEventListener('snaplore:history', h); return () => window.removeEventListener('snaplore:history', h) })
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
          <span className="mx-auto size-11 rounded-[12px] bg-kind-doc-tint text-kind-doc flex items-center justify-center"><Ic icon={Lock} size={20} /></span>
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
        {owner && <PresenceStack here={here} />}
        {owner && synced && <span className="text-[13px] text-secondary whitespace-nowrap">{conn?.status === 'error' ? 'Not syncing' : conn?.status === 'paused' ? 'Sync paused' : `Synced ${conn?.synced.toLowerCase() ?? ''}`}</span>}
        {edit && <PublishStatus shared={shared} changes={changes} publishing={publishing} waiting={st === 'waiting'} at={pubAt(it)} quiet={!!it.pub?.quiet} told={followers(it)} draft={changes ? it.draftAt : undefined} />}
        <CommentsToggle open={cmtOpen && !hist} onToggle={() => { if (hist) { setHist(false); setSel(CURRENT); setCmtOpen(true) } else setCmtOpen(!cmtOpen) }} />
        {!signedOut && (
          <div className="relative">
            <button onClick={() => setMore(!more)} aria-label="More" className={cx('press h-8 w-9 rounded-[8px] flex items-center justify-center bg-canvas border border-line-strong hover:bg-subtle hover:border-line-hover', more && 'bg-muted')}><Ic icon={MoreHorizontal} /></button>
            <AnimatePresence>{more && (
              <Menu className="right-0 top-11" width={changes && owner ? 260 : 220} onClose={() => setMore(false)} items={owner && archived ? [
                /* Figma AR13 (AR/Item menu Context=Archived) */
                { label: 'Copy link', icon: Link2, onClick: () => toast({ text: 'Link copied' }) },
                ...(synced ? [] : [{ label: 'Version history', icon: History, onClick: openHistory }]),
                { divider: true, label: '' },
                ...(it.archived?.with ? [] : [{ label: 'Unarchive', icon: ArchiveRestore, onClick: () => unarchiveItem(it.id, toast) }]),
                { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => { updateItem(it.id, { trashed: true }); go({ name: 'library', space: spaceOf(it) }); toast({ text: 'Moved to trash', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } }) } },
              ] : owner && synced ? [
                { label: `Open in ${sourceLabel(it)}`, icon: Link2, onClick: () => openInSource(it.source!.kind, toast) },
                { label: 'Copy link', icon: Link2, onClick: () => { markShared(it.id); toast({ text: 'Link copied' }) } },
                { label: 'Download PDF', icon: FileDown, onClick: () => toast({ text: 'PDF downloaded', icon: Download }) },
                { label: 'Move to…', icon: FolderInput, onClick: () => set({ moveFor: [it.id] }) },
                { divider: true, label: '' },
                { label: 'Archive', icon: Archive, onClick: () => openArchive(it.id) },
              ] : owner ? [
                { label: 'Rename', icon: Pencil, onClick: () => document.getElementById('doc-title')?.focus() },
                /* Nested documents (doc S6): two levels at most, so the last level has no Add sub-document */
                ...(canAddSub(it) ? [{ label: 'Add sub-document', icon: FilePlus2, onClick: () => createSubDocument(it.id) }] : []),
                { label: 'Copy link', icon: Link2, onClick: () => { markShared(it.id); toast({ text: 'Link copied' }) } },
                ...(changes ? [
                  { label: 'Preview published version', icon: Eye, onClick: () => startSharePreview(it.id, 'link') },
                  { label: 'Discard unpublished changes', icon: Undo2, danger: true, onClick: () => setDiscard(true) },
                ] : []),
                { label: 'Version history', icon: History, onClick: openHistory },
                { label: 'Download PDF', icon: FileDown, onClick: () => toast({ text: 'PDF downloaded', icon: Download }) },
                { label: 'Duplicate', icon: CopyPlus, onClick: () => { const nid = duplicateItem(it.id); if (nid) toast({ text: `Duplicated “${it.title}”`, icon: CopyPlus, action: { label: 'Open', onClick: () => go({ name: 'watch', id: nid }) } }) } },
                { label: 'Move to…', icon: FolderInput, onClick: () => set({ moveFor: [it.id] }) },
                { label: 'Merge into…', icon: Merge, onClick: () => set({ mergeFor: it.id }) },
                { divider: true, label: '' },
                { label: 'Archive', icon: Archive, onClick: () => openArchive(it.id) },
                { label: 'Move to trash', icon: Trash2, danger: true, onClick: () => { updateItem(it.id, { trashed: true }); go(it.parent ? { name: 'watch', id: it.parent } : { name: 'library' }); toast({ text: 'Moved to trash', icon: Trash2, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } }) } },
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
            {!archived && ((changes && st !== 'waiting') || publishing) ? (<>
              <Btn size="sm" icon={Share} onClick={() => setShare(!share)}>Share</Btn>
              <PublishSplit approvals={approvals} publishing={publishing}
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
          {/* Archive (doc S7, Figma AR12/AR14/AR15/AR16): author, reader (newer / no newer) or sub-document banner */}
          {archived && <ArchivedBanner it={it} owner={owner} className="mb-8" />}
          {/* Sub-document (Figma I1, page 1611:3683, Ihor Dec 21): "Part of <parent>" above the title, for readers too */}
          {parentDoc && (
            <div className="mb-3 flex items-center gap-1.5 text-[13px] leading-[17px] text-secondary">
              <Ic icon={FileText} size={14} className="shrink-0" />
              <span className="min-w-0 truncate">Part of {signedOut
                ? <span className="font-medium text-ink">{pubTitle(parentDoc)}</span>
                : <button onClick={() => go({ name: 'watch', id: parentDoc.id })} className="font-medium text-ink hover:underline">{parentDoc.title}</button>}</span>
            </div>
          )}
          {edit ? <TitleField it={it} changed={changes && !!it.pub && it.pub.title !== it.title} onEnter={() => editorRef.current?.focusStart()} />
            : <h1 className="text-[36px] font-semibold tracking-[-0.54px] leading-[44px]">{synced ? it.title : pubTitle(it)}</h1>}
          <Byline it={it} meta={<>
            {owner && st === 'waiting' && <><Badge tone="amber">Waiting for review</Badge>{' '}</>}
            {/* Recipients see the published version's date; you see when you last edited and when it went out */}
            {it.source ? <>From {sourceLabel(it)} · {it.source.snapshot ? 'snapshot' : 'updated'} {when(it.date)} · {it.readTime ?? 1} min read</>
              : owner && changes ? <>Edited {when(it.date)} · published {when(pubAt(it))}</> : <>Updated {when(owner ? it.date : pubAt(it))} · {it.readTime ?? 1} min read</>}
            {/* B: a document linked to a video or guide says so in its meta line */}
            {from && !signedOut && <> · Linked to <button onClick={() => go({ name: 'watch', id: from.id })} className="inline-flex items-center gap-1 align-bottom font-medium text-ink hover:underline"><KindIc it={from} size={14} />{from.title}</button></>}
          </>} />
          {it.source && !signedOut && <DocSourceBar it={it} admin={owner && !!space && canManage(space)} />}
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
            {edit ? <DocEditor key={`${it.id}:${discardKey(it)}`} ref={editorRef} docId={it.id} body={body} changed={changed} /> : <DocRead blocks={synced ? docBody(it) : pubBody(it)} />}
          </div>
          {!signedOut && <SubDocList it={it} owner={owner && !synced} />}
          </>}
        </article>
      </div>
      {/* Version history takes the panel's place at once, so the two never slide past each other */}
      {!hist && <CommentsAside open={cmtOpen} it={it} signedOut={signedOut} mode="doc" onClose={() => setCmtOpen(false)} />}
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

/* S3 (Ihor Dec 18, Figma A2 1549:5089): Publish is a split button. The main half publishes and notifies; the chevron offers
   Publish and notify, Publish without notifying, and Save as draft, as plain items with no explanation lines.
   In a space with approvals: Send for approval + Save as draft.
   Same shape as ShareSplit: two coral pills, 2px gap, outer corners 8, inner corners 3. */
function PublishSplit({ approvals, publishing, onPublish, onDraft }: { approvals: boolean; publishing: boolean; onPublish: (notify: boolean) => void; onDraft: () => void }) {
  const [open, setOpen] = useState(false)
  const pill = 'press h-full bg-rec inline-flex items-center justify-center text-[13px] font-medium hover:bg-rec-hover active:bg-rec-pressed disabled:bg-[#e9a497]'
  const draft = { label: 'Save as draft', icon: PencilRuler, onClick: onDraft }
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
        <Menu className="right-0 top-10" width={240} onClose={() => setOpen(false)} items={approvals ? [
          { label: 'Send for approval', icon: Check, onClick: () => onPublish(true) },
          draft,
        ] : [
          { label: 'Publish and notify', icon: Bell, onClick: () => onPublish(true) },
          { label: 'Publish without notifying', icon: BellOff, onClick: () => onPublish(false) },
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
      {k === 'changes' && <><span className="size-4 flex items-center justify-center"><span className="size-2 rounded-full bg-[#e385e8]" /></span><span className="font-medium text-ink">Unpublished changes</span>· Saved</>}
      {k === 'draft' && <><Ic icon={PencilRuler} size={16} /><span className="font-medium text-ink">Draft</span>· Saved {when(draft!)}</>}
      {k === 'waiting' && <><span className="size-4 flex items-center justify-center"><span className="size-2 rounded-full bg-[#ef9900]" /></span><span className="font-medium text-ink">Waiting for review</span></>}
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
  for (let i = 0; i < blocks.length;) {
    const b = blocks[i]
    if (b.kind === 'li' || b.kind === 'ol') {
      const run: TextBlock[] = []
      while (i < blocks.length && blocks[i].kind === b.kind) run.push(blocks[i++] as TextBlock)
      const items = run.map((r, k) => <li key={k}><Rich b={r} /></li>)
      parts.push(b.kind === 'ol' ? <ol key={i} className={OL}>{items}</ol> : <ul key={i} className={UL}>{items}</ul>)
      continue
    }
    parts.push(<ReadBlock key={i} b={b} />)
    i++
  }
  return <div className={cx(BODY, 'doc-rich')}>{parts}</div>
}
const Rich = ({ b }: { b: TextBlock }) => (b.html ? <span dangerouslySetInnerHTML={{ __html: b.html }} /> : <>{b.text}</>)
function ReadBlock({ b }: { b: DocBlock }) {
  const toast = useToast()
  switch (b.kind) {
    case 'h': { const H = HTAG[b.level ?? 2]; return <H className={HCLS[b.level ?? 2]}><Rich b={b} /></H> }
    case 'p': return <p className={P}><Rich b={b} /></p>
    case 'todo': return <div className={TODO}><span className={cx(BOX, b.done ? BOX_ON : BOX_OFF)}>{b.done && <Ic icon={Check} size={12} />}</span><span className={cx('flex-1', b.done && 'line-through text-secondary')}><Rich b={b} /></span></div>
    case 'quote': return <blockquote className={QUOTE}><Rich b={b} /></blockquote>
    case 'code': return <pre className={CODE}><Rich b={b} /></pre>
    case 'callout': return <div className={CALLOUT}><Ic icon={Lightbulb} size={20} className="mt-1 text-warning" /><div className="flex-1 min-w-0"><Rich b={b} /></div></div>
    case 'copy': return <div className={COPY}><div className="flex-1 min-w-0 font-mono text-[15px] leading-6 whitespace-pre-wrap">{b.text}</div><Btn size="sm" icon={Copy} onClick={() => { navigator.clipboard?.writeText(b.text).catch(() => {}); toast({ text: 'Copied' }) }}>Copy</Btn></div>
    case 'img': return <Shot src={b.src} />
    case 'embed': return <Embed itemId={b.itemId} t={b.t} />
    case 'hr': return <hr className={HR} />
    case 'file': return <FileChip name={b.name} size={b.size} />
    case 'table': return <TableBlock cells={b.cells} />
    default: return null
  }
}

const BODY = 'text-[17px] leading-[28px] text-ink'
const H2 = 'mt-8 mb-1 text-[22px] leading-[30px] tracking-[-0.11px] font-semibold first:mt-0'
const HCLS = { 1: 'mt-10 mb-2 text-[28px] leading-[36px] tracking-[-0.28px] font-semibold first:mt-0', 2: H2, 3: 'mt-6 mb-1 text-[18px] leading-[26px] font-semibold first:mt-0' } as const
const HTAG = { 1: 'h2', 2: 'h3', 3: 'h4' } as const
const P = 'my-2'
const UL = 'my-2 flex list-disc flex-col gap-1 pl-6 marker:text-n500'
const OL = 'my-2 flex list-decimal flex-col gap-1 pl-6 marker:text-n500 marker:text-[15px]'
const TODO = 'my-1 flex items-start gap-2.5'
const BOX = 'mt-[5px] size-[18px] shrink-0 rounded-[5px] border-[1.5px] flex items-center justify-center text-white transition-colors'
const BOX_ON = 'bg-ink border-ink'
const BOX_OFF = 'bg-white border-n400'
const QUOTE = 'my-3 border-l-[3px] border-line-strong pl-4 text-n800'
const CODE = 'my-3 rounded-[10px] bg-subtle border border-line px-4 py-3 font-mono text-[14px] leading-[22px] whitespace-pre-wrap'
const CALLOUT = 'my-3 rounded-[12px] bg-subtle px-4 py-3 flex gap-3'
const COPY = 'my-3 min-h-12 rounded-[10px] border border-line-strong flex items-center gap-2 pl-4 pr-1.5 py-1.5'
const HR = 'my-6 border-0 h-px bg-line-strong'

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

function FileChip({ name, size, onRemove }: { name: string; size: string; onRemove?: () => void }) {
  const toast = useToast()
  const sheet = /\.(xlsx|csv)$/i.test(name)
  return (
    <WithRemove label="file" onRemove={onRemove}>
      <div contentEditable={false} className="my-3 h-14 pl-2 pr-2 rounded-[12px] border border-line flex items-center gap-3">
        <span className="size-10 rounded-[8px] bg-kind-doc-tint text-kind-doc flex items-center justify-center shrink-0"><Ic icon={sheet ? FileSpreadsheet : FileText} size={20} /></span>
        <span className="flex-1 min-w-0">
          <span data-tip={name} className="block truncate text-[15px] leading-5 font-semibold">{name}</span>
          <span className="block text-[13px] leading-[18px] text-secondary">{size}</span>
        </span>
        <button onClick={() => toast({ text: `${name} downloaded`, icon: Download })} aria-label={`Download ${name}`} className="press size-8 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={Download} /></button>
      </div>
    </WithRemove>
  )
}

/* A simple table: the first row is the header. In the editor each cell is typed in place; rows and columns add from the edges. */
function TableBlock({ cells, onChange }: { cells: string[][]; onChange?: (cells: string[][]) => void }) {
  const edit = !!onChange
  const set = (r: number, c: number, v: string) => { if (cells[r][c] !== v) onChange?.(cells.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row))) }
  return (
    <div className="group/t relative my-4" contentEditable={false}>
      <div className="overflow-x-auto thin-scroll">
        <table className="w-full border-collapse text-[15px] leading-[22px]">
          <tbody>
            {cells.map((row, r) => (
              <tr key={r} className={r === 0 ? 'bg-subtle font-semibold' : ''}>
                {row.map((v, c) => (
                  <td key={c} className="border border-line px-3 py-2 align-top min-w-[96px]">
                    {edit ? <div contentEditable suppressContentEditableWarning spellCheck aria-label={`Row ${r + 1}, column ${c + 1}`}
                      ref={(el) => { if (el && el.dataset.init !== '1') { el.textContent = v; el.dataset.init = '1' } }}
                      onBlur={(e) => set(r, c, e.currentTarget.textContent ?? '')}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.currentTarget.closest('tr')?.nextElementSibling?.children[c]?.firstElementChild as HTMLElement | null)?.focus() } }}
                      className="outline-none focus-visible:outline-none min-h-[22px]" /> : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (<>
        <button onClick={() => onChange([...cells, cells[0].map(() => '')])} aria-label="Add a row" className="absolute left-0 right-0 -bottom-3 h-3 rounded-b-[6px] flex items-center justify-center text-[11px] text-secondary bg-muted opacity-0 group-hover/t:opacity-100 hover:bg-muted-hover transition-opacity"><Ic icon={Plus} size={12} /></button>
        <button onClick={() => onChange(cells.map((row) => [...row, '']))} aria-label="Add a column" className="absolute top-0 bottom-0 -right-3 w-3 rounded-r-[6px] flex items-center justify-center text-secondary bg-muted opacity-0 group-hover/t:opacity-100 hover:bg-muted-hover transition-opacity"><Ic icon={Plus} size={12} /></button>
      </>)}
    </div>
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

/* ============ The editor (B's NoteEditor, rich text since Dec 18) ============
   Each text block is typed in place (contentEditable). Inline marks (bold, italic, underline, strike, code, colour, link,
   comment) come from the selection bubble (rte.tsx) or the shortcuts and are kept as the block's html. Enter starts a new
   block (an empty list item, to-do, quote or callout turns back into text), Backspace at a block's start joins it to the one
   before, the arrows move between blocks, "/" on an empty line opens the block menu, ":" after a space opens emoji, and
   Markdown at the start of an empty line (#, ##, ###, -, 1., [], >, ```, ---) turns it into that block. Each block has a
   handle on hover (Figma Block handle 1542:4597): + opens the block menu below it, the grip drags it or opens Duplicate/Delete.
   Saves 400ms after typing stops, on leaving a block, and at once on any change of structure. */
type Row = { key: string; block: DocBlock }
type Caret = { key: string; at: number | 'end' }
const SAVE_MS = 400
let made = 0
const newKey = () => `b${++made}`
const emptyLine = (): Row => ({ key: newKey(), block: { kind: 'p', text: '' } })
const OPEN_END: TextKind[] = ['p', 'h', 'li', 'ol', 'todo', 'quote', 'callout']
const withLastLine = (rows: Row[]): Row[] => { const last = rows[rows.length - 1]; return last && OPEN_END.includes(last.block.kind as TextKind) ? rows : [...rows, emptyLine()] }
const rowsOf = (body: DocBlock[]): Row[] => withLastLine(body.map((block) => ({ key: newKey(), block: { ...block } })))
const bodyOf = (rows: Row[]): DocBlock[] => { const b = rows.map((r) => r.block); return b.length === 1 && b[0].kind === 'p' && b[0].text === '' ? [] : b }
const HINT: Record<TextKind, string> = { p: 'Type / for blocks, : for emoji', h: 'Heading', li: 'List', ol: 'List', todo: 'To-do', quote: 'Quote', code: 'Code', callout: 'Callout', copy: 'Text people can copy' }
const hintOf = (b: TextBlock) => (b.kind === 'h' ? `Heading ${b.level ?? 2}` : HINT[b.kind])
const textOf = (el: HTMLElement) => el.textContent ?? ''
/* What a block saves: its plain text (code keeps its line breaks) and its html once it has marks in it */
const plainOf = (el: HTMLElement) => (el.dataset.kind === 'code' ? el.innerText.replace(/\n$/, '') : textOf(el))
const htmlOf = (el: HTMLElement) => { const h = el.innerHTML.replace(/<br\s*\/?>$/i, ''); return /<[a-z]/i.test(h) ? h : undefined }
/* Marks left empty by a split (an Enter right after bold text) go away */
function prune(root: HTMLElement) { root.querySelectorAll('b, i, u, s, strike, strong, em, code, span, a, mark, font').forEach((n) => { if (!n.textContent) n.remove() }) }
function setText(el: HTMLElement, text: string) { el.textContent = text; el.dataset.empty = String(text === '') }
function setContent(el: HTMLElement, b: TextBlock) { if (b.html) el.innerHTML = b.html; else el.textContent = b.text; el.dataset.empty = String(textOf(el) === '') }
const isEmpty = (b: DocBlock) => isText(b) && b.text === '' && !b.html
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
  if (!placed) { range.selectNodeContents(el); range.collapse(at === 0) }
  range.collapse(true)
  sel.removeAllRanges(); sel.addRange(range)
}
/* Markdown at the start of an empty line */
const MD: Record<string, Turn | 'hr'> = { '#': { kind: 'h', level: 1 }, '##': { kind: 'h', level: 2 }, '###': { kind: 'h', level: 3 }, '-': { kind: 'li' }, '*': { kind: 'li' }, '1.': { kind: 'ol' }, '[]': { kind: 'todo' }, '[ ]': { kind: 'todo' }, '>': { kind: 'quote' } }
function markdown(text: string): Turn | 'hr' | null {
  const t = text.replace(/\u00a0/g, ' ')
  if (t === '```') return { kind: 'code' }
  if (t === '---') return 'hr'
  return t.endsWith(' ') ? MD[t.slice(0, -1)] ?? null : null
}

/* Where the handle sits: left of the text, centred on the first line */
const HANDLE_TOP: Partial<Record<DocBlock['kind'], number>> = { p: 5, li: 5, ol: 5, todo: 5, quote: 5, code: 15, callout: 17, copy: 15, img: 16, embed: 22, hr: -9, file: 31, table: 18, pick: 18 }
const handleTop = (b: DocBlock) => (b.kind === 'h' ? { 1: 49, 2: 38, 3: 28 }[b.level ?? 2] : HANDLE_TOP[b.kind] ?? 5)

function EditableBlock({ row, lone, slashing, register, onKeyDown, onTyped, onLeave, onToggle, onCopy }: {
  row: { key: string; block: TextBlock }; lone: boolean; slashing: boolean
  register: (key: string, el: HTMLElement) => () => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>, key: string) => void
  onTyped: (key: string, el: HTMLElement) => void
  onLeave: () => void
  onToggle: (key: string) => void
  onCopy: (text: string) => void
}) {
  const ref = useRef<HTMLElement | null>(null)
  const { key, block } = row
  useLayoutEffect(() => { const el = ref.current; if (!el) return; setContent(el, block); return register(key, el) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const onPaste = (e: ClipboardEvent<HTMLElement>) => {
    e.preventDefault()
    const raw = e.clipboardData.getData('text/plain')
    const text = block.kind === 'code' ? raw : raw.replace(/\s*[\r\n]+\s*/g, ' ')
    if (text) document.execCommand('insertText', false, text)
  }
  const props = {
    ref: (el: HTMLElement | null) => { ref.current = el },
    contentEditable: true, suppressContentEditableWarning: true, spellCheck: block.kind !== 'code' && block.kind !== 'copy',
    'data-rte': '', 'data-key': key, 'data-kind': block.kind, 'data-slashq': slashing || undefined,
    'data-placeholder': hintOf(block), 'data-lone': lone || undefined,
    onInput: (e: FormEvent<HTMLElement>) => { const el = e.currentTarget; el.dataset.empty = String(textOf(el) === ''); onTyped(key, el) },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => onKeyDown(e, key),
    onPaste, onDrop: (e: { preventDefault(): void }) => e.preventDefault(), onBlur: onLeave,
  }
  // The hint shows in an empty block: a line's while the cursor is in it (or when it's the only line), every other block's always
  const hint = 'doc-block whitespace-pre-wrap outline-none focus-visible:outline-none before:pointer-events-none before:text-n400 ' + (block.kind === 'p'
    ? 'focus:data-[empty=true]:before:content-[attr(data-placeholder)] data-lone:data-[empty=true]:before:content-[attr(data-placeholder)]'
    : 'data-[empty=true]:before:content-[attr(data-placeholder)]')
  switch (block.kind) {
    case 'h': { const H = HTAG[block.level ?? 2]; return <H {...props} className={cx(HCLS[block.level ?? 2], hint)} /> }
    case 'li': case 'ol': return <div {...props} className={hint} />
    case 'todo': return (
      <div className={TODO}>
        <button contentEditable={false} onMouseDown={(e) => e.preventDefault()} onClick={() => onToggle(key)} role="checkbox" aria-checked={!!block.done} aria-label={block.done ? 'Mark as not done' : 'Mark as done'}
          className={cx('press', BOX, block.done ? BOX_ON : `${BOX_OFF} hover:border-n500`)}>{block.done && <Ic icon={Check} size={12} />}</button>
        <div {...props} className={cx('flex-1 min-w-0', hint, block.done && 'line-through text-secondary')} />
      </div>
    )
    case 'quote': return <blockquote {...props} className={cx(QUOTE, hint)} />
    case 'code': return <pre {...props} className={cx(CODE, hint)} />
    case 'callout': return <div className={CALLOUT}><span contentEditable={false}><Ic icon={Lightbulb} size={20} className="mt-1 text-warning" /></span><div {...props} className={cx('flex-1 min-w-0', hint)} /></div>
    case 'copy': return (
      <div className={COPY}>
        <div {...props} className={cx('flex-1 min-w-0 font-mono text-[15px] leading-6', hint)} />
        <span contentEditable={false}><Btn size="sm" icon={Copy} onClick={() => onCopy(ref.current ? textOf(ref.current) : block.text)}>Copy</Btn></span>
      </div>
    )
    default: return <p {...props} className={cx(P, hint)} />
  }
}

/* + and the grip, left of a block on hover (Figma Block handle 1542:4597) */
function BlockHandle({ top, list, onPlus, onDragStart, onDragEnd, menu }: { top: number; list: boolean; onPlus: () => void; onDragStart: (e: DragEvent<HTMLElement>) => void; onDragEnd: () => void; menu: (close: () => void) => MenuItem[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div contentEditable={false} style={{ top, right: list ? 'calc(100% + 34px)' : 'calc(100% + 10px)' }}
      className={cx('absolute flex items-center gap-0.5 text-n400 transition-opacity', open ? 'opacity-100' : 'opacity-0 group-hover/row:opacity-100 focus-within:opacity-100')}>
      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onPlus} aria-label="Add a block below" data-tip="Add a block below"
        className="size-[18px] rounded-[4px] flex items-center justify-center hover:bg-muted hover:text-ink"><Ic icon={Plus} size={18} /></button>
      <div className="relative">
        <button type="button" draggable onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={() => setOpen(!open)} aria-label="Drag to move, click for options" data-tip="Drag to move · click for options"
          className={cx('size-[18px] rounded-[4px] flex items-center justify-center hover:bg-muted hover:text-ink cursor-grab active:cursor-grabbing', open && 'bg-muted text-ink')}><Ic icon={GripVertical} size={18} /></button>
        <AnimatePresence>{open && <Menu className="left-0 top-6" width={200} onClose={() => setOpen(false)} items={menu(() => setOpen(false))} />}</AnimatePresence>
      </div>
    </div>
  )
}

type EditorHandle = { focusStart: () => void }
function DocEditor({ docId, body, changed, ref }: { docId: string; body: DocBlock[]; changed?: Set<number>; ref?: Ref<EditorHandle> }) {
  const [rows, setRows] = useState<Row[]>(() => rowsOf(body))
  const latest = useRef(rows)
  const els = useRef(new Map<string, HTMLElement>())
  const timer = useRef<number | undefined>(undefined)
  const caretAfter = useRef<Caret | null>(null)
  const slashAfter = useRef<string | null>(null)
  const [slash, setSlash] = useState<{ key: string; anchor: HTMLElement; query: string } | null>(null)
  const [emoji, setEmoji] = useState<{ key: string; at: number; rect: DOMRect; colon: boolean } | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [drop, setDrop] = useState<{ key: string; after: boolean } | null>(null)
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const toast = useToast()
  useLayoutEffect(() => { latest.current = rows }, [rows])

  const register = useCallback((key: string, el: HTMLElement) => {
    els.current.set(key, el)
    return () => { if (els.current.get(key) === el) els.current.delete(key) }
  }, [])
  const readRow = (r: Row): Row => { const el = els.current.get(r.key); return el && isText(r.block) ? { ...r, block: { ...r.block, text: plainOf(el), html: htmlOf(el) } } : r }
  const read = (): Row[] => latest.current.map(readRow)
  const save = (list: Row[]) => { window.clearTimeout(timer.current); timer.current = undefined; saveDocBody(docId, bodyOf(list)) }
  const flush = () => { if (timer.current !== undefined) save(read()) }
  const change = (next: Row[], caret?: Caret) => {
    const now = withLastLine(next)
    caretAfter.current = caret ?? null
    latest.current = now
    setRows(now)
    save(now)
  }
  const indexOf = (list: Row[], key: string) => list.findIndex((r) => r.key === key)
  const typed = (key: string, el: HTMLElement) => {
    const list = latest.current, i = indexOf(list, key), row = list[i]
    // Markdown on an empty line: "# " → heading, "- " → list, "---" → divider…
    if (row && row.block.kind === 'p' && !el.querySelector('*')) {
      const to = markdown(textOf(el))
      if (to) {
        const next = [...list]
        if (to === 'hr') { const line = emptyLine(); next.splice(i, 1, { key: newKey(), block: { kind: 'hr' } }, line); change(next, { key: line.key, at: 0 }) }
        else { next[i] = { key, block: { kind: to.kind, text: '', ...(to.level ? { level: to.level } : {}) } }; change(next, { key, at: 0 }) }
        return
      }
    }
    latest.current = list.map((r) => (r.key === key ? readRow(r) : r))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => save(read()), SAVE_MS)
  }
  const flushRef = useRef(flush)
  useLayoutEffect(() => { flushRef.current = flush })
  useEffect(() => () => flushRef.current(), [])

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
    const s = slashAfter.current; slashAfter.current = null
    const sEl = s && els.current.get(s)
    if (s && sEl) { setText(sEl, '/'); sEl.focus(); placeCaret(sEl, 'end'); setSlash({ key: s, anchor: sEl, query: '' }) }
  }, [rows])

  const split = (key: string, el: HTMLElement) => {
    const list = read(), i = indexOf(list, key), row = list[i]
    if (!row || !isText(row.block)) return
    const next = [...list]
    const b = row.block
    // An empty list item, to-do, quote or callout ends it: the line turns back into text
    if (['li', 'ol', 'todo', 'quote', 'callout', 'code', 'copy'].includes(b.kind) && b.text === '') { next[i] = { key, block: { kind: 'p', text: '' } }; change(next, { key, at: 0 }); return }
    const at = caretOffset(el) ?? b.text.length
    if (b.kind === 'h' && at === 0 && b.text !== '') { next.splice(i, 0, emptyLine()); change(next, { key, at: 0 }); return }
    // Cut what's after the caret, marks and all, into the new block
    const sel = window.getSelection()
    const r = document.createRange(); r.selectNodeContents(el)
    if (sel?.rangeCount && el.contains(sel.getRangeAt(0).startContainer)) { sel.getRangeAt(0).deleteContents(); r.setStart(sel.getRangeAt(0).startContainer, sel.getRangeAt(0).startOffset) }
    else r.collapse(false)
    const tmp = document.createElement('div'); tmp.appendChild(r.extractContents())
    prune(tmp); prune(el)
    el.dataset.empty = String(textOf(el) === '')
    const restText = tmp.textContent ?? '', restHtml = /<[a-z]/i.test(tmp.innerHTML) && restText ? tmp.innerHTML : undefined
    const nextKind: TextKind = b.kind === 'li' || b.kind === 'ol' || b.kind === 'todo' ? b.kind : 'p'
    const added: Row = { key: newKey(), block: { kind: nextKind, text: restText, html: restHtml } }
    next[i] = { key, block: { ...b, text: plainOf(el), html: htmlOf(el) } }
    next.splice(i + 1, 0, added)
    change(next, { key: added.key, at: 0 })
  }
  const joinBack = (key: string): boolean => {
    const list = read(), i = indexOf(list, key), row = list[i]
    if (!row || !isText(row.block)) return false
    const next = [...list]
    if (row.block.kind !== 'p') { next[i] = { key, block: { kind: 'p', text: row.block.text, html: row.block.html } }; change(next, { key, at: 0 }); return true }
    const before = list[i - 1]
    if (!before) return false
    if (isText(before.block)) {
      const bEl = els.current.get(before.key); if (!bEl) return false
      const html = (before.block.html ?? esc(before.block.text)) + (row.block.html ?? esc(row.block.text))
      const joined: TextBlock = { ...before.block, text: before.block.text + row.block.text, html: /<[a-z]/i.test(html) ? html : undefined }
      setContent(bEl, joined)
      next[i - 1] = { ...before, block: joined }
      next.splice(i, 1)
      change(next, { key: before.key, at: before.block.text.length })
      return true
    }
    if (row.block.text === '' && i < list.length - 1) { next.splice(i, 1); const f = next.slice(i).find((r) => isText(r.block)); change(next, f ? { key: f.key, at: 0 } : undefined) }
    else if (row.block.text === '') { next.splice(i - 1, 1); change(next, { key, at: 0 }) }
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
    if (formatShortcut(e)) return
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'j' && window.getSelection()?.isCollapsed) { e.preventDefault(); continueAt(key); return }
    if (el.dataset.kind === 'code' && mod && /^[biu]$/i.test(e.key)) { e.preventDefault(); return }
    if (e.key === '/' && !mod && !e.altKey && textOf(el) === '') { e.preventDefault(); flush(); setText(el, '/'); setSlash({ key, anchor: el, query: '' }); return }
    if (e.key === ':' && !mod) {
      const at = caretOffset(el) ?? 0, before = textOf(el).slice(0, at)
      if (at === 0 || /\s$/.test(before)) window.setTimeout(() => { const sel = window.getSelection(); const rect = sel?.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : el.getBoundingClientRect(); setEmoji({ key, at: at + 1, rect: rect.height ? rect : el.getBoundingClientRect(), colon: true }) }, 0)
    }
    if (e.key === 'Enter') {
      if (el.dataset.kind === 'code' && !mod && !e.shiftKey) { e.preventDefault(); document.execCommand('insertLineBreak'); return }
      e.preventDefault(); if (!mod || el.dataset.kind === 'code') split(key, el); return
    }
    if (e.key === 'Backspace' && caretAt(el, 'start')) { if (joinBack(key)) e.preventDefault(); return }
    if ((e.key === 'ArrowUp' && caretAt(el, 'start')) || (e.key === 'ArrowDown' && caretAt(el, 'end'))) { if (moveTo(key, e.key === 'ArrowUp' ? -1 : 1)) e.preventDefault() }
  }

  /* Put a block where the empty line was (slash menu) */
  const insert = (atKey: string, choice: Choice) => {
    const list = read()
    const i = indexOf(list, atKey)
    if (i < 0) return
    const next = [...list]
    const a = choice.act
    if (a.t === 'turn') { next[i] = { key: atKey, block: { kind: a.to.kind, text: '', ...(a.to.level ? { level: a.to.level } : {}) } }; change(next, { key: atKey, at: 0 }); return }
    const empty = isEmpty(list[i].block)
    const line = emptyLine()
    const block: DocBlock = a.t === 'hr' ? { kind: 'hr' } : a.t === 'table' ? { kind: 'table', cells: [['', '', ''], ['', '', ''], ['', '', '']] } : a.t === 'copy' ? { kind: 'copy', text: '' } : { kind: 'pick', of: (a as { of: PickOf }).of }
    const added: Row = { key: newKey(), block }
    next.splice(empty ? i : i + 1, empty ? 1 : 0, added, line)
    change(next, a.t === 'copy' ? { key: added.key, at: 0 } : a.t === 'hr' || a.t === 'table' ? { key: line.key, at: 0 } : undefined)
  }
  /* Continue writing (doc S2, "Complete sentence"): one more sentence at the caret, after a short "Writing…" */
  const continueAt = (key: string) => {
    const el = els.current.get(key); if (!el || el.dataset.writing) return
    const at = caretOffset(el) ?? textOf(el).length
    const before = textOf(el).slice(0, at)
    el.dataset.writing = 'true'
    window.setTimeout(() => {
      delete el.dataset.writing
      if (!el.isConnected) return
      el.focus(); placeCaret(el, at)
      document.execCommand('insertText', false, `${before && !/\s$/.test(before) ? (/[.!?]$/.test(before) ? ' ' : '. ') : ''}${continuation()}`)
    }, AI_MS)
  }
  const choose = (c: Choice) => {
    const t = slash; setSlash(null)
    if (!t) return
    setText(t.anchor, '')
    if (c.act.t === 'continue') { t.anchor.focus(); continueAt(t.key); return }
    if (c.act.t === 'emoji') { t.anchor.focus(); placeCaret(t.anchor, 0); setEmoji({ key: t.key, at: 0, rect: t.anchor.getBoundingClientRect(), colon: false }); return }
    insert(t.key, c)
  }
  const pickEmoji = (e: string | null) => {
    const m = emoji; setEmoji(null)
    const el = m && els.current.get(m.key)
    if (!m || !el) return
    el.focus(); placeCaret(el, m.at)
    if (e) {
      if (m.colon && textOf(el).charAt(m.at - 1) === ':') window.getSelection()?.modify('extend', 'backward', 'character')
      document.execCommand('insertText', false, e)
    }
  }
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
  const duplicate = (key: string) => {
    const list = read(), i = indexOf(list, key); if (i < 0) return
    const next = [...list]; next.splice(i + 1, 0, { key: newKey(), block: { ...list[i].block } }); change(next)
  }
  const update = (key: string, patch: (b: DocBlock) => DocBlock) => change(read().map((r) => (r.key === key ? { ...r, block: patch(r.block) } : r)))
  /* + on the handle: the block menu on this line if it's empty, else on a new line below it */
  const plus = (key: string) => {
    const list = read(), i = indexOf(list, key), row = list[i]
    if (!row) return
    if (isEmpty(row.block) && row.block.kind === 'p') { slashAfter.current = key; setRows([...list]); return }
    const line = emptyLine(), next = [...list]; next.splice(i + 1, 0, line)
    slashAfter.current = line.key
    change(next)
  }
  const move = (from: string, to: string, after: boolean) => {
    if (from === to) return
    const list = read(), row = list.find((r) => r.key === from); if (!row) return
    const next = list.filter((r) => r.key !== from)
    const j = indexOf(next, to); if (j < 0) return
    next.splice(after ? j + 1 : j, 0, row)
    change(next)
  }
  /* A pick block is done: it becomes the image, the embed, the file or what the AI wrote */
  const resolve = (key: string, blocks: DocBlock[]) => {
    const list = read(), i = indexOf(list, key)
    if (i < 0) return
    const next = [...list]
    next.splice(i, 1, ...blocks.map((block) => ({ key: newKey(), block })))
    const after = next.slice(i + blocks.length).find((r) => isText(r.block))
    change(next, after ? { key: after.key, at: 0 } : undefined)
  }
  /* Bubble › Turn into: the block keeps its text (code drops the marks) */
  const turnInto = (host: HTMLElement, to: Turn) => {
    const key = host.dataset.key; if (!key) return
    const list = read(), i = indexOf(list, key), b = list[i]?.block
    if (!b || !isText(b)) return
    const next = [...list]
    next[i] = { key, block: { kind: to.kind, text: b.text, html: to.kind === 'code' ? undefined : b.html, ...(to.level ? { level: to.level } : {}) } }
    change(next, { key, at: 'end' })
  }
  const kindOf = (host: HTMLElement) => { const b = latest.current.find((r) => r.key === host.dataset.key)?.block; return b && isText(b) ? { kind: b.kind, level: b.level } : { kind: 'p' as TextKind } }
  const comment = (quote: string, text: string) => {
    const it = get().items.find((x) => x.id === docId); if (!it) return
    updateItem(docId, { comments: [...it.comments, { id: 'k' + Date.now(), who: 'marta', at: 0, text, ago: 'now', quote }], commentCount: it.commentCount + 1 })
    toast({ text: 'Comment added', icon: MessageSquare, action: { label: 'View', onClick: () => window.dispatchEvent(new Event('snaplore:comments')) } })
  }

  const lone = rows.length === 1 && rows[0].block.kind === 'p'
  const empty = lone && isEmpty(rows[0].block)
  const rowProps = (row: Row) => ({
    'data-row': row.key,
    onDragOver: (e: DragEvent<HTMLElement>) => {
      if (!drag) return
      e.preventDefault(); e.dataTransfer.dropEffect = 'move'
      const box = e.currentTarget.getBoundingClientRect(), after = e.clientY > box.top + box.height / 2
      if (drop?.key !== row.key || drop.after !== after) setDrop({ key: row.key, after })
    },
    onDrop: (e: DragEvent<HTMLElement>) => { e.preventDefault(); if (drag && drop) move(drag, drop.key, drop.after); setDrag(null); setDrop(null) },
  })
  const handle = (row: Row, list = false) => (
    <BlockHandle top={handleTop(row.block)} list={list} onPlus={() => plus(row.key)}
      onDragStart={(e) => { flush(); setDrag(row.key); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); const w = e.currentTarget.closest('[data-row]'); if (w) e.dataTransfer.setDragImage(w, 0, 12) }}
      onDragEnd={() => { setDrag(null); setDrop(null) }}
      menu={(close) => [
        { label: 'Duplicate', icon: CopyPlus, onClick: () => { close(); duplicate(row.key) } },
        { label: 'Delete', icon: Trash2, danger: true, onClick: () => { close(); remove(row.key) } },
      ]} />
  )
  const dropLine = (row: Row) => drop?.key === row.key && drag !== row.key && (
    <span aria-hidden className={cx('absolute -left-2 -right-2 h-0.5 rounded-full bg-rec-bright pointer-events-none', drop.after ? '-bottom-px' : '-top-px')} />
  )
  const textBlock = (row: { key: string; block: TextBlock }) => (
    <EditableBlock key={`${row.key}:${row.block.kind}:${row.block.level ?? ''}`} row={row} lone={lone} slashing={slash?.key === row.key && slash.query === ''} register={register} onKeyDown={onKeyDown}
      onTyped={(k, el) => { typed(k, el); if (empty && textOf(el)) setRows((r) => [...r]) }} onLeave={flush}
      onToggle={(k) => update(k, (b) => ({ ...b, done: !(b as TextBlock).done } as DocBlock))}
      onCopy={(t) => { navigator.clipboard?.writeText(t).catch(() => {}); toast({ text: 'Copied' }) }} />
  )
  const parts: ReactNode[] = []
  for (let i = 0; i < rows.length;) {
    const row = rows[i], b = row.block
    if (b.kind === 'li' || b.kind === 'ol') {
      const run: Row[] = []
      while (i < rows.length && rows[i].block.kind === b.kind) run.push(rows[i++])
      const items = run.map((r) => (
        <li key={r.key} {...rowProps(r)} className={cx('group/row relative', drag === r.key && 'opacity-40')}>
          {handle(r, true)}{textBlock(r as { key: string; block: TextBlock })}{dropLine(r)}
        </li>
      ))
      parts.push(b.kind === 'ol' ? <ol key={`ol-${run[0].key}`} className={OL}>{items}</ol> : <ul key={`ul-${run[0].key}`} className={UL}>{items}</ul>)
      continue
    }
    i++
    let inner: ReactNode
    if (b.kind === 'img') inner = <Shot src={b.src} onRemove={() => remove(row.key)} />
    else if (b.kind === 'embed') inner = <Embed itemId={b.itemId} t={b.t} onRemove={() => remove(row.key)} />
    else if (b.kind === 'hr') inner = <WithRemove label="divider" onRemove={() => remove(row.key)}><div className="py-3"><hr className="border-0 h-px bg-line-strong" /></div></WithRemove>
    else if (b.kind === 'file') inner = <FileChip name={b.name} size={b.size} onRemove={() => remove(row.key)} />
    else if (b.kind === 'table') inner = <WithRemove label="table" onRemove={() => remove(row.key)}><TableBlock cells={b.cells} onChange={(cells) => update(row.key, () => ({ kind: 'table', cells }))} /></WithRemove>
    else if (b.kind === 'pick') inner = <PickBlock of={b.of} docId={docId} onDone={(blocks) => resolve(row.key, blocks)} onRemove={() => remove(row.key)} />
    else inner = textBlock({ key: row.key, block: b })
    parts.push(
      <div key={row.key} {...rowProps(row)} className={cx('group/row relative', drag === row.key && 'opacity-40', b.kind === 'hr' && 'my-3')}>
        {handle(row)}{inner}{dropLine(row)}
      </div>,
    )
  }

  /* Changed since the last publish (Figma Doc/Change bar): a coral bar in the margin, owner only */
  const changedKey = changed ? [...changed].join(',') : ''
  useLayoutEffect(() => {
    if (!root) return
    root.querySelectorAll('[data-changed]').forEach((el) => el.removeAttribute('data-changed'))
    rows.forEach((r, i) => { if (changed?.has(i)) root.querySelector(`[data-row="${r.key}"]`)?.setAttribute('data-changed', '') })
  }, [changedKey, rows, root]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={setRoot} className={cx(BODY, 'doc-rich')}>
      {parts}
      {slash && <SlashMenu anchor={slash.anchor} query={slash.query} onQuery={filterSlash} onChoose={choose} onClose={closeSlash} />}
      {emoji && <EmojiMenu rect={emoji.rect} onPick={(e) => pickEmoji(e)} onClose={() => pickEmoji(null)} />}
      <SelectionBubble root={root} kindOf={kindOf} onTurnInto={turnInto} onComment={comment} />
    </div>
  )
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/* ============ "/" menu, grouped (Figma B2 1542:4608): Text, Media, More, AI. Markdown hints on the right. ============ */
type Act = { t: 'turn'; to: Turn } | { t: 'continue' } | { t: 'hr' } | { t: 'table' } | { t: 'copy' } | { t: 'emoji' } | { t: 'pick'; of: PickOf }
type Choice = { id: string; label: string; group: 'Text' | 'Media' | 'More' | 'AI'; icon: ReactNode; hint?: string; alias?: string; act: Act }
const CHOICES: Choice[] = [
  { id: 'h1', label: 'Heading 1', group: 'Text', icon: <Ic icon={Heading} size={18} />, hint: '#', alias: 'h1 title', act: { t: 'turn', to: { kind: 'h', level: 1 } } },
  { id: 'h2', label: 'Heading 2', group: 'Text', icon: <Ic icon={Heading} size={18} />, hint: '##', alias: 'h2', act: { t: 'turn', to: { kind: 'h', level: 2 } } },
  { id: 'h3', label: 'Heading 3', group: 'Text', icon: <Ic icon={Heading} size={18} />, hint: '###', alias: 'h3', act: { t: 'turn', to: { kind: 'h', level: 3 } } },
  { id: 'li', label: 'Bulleted list', group: 'Text', icon: <Ic icon={List} size={18} />, hint: '-', alias: 'bullet ul', act: { t: 'turn', to: { kind: 'li' } } },
  { id: 'ol', label: 'Numbered list', group: 'Text', icon: <Ic icon={ListOrdered} size={18} />, hint: '1.', alias: 'ol ordered', act: { t: 'turn', to: { kind: 'ol' } } },
  { id: 'todo', label: 'To-do list', group: 'Text', icon: <Ic icon={ListTodo} size={18} />, hint: '[]', alias: 'todo checkbox task check', act: { t: 'turn', to: { kind: 'todo' } } },
  { id: 'quote', label: 'Quote', group: 'Text', icon: <Ic icon={TextQuote} size={18} />, hint: '>', act: { t: 'turn', to: { kind: 'quote' } } },
  { id: 'code', label: 'Code block', group: 'Text', icon: <Ic icon={SquareCode} size={18} />, hint: '```', alias: 'snippet', act: { t: 'turn', to: { kind: 'code' } } },
  { id: 'hr', label: 'Divider', group: 'Text', icon: <Ic icon={SeparatorHorizontal} size={18} />, hint: '---', alias: 'line hr separator', act: { t: 'hr' } },
  { id: 'image', label: 'Image', group: 'Media', icon: <Ic icon={ImageIcon} size={18} />, alias: 'screenshot picture', act: { t: 'pick', of: 'image' } },
  { id: 'video', label: 'Video', group: 'Media', icon: <Ic icon={Video} size={18} className="text-kind-video" />, act: { t: 'pick', of: 'video' } },
  { id: 'guide', label: 'Guide', group: 'Media', icon: <GuideIcon size={18} className="text-kind-guide" />, act: { t: 'pick', of: 'guide' } },
  { id: 'file', label: 'File attachment', group: 'Media', icon: <Ic icon={Paperclip} size={18} />, alias: 'pdf upload attach', act: { t: 'pick', of: 'file' } },
  { id: 'table', label: 'Table', group: 'More', icon: <Ic icon={Table} size={18} />, alias: 'grid', act: { t: 'table' } },
  { id: 'callout', label: 'Callout', group: 'More', icon: <Ic icon={Lightbulb} size={18} />, alias: 'note tip info', act: { t: 'turn', to: { kind: 'callout' } } },
  { id: 'copy', label: 'Copy field', group: 'More', icon: <Ic icon={Copy} size={18} />, alias: 'clipboard', act: { t: 'copy' } },
  { id: 'emoji', label: 'Emoji', group: 'More', icon: <Ic icon={Smile} size={18} />, hint: ':', act: { t: 'emoji' } },
  { id: 'ai', label: 'Write with AI', group: 'AI', icon: <Ic icon={Sparkles} size={18} className="text-rec" />, alias: 'ai', act: { t: 'pick', of: 'ai' } },
  { id: 'continue', label: 'Continue writing', group: 'AI', icon: <Ic icon={PenLine} size={18} className="text-rec" />, hint: '⌘J', alias: 'ai complete sentence next', act: { t: 'continue' } },
  { id: 'genimg', label: 'Generate image', group: 'AI', icon: <Ic icon={ImagePlus} size={18} className="text-rec" />, alias: 'ai picture illustration draw', act: { t: 'pick', of: 'genimg' } },
]
function named(q: string) {
  if (q === '') return CHOICES
  const t = q.trimEnd().toLowerCase()
  if (!t) return []
  return CHOICES.filter(({ label, alias }) => { const n = `${label} ${alias ?? ''}`.toLowerCase(); return n.startsWith(t) || n.split(' ').some((w) => w.startsWith(t)) })
}
function SlashMenu({ anchor, query, onQuery, onChoose, onClose }: { anchor: HTMLElement; query: string; onQuery: (q: string) => void; onChoose: (c: Choice) => void; onClose: (how: 'escape' | 'backspace' | 'outside') => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const shown = named(query)
  const [sel, setSel] = useState(0)
  const [kbd, setKbd] = useState(false)
  useEffect(() => setSel(0), [query])
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return
    const box = anchor.getBoundingClientRect()
    const below = box.bottom + 4 + m.offsetHeight <= window.innerHeight - 8
    m.style.top = `${Math.round(below ? box.bottom + 4 : Math.max(8, box.top - 6 - m.offsetHeight))}px`
    m.style.left = `${Math.round(Math.min(box.left, window.innerWidth - 8 - m.offsetWidth))}px`
    m.focus()
  }, [anchor, shown.length])
  useEffect(() => { if (kbd) ref.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: 'nearest' }) }, [sel, kbd])
  useEffect(() => {
    const fn = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) onClose('outside') }
    document.addEventListener('pointerdown', fn); return () => document.removeEventListener('pointerdown', fn)
  })
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = shown.length
    if (e.key === 'ArrowDown') { setKbd(true); setSel((s) => (n ? (s + 1) % n : 0)) }
    else if (e.key === 'ArrowUp') { setKbd(true); setSel((s) => (n ? (s - 1 + n) % n : 0)) }
    else if (e.key === 'Escape') onClose('escape')
    else if (e.key === 'Tab') onClose('outside')
    else if (e.key === 'Backspace') { if (query === '') onClose('backspace'); else onQuery(query.slice(0, -1)) }
    else if (e.key === 'Enter') { if (n) onChoose(shown[sel]); else onClose('escape') }
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const q = query + e.key
      onQuery(q)
      if (e.key === ' ' && !named(q).length) onClose('escape')
    } else return
    e.preventDefault(); e.stopPropagation()
  }
  const rows: ReactNode[] = []
  shown.forEach((c, i) => {
    if (i === 0 || shown[i - 1].group !== c.group) rows.push(<div key={`g-${c.group}`} className="pt-2 pb-1 pl-2.5 text-[12px] font-medium text-secondary">{c.group}</div>)
    rows.push(
      <button key={c.id} data-i={i} role="menuitem" tabIndex={-1} onClick={() => onChoose(c)} onMouseMove={() => { setKbd(false); setSel(i) }}
        className={cx('w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-left text-[14px] font-medium text-ink shrink-0', i === sel && 'bg-muted')}>
        <span className="flex shrink-0 text-secondary">{c.icon}</span><span className="flex-1">{c.label}</span>
        {c.hint && <span className="text-[12px] font-normal text-secondary">{c.hint}</span>}
      </button>,
    )
  })
  return createPortal(
    <motion.div ref={ref} role="menu" aria-label="Insert a block" tabIndex={-1} onKeyDown={onKeyDown}
      initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={T.pop} style={{ transformOrigin: 'top left' }}
      className="fixed z-[80] w-[300px] max-h-[440px] overflow-y-auto thin-scroll bg-white rounded-[12px] shadow-menu border border-line p-1 outline-none focus-visible:outline-none">
      {rows}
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
  if (of === 'file') return <PickFile onDone={onDone} onRemove={onRemove} />
  if (of === 'genimg') return <GenImage onDone={onDone} onRemove={onRemove} />
  return <PickVideo guide={of === 'guide'} onDone={onDone} onRemove={onRemove} />
}

/* Generate image (doc S2): a prompt and a style, two takes to pick from, Try again for two more */
function GenImage({ onDone, onRemove }: { onDone: (b: DocBlock[]) => void; onRemove: () => void }) {
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState<ImageStyle>('Illustration')
  const [state, setState] = useState<'idle' | 'making' | 'done'>('idle')
  const [round, setRound] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const make = (r: number) => { if (!prompt.trim()) return; setRound(r); setState('making'); timer.current = window.setTimeout(() => setState('done'), WRITING_MS) }
  const takes = state === 'done' ? [0, 1].map((v) => generateImage(prompt, style, round * 2 + v)) : []
  return (
    <div className={cx(PICK_BOX, 'bg-kind-video-hover border-[#f8d5cf]')} contentEditable={false}>
      <PickHead icon={<Ic icon={ImagePlus} className="text-rec" />} title="Generate image" onRemove={onRemove} />
      <textarea autoFocus value={prompt} disabled={state === 'making'} onChange={(e) => { setPrompt(e.target.value); if (state === 'done') setState('idle') }} rows={2} placeholder="Describe the image, e.g. “A team inviting a new member”"
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); make(0) } }}
        className="mt-3 block w-full resize-none rounded-[8px] border border-line-strong bg-white px-3 py-2 text-[14px] outline-none focus-visible:outline-none focus:border-rec focus:shadow-[0_0_0_3px_var(--color-rec-subtle)] placeholder:text-n500" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {IMAGE_STYLES.map((st) => (
          <button key={st} disabled={state === 'making'} onClick={() => { setStyle(st); if (state === 'done') make(round) }} aria-pressed={style === st}
            className={cx('h-8 px-2.5 rounded-[8px] border text-[13px] font-medium transition-colors', style === st ? 'bg-white border-rec text-rec' : 'bg-white/60 border-line-strong text-ink hover:border-line-hover')}>{st}</button>
        ))}
      </div>
      {state !== 'idle' && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {state === 'making'
            ? [0, 1].map((k) => <div key={k} className="aspect-[720/383] rounded-[8px] bg-white border border-line overflow-hidden"><div className="size-full animate-pulse bg-gradient-to-br from-accent-subtle to-white" /></div>)
            : takes.map((src) => (
              <button key={src} onClick={() => onDone([{ kind: 'img', src }])} aria-label="Use this image" data-tip="Use this image"
                className="press aspect-[720/383] rounded-[8px] overflow-hidden border border-line bg-white hover:border-rec hover:shadow-[0_2px_8px_rgba(25,24,24,0.08)]">
                <img src={src} className="size-full object-cover" draggable={false} />
              </button>
            ))}
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        <span className="flex-1 text-[13px] text-secondary">{state === 'done' ? 'Pick one to add it' : state === 'making' ? 'Making two takes…' : ''}</span>
        {state === 'done' && <Btn size="sm" icon={RotateCcw} onClick={() => make(round + 1)}>Try again</Btn>}
        {state !== 'done' && <Btn size="sm" kind="accent" icon={state === 'making' ? undefined : Sparkles} loading={state === 'making'} disabled={!prompt.trim()} onClick={() => make(0)} className="disabled:opacity-50">{state === 'making' ? 'Generating…' : 'Generate'}</Btn>}
      </div>
    </div>
  )
}

/* File attachment: a few files from your drive, or upload one (prototype: a sample PDF) */
const FILES = [
  { name: 'Refund policy 2027.pdf', size: 'PDF · 240 KB' },
  { name: 'Pricing and plans.xlsx', size: 'Spreadsheet · 88 KB' },
  { name: 'Onboarding checklist.pdf', size: 'PDF · 1.2 MB' },
]
function PickFile({ onDone, onRemove }: { onDone: (b: DocBlock[]) => void; onRemove: () => void }) {
  return (
    <div className={PICK_BOX} contentEditable={false}>
      <PickHead icon={<Ic icon={Paperclip} className="text-secondary" />} title="Attach a file" onRemove={onRemove} />
      <div className="mt-3 text-[13px] text-secondary">Recent files</div>
      <div className="mt-1 -mx-1">
        {FILES.map((f) => (
          <button key={f.name} onClick={() => onDone([{ kind: 'file', ...f }])} className="w-full h-11 px-1 rounded-[8px] flex items-center gap-3 text-left hover:bg-kind-doc-hover">
            <span className="size-8 rounded-[6px] bg-kind-doc-tint text-kind-doc flex items-center justify-center shrink-0"><Ic icon={/xlsx$/.test(f.name) ? FileSpreadsheet : FileText} /></span>
            <span className="flex-1 min-w-0 truncate font-medium">{f.name}</span>
            <span className="text-[12px] text-secondary pr-2">{f.size}</span>
          </button>
        ))}
      </div>
      <Btn size="sm" icon={Upload} className="mt-3" onClick={() => onDone([{ kind: 'file', name: 'Uploaded file.pdf', size: 'PDF · 512 KB' }])}>Upload a file</Btn>
    </div>
  )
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
    <div className={cx(PICK_BOX, 'bg-kind-video-hover border-[#f8d5cf]')} contentEditable={false}>
      <PickHead icon={<Ic icon={Sparkles} className="text-rec" />} title="Write with AI" onRemove={onRemove} />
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
              className={cx('h-8 px-2.5 rounded-[8px] border text-[13px] font-medium transition-colors', preset === p ? 'bg-white border-rec text-rec' : 'bg-white/60 border-line-strong text-ink hover:border-line-hover')}>{p}</button>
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
        <span className="size-8 rounded-[8px] bg-rec-subtle text-rec flex items-center justify-center"><Ic icon={Sparkles} /></span>
        <h2 className="flex-1 text-[18px] font-semibold">Write a document with AI</h2>
        <button onClick={onClose} aria-label="Close" className="-mr-1 size-8 rounded-[8px] flex items-center justify-center text-secondary hover:bg-muted hover:text-ink"><Ic icon={X} /></button>
      </div>
      <div className="mt-5 text-[13px] font-medium text-secondary">Write it as</div>
      <div role="radiogroup" className="mt-1 -mx-2 flex flex-col">
        {PRESETS.map((p) => (
          <label key={p} className={cx('h-9 px-2 rounded-[8px] flex items-center gap-2.5 text-[14px] font-medium', writing ? 'text-disabled cursor-not-allowed' : 'cursor-pointer hover:bg-kind-doc-hover')}>
            <input type="radio" name="doc-preset" checked={preset === p} disabled={writing} onChange={() => setPreset(p)} className="size-3.5 accent-[#cf432d]" />{p}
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
          <Ic icon={Plus} size={14} />
          {/* Same kind tile as the grid cards (Ihor Dec 22) */}
          <span className={cx('size-5 shrink-0 rounded-[5px] flex items-center justify-center', KIND_TINT.doc)}><KindIc it={{ kind: 'article' }} size={14} /></span>
          Add document
        </button>
      )}
    </section>
  )
}
