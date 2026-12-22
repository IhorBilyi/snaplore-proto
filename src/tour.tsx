/* Review tour (Ihor Dec 21): a standalone way to review everything built for the Dec 18 "features missing" doc.
   Opens with ?tour. The Review panel lists every doc item (S1–S20, G1–G12) in order; each item has jumps into the
   built screens and, where Figma ideas exist, the idea options embedded from Figma. A bar at the bottom steps
   through the items and their screens. Without ?tour the prototype behaves exactly as before. */
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, ExternalLink, Frame, Monitor, Sparkles, X } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { createDocument, demoUnpublished, saveDraft } from './docs'
import { openSettingsOn } from './nav'
import { setPlan } from './plans'
import { openShareOn } from './Share'
import { go, navDemo, reset, set, setEmptyAccount, updateItem, type Gate, type Route } from './store'
import { Ic, cx, useKey } from './ui'

export const TOUR_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).has('tour')
/* ?tour=final (Ihor Dec 21): the prototype-only walk-through. Every item stays in (approved ones are marked, not hidden) and
   there are no Figma idea frames. Approvals are shared with ?tour (same browser storage). */
/* ?tour=changes (Ihor Dec 22): every change made to the prototype on Dec 21–22, one step each, to click through.
   Works like final (prototype screens only, nothing hidden) but has no Approve at all. */
export const TOUR_CHANGES = typeof location !== 'undefined' && new URLSearchParams(location.search).get('tour') === 'changes'
export const TOUR_FINAL = TOUR_CHANGES || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('tour') === 'final')

const FILE = 'C3VenqQ1BEAmu9zBMB3WxU'
const figmaUrl = (node: string) => `https://www.figma.com/design/${FILE}/?node-id=${node.replace(':', '-')}`
const embedUrl = (node: string) => `https://embed.figma.com/design/${FILE}/?node-id=${node.replace(':', '-')}&embed-host=snaplore-proto&footer=false`

type Screen = { label: string; run: () => void; tip?: string }
type Idea = { code: string; label: string; node: string; mark?: 'picked' | 'built' | 'rec' | 'not built' }
type Entry = { id: string; title: string; status: string; open?: string; screens: Screen[]; ideas?: Idea[] }

/* ---------- jump helpers ---------- */
const later = (fn: () => void, ms = 160) => window.setTimeout(fn, ms)
const fire = (name: string, ms = 220) => later(() => window.dispatchEvent(new Event(name)), ms)
const at = (route: Route, o: { plan?: 'free' | 'pro' | 'team' | 'enterprise' } = {}) => { reset(); setPlan(o.plan ?? 'team'); set({ navOpen: true, review: false }); go(route) }
const watch = (id: string, format?: 'video' | 'article' | 'guide' | 'slides' | 'skill') => at({ name: 'watch', id, format })
const settings = (tab: Extract<Route, { name: 'settings' }>['tab']) => at({ name: 'settings', tab })
function asReader(id: string, o: { viewer?: boolean; signedOut?: boolean; gate?: Gate; readerLang?: string; format?: 'video' | 'article' } = {}) {
  reset(); setPlan('team')
  set((s) => ({ review: false, gate: o.gate ?? null, readerLang: o.readerLang ?? null, sim: { ...s.sim, viewer: !!o.viewer || !!o.gate, signedOut: !!o.signedOut } }))
  go({ name: 'watch', id, format: o.format })
}
const share = (id: string, tab: 'share' | 'embed' | 'export' = 'share') => { watch(id); later(() => { openShareOn(tab); set({ shareOpenFor: id }) }) }
const spaceSettings = (tab: 'general' | 'members' | 'sources') => { at({ name: 'library', space: 's0' }); later(() => { openSettingsOn(tab); navDemo('space-settings') }) }

