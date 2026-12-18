/* Doc S17 + S18 (Ihor Dec 18): the workspace's people and user groups.
   Workspace users = everyone in Acme (people in data.ts + a few more), with a workspace role and a status.
   Groups live in the store, so groups made in Settings › Groups show up in each space's Members tab,
   and a group's space access is the same data the space's Members tab edits. */
import { people, type Person } from './data'
import type { SpaceRole } from './spacesData'

export type WsRole = 'owner' | 'admin' | 'userManager' | 'moderator' | 'member' | 'viewer'
export type WsStatus = 'active' | 'invited' | 'deactivated'
export type WsUser = {
  id: string; role: WsRole; status: WsStatus; active: string
  /* Two-factor sign-in on. Account recovery turns it off so the person can set it up again */
  twoFA: boolean
  /* Created by an admin with a password (not invited): they must change it at first sign-in */
  created?: boolean; mustChangePw?: boolean
  recovered?: boolean
}
export const WS_ROLE_LABEL: Record<WsRole, string> = { owner: 'Owner', admin: 'Admin', userManager: 'User manager', moderator: 'Moderator', member: 'Member', viewer: 'Viewer' }
/* Doc G12 (Ihor Dec 18): roles differ between old Snaplore, old Guides and the prototype. Every old role maps onto
   one of these, so nobody loses a permission. User manager (Snaplore) and Moderator (Guides) had no match, so they
   are roles of their own. Guides space Editors become the space role Can edit, not a company role.
   Someone who had a role in both old apps gets the higher one. */
export const WS_ROLES: WsRole[] = ['owner', 'admin', 'userManager', 'moderator', 'member', 'viewer']
export const WS_ROLE_INFO: Record<WsRole, { sub: string; was: string }> = {
  owner: { sub: 'Everything, plus billing and the company itself', was: 'Snaplore Owner' },
  admin: { sub: 'Runs the company: settings, people and every space', was: 'Snaplore Administrator · Guides Admin' },
  userManager: { sub: 'Adds and removes people and manages groups', was: 'Snaplore User Manager' },
  moderator: { sub: 'Reviews, edits and publishes anyone’s guides', was: 'Guides Moderator' },
  member: { sub: 'Records, makes guides and documents, shares', was: 'Snaplore Team Member · Guides User' },
  viewer: { sub: 'Watches and reads what’s shared with them', was: 'New, no old role' },
}
/* What each company role can do. Space roles (Admin / Can edit / Can view) still decide access inside a space. */
export const WS_PERMS: { label: string; roles: WsRole[] }[] = [
  { label: 'Watch, read and comment on what’s shared with them', roles: WS_ROLES },
  { label: 'Record, make guides and documents, share them', roles: ['owner', 'admin', 'userManager', 'moderator', 'member'] },
  { label: 'Create spaces', roles: ['owner', 'admin', 'userManager', 'moderator', 'member'] },
  { label: 'Edit, publish, mark out of date or delete anyone’s guides and documents', roles: ['owner', 'admin', 'moderator'] },
  { label: 'Approve changes sent for review', roles: ['owner', 'admin', 'moderator'] },
  { label: 'Invite, create, deactivate, remove and recover members', roles: ['owner', 'admin', 'userManager'] },
  { label: 'Change roles (User managers up to Moderator)', roles: ['owner', 'admin', 'userManager'] },
  { label: 'Create and manage groups', roles: ['owner', 'admin', 'userManager'] },
  { label: 'Manage every space: settings, members, archive, delete', roles: ['owner', 'admin'] },
  { label: 'Company settings: profile, logo, security, retention, integrations, AI clients', roles: ['owner', 'admin'] },
  { label: 'Billing, plan and seats', roles: ['owner'] },
  { label: 'Hand over ownership, delete the company', roles: ['owner'] },
]
export const roleWithArticle = (r: WsRole) => `${/^[AEIOU]/.test(WS_ROLE_LABEL[r]) ? 'an' : 'a'} ${WS_ROLE_LABEL[r]}`
export const WS_STATUS_LABEL: Record<WsStatus, string> = { active: 'Active', invited: 'Invited', deactivated: 'Deactivated' }

/* People who are in Acme but never made anything in the demo content. Kept out of `people` until they're
   active, so invited / deactivated people don't show up as creators, in search or in space suggestions. */
