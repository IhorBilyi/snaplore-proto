/* Spaces and their folders (Figma N06 · G01–G14). Built for scale: 300 spaces × 300 folders.
   The sidebar never lists them all: filter, Pinned, Recent, then "All spaces" / "All N folders". */

/* access = YOUR membership: joined, open to join, or private (no access until an admin adds you).
   vis = who can see the space (Figma M07/M08, Ihor Dec 11): Private / Everyone in Acme / Public. */
export type Access = 'joined' | 'open' | 'private'
export type Visibility = 'private' | 'org' | 'public'
export type SpaceRole = 'owner' | 'admin' | 'edit' | 'view'
export type Space = {
  id: string; name: string; color: string; letter: string; count: number; desc: string; access: Access; members: number; folderCount: number
  vis?: Visibility; createdBy?: string; created?: number; activity?: number; role?: SpaceRole; requested?: boolean
  archived?: { by: string; at: number }
  /* Approvals (Version B spec 15.3): documents need an admin's approval before the space can see them */
  approvals?: boolean
  /* Doc S12 (old app's per-workspace default): videos in this space are kept for the long term, so the
     workspace retention (Settings › Retention) never expires them */
  keepLong?: boolean
}
export const visOf = (sp: Space): Visibility => sp.vis ?? (sp.access === 'private' ? 'private' : 'org')
export const VIS_LABEL: Record<Visibility, string> = { private: 'Private', org: 'Everyone in Acme', public: 'Public' }
export const ROLE_LABEL: Record<SpaceRole, string> = { owner: 'Owner', admin: 'Admin', edit: 'Can edit', view: 'Can view' }
/* Doc S12: user groups get a role in a space, like a person. Everyone in the group gets that role;
   someone who also has their own role gets the higher of the two. */
export type UserGroup = { id: string; name: string; people: string[]; size: number }
export const GROUPS: UserGroup[] = [
  { id: 'g-design', name: 'Design team', people: ['priya', 'sofia', 'oleh'], size: 6 },
  { id: 'g-eng', name: 'Engineering', people: ['daniel', 'tom', 'adam'], size: 14 },
  { id: 'g-support', name: 'Customer support', people: ['dana', 'sofia'], size: 9 },
  { id: 'g-lead', name: 'Leadership', people: ['marta', 'daniel'], size: 4 },
  { id: 'g-sales', name: 'Sales EMEA', people: ['adam'], size: 7 },
]
const RANK: Record<SpaceRole, number> = { view: 0, edit: 1, admin: 2, owner: 3 }
export const higherRole = (a: SpaceRole, b: SpaceRole) => (RANK[a] >= RANK[b] ? a : b)
/* Owners and admins manage the space: settings, members, archive, delete */
export const canManage = (sp: Space) => sp.id !== 'me' && (sp.role === 'owner' || sp.role === 'admin' || (!sp.role && sp.access === 'joined'))

