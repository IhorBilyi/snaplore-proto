/* Connected sources (doc S11, Ihor Dec 18, Figma 1555:76076 C01–C10).
   A space admin connects GitHub, Bitbucket, Google Docs or Confluence in Space settings › Sources. Each connection lands
   as one folder in the space; what it brings in are Documents that stay read-only here and sync on an interval.
   Disconnect keeps them as snapshots (editable, no longer syncing) or sends them to Trash.
   Model only (no store import, so the store can seed from it). UI + actions: sources.tsx */
import type { DocBlock, Item } from './data'
import { foldersOf, type SFolder } from './spacesData'

export type SourceKind = 'github' | 'bitbucket' | 'gdocs' | 'confluence'
export const SOURCE_KINDS: SourceKind[] = ['github', 'bitbucket', 'gdocs', 'confluence']
export const SOURCE_NAME: Record<SourceKind, string> = { github: 'GitHub', bitbucket: 'Bitbucket', gdocs: 'Google Docs', confluence: 'Confluence' }
/* What each source brings in (C01 rows) */
export const SOURCE_WHAT: Record<SourceKind, string> = {
  github: 'Markdown files from a repository',
  bitbucket: 'Markdown files from a repository',
  gdocs: 'Docs from a shared drive or folder',
  confluence: 'Pages from one or more Confluence spaces',
}
export const SOURCE_HOST: Record<SourceKind, string> = { github: 'github.com', bitbucket: 'bitbucket.org', gdocs: 'docs.google.com', confluence: 'acme.atlassian.net' }

export type Interval = '15m' | 'hour' | 'day'
export const INTERVAL_LABEL: Record<Interval, string> = { '15m': 'Every 15 minutes', hour: 'Every hour', day: 'Once a day' }
/* status: importing (first import running, done of total), synced, syncing (Sync now), error (access expired), paused */
export type Connection = {
  id: string; space: string; kind: SourceKind
  /* What is connected: a Confluence space, a repo, a Drive folder */
  label: string
  /* Repos only */
  branch?: string; path?: string
  /* The space folder it fills */
  folder: string
  status: 'importing' | 'synced' | 'syncing' | 'error' | 'paused'
  synced: string; interval: Interval
  done?: number; total?: number
  errorSince?: string; pausedBy?: string
  /* Pages waiting in the source that come in on the next sync (demo: Sync now brings one new document) */
  pending?: string[]
}
/* An item that came from a source. snapshot = date the source was disconnected (Keep): it no longer syncs and can be edited */
export type ItemSource = { conn: string; kind: SourceKind; snapshot?: string }

/* ---------- What each source holds (the pick step and what an import brings in) ---------- */
export type Collection = { label: string; titles: string[] }
export const COLLECTIONS: Record<SourceKind, Collection[]> = {
  confluence: [
    { label: 'Engineering handbook', titles: ['Deploying to production', 'Local development setup', 'Code review guidelines', 'Incident response', 'Feature flags', 'Database migrations'] },
    { label: 'Product specs', titles: ['Billing v2 spec', 'Workspace roles', 'Search ranking', 'Mobile onboarding', 'Usage-based pricing'] },
    { label: 'Support runbooks', titles: ['Refunds over $500', 'Account recovery', 'Escalating to engineering', 'Data export requests'] },
  ],
  gdocs: [
    { label: 'Support macros', titles: ['Password reset reply', 'Billing dispute reply', 'Outage apology'] },
    { label: 'Sales playbooks', titles: ['Discovery call checklist', 'Pricing objections', 'Security questionnaire answers', 'Renewal playbook'] },
    { label: 'HR policies', titles: ['Remote work policy', 'Expense policy', 'Parental leave'] },
  ],
  github: [
    { label: 'acme/handbook', titles: ['README', 'Architecture overview', 'Release process', 'On-call guide'] },
    { label: 'acme/api-docs', titles: ['Authentication', 'Pagination', 'Webhooks', 'Rate limits', 'Errors'] },
    { label: 'acme/design-system', titles: ['Getting started', 'Tokens', 'Contributing'] },
  ],
  bitbucket: [
    { label: 'acme/platform', titles: ['Service catalogue', 'Runbook template', 'Monitoring'] },
    { label: 'acme/mobile', titles: ['Build and sign', 'Release to stores', 'Crash triage'] },
  ],
}
export const collection = (kind: SourceKind, label: string) => COLLECTIONS[kind].find((c) => c.label === label)
/* Folder name for a repo: the repo name without the owner, capitalised (acme/handbook → Handbook) */
export const folderNameFor = (kind: SourceKind, label: string) => {
  if (kind !== 'github' && kind !== 'bitbucket') return label
  const n = label.split('/').pop() ?? label
  return n[0].toUpperCase() + n.slice(1).replace(/-/g, ' ')
}