/* ---------- the doc items, in the doc's order ---------- */
const ALL: Entry[] = [
  { id: 'S1', title: 'Rich-text formatting', status: 'Built · idea B picked', screens: [
    { label: 'Document editor', run: () => watch('a-invite'), tip: 'Select any text for the formatting bubble. Type / on an empty line for the grouped menu, or # - [] > ``` as markdown.' },
  ], ideas: [{ code: 'A–C', label: 'All 3 toolbar ideas (B picked)', node: '1540:3629', mark: 'picked' }] },
  { id: 'S2', title: 'AI actions on selected text', status: 'Built', screens: [
    { label: 'Document · Ask AI on a selection', run: () => watch('a-invite'), tip: 'Select a sentence › Ask AI: Improve, Shorter, Change tone, Translate. The / menu has Continue writing (⌘J) and Generate image.' },
  ] },
  { id: 'S3', title: 'Publish and notify, or save as draft', status: 'Built', screens: [
    { label: 'Not shared yet · just Share', run: () => { at({ name: 'library' }); createDocument('me') }, tip: 'Publish only shows up once a document is shared and edited.' },
    { label: 'Shared · unpublished changes', run: () => { at({ name: 'watch', id: 'a-invite' }); demoUnpublished('a-invite') }, tip: 'Open the Publish split button: notify, without notifying, or save as draft.' },
    { label: 'Shared · saved as draft', run: () => { at({ name: 'watch', id: 'a-invite' }); demoUnpublished('a-invite'); saveDraft('a-invite') } },
  ], ideas: [{ code: 'D01–D08', label: 'Publish changes screens (Dec 16)', node: '1527:3629', mark: 'built' }] },
  { id: 'S4', title: 'Drafts page', status: 'Built', screens: [
    { label: 'Drafts', run: () => at({ name: 'drafts' }), tip: 'Search plus Space, Creator and Type filters.' },
  ] },
  { id: 'S5', title: 'Version history', status: 'Built · idea A picked', screens: [
    { label: 'Version history panel', run: () => { watch('a-invite'); fire('snaplore:history') }, tip: 'Pick an older version to see changes highlighted, then Restore (with Undo) or Make a copy.' },
  ], ideas: [
    { code: 'A1', label: 'Side panel', node: '1545:6434', mark: 'picked' },
    { code: 'A2', label: 'Restore confirm', node: '1545:6536', mark: 'picked' },
    { code: 'B', label: 'Full-screen history + compare', node: '1545:6638', mark: 'not built' },
    { code: 'B2', label: 'Compare side by side', node: '1545:6740', mark: 'not built' },
    { code: 'C', label: 'Header chip popover', node: '1545:6842', mark: 'not built' },
  ] },
  { id: 'S6', title: 'Sub-documents, groups, reorder, merge', status: 'Built · kept nested documents', screens: [
    { label: 'Payments help center (has sub-documents)', run: () => watch('d-payhelp'), tip: 'Sub-documents list under the text; sidebar tree shows the Billing group. Drag rows to reorder or nest; ··· › Merge.' },
    { label: 'Sub-document two levels down', run: () => watch('d-dispute-reply') },
  ] },
  { id: 'S7', title: 'Archive and show archived', status: 'Built · A + D', screens: [
    { label: 'Space · Show archived on', run: () => { at({ name: 'library', space: 's0' }); set({ showArchived: true }) }, tip: 'Space ··· menu › Show archived. Archived items are dimmed with Unarchive.' },
    { label: 'Archive dialog', run: () => { at({ name: 'library', space: 's0' }); later(() => set({ archiveFor: 'd-relnotes' })) } },
    { label: 'Archived document · author', run: () => watch('d-relnotes-nov') },
    { label: 'Archived document · reader (points to newer)', run: () => asReader('d-relnotes-nov', { viewer: true }) },
  ], ideas: [
    { code: 'Flow', label: 'Full archive flow AR01–AR19', node: '1587:3678', mark: 'built' },
    { code: 'A', label: 'In place + Show archived switch', node: '1580:6139', mark: 'picked' },
    { code: 'B', label: 'Archived group at end of space', node: '1580:7782', mark: 'not built' },
    { code: 'C', label: 'Archive nav item next to Trash', node: '1581:5928', mark: 'not built' },
    { code: 'D', label: 'Send readers to a newer doc', node: '1581:6573', mark: 'picked' },
  ] },
  { id: 'S8', title: 'Share with groups, public link on/off', status: 'Built (in Share B · Tabs)', screens: [
    { label: 'Share · Who has access', run: () => share('a-invite'), tip: 'Add a group, change a role, then ··· in the footer: Turn link off / Reset link.' },
    { label: 'Visitor · link turned off', run: () => asReader('r-export', { gate: 'off' }) },
  ] },
  { id: 'S9', title: 'Real-time co-editing', status: 'Built · idea A picked', screens: [
    { label: 'Others editing (team space)', run: () => { at({ name: 'watch', id: 'a-invite' }); updateItem('a-invite', { space: 's2', shared: true }) }, tip: 'Avatar stack in the header: click it for Jump to and the cursors switch.' },
    { label: 'Only you (Private)', run: () => watch('a-invite') },
  ], ideas: [
    { code: 'A', label: 'Quiet presence', node: '1545:5644', mark: 'picked' },
    { code: 'B', label: 'Block awareness', node: '1545:5907', mark: 'not built' },
    { code: 'C', label: 'Collaborators panel', node: '1545:6170', mark: 'not built' },
  ] },
  { id: 'S10', title: 'Detect text on a video frame', status: 'Built', screens: [
    { label: 'Video · text detected', run: () => { watch('r-billing'); fire('snaplore:detect', 400) }, tip: 'Click or drag over lines to select, ⌘A, ⌘C, or All text. Press T to toggle.' },
  ] },
  { id: 'S11', title: 'Connected sources', status: 'Built · C01–C10', screens: [
    { label: 'Space settings › Sources', run: () => spaceSettings('sources'), tip: 'Connect Confluence or GitHub, see the error row, row ··· menu, Disconnect.' },
    { label: 'Space with synced folders', run: () => at({ name: 'library', space: 's0' }) },
  ], ideas: [
    { code: 'C01–C10', label: 'Connected sources screens', node: '1555:76076', mark: 'built' },
  ] },
  { id: 'S12', title: 'Space roles for people and groups', status: 'Built', screens: [
    { label: 'Space settings › Members', run: () => spaceSettings('members'), tip: 'Groups and people each get a role.' },
  ] },
  { id: 'S13', title: 'Profile, password, sign-in email', status: 'Built', screens: [
    { label: 'Settings › Profile', run: () => settings('profile'), tip: 'Change the sign-in email to see the pending state with Cancel.' },
  ] },
  { id: 'S14', title: 'Active sessions', status: 'Built', screens: [{ label: 'Settings › Active sessions', run: () => settings('sessions') }] },
  { id: 'S15', title: 'AI clients (MCP / OAuth)', status: 'Built', screens: [
    { label: 'Settings › AI clients', run: () => settings('ai-clients'), tip: 'Connect opens the sign-in (consent) page.' },
  ] },
  { id: 'S16', title: 'Company logo', status: 'Built', screens: [{ label: 'Settings › General', run: () => settings('general'), tip: 'Upload or drop a logo; it replaces the letter tile everywhere.' }] },
  { id: 'S17', title: 'Create, remove and recover users', status: 'Built', screens: [
    { label: 'Settings › Members', run: () => settings('members'), tip: 'Create user, filters, row ··· › Remove (transfer their items) or Recover.' },
  ] },
  { id: 'S18', title: 'User groups', status: 'Built', screens: [{ label: 'Settings › Groups', run: () => settings('groups') }] },
  { id: 'S19', title: 'Plan usage and cancel', status: 'Built', screens: [
    { label: 'Team · plan and billing', run: () => at({ name: 'settings', tab: 'plan' }) },
    { label: 'Free · usage', run: () => at({ name: 'settings', tab: 'plan' }, { plan: 'free' }) },
    { label: 'Subscription cancelled', run: () => { at({ name: 'settings', tab: 'plan' }); set((s) => ({ billing: { ...s.billing, cancelled: true } })) } },
  ] },
  { id: 'S20', title: 'Switch or create a company', status: 'Built · W2 + O1 picked', screens: [
    { label: 'Account menu with companies', run: () => { at({ name: 'home' }); later(() => navDemo('account')) }, tip: 'Pick a company to switch, or Create company. ⌃1–⌃9 also switch.' },
    { label: '⌘K · switch company', run: () => { at({ name: 'home' }); later(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true })), 200) }, tip: 'Type "switch" or a company name.' },
  ], ideas: [
    { code: 'W1', label: 'Company switcher above nav', node: '1551:83164', mark: 'not built' },
    { code: 'W2', label: 'Company in the account menu', node: '1551:83443', mark: 'picked' },
    { code: 'W3', label: 'Idea W3', node: '1551:83654', mark: 'not built' },
    { code: 'W4', label: 'Idea W4', node: '1551:83814', mark: 'not built' },
    { code: 'W5', label: 'Idea W5', node: '1551:84061', mark: 'not built' },
    { code: 'O1', label: '⌘K switch with ⌃1–⌃9', node: '1551:84225', mark: 'picked' },
    { code: 'O2', label: 'Settings › Companies page', node: '1551:84302', mark: 'not built' },
  ] },
  { id: 'G1', title: 'Sort the library', status: 'Built', screens: [{ label: 'Library · sort menu', run: () => at({ name: 'library' }), tip: 'Use the sort button next to the filters.' }] },
  { id: 'G2', title: 'Guide languages', status: 'Built', screens: [
    { label: 'Languages menu', run: () => { watch('g-export'); fire('snaplore:languages', 300) }, tip: 'One menu for languages and narration: watch in, add a language, narration source (original, redub, script, none), voice, scripts.' },
    { label: 'Signed out · opens in German', run: () => asReader('g-export', { signedOut: true, readerLang: 'German' }) },
  ] },
  { id: 'G3', title: 'AI voice-over', status: 'Built · V1 + V3 + V4 + V5', screens: [
    { label: 'Guide · Languages menu › narration + Scripts', run: () => { watch('g-export'); fire('snaplore:languages', 300) }, tip: 'Narration source sits in the Languages menu (Original, AI redub, script, none). Scripts opens the per-chapter scripts; an edited script is re-voiced on its own.' },
    { label: 'Reader · player ⚙ › Narration', run: () => asReader('g-export', { viewer: true }), tip: 'Open the cog in the player.' },
    { label: 'Reader · Article Listen', run: () => asReader('g-export', { viewer: true, format: 'article' }), tip: 'Listen pill on each chapter heading.' },
  ], ideas: [
    { code: 'V1', label: 'Voice in the Languages dialog', node: '1563:3931', mark: 'picked' },
    { code: 'V2', label: 'Own AI voice-over dialog', node: '1563:3962', mark: 'not built' },
    { code: 'V3', label: 'Script per chapter in the panel', node: '1563:3993', mark: 'picked' },
    { code: 'V4', label: 'Player ⚙ › Narration', node: '1563:4024', mark: 'picked' },
    { code: 'V5', label: 'Article Listen + audio bar', node: '1563:4055', mark: 'picked' },
  ] },
  { id: 'G4', title: 'Mark as out of date', status: 'Built · O1 picked', open: 'O5 (readers report it) was recommended with O1 but not built', screens: [
    { label: 'Guide flagged out of date', run: () => watch('g-sso'), tip: 'Coral banner with the note; Mark up to date (with Undo).' },
    { label: '"What changed?" dialog', run: () => { watch('g-export'); later(() => set({ staleFor: 'g-export' }), 250) } },
    { label: 'Library badge', run: () => at({ name: 'library', space: 'me' }) },
  ], ideas: [
    { code: 'O1', label: 'Banner with note', node: '1569:4934', mark: 'picked' },
    { code: 'O2', label: 'Quiet chip in byline', node: '1569:5243', mark: 'not built' },
    { code: 'O3', label: 'Per-chapter flags', node: '1569:5552', mark: 'not built' },
    { code: 'O4', label: 'Review cycle', node: '1569:5861', mark: 'not built' },
    { code: 'O5', label: 'Readers report it', node: '1569:6170', mark: 'rec' },
  ] },
  { id: 'G5', title: 'Agent skill file', status: 'Built · S1 + S5', open: 'D (approval rule per AI client in Settings) not built', screens: [
    { label: 'Guide › Skill tab (draft)', run: () => watch('g-export', 'skill'), tip: 'Click a line to edit, Approve, View file, ··· › Regenerate.' },
    { label: 'Guide recorded by an agent · needs approval', run: () => watch('g-agent-stripe'), tip: 'Approve opens the check with Publish to space.' },
    { label: 'Drafts › From agents', run: () => at({ name: 'drafts', tab: 'agents' }) },
  ], ideas: [
    { code: 'S1', label: 'Skill tab in the side panel', node: '1569:6872', mark: 'built' },
    { code: 'S2', label: 'Skill as a 4th format', node: '1569:7181', mark: 'picked' },
    { code: 'S3', label: 'Two-column skill dialog', node: '1569:7490', mark: 'not built' },
    { code: 'S4', label: 'Skill woven into Chapters', node: '1569:7799', mark: 'not built' },
    { code: 'S5', label: 'Agent-recorded approval bar', node: '1569:8108', mark: 'picked' },
    { code: 'B', label: 'Drafts › From agents', node: '1583:6988', mark: 'built' },
    { code: 'C', label: 'Approve check dialog', node: '1581:8482', mark: 'built' },
    { code: 'D', label: 'Approval rule per AI client', node: '1581:11164', mark: 'not built' },
  ] },
  { id: 'G6', title: 'Agent permission per chapter', status: 'Built', screens: [
    { label: 'Agent permissions dialog', run: () => { watch('g-export', 'guide'); fire('snaplore:agents', 300) }, tip: 'Chapter 4 sends an email, so it is locked to Ask first.' },
    { label: 'Guide chapters with marks', run: () => watch('g-export', 'guide'), tip: 'Edit a chapter to see the AI agents row above the save bar.' },
  ], ideas: [{ code: 'A01–A06', label: 'Agent permissions screens', node: '1572:77842', mark: 'built' }] },
  { id: 'G7', title: '"Can review" and link language', status: 'Built · R1 picked "for now"', screens: [
    { label: 'Share · link role + language', run: () => share('g-export') },
    { label: 'Reader · opens in German', run: () => asReader('g-export', { signedOut: true, readerLang: 'German' }) },
  ], ideas: [
    { code: 'R1', label: 'Role picker + language row', node: '1572:72154', mark: 'picked' },
    { code: 'R2', label: 'Roles for invited people', node: '1572:72395', mark: 'built' },
    { code: 'R3', label: '"Readers can comment" switch', node: '1572:72636', mark: 'not built' },
    { code: 'R4', label: 'Link settings sub-page', node: '1572:72877', mark: 'not built' },
    { code: 'R5', label: 'Copy link in a language', node: '1572:73118', mark: 'not built' },
    { code: 'R6', label: 'Reader "You can review"', node: '1572:73359', mark: 'rec' },
  ] },
  { id: 'G8', title: 'Embed size and live preview', status: 'Built inside Share B · Tabs', open: 'E1–E4 never got a pick; Share B took Responsive / Fixed + a larger preview', screens: [
    { label: 'Share › Embed tab', run: () => share('g-export', 'embed'), tip: 'Responsive or Fixed size, then the larger preview.' },
  ], ideas: [
    { code: 'E1', label: 'Size row in the popover', node: '1572:74247', mark: 'built' },
    { code: 'E2', label: 'Presets on a sample page', node: '1572:75208', mark: 'not built' },
    { code: 'E3', label: 'Embed dialog with live preview', node: '1572:76301', mark: 'rec' },
    { code: 'E4', label: 'Drag handles on preview', node: '1572:77123', mark: 'not built' },
  ] },
  { id: 'G9', title: '"Was this helpful?"', status: 'Built (readers only)', screens: [
    { label: 'Reader · guide page card', run: () => asReader('g-export', { viewer: true }), tip: 'Thumbs under the title. No opens "What was missing?".' },
    { label: 'Reader · Article end', run: () => asReader('g-export', { viewer: true, format: 'article' }), tip: 'Scroll to the end.' },
  ] },
  { id: 'G10', title: 'Require two-factor, session timeout', status: 'Built', screens: [
    { label: 'Settings › Security', run: () => settings('security') },
    { label: 'Two-factor required', run: () => { settings('security'); set((s) => ({ security: { ...s.security, require2FA: true } })) } },
    { label: 'Members without two-factor', run: () => { settings('members'); set({ membersNo2FA: true }) } },
  ] },
  { id: 'G11', title: 'Trash retention', status: 'Built · R1 picked; no products setting', screens: [
    { label: 'Settings › Retention', run: () => settings('retention'), tip: 'Shorten "Delete forever after" to see the confirm.' },
    { label: 'Trash page', run: () => at({ name: 'library', view: 'trash' }) },
    { label: 'Pro · fixed retention', run: () => at({ name: 'settings', tab: 'retention' }, { plan: 'pro' }) },
  ], ideas: [
    { code: 'R0', label: 'Before', node: '1574:3847' },
    { code: 'R1', label: 'Two rows', node: '1574:4040', mark: 'picked' },
    { code: 'R2', label: 'Lifecycle strip', node: '1575:4135', mark: 'not built' },
    { code: 'R3', label: 'Policy switch + quick picks', node: '1575:4362', mark: 'not built' },
  ] },
  { id: 'G12', title: 'Company roles', status: 'Built · role permissions need your check', screens: [
    { label: 'Settings › Members · roles', run: () => settings('members'), tip: 'Open a role picker, then "What each role can do".' },
  ] },
  { id: 'Share', title: 'Share popover redesign', status: 'Built · B Tabs picked', screens: [
    { label: 'Share tab', run: () => share('g-export') },
    { label: 'Embed tab', run: () => share('g-export', 'embed') },
    { label: 'Export tab', run: () => share('g-export', 'export') },
    { label: 'Document share', run: () => share('a-invite') },
  ], ideas: [
    { code: 'Before', label: 'Before + audit', node: '1595:3683' },
    { code: 'A', label: 'Refine', node: '1596:4268', mark: 'not built' },
    { code: 'B', label: 'Tabs', node: '1597:4525', mark: 'picked' },
    { code: 'C', label: 'Share studio', node: '1599:4965', mark: 'not built' },
  ] },
]