/* Prototype "today" = Dec 10, 2026 */
const DAY = 86400000
export const NOW = new Date(2026, 11, 10, 15, 0).getTime()
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const fmtDate = (t: number) => { const d = new Date(t); return `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}` }
export const fmtAgo = (t: number) => {
  const h = Math.round((NOW - t) / 3600000)
  if (h < 1) return 'Just now'
  if (h < 12) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`
  const d = new Date(t), n = new Date(NOW)
  if (d.toDateString() === n.toDateString()) return 'Today'
  if (new Date(NOW - DAY).toDateString() === d.toDateString()) return 'Yesterday'
  return d.getFullYear() === n.getFullYear() ? `${MON[d.getMonth()]} ${d.getDate()}` : fmtDate(t)
}
const CREATORS = ['marta', 'tom', 'dana', 'priya', 'marta', 'oleh', 'dana', 'daniel', 'sofia', 'adam', 'oleh', 'tom']
export type SFolder = { id: string; name: string; count: number; updated: string; order: number }

const COLORS = ['blue', 'teal', 'amber', 'purple', 'pink', 'green', 'coral']

const NAMED: [string, string, string][] = [
  ['Product', 'blue', 'Release notes, feature demos and bug repros'],
  ['Sales', 'teal', 'Demos and call recordings'],
  ['Support', 'amber', 'How-tos for customer questions'],
  ['Onboarding', 'purple', 'First-week guides for new hires'],
  ['Design', 'pink', 'Design reviews and handoffs'],
  ['Marketing', 'green', 'Launch videos and campaign walkthroughs'],
  ['Finance', 'coral', 'Month-end close and reporting'],
  ['Engineering', 'blue', 'Architecture walkthroughs and incident reviews'],
  ['Customer success', 'teal', 'Playbooks and walkthroughs for the CS team'],
  ['Release management', 'amber', 'How we ship, step by step'],
  ['Developer relations', 'green', 'SDK demos and talks'],
  ['People ops', 'purple', 'Benefits, payroll and policies'],
  ['Legal', 'pink', 'Contract templates explained'],
  ['Security', 'coral', 'Access reviews and audits'],
  ['Data', 'blue', 'Dashboards and how to read them'],
]
const TEAMS = ['Platform', 'Growth', 'Billing', 'Mobile', 'Partners', 'Enterprise', 'Payments', 'Analytics', 'Infra', 'Identity', 'Search', 'Integrations', 'Checkout', 'Reporting', 'Localization', 'QA', 'Research', 'Brand', 'Events', 'Recruiting']
const REGIONS = ['EMEA', 'APAC', 'Americas', 'DACH', 'Nordics', 'UK', 'LATAM', 'Japan', 'India', 'France', 'Benelux', 'Iberia', 'ANZ', 'Canada', 'Korea', 'Brazil']

/* My drafts (was Personal space): where new recordings land by default (Ihor Dec 8). Since Dec 11 it is its own top nav item
   "My drafts" (first, above Library) and is no longer listed under Spaces; shown with a file-pen glyph on a neutral tile. */
export const PERSONAL: Space = { id: 'me', name: 'Private', color: 'grey', letter: 'M', count: 0, desc: 'Only you can see these. Move one to a space to share it with your team.', access: 'joined', members: 1, folderCount: 0, vis: 'private', role: 'owner', createdBy: 'marta', created: NOW - 400 * DAY, activity: NOW - 2 * 3600000 }
/* Generated sample spaces (s0…s299) come with sample folders and videos. Personal and spaces you create start empty. */
export const isSample = (spaceId: string) => /^s\d+$/.test(spaceId)

export const SPACES: Space[] = (() => {
  const out: Space[] = [PERSONAL]
  NAMED.forEach(([name, color, desc], i) => out.push(mk(i, name, color, desc)))
  let i = out.length - 1
  for (const r of REGIONS) for (const t of TEAMS) {
    if (out.length >= 301) break
    out.push(mk(i++, `${t} · ${r}`, COLORS[i % COLORS.length], `${t} team in ${r}`))
  }
  return out
})()

function mk(i: number, name: string, color: string, desc: string): Space {
  const access: Access = i < 9 ? 'joined' : i % 7 === 3 ? 'private' : i % 3 === 0 ? 'joined' : 'open'
  // Design (s4) is private but you're in it; a few spaces are public (watchable outside Acme)
  const vis: Visibility = access === 'private' || i === 4 ? 'private' : i === 10 || i % 11 === 5 ? 'public' : 'org'
  const createdBy = i < 3 || i === 4 ? 'marta' : CREATORS[i % CREATORS.length]
  const role: SpaceRole | undefined = access !== 'joined' ? undefined : createdBy === 'marta' ? 'owner' : i < 9 ? 'admin' : i % 2 ? 'edit' : 'view'
  const created = NOW - (40 + ((i * 53) % 700)) * DAY
  const activity = i === 0 ? NOW - 2 * 3600000 : Math.max(created + DAY, NOW - (1 + ((i * 17) % 90)) * DAY - ((i * 7) % 10) * 3600000)
  return {
    id: 's' + i, name, color, letter: name[0].toUpperCase(), desc, access, vis, createdBy, created, activity, role,
    count: [48, 31, 76, 174, 22, 19, 12, 64, 27, 64, 18][i] ?? 5 + ((i * 37) % 140),
    members: [8, 6, 11, 24, 5, 5, 3, 14, 7, 9, 4][i] ?? 2 + ((i * 13) % 30),
    folderCount: 300,
    // Support and Onboarding have approvals on, so Send for approval is part of the demo
    approvals: i === 2 || i === 3,
    // Onboarding keeps its videos for the long term (doc S12 retention default)
    keepLong: i === 3,
  }
}

const F1 = ['Release notes', 'Feature demos', 'Bug repros', 'Q4 launch', 'API docs', 'Billing', 'Integrations', 'Mobile app', 'Onboarding flows', 'Permissions', 'Search', 'Release checklist', 'Customer calls', 'Weekly sync', 'How-tos', 'Templates', 'Roadmap', 'Retros', 'Incidents', 'Training']
const F2 = ['', ' · 2025', ' · 2026', ' · archive', ' · drafts', ' · EMEA', ' · US', ' · v2', ' · old', ' · team', ' · Q1', ' · Q2', ' · Q3', ' · Q4', ' · ideas']
const DATES = ['Today', 'Today', 'Yesterday', 'Yesterday', 'Dec 4', 'Dec 3', 'Dec 2', 'Nov 30', 'Nov 28', 'Nov 27', 'Nov 25', 'Nov 20', 'Nov 14', 'Nov 3', 'Oct 28', 'Oct 12', 'Sep 30', 'Aug 18']

const cache: Record<string, SFolder[]> = {}
/* 300 folders per space, newest first */
export function foldersOf(spaceId: string): SFolder[] {
  if (cache[spaceId]) return cache[spaceId]
  if (!isSample(spaceId)) return (cache[spaceId] = [])
  const seed = Number(spaceId.slice(1)) || 0
  const list: SFolder[] = []
  for (let k = 0; k < 300; k++) {
    const a = F1[(k + seed) % F1.length], b = F2[Math.floor(k / F1.length) % F2.length]
    list.push({ id: `${spaceId}-f${k}`, name: a + b, count: 3 + ((k * 7 + seed * 3) % 40), updated: DATES[Math.min(DATES.length - 1, Math.floor(k / 17))], order: k })
  }
  return (cache[spaceId] = list)
}
/* A folder made from the Move dialog's "New folder" row: newest first */
export function addFolder(spaceId: string, name: string): SFolder {
  const f: SFolder = { id: `${spaceId}-f${Date.now()}`, name, count: 0, updated: 'Today', order: -1 }
  foldersOf(spaceId).unshift(f)
  return f
}
export const folderById = (id?: string) => {
  if (!id) return undefined
  const sp = id.split('-f')[0]
  return foldersOf(sp).find((f) => f.id === id)
}
export const spaceById = (id?: string) => SPACES.find((s) => s.id === id)

/* Filter across every space and folder (G12). Folders are searched in all spaces you can see. */
export function searchNav(q: string, spaces: Space[]) {
  const s = q.trim().toLowerCase()
  if (!s) return { spaces: [], folders: [], more: 0 }
  const sp = spaces.filter((x) => x.name.toLowerCase().includes(s))
  // Best match per space first (newest folder), so results span spaces instead of one space's 300 folders
  const fo: { f: SFolder; sp: Space }[] = []
  const extra: { f: SFolder; sp: Space }[] = []
  let total = 0
  for (const x of spaces) {
    if (x.access === 'private') continue
    let firstInSpace = true
    for (const f of foldersOf(x.id)) if (f.name.toLowerCase().includes(s)) {
      total++
      if (firstInSpace && fo.length < 6) fo.push({ f, sp: x })
      else if (extra.length < 6) extra.push({ f, sp: x })
      firstInSpace = false
    }
  }
  while (fo.length < 6 && extra.length) fo.push(extra.shift()!)
  return { spaces: sp.slice(0, 4), spacesTotal: sp.length, folders: fo, foldersTotal: total, more: Math.max(0, total - fo.length) }
}

/* Archived spaces (M04): out of the sidebar, read-only, listed under All spaces › Status › Archived */
export const ARCHIVED: Space[] = [
  ['Q3 launch', 'coral', 'Launch-week demos and the press kit', 'tom', 210, 64],
  ['Hiring 2025', 'purple', 'Interview walkthroughs for the 2025 hiring push', 'dana', 380, 120],
  ['Webinars 2024', 'green', 'Recordings of last year’s customer webinars', 'marta', 620, 300],
].map(([name, color, desc, by, made, ago], k) => ({
  id: 's' + (900 + k), name: name as string, color: color as string, letter: (name as string)[0], desc: desc as string, access: 'joined' as Access, members: 4 + k * 3, folderCount: 300, count: 12,
  vis: 'org' as Visibility, createdBy: by as string, created: NOW - (made as number) * DAY, activity: NOW - (ago as number) * DAY, role: (by === 'marta' ? 'owner' : 'admin') as SpaceRole,
  archived: { by: by as string, at: NOW - ((ago as number) - 2) * DAY },
}))

/* Notifications (N6, Ihor Dec 11). Title reads: <who> <verb> <obj><tail>; names + object in ink, verb in grey. */
export type NotifKind = 'comment' | 'mention' | 'share' | 'request' | 'ready'
export type NotifDay = 'Today' | 'Yesterday' | 'Earlier'
export type Notif = {
  id: string; kind: NotifKind; who?: string; verb: string; obj: string; tail?: string; sub?: string; quote?: string
  where: string; when: string; day: NotifDay; unread: boolean; to?: string; at?: string
  space?: string; state?: 'pending' | 'approved' | 'declined'; replied?: string
}
export const NOTIFS: Notif[] = [
  { id: 'n1', kind: 'comment', who: 'daniel', verb: 'commented on', obj: 'Set up SSO with Okta', quote: 'Can we add the SCIM step after 2:14? IT asked for it.', where: 'Product', when: '2m ago', day: 'Today', unread: true, to: 'r-sso', at: '2:14' },
  { id: 'n0', kind: 'request', who: 'dana', verb: 'asked to join', obj: 'Design', quote: 'I’m picking up the onboarding redesign next week.', where: 'Design', when: '10m ago', day: 'Today', unread: true, space: 's4', state: 'pending' },
  { id: 'n3', kind: 'request', who: 'oleh', verb: 'asked to join', obj: 'Sales', quote: 'I need the demo videos for a call on Friday.', where: 'Sales', when: '40m ago', day: 'Today', unread: true, space: 's1', state: 'pending' },
  { id: 'n2', kind: 'mention', who: 'priya', verb: 'mentioned you in', obj: 'Export the monthly report', quote: '@Ihor could you re-record chapter 3? The menu moved.', where: 'Support', when: '1h ago', day: 'Today', unread: true, to: 'r-export', at: '3:40' },
  { id: 'n4', kind: 'ready', verb: '', obj: 'Billing settings walkthrough', tail: ' is ready', sub: 'Transcript and chapters are done.', where: 'Private', when: 'Yesterday', day: 'Yesterday', unread: false, to: 'r-billing' },
  { id: 'n5', kind: 'share', who: 'tom', verb: 'shared', obj: 'Onboard a new teammate', tail: ' with you', where: 'Product · Can edit', when: 'Yesterday', day: 'Yesterday', unread: false, to: 'r-onboard' },
  { id: 'n8', kind: 'mention', who: 'tom', verb: 'mentioned you in', obj: 'Set up SSO with Okta', quote: '@Ihor is this still the right SAML screen?', where: 'Product', when: 'Tue', day: 'Earlier', unread: false, to: 'r-sso', at: '1:05' },
  { id: 'n6', kind: 'comment', who: 'sofia', verb: 'replied to your comment on', obj: 'Close the books for October', quote: 'Fixed, the new screen is in chapter 2 now.', where: 'Product', when: 'Mon', day: 'Earlier', unread: false, to: 'r-close', at: '4:12' },
  { id: 'n7', kind: 'request', who: 'adam', verb: 'asked to join', obj: 'Design', quote: 'Want to reuse the Figma walkthroughs.', where: 'Design', when: 'Mon', day: 'Earlier', unread: false, space: 's4', state: 'approved' },
]