/* ---------- Document bodies ---------- */
const AUTHORS = ['priya', 'tom', 'daniel', 'oleh', 'sofia', 'dana']
const WRITTEN: Record<string, [string, string][]> = {
  'Deploying to production': [
    ['Before you deploy', 'Run the release checklist in #deploys and make sure CI is green on main. Deploys are frozen after 4 pm on Fridays.'],
    ['Deploy', 'Merge the release pull request. The pipeline builds, runs smoke tests and rolls out to 10% of traffic before going wide.'],
    ['Roll back', 'Press Rollback in Argo or run make rollback. Post in #incidents right away, even if the rollback worked.'],
  ],
  'Local development setup': [
    ['Install the tools', 'Install Docker, Node 22 and the acme CLI. Run acme doctor to check everything is in place.'],
    ['Start the stack', 'Run acme up. The first start pulls images and seeds a test database, which takes about five minutes.'],
  ],
  'Incident response': [
    ['Declare it', 'Anyone can declare an incident with /incident in Slack. Pick a severity; when unsure, pick the higher one.'],
    ['Roles', 'The incident lead coordinates, a scribe keeps the timeline, and one person talks to customers.'],
    ['After', 'Write the review within five working days. Focus on what made the problem possible, not who pressed what.'],
  ],
  'Architecture overview': [
    ['Services', 'The web app talks to the API gateway, which routes to the recording, media and search services.'],
    ['Data', 'Postgres holds accounts and metadata. Media lives in object storage behind the CDN.'],
  ],
  'Password reset reply': [
    ['When to use it', 'The customer can’t sign in and has already tried the reset link once.'],
    ['Reply', 'Thanks for reaching out. I’ve sent a fresh reset link to your sign-in email; it works for 30 minutes.'],
  ],
}
export function sourceBody(title: string): DocBlock[] {
  const parts = WRITTEN[title] ?? [
    ['What this covers', `How ${title.toLowerCase()} works at Acme and who to ask when something is unclear.`],
    ['How to do it', 'Follow the steps in order. Each one links to the tool you need, and most take a few minutes.'],
    ['Good to know', 'If anything here is out of date, change it in the source. The next sync brings the change in.'],
  ]
  return parts.flatMap(([h, p]): DocBlock[] => [{ kind: 'h', text: h }, { kind: 'p', text: p }])
}
const derive = (body: DocBlock[]) => {
  const sections: { h: string; p: string }[] = []
  let words = 0
  for (const b of body) {
    if (!('text' in b)) continue
    words += b.text.split(/\s+/).filter(Boolean).length
    if (b.kind === 'h') sections.push({ h: b.text, p: '' })
    else if (sections.length) sections[sections.length - 1].p += (sections[sections.length - 1].p ? ' ' : '') + b.text
  }
  return { sections, readTime: Math.max(1, Math.round(words / 200)) }
}
let n = 0
export function sourceDoc(c: Pick<Connection, 'id' | 'kind' | 'space' | 'folder'>, title: string, date = 'Today'): Item {
  const body = sourceBody(title)
  const id = `src-${c.id}-${++n}`
  return {
    id, kind: 'article', title, owner: AUTHORS[(title.length + n) % AUTHORS.length], duration: 0, img: '', chapters: [], views: (title.length * 7) % 60,
    comments: [], commentCount: 0, date, group: 'This week', slug: `doc-src-${n}`, space: c.space, sfolder: c.folder, body, ...derive(body),
    source: { conn: c.id, kind: c.kind },
  }
}

/* ---------- Seeds: Product (s0) has three connections, one of them broken ---------- */
const seedFolder = (space: string, id: string, name: string): SFolder => {
  const f: SFolder = { id, name, count: 0, updated: 'Today', order: -1 }
  const list = foldersOf(space)
  if (!list.some((x) => x.id === id)) list.unshift(f)
  return f
}
export const SEED_CONNECTIONS: Connection[] = [
  { id: 'c1', space: 's0', kind: 'confluence', label: 'Engineering handbook', folder: 's0-fsrc1', status: 'synced', synced: '5 min ago', interval: 'hour', pending: ['On-call handover'] },
  { id: 'c2', space: 's0', kind: 'github', label: 'acme/handbook', branch: 'main', path: 'docs/', folder: 's0-fsrc2', status: 'synced', synced: '1 hour ago', interval: 'hour' },
  { id: 'c3', space: 's0', kind: 'gdocs', label: 'Support macros', folder: 's0-fsrc3', status: 'error', synced: 'Dec 16', errorSince: 'Dec 16', interval: 'hour' },
]
export function seedSourceDocs(): Item[] {
  const out: Item[] = []
  for (const c of [...SEED_CONNECTIONS].reverse()) seedFolder(c.space, c.folder, folderNameFor(c.kind, c.label))
  for (const c of SEED_CONNECTIONS) for (const t of collection(c.kind, c.label)!.titles) out.push(sourceDoc(c, t, c.status === 'error' ? 'Dec 16' : 'Today'))
  return out
}