/* ---------- Dec 21–22 changes (?tour=changes), newest last ---------- */
const CHANGES: Entry[] = [
  { id: 'C1', title: 'Coral is the one primary colour', status: 'Dec 21', screens: [
    { label: 'Document · Ask AI and / menu in coral', run: () => watch('a-invite'), tip: 'Select text › Ask AI, or type / on an empty line: the AI group, Write with AI and Generate image are coral. Links and primary buttons too.' },
    { label: 'Library · selected card wash', run: () => at({ name: 'library', space: 's0' }), tip: 'Click a card: the selection wash is coral.' },
  ] },
  { id: 'C2', title: 'Co-editing menu: just Editing or Viewing', status: 'Dec 21', screens: [
    { label: 'Document · avatars in the header', run: () => watch('a-invite'), tip: 'Click the avatar stack: no Jump to, each person reads Editing or Viewing.' },
  ] },
  { id: 'C3', title: 'Version history: grey selection, no Published chip', status: 'Dec 21', screens: [
    { label: 'Version history panel', run: () => { watch('a-invite'); fire('snaplore:history') }, tip: 'The selected version row is neutral grey.' },
  ] },
  { id: 'C4', title: 'Archive: shorter dialog and banner', status: 'Dec 21', screens: [
    { label: 'Archive dialog', run: () => { at({ name: 'library', space: 's0' }); later(() => set({ archiveFor: 'd-relnotes' })) }, tip: 'No explainer text.' },
    { label: 'Archived document · author', run: () => watch('d-relnotes-nov'), tip: '"Unarchive to edit it again." with only Unarchive.' },
  ] },
  { id: 'C5', title: 'Show archived in the space ··· menu', status: 'Dec 21', screens: [
    { label: 'Space ··· menu', run: () => { at({ name: 'library', space: 's0' }); later(() => navDemo('space-menu')) }, tip: 'Show archived is an item here (checked when on), no switch on the page.' },
    { label: 'Show archived on', run: () => { at({ name: 'library', space: 's0' }); set({ showArchived: true }) } },
  ] },
  { id: 'C6', title: 'Members: filters in one row', status: 'Dec 21', screens: [
    { label: 'Settings › Members', run: () => settings('members'), tip: 'Search and filters on one row, same 40px height. What each role can do sits next to the count. No two-factor chip on rows.' },
  ] },
  { id: 'C7', title: 'Active sessions: one button', status: 'Dec 21', screens: [
    { label: 'Settings › Active sessions', run: () => settings('sessions'), tip: 'Only "Sign out of all other devices", left-aligned.' },
  ] },
  { id: 'C8', title: 'AI clients: no "Another MCP client?" note', status: 'Dec 21', screens: [
    { label: 'Settings › AI clients', run: () => settings('ai-clients') },
  ] },
  { id: 'C9', title: 'Auto-update instead of out of date', status: 'Dec 21', screens: [
    { label: 'Guide · translations follow chapter edits', run: () => watch('g-export', 'guide'), tip: 'Edit a chapter: translations re-translate on their own, edited scripts re-voice, the approved skill follows.' },
    { label: 'Out of date banner in coral', run: () => watch('g-sso'), tip: 'Manual Mark as out of date stays; banner and badge are coral, the dialog button is primary.' },
  ] },
  { id: 'C10', title: 'Solid chips on card previews', status: 'Dec 21', screens: [
    { label: 'Library grid', run: () => at({ name: 'library', space: 'me' }), tip: 'Chips over previews are solid with white text.' },
  ] },
  { id: 'C11', title: 'Skill is a tab in the top switch', status: 'Dec 21', screens: [
    { label: 'Guide › Skill', run: () => watch('g-export', 'skill'), tip: 'Video · Article · Slides · Skill (owner only). Gone from the side panel.' },
  ] },
  { id: 'C12', title: 'Agent approval bar in coral', status: 'Dec 21', screens: [
    { label: 'Guide recorded by an agent', run: () => watch('g-agent-stripe') },
  ] },
  { id: 'C13', title: 'Drafts page matches your Figma', status: 'Dec 21', screens: [
    { label: 'Drafts', run: () => at({ name: 'drafts' }), tip: 'Subtitle "Only visible to you", no second line under row titles.' },
  ] },
  { id: 'C14', title: 'Dialogs dim the side nav too', status: 'Dec 21', screens: [
    { label: 'Archive dialog over the open sidebar', run: () => { at({ name: 'library', space: 's0' }); later(() => set({ archiveFor: 'd-relnotes' })) } },
  ] },
  { id: 'C15', title: 'Sub-documents: Part of line + parent pill', status: 'Dec 21 · I1 + I3', screens: [
    { label: 'Sub-document', run: () => watch('d-refund'), tip: '"Part of Payments help center" above the title; parents grouped in a grey pill in the header.' },
    { label: 'Two levels down', run: () => watch('d-dispute-reply') },
  ] },
  { id: 'C16', title: 'Status chips: a colour per status', status: 'Dec 21', screens: [
    { label: 'Library grid · ink chip + dot', run: () => at({ name: 'library', space: 'me' }), tip: 'On thumbnails: ink chip with a colour dot.' },
    { label: 'Drafts list · soft tints', run: () => at({ name: 'drafts' }), tip: 'Everywhere else: soft tints. Needs approval violet, Unpublished fuchsia, Expires and Out of date one red.' },
  ] },
  { id: 'C17', title: 'Languages menu holds narration', status: 'Dec 21 · narration bar removed', screens: [
    { label: 'Guide · Languages menu (owner)', run: () => { watch('g-export'); fire('snaplore:languages', 300) }, tip: 'Languages plus narration source: Original, AI redub, script, none.' },
    { label: 'Reader · Languages menu', run: () => { asReader('g-export', { viewer: true }); fire('snaplore:languages', 300) } },
  ] },
  { id: 'C18', title: 'Empty states: Start here + examples', status: 'Dec 21–22 · D9 + D8, with motion', screens: [
    { label: 'Home · empty account', run: () => { at({ name: 'home' }); setEmptyAccount(true) }, tip: 'Only Start here when the panels have nothing. Every animation is also at ?motion.' },
    { label: 'Library · empty account', run: () => { at({ name: 'library' }); setEmptyAccount(true) } },
    { label: 'Drafts · empty account', run: () => { at({ name: 'drafts' }); setEmptyAccount(true) }, tip: 'Prompt rows centre their icon, also in two-line rows.' },
  ] },
  { id: 'C19', title: 'Notifications again, with a bell', status: 'Dec 22', screens: [
    { label: 'Notifications sheet', run: () => { at({ name: 'home' }); later(() => navDemo('notifs')) }, tip: 'Nav item, sheet and the Home panel all say Notifications.' },
  ] },
  { id: 'C20', title: 'Comments in a side panel', status: 'Dec 22', screens: [
    { label: 'Document', run: () => { watch('a-invite'); fire('snaplore:comments') }, tip: 'Comment button starts the header group; comments no longer sit under the text.' },
    { label: 'Guide › Article', run: () => { watch('g-export', 'article'); fire('snaplore:comments') } },
    { label: 'Guide › Slides', run: () => { watch('g-export', 'slides'); fire('snaplore:comments') } },
    { label: 'Guide › Skill', run: () => { watch('g-export', 'skill'); fire('snaplore:comments') }, tip: 'Skill comments get a Skill chip and stay hidden from readers. The panel glides open and closed.' },
  ] },
  { id: 'C21', title: 'Collapsed sidebar keeps tiles in place', status: 'Dec 22', screens: [
    { label: 'Library · collapsed sidebar', run: () => { at({ name: 'library' }); set({ navOpen: false }) }, tip: 'Space tiles keep size and position when opening; no All spaces icon.' },
  ] },
  { id: 'C22', title: 'Side panel tabs fill the width', status: 'Dec 22', screens: [
    { label: 'Video page side panel', run: () => watch('r-export'), tip: 'Tabs span the panel with the same padding on both sides.' },
  ] },
  { id: 'C23', title: 'Add document has a blue kind tile', status: 'Dec 22', screens: [
    { label: 'Video page · Add document', run: () => watch('r-export'), tip: 'Under the video: Add document with the blue Document tile, same as grid cards.' },
  ] },
]