export const EXTRA_PEOPLE: Record<string, Person> = {
  lena: { id: 'lena', name: 'Lena Kovač', initials: 'L', color: 'blue', email: 'lena@acme.com' },
  mateo: { id: 'mateo', name: 'Mateo Rossi', initials: 'M', color: 'amber', email: 'mateo@acme.com' },
  yuki: { id: 'yuki', name: 'Yuki Tanaka', initials: 'Y', color: 'pink', email: 'yuki@acme.com' },
  ravi: { id: 'ravi', name: 'Ravi Menon', initials: 'R', color: 'green', email: 'ravi@acme.com' },
  noor: { id: 'noor', name: 'Noor Haddad', initials: 'N', color: 'purple', email: 'noor@acme.com' },
  jonas: { id: 'jonas', name: 'Jonas Weber', initials: 'J', color: 'teal', email: 'jonas.weber@acme.com' },
  elif: { id: 'elif', name: 'Elif Demir', initials: 'E', color: 'coral', email: 'elif@acme.com' },
}
/* Active extras join `people` right away (space suggestions, groups) */
for (const id of ['lena', 'mateo', 'yuki', 'ravi']) people[id] = EXTRA_PEOPLE[id]
export const personOf = (id: string): Person => people[id] ?? EXTRA_PEOPLE[id] ?? { id, name: id, initials: id[0].toUpperCase(), color: 'grey', email: `${id}@acme.com` }

export const USERS: WsUser[] = [
  { id: 'marta', role: 'owner', status: 'active', active: 'Now', twoFA: true },
  { id: 'daniel', role: 'admin', status: 'active', active: '2 hours ago', twoFA: true },
  { id: 'priya', role: 'member', status: 'active', active: 'Today', twoFA: true },
  { id: 'tom', role: 'member', status: 'active', active: 'Yesterday', twoFA: false },
  { id: 'oleh', role: 'member', status: 'active', active: 'Today', twoFA: true },
  { id: 'sofia', role: 'member', status: 'active', active: '3 days ago', twoFA: true },
  { id: 'dana', role: 'admin', status: 'active', active: 'Today', twoFA: true },
  { id: 'adam', role: 'viewer', status: 'active', active: 'Last week', twoFA: false },
  { id: 'lena', role: 'userManager', status: 'active', active: 'Yesterday', twoFA: true },
  { id: 'mateo', role: 'moderator', status: 'active', active: 'Today', twoFA: true },
  { id: 'yuki', role: 'member', status: 'active', active: '4 days ago', twoFA: false },
  { id: 'ravi', role: 'viewer', status: 'active', active: 'Nov 28', twoFA: false },
  { id: 'noor', role: 'member', status: 'invited', active: 'Invited Dec 8', twoFA: false },
  { id: 'jonas', role: 'viewer', status: 'invited', active: 'Invited Dec 2', twoFA: false },
  { id: 'elif', role: 'member', status: 'deactivated', active: 'Oct 14', twoFA: true },
]

/* Doc S12 + S18: a group gets a role in a space, like a person. Everyone in it gets that role;
   someone who also has their own role gets the higher of the two. */
export type UserGroup = { id: string; name: string; desc?: string; people: string[] }
export const GROUPS: UserGroup[] = [
  { id: 'g-design', name: 'Design team', desc: 'Product and brand designers', people: ['priya', 'sofia', 'oleh', 'lena'] },
  { id: 'g-eng', name: 'Engineering', desc: 'Everyone who ships code', people: ['daniel', 'tom', 'adam', 'mateo', 'yuki'] },
  { id: 'g-support', name: 'Customer support', desc: 'Answers customer questions', people: ['dana', 'sofia', 'ravi'] },
  { id: 'g-lead', name: 'Leadership', people: ['marta', 'daniel'] },
  { id: 'g-sales', name: 'Sales EMEA', people: ['adam', 'ravi'] },
]
export const groupSize = (g: UserGroup) => g.people.length
export const peopleCount = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`
export type GroupAccess = [groupId: string, role: SpaceRole]
/* Which groups each space starts with: a fixed sample, so the demo is stable (was seedGroups in nav.tsx) */
export const seedSpaceGroups = (spaces: { id: string; members: number }[]): Record<string, GroupAccess[]> => {
  const out: Record<string, GroupAccess[]> = {}
  for (const sp of spaces) {
    if (sp.id === 'me' || sp.members < 5) continue
    const n = Number(sp.id.slice(1)) || 0
    if (n >= 12) continue // only the named spaces, so a group's Access list stays readable
    const a = GROUPS[n % GROUPS.length].id, b = GROUPS[(n + 2) % GROUPS.length].id
    out[sp.id] = sp.members >= 9 ? [[a, 'edit'], [b, 'view']] : [[a, 'edit']]
  }
  return out
}
/* Videos, guides and documents shared with a group (Share › Only invited people) */
export const ITEM_GROUPS: Record<string, string[]> = { 'r-sso': ['g-eng'], 'r-onboard': ['g-design', 'g-support'] }
