/* Context menu actions that need a dialog or real store work (Version B parity, Ihor Dec 15).
   Hosts are rendered once in App, opened through store fields, so any ··· menu can use them:
   renameFor (Rename), newFolderIn (New folder in a space or Private), newSpace (Create a space). */
import { useEffect, useState } from 'react'
import { Folder } from 'lucide-react'
import type { Item } from './data'
import { CreateSpaceDialog } from './nav'
import { folderRoute } from './spaceContent'
import { addFolder, folderById } from './spacesData'
import { get, go, set, updateItem, useStore } from './store'
import { Btn, Dialog, useToast } from './ui'

/* ---------- Rename (cards, list rows, folder page, video/guide/doc pages) ---------- */
export const openRename = (id: string) => set({ renameFor: id })

/* Space folders are cards built from the space's folder list (slug sf:<space>:<folder>), so their name lives there */
export function renameItem(id: string, title: string) {
  const it = get().items.find((i) => i.id === id)
  const f = folderById(id)
  if (f && (!it || it.slug?.startsWith('sf:'))) { f.name = title; set((s) => ({ items: [...s.items] })); return }
  if (it) updateItem(id, { title })
}

function RenameHost() {
  const id = useStore((s) => s.renameFor)
  const it = useStore((s) => s.items.find((i) => i.id === id))
  const sf = id ? folderById(id) : undefined
  const current = it?.title ?? sf?.name ?? ''
  const [name, setName] = useState('')
  useEffect(() => { if (id) setName(current) }, [id]) // eslint-disable-line
  const close = () => set({ renameFor: null })
  const save = () => { const v = name.trim(); if (id && v && v !== current) renameItem(id, v); close() }
  const what = it?.kind === 'folder' || sf ? 'folder' : it?.kind === 'article' ? 'document' : it?.entity === 'guide' ? 'guide' : 'video'
  return (
    <Dialog open={!!id} onClose={close} width={400}>
      <div className="text-[16px] font-semibold">Rename {what}</div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') close() }}
        className="mt-4 w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" />
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={close}>Cancel</Btn><Btn kind="accent" onClick={save} disabled={!name.trim()}>Rename</Btn></div>
    </Dialog>
  )
}

/* ---------- Duplicate: a real copy right after the original, same place ---------- */
export function duplicateItem(id: string): string | undefined {
  const it = get().items.find((i) => i.id === id)
  if (!it || it.kind === 'folder') return
  const nid = `${it.id}-copy-${Date.now()}`
  const copy: Item = { ...it, id: nid, title: `${it.title} (copy)`, slug: `${it.slug}-copy-${Date.now()}`, views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', fresh: false, share: undefined }
  set((s) => { const at = s.items.findIndex((i) => i.id === id) + 1; return { items: [...s.items.slice(0, at), copy, ...s.items.slice(at)] } })
  return nid
}

/* ---------- New folder in a space (or Private = 'me') ---------- */
export const openNewFolder = (spaceId: string) => set({ newFolderIn: spaceId })

export function createFolderIn(spaceId: string, title: string) {
  if (spaceId === 'me') {
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now()
    set((s) => ({ items: [{ id: 'f-' + slug, kind: 'folder', title, owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', count: 0, previews: [], slug }, ...s.items] }))
    return { name: 'library' as const, folder: slug }
  }
  const f = addFolder(spaceId, title)
  set((s) => ({ items: [...s.items] })) // the page and the sidebar tree re-read the space
  return { name: 'library' as const, space: spaceId, sfolder: f.id }
}

function NewFolderHost() {
  const spaceId = useStore((s) => s.newFolderIn)
  const sp = useStore((s) => s.spaces.find((x) => x.id === spaceId))
  const toast = useToast()
  const [name, setName] = useState('')
  useEffect(() => { if (spaceId) setName('') }, [spaceId])
  const close = () => set({ newFolderIn: null })
  const create = () => {
    if (!spaceId) return
    const title = name.trim() || 'Untitled folder'
    const route = createFolderIn(spaceId, title)
    close(); go(route)
    toast({ text: `Folder “${title}” created in ${spaceId === 'me' ? 'Private' : sp?.name ?? 'the space'}`, icon: Folder })
  }
  return (
    <Dialog open={!!spaceId} onClose={close} width={400}>
      <div className="text-[16px] font-semibold">New folder</div>
      <div className="text-[13px] text-secondary mt-1">In {spaceId === 'me' ? 'Private' : sp?.name}</div>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') create(); if (e.key === 'Escape') close() }} placeholder="Folder name"
        className="mt-4 w-full h-10 rounded-[8px] border border-line-strong px-3 outline-none focus:border-rec-bright text-[14px]" />
      <div className="flex justify-end gap-2 mt-5"><Btn onClick={close}>Cancel</Btn><Btn kind="accent" onClick={create}>Create folder</Btn></div>
    </Dialog>
  )
}

/* ---------- Folder ··· (folder page header + folder cards) ---------- */
export function trashFolder(it: Item, toast: ReturnType<typeof useToast>) {
  updateItem(it.id, { trashed: true })
  const r = get().route as { name: string; folder?: string; sfolder?: string }
  if (r.name === 'library' && (r.folder === it.slug || r.sfolder === it.id)) go({ name: 'library' })
  toast({ text: `Moved “${it.title}” to trash`, action: { label: 'Undo', onClick: () => updateItem(it.id, { trashed: false }) } })
}
export const openFolder = (it: Item) => go(folderRoute(it))

export function MenuHosts() {
  const newSpace = useStore((s) => s.newSpace)
  return (<>
    <RenameHost />
    <NewFolderHost />
    <CreateSpaceDialog open={newSpace} onClose={() => set({ newSpace: false })} />
  </>)
}