export const TOUR: Entry[] = TOUR_CHANGES ? CHANGES : TOUR_FINAL ? ALL.map((e) => ({ ...e, ideas: undefined, open: undefined })) : ALL

/* ---------- tour state (own store, survives reset()) ---------- */
/* Approve (Ihor Dec 21): an approved item leaves the review list and the stepper, and is remembered in this browser
   (localStorage) under "Approved" with Undo */
type TourState = { i: number; s: number; idea: { i: number; k: number } | null; expanded: number | null; approved: Record<string, number>; showApproved: boolean }
const KEY = 'snaplore-tour-approved'
const loadApproved = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }
let ts: TourState = { i: 0, s: 0, idea: null, expanded: 0, approved: loadApproved(), showApproved: false }
const tsubs = new Set<() => void>()
const tset = (p: Partial<TourState>) => { ts = { ...ts, ...p }; tsubs.forEach((f) => f()) }
const useTour = () => useSyncExternalStore((f) => { tsubs.add(f); return () => tsubs.delete(f) }, () => ts)

const isOpen = (i: number) => TOUR_FINAL || !ts.approved[TOUR[i].id]
const firstOpen = () => TOUR.findIndex((_, i) => isOpen(i))
/* next item still to review, in direction d; -1 if none */
function nextOpen(i: number, d: 1 | -1) { for (let j = i + d; j >= 0 && j < TOUR.length; j += d) if (isOpen(j)) return j; return -1 }
function saveApproved(a: Record<string, number>) { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* private mode */ } }
export function approve(i: number) {
  const id = TOUR[i].id
  const next = nextOpen(i, 1) >= 0 ? nextOpen(i, 1) : nextOpen(i, -1)
  const approved = { ...ts.approved, [id]: Date.now() }
  saveApproved(approved); tset({ approved })
  if (TOUR_FINAL) return
  if (next >= 0) openScreen(next)
  else tset({ idea: null, expanded: null })
}
export function unapprove(id: string) {
  const approved = { ...ts.approved }; delete approved[id]
  saveApproved(approved); tset({ approved })
}
/* Each step remounts the app (App keys it on stepN), so dialogs, popovers and the ⌘K palette a step opened never stay on screen for the next one (Dec 22 QA) */
let stepN = 0
const ksubs = new Set<() => void>()
export const useTourKey = () => useSyncExternalStore((f) => { ksubs.add(f); return () => ksubs.delete(f) }, () => stepN)
export function openScreen(i: number, s = 0) {
  stepN++; ksubs.forEach((f) => f())
  tset({ i, s, idea: null, expanded: i })
  TOUR[i].screens[s]?.run()
}
export function openIdea(i: number, k: number) { tset({ i, idea: { i, k }, expanded: i }); set({ review: false }) }
function step(d: 1 | -1) {
  const e = TOUR[ts.i]
  if (ts.idea) {
    const n = ts.idea.k + d
    if (e.ideas && n >= 0 && n < e.ideas.length) return openIdea(ts.i, n)
    if (d < 0) return openScreen(ts.i, Math.max(0, e.screens.length - 1))
    const j = nextOpen(ts.i, 1)
    return j >= 0 ? openScreen(j) : undefined
  }
  const n = ts.s + d
  if (n >= 0 && n < e.screens.length) return openScreen(ts.i, n)
  if (d > 0 && e.ideas?.length) return openIdea(ts.i, 0)
  const j = nextOpen(ts.i, d)
  if (j < 0) return
  if (d < 0 && TOUR[j].ideas?.length) return openIdea(j, TOUR[j].ideas!.length - 1)
  openScreen(j, d > 0 ? 0 : TOUR[j].screens.length - 1)
}

const MARK: Record<NonNullable<Idea['mark']>, { label: string; cls: string }> = {
  picked: { label: 'Picked', cls: 'bg-[#e0503a] text-white' },
  built: { label: 'Built', cls: 'bg-white/15 text-white' },
  rec: { label: 'Recommended', cls: 'bg-white text-ink' },
  'not built': { label: 'Not built', cls: 'bg-white/8 text-white/55' },
}

/* ---------- Review panel content in tour mode ---------- */
export function TourList() {
  const t = useTour()
  const left = TOUR.filter((e) => !t.approved[e.id]).length
  const done = TOUR.filter((e) => t.approved[e.id]).sort((a, b) => t.approved[b.id] - t.approved[a.id])
  return (
    <div className="mt-1.5">
      <div className="px-1 text-[11px] uppercase tracking-[0.6px] text-white/45 mb-1">{TOUR_CHANGES ? `Dec 21–22 changes · ${TOUR.length} items` : TOUR_FINAL ? `Dec 18 prototype · ${TOUR.length} items · ${done.length} approved` : `Dec 18 review · ${left} left to review`}</div>
      {left === 0 && !TOUR_FINAL && <div className="px-2 py-2 text-white/70">Everything is approved.</div>}
      {TOUR.map((e, i) => {
        if (t.approved[e.id] && !TOUR_FINAL) return null
        const ok = !!t.approved[e.id]
        const open = t.expanded === i
        const cur = t.i === i
        return (
          <div key={e.id} className={cx('rounded-[8px]', open && 'bg-white/5 pb-1')}>
            <button onClick={() => tset({ expanded: open ? null : i })} className={cx('w-full text-left min-h-8 px-2 py-1 rounded-[8px] flex items-center gap-2 hover:bg-white/10', cur && 'text-white')}>
              <span className={cx('font-mono text-[11px] w-9 shrink-0', cur ? 'text-[#ff8a75]' : 'text-white/50')}>{e.id}</span>
              <span className={cx('flex-1 min-w-0 truncate', ok ? 'text-white/60' : 'text-white/90')}>{e.title}</span>
              {ok && !TOUR_CHANGES && <span className="h-4 pl-1 pr-1.5 rounded-full bg-[#b53a26] text-white text-[10px] font-medium leading-4 flex items-center gap-0.5 shrink-0"><Check size={10} strokeWidth={3} />Approved</span>}
              {e.open && <span className="size-1.5 rounded-full bg-[#ffb020] shrink-0" title="Something still open" />}
              <Ic icon={ChevronDown} size={13} className={cx('text-white/40 transition-transform', open && 'rotate-180')} />
            </button>
            {open && (
              <div className="pl-11 pr-1">
                <div className="flex items-start gap-2 pb-1">
                  <div className="flex-1 text-[11px] text-white/50 leading-[15px] pt-0.5">{e.status}{e.open && <span className="block text-[#ffcf70]">Open: {e.open}</span>}</div>
                  {!TOUR_CHANGES && <button onClick={() => (ok ? unapprove(e.id) : approve(i))} className="h-6 pl-1.5 pr-2 rounded-[6px] bg-white/10 hover:bg-white/20 text-white text-[12px] font-medium flex items-center gap-1 shrink-0">{ok ? 'Undo approval' : <><Ic icon={Check} size={12} />Approve</>}</button>}
                </div>
                {e.screens.map((s, k) => (
                  <button key={s.label} onClick={() => openScreen(i, k)} className={cx('w-full text-left min-h-7 py-1 px-2 rounded-[6px] flex items-center gap-2 hover:bg-white/10', cur && !t.idea && t.s === k ? 'bg-white/12 text-white' : 'text-white/85')}>
                    <Ic icon={Monitor} size={12} className="text-white/45 shrink-0" /><span className="truncate">{s.label}</span>
                  </button>
                ))}
                {e.ideas && (
                  <>
                    <div className="px-2 pt-1.5 pb-0.5 text-[10.5px] uppercase tracking-[0.5px] text-white/40">Figma ideas</div>
                    {e.ideas.map((d, k) => (
                      <button key={d.code + d.node} onClick={() => openIdea(i, k)} className={cx('w-full text-left min-h-7 py-1 px-2 rounded-[6px] flex items-center gap-2 hover:bg-white/10', t.idea?.i === i && t.idea.k === k ? 'bg-white/12 text-white' : 'text-white/85')}>
                        <span className="font-mono text-[11px] text-white/50 shrink-0">{d.code}</span><span className="truncate flex-1">{d.label}</span>
                        {d.mark && <span className={cx('h-4 px-1.5 rounded-full text-[10px] font-medium leading-4 shrink-0', MARK[d.mark].cls)}>{MARK[d.mark].label}</span>}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
      {done.length > 0 && !TOUR_FINAL && (
        <div className="mt-1.5">
          <button onClick={() => tset({ showApproved: !t.showApproved })} className="w-full text-left h-7 px-1 flex items-center gap-1 text-[11px] uppercase tracking-[0.6px] text-white/45 hover:text-white/70">
            <Ic icon={ChevronDown} size={12} className={cx('transition-transform', t.showApproved && 'rotate-180')} />Approved · {done.length}
          </button>
          {t.showApproved && done.map((e) => (
            <div key={e.id} className="min-h-7 px-2 flex items-center gap-2 text-white/55">
              <Ic icon={Check} size={12} className="text-[#ff8a75] shrink-0" />
              <span className="font-mono text-[11px] w-9 shrink-0">{e.id}</span>
              <span className="flex-1 min-w-0 truncate">{e.title}</span>
              <button onClick={() => unapprove(e.id)} className="h-6 px-1.5 rounded-[6px] hover:bg-white/10 text-[12px] text-white/70 shrink-0">Undo</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------- bottom stepper + Figma viewer ---------- */
export function TourHost() {
  const t = useTour()
  const e = TOUR[t.i]
  const idea = t.idea ? e.ideas?.[t.idea.k] : undefined
  const screen = idea ? undefined : e.screens[t.s]
  // first load: open the first screen
  useEffect(() => { const f = firstOpen(); if (f >= 0) openScreen(f); set({ review: true }) }, [])
  useKey((ev) => {
    const el = ev.target
    if ((el instanceof Element && el.closest('input, textarea, [contenteditable="true"]')) || ev.metaKey || ev.ctrlKey || ev.altKey) return
    if (ev.key === ']') step(1)
    if (ev.key === '[') step(-1)
    if (ev.key === 'Escape' && t.idea) tset({ idea: null })
  })
  const openList = TOUR.filter((x) => !t.approved[x.id])
  const allDone = openList.length === 0
  const pos = TOUR_FINAL ? `${t.i + 1} of ${TOUR.length}` : allDone || t.approved[e.id] ? '' : `${openList.indexOf(e) + 1} of ${openList.length}`
  return (
    <>
      <AnimatePresence>
        {idea && (
          <motion.div key="idea" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className="absolute inset-0 z-[90] bg-[#191818] flex flex-col">
            <div className="h-14 shrink-0 px-4 flex items-center gap-3 text-white border-b border-white/10">
              <Ic icon={Frame} size={16} className="text-white/60" />
              <span className="font-mono text-[12px] text-white/55">{e.id}</span>
              <span className="font-semibold text-[14px]">{e.title}</span>
              <span className="text-white/35">/</span>
              <span className="text-[14px] text-white/85">{idea.code} · {idea.label}</span>
              {idea.mark && <span className={cx('h-5 px-2 rounded-full text-[11px] font-medium leading-5', MARK[idea.mark].cls)}>{MARK[idea.mark].label}</span>}
              <div className="flex-1" />
              <div className="flex items-center gap-1 overflow-x-auto max-w-[45%] thin-scroll">
                {e.ideas!.map((d, k) => (
                  <button key={d.code + d.node} onClick={() => openIdea(t.i, k)} title={d.label}
                    className={cx('h-7 px-2.5 rounded-[8px] text-[12px] font-medium shrink-0 flex items-center gap-1', k === t.idea!.k ? 'bg-white text-ink' : 'text-white/75 hover:bg-white/10')}>
                    {d.mark === 'picked' && <Ic icon={Check} size={12} className={k === t.idea!.k ? 'text-rec' : 'text-[#ff8a75]'} />}
                    {d.mark === 'rec' && <Ic icon={Sparkles} size={12} />}
                    {d.code}
                  </button>
                ))}
              </div>
              <a href={figmaUrl(idea.node)} target="_blank" rel="noreferrer" className="h-8 px-3 rounded-[8px] text-[13px] text-white/85 hover:bg-white/10 flex items-center gap-1.5"><Ic icon={ExternalLink} size={14} />Open in Figma</a>
              <button onClick={() => tset({ idea: null })} aria-label="Back to the prototype" className="size-8 rounded-[8px] hover:bg-white/10 flex items-center justify-center"><Ic icon={X} size={16} /></button>
            </div>
            <iframe key={idea.node} title={`${idea.code} ${idea.label}`} src={embedUrl(idea.node)} className="flex-1 w-full border-0 bg-[#2c2c2c]" allowFullScreen />
            <div className="h-6 shrink-0 px-4 flex items-center text-[11px] text-white/40">Live from Figma. Sign in to Figma in this browser if it asks. Esc goes back to the prototype.</div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="absolute left-1/2 -translate-x-1/2 bottom-6 z-[95] pointer-events-none">
        <div className="pointer-events-auto bg-[#191818f2] text-white rounded-[14px] shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur pl-2 pr-2 py-2 flex items-center gap-2 max-w-[760px]">
          <button onClick={() => step(-1)} aria-label="Previous ( [ )" title="Previous ( [ )" className="size-8 rounded-[8px] hover:bg-white/10 flex items-center justify-center shrink-0"><Ic icon={ArrowLeft} size={16} /></button>
          <div className="min-w-0 px-1">
            <div className="flex items-center gap-2 text-[13px] leading-[18px]">
              <span className="font-mono text-[11px] text-[#ff8a75]">{e.id}</span>
              <span className="font-semibold truncate">{e.title}</span>
              <span className="text-white/40 shrink-0">·</span>
              <span className="text-white/80 truncate">{idea ? `Figma ${idea.code} · ${idea.label}` : screen?.label}</span>
              <span className="text-white/35 text-[11px] shrink-0">{pos}</span>
            </div>
            <div className="text-[11.5px] leading-[16px] text-white/55 truncate max-w-[640px]">
              {idea ? `${idea.mark ? `${MARK[idea.mark].label} · ` : ''}Figma frame. Esc goes back to the prototype.` : screen?.tip ?? e.status}
            </div>
          </div>
          {TOUR_FINAL && !TOUR_CHANGES && t.approved[e.id] && <button onClick={() => unapprove(e.id)} title="Approved. Click to undo" className="h-8 pl-2 pr-2.5 rounded-[8px] bg-[#b53a26] hover:bg-[#9e3220] text-white text-[13px] font-medium flex items-center gap-1.5 shrink-0"><Ic icon={Check} size={14} />Approved</button>}
          {!allDone && !TOUR_CHANGES && !t.approved[e.id] && <button onClick={() => approve(t.i)} title="Approve this item: it leaves the review list" className="h-8 pl-2 pr-2.5 rounded-[8px] bg-white/10 hover:bg-white/20 text-white text-[13px] font-medium flex items-center gap-1.5 shrink-0"><Ic icon={Check} size={14} />Approve</button>}
          <button onClick={() => step(1)} aria-label="Next ( ] )" title="Next ( ] )" className="h-8 pl-3 pr-2.5 rounded-[8px] bg-white text-ink text-[13px] font-medium hover:bg-white/90 flex items-center gap-1.5 shrink-0">Next<Ic icon={ArrowRight} size={14} /></button>
        </div>
      </div>
    </>
  )
}

