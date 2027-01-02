import type { DocVersion } from './versions'
import type { ItemSource } from './sourcesData'
export type Person = { id: string; name: string; initials: string; color: string; photo?: string; email: string }

export const people: Record<string, Person> = {
  marta: { id: 'marta', name: 'Ihor Bilyi', initials: 'I', color: 'purple', email: 'ihor@acme.com' },
  daniel: { id: 'daniel', name: 'Daniel Okafor', initials: 'D', color: 'green', email: 'daniel@acme.com' },
  priya: { id: 'priya', name: 'Priya Shah', initials: 'P', color: 'amber', email: 'priya@acme.com' },
  tom: { id: 'tom', name: 'Tom Becker', initials: 'T', color: 'blue', email: 'tom@acme.com' },
  oleh: { id: 'oleh', name: 'Oleh Bondar', initials: 'O', color: 'teal', email: 'oleh@acme.com' },
  sofia: { id: 'sofia', name: 'Sofia Lind', initials: 'S', color: 'pink', email: 'sofia@acme.com' },
  dana: { id: 'dana', name: 'Dana Whitfield', initials: 'D', color: 'teal', email: 'dana@acme.com' },
  adam: { id: 'adam', name: 'Adam Davies', initials: 'A', color: 'coral', email: 'adam.davies@acme.com' },
}
export const me = people.marta

export const IMG = {
  desktop: './img/desktop.jpg',
  stripeFull: './img/stripe-full.jpg',
  stripeReporting: './img/stripe-reporting.jpg',
  stripeCheckout: './img/stripe-checkout.jpg',
  stripeInvoicing: './img/stripe-invoicing.jpg',
  slack: './img/slack.jpg',
  okta: './img/okta.jpg',
  auth0: './img/auth0.jpg',
  slackPlatform: './img/slack-platform.jpg',
  linear: './img/linear.jpg',
}
const cycle = [IMG.stripeReporting, IMG.stripeFull, IMG.stripeInvoicing, IMG.stripeCheckout]

/* unnamed: the user marked it but didn't name it, so it still says “Chapter N”. AI names these. */
/* Chapter content blocks (Ihor Dec 9, R1 editor): copy fields people copy in one click, and callouts (tip / heads up).
   Older chapters only have copy/copy2; blocksOf() reads either. */
export type Block = { id: string; kind: 'copy'; label: string; value: string } | { id: string; kind: 'callout'; tone: 'tip' | 'warning'; text: string }
/* Agent permission per chapter (doc G6, from Version B "Agent: auto / alone / ask first / never"; Ihor Jan 2: no "alone"): what an AI agent may do
   when it follows a guide over MCP. acts = what the chapter does that can't be taken back; such chapters always ask first. */
export type AgentMode = 'auto' | 'ask' | 'never'
export type ChapterAct = 'delete' | 'pay' | 'send' | 'submit'
export type Chapter = { id: string; title: string; start: number; img: string; desc?: string; copy?: { label: string; value: string }; copy2?: { label: string; value: string }; blocks?: Block[]; unnamed?: boolean; fresh?: boolean; agent?: AgentMode; acts?: ChapterAct }
export const blocksOf = (c: Chapter): Block[] => c.blocks ?? [c.copy, c.copy2].flatMap((cp, k) => (cp ? [{ id: `${c.id}-copy${k}`, kind: 'copy' as const, ...cp }] : []))
/* quote = the text it was left on, when made from a selection in a document (rich text bubble › Comment) */
export type Comment = { id: string; who: string; at: number; text: string; ago: string; quote?: string; on?: 'skill' }
export type Item = {
  id: string
  kind: 'recording' | 'article' | 'folder'
  title: string
  owner: string
  duration: number
  img: string
  chapters: Chapter[]
  views: number
  comments: Comment[]
  commentCount: number
  date: string
  group: 'This week' | 'Earlier'
  folder?: string
  count?: number
  previews?: string[]
  readTime?: number
  intro?: string
  slug: string
  /* what the owner shares: picked with the format chips in the Share popover (Video, Guide, Article, Slides) */
  share?: ShareFormats
  before?: string
  clipNote?: string
  articleNote?: string
  transcript?: { t: number; text: string }[]
  /* Nothing was said in the recording: there is no transcript to show */
  silent?: boolean
  fresh?: boolean
  /* after stop: still processing */
  transcribing?: boolean
  writing?: boolean
  naming?: boolean
  trashed?: boolean
  /* Days since it went to Trash (doc G11). Deleted forever once it reaches the workspace's Trash days */
  trashedAgo?: number
  /* Retention (Version B): days until this recording expires; undefined = kept for the long term */
  expiresIn?: number
  /* The space it lives in. New recordings go to the personal space ('me') unless recorded from inside a space. */
  space?: string
  /* Folder inside that space (space folder id, Move dialog A1) */
  sfolder?: string
  /* Nested documents (doc S6, Ihor Dec 18 picked "Keep nested documents" over chapters): the document this one sits under.
     Two levels at most (a sub-document and its own sub-documents). Each keeps its own link, sharing and publish state.
     Sub-documents don't show on Library and space pages, only under their parent (sidebar tree, Sub-documents list). */
  parent?: string
  /* Group in the sidebar tree of a space (doc S6 "Create group"): store.docGroups id */
  dgroup?: string
  /* false = no article generated yet (the Article tab shows a Generate article placeholder) */
  article?: boolean
  /* AI is finding chapters (Generate chapters) */
  chaptering?: boolean
  /* Chapter creation (Ihor Dec 10, Figma C01–C23): scanned = Snaplore has looked through the video once (Find chapters or
     Find the rest). false = chapters marked by hand only, so the list offers the Add chapter split with Find the rest.
     undefined (seed videos) counts as scanned. finding = Find the rest is running; findNote = its inline outcome. */
  scanned?: boolean
  finding?: boolean
  findNote?: 'none'
  /* Dec 8 pivot: a Guide (video + article + slides) opens the new Guide page; everything else is a Video */
  entity?: 'video' | 'guide'
  /* A guide made from a video keeps pointing at it: the video stays as it is, the guide is a new item next to it (Ihor Dec 9) */
  from?: string
  /* Video → Guide is being made (Figma P01/P06/P07/P08, Ihor Dec 9): chapters first if there are none, then the article
     section by section, then slides one by one. done = sections written / slides made in the current phase. */
  guideGen?: { phase: 'chapters' | 'article' | 'slides'; done: number }
  /* Formats made by the guide that the owner hasn't opened yet: coral dot on the switch (P10) */
  guideNew?: ('article' | 'slides')[]
  /* Written articles (kind 'article'): sections with an optional screenshot */
  sections?: { h: string; p: string; img?: string }[]
  /* Documents (Dec 15, from Version B's notes): the editable page, block by block. sections/intro/readTime are kept in step for
     search, Ask and the Library thumbnail. Older seed documents only have sections; docBody() reads either. */
  body?: DocBlock[]
  /* Documents are drafted and published (Version B spec 15.3). undefined = published. In a space with approvals on,
     a draft is sent for approval (waiting) and an admin approves it (approved) or sends it back (draft). */
  state?: DocState
  /* Publish changes (Ihor Dec 16, Figma 1527:3630): a document is private until its link is first created (shared = false).
     From then on edits autosave to the owner's copy (body/title) and the link keeps showing pub, until Publish copies them over.
     undefined = an older document that is already out, with nothing waiting to publish. */
  shared?: boolean
  /* quiet = published without notifying anyone (S3, Dec 18) */
  pub?: { title: string; body: DocBlock[]; at: string; quiet?: boolean }
  /* Save as draft (S3, Dec 18): when the owner last chose to keep the edits as a draft instead of publishing */
  draftAt?: string
  /* Version history (Ihor Dec 18, see versions.ts): saved versions, newest first, not counting the current one */
  versions?: DocVersion[]
  restoredFrom?: string
  /* Connected sources (doc S11): a document that came from GitHub, Bitbucket, Google Docs or Confluence */
  source?: ItemSource
  /* Languages (doc G2, Dec 18): a guide's translations, managed by the author in the Languages dialog (languages.tsx).
     The source language is langSource (default English), read by langVoice ('Original' = the recorded narration, or an AI voice).
     Each translation always has an AI voice. state: translating (done = chapters translated so far), ready, or outdated once
     the author changes chapters after it was translated (changed = those chapter ids). muted = chapters with no sound in that language.
     langAuto = a shared link opens in the reader's own language when the guide has it (default on). */
  langs?: GuideLang[]
  langSource?: string
  langVoice?: string
  langAuto?: boolean
  /* Can review (doc G7, Ihor Dec 18 picked R1, Figma 1572:72154): what people who open the share link can do.
     view = watch and read, review = also comment (default, today's prototype behaviour), edit = change it (needs a sign-in,
     so not for "Anyone with the link"). */
  shareRole?: ShareRole
  /* Public link (doc S8): linkOff = "Anyone with the link" turned off (visitors get the "This link no longer works" screen);
     a reset gives the item a new slug, so the old link stops working. */
  linkOff?: boolean
  /* AI voice-over (doc G3, Dec 18, Figma 1563:3926 V1+V3+V4+V5, see voiceover.tsx): when langVoice is an AI voice, each chapter
     is read from its script (voScripts[chapter id], default = the chapter's description). Editing a script puts that chapter's
     sound out of date (voStale) until it is re-voiced; voBusy = chapters being voiced right now. */
  voScripts?: Record<string, string>
  /* Narration source (Ihor Dec 21, Figma 1628:4558): original recording, redub (an AI voice says the words from the
     transcript, voSaid[chapter id] = edited words), scripts (an AI voice reads voScripts), or none (silent). Unset = scripts
     when langVoice is an AI voice, else original. voVoice = the AI voice kept while the source is original or none. */
  voSource?: 'original' | 'redub' | 'scripts' | 'none'
  voSaid?: Record<string, string>
  voVoice?: string
  voStale?: string[]
  voBusy?: string[]
  /* Mark as out of date (doc G4, Ihor picked O1 Dec 18, see outdated.tsx): a guide its owner flagged, with an optional note.
     by = person id, at = when ('today' or a date). undefined = up to date. */
  stale?: { note?: string; by: string; at: string }
  /* Agent skill file (doc G5, Ihor picked S1 Dec 18, see skill.tsx): made from the chapters, reviewed and approved by the owner */
  skill?: SkillFile
  /* Recorded by an AI agent over MCP (rest of doc G5, see agentrec.tsx): waits in Private until the owner approves it.
     by = the AI client, at = when, space = where it suggests publishing, blurred = personal data Snaplore blurred. */
  agentRec?: { by: string; at: string; space?: string; blurred?: number; approved?: boolean }
  /* Archive (doc S7, Ihor Dec 18, Figma "Document · Archive · full flow" 1587:3678, see archive.tsx): kept but hidden.
     Out of its space, search and Ask; the link keeps working read-only with a banner; a guide's agent skill is off.
     by = person id, at = date, newer = item readers are sent to, with = archived together with this parent (sub-documents). */
  archived?: { by: string; at: string; newer?: string; with?: string }
}
/* name = file slug; mode: screen = the agent acts in the browser, walk = it guides a person.
   live = the approved version agents keep following while newer edits wait for approval (state is 'draft' then). */
export type SkillBody = { name: string; desc: string; mode: 'screen' | 'walk'; before: string[]; checks: string[]; never: string[] }
export type SkillFile = SkillBody & { state: 'making' | 'draft' | 'approved'; at: string; approvedAt?: string; uses?: number; live?: SkillBody }
export type GuideLang = { name: string; voice: string; state: 'translating' | 'ready' | 'outdated'; done?: number; changed?: string[]; muted?: string[]; at?: string }
export type DocState = 'waiting' | 'published' | 'approved'

/* A document's blocks (Version B note editor): text you type in place, screenshots, embedded videos or guides that open at a
   moment, and "pick" blocks the slash menu drops in while you choose an image, a video or what the AI writer should write. */
/* Rich text (Ihor Dec 18, Figma 1540:3876 B · Selection bubble + slash menu): text blocks keep plain text (search, Ask, read
   time) and, once formatted, html with inline marks (b, i, u, s, code, a, coloured spans, comment marks).
   h has a level (1–3; undefined = 2, the older documents' heading). todo has done. */
export type TextKind = 'p' | 'h' | 'li' | 'ol' | 'todo' | 'quote' | 'code' | 'callout' | 'copy'
export type DocBlock =
  | { kind: TextKind; text: string; html?: string; level?: 1 | 2 | 3; done?: boolean }
  | { kind: 'img'; src: string }
  | { kind: 'embed'; itemId: string; t?: number }
  | { kind: 'hr' }
  | { kind: 'file'; name: string; size: string }
  | { kind: 'table'; cells: string[][] }
  | { kind: 'pick'; of: 'image' | 'video' | 'guide' | 'ai' | 'file' | 'genimg' }

let cid = 0
export const mkChapters = (list: [string, number, string?][], imgs = cycle): Chapter[] =>
  list.map(([title, start, desc], i) => ({ id: `c${++cid}`, title, start, img: imgs[i % imgs.length], desc }))

const exportChapters = mkChapters([
  ['Open Reports', 0, 'In the sidebar, open Reports and choose Financial reports. You’ll see every report your plan includes.'],
  ['Pick the date range', 38, 'Click the date filter and choose Last month. Type exact dates if you need a custom period, then click Apply.'],
  ['Choose the columns', 72, 'Open Columns and tick Fees and Payout ID. Untick anything you don’t need so the file stays small.'],
  ['Download the CSV', 125, 'Click Export, then Download CSV. The file lands in Downloads as report-2026-10.csv.'],
])
exportChapters[1].copy = { label: 'Paste this into the search field to filter the same range:', value: 'created:2026-10-01..2026-10-31' }
/* The guide made from it: its own copy of the chapters, with agent permissions set (doc G6). The last chapter also emails
   the file to Finance, so it sends something and agents always ask first there. */
const guideExportChapters: Chapter[] = exportChapters.map((c) => ({ ...c }))
guideExportChapters[3] = { ...guideExportChapters[3], desc: 'Click Export, then Download CSV. The file lands in Downloads as report-2026-10.csv. Then click Email to send it to Finance.', acts: 'send', agent: 'ask' }
const agentStripeChapters: Chapter[] = guideExportChapters.map((c) => ({ ...c, id: c.id + 'a' }))
const agentKeyChapters: Chapter[] = mkChapters([
  ['Open Developers › API keys', 0, 'In the admin console, open Developers and choose API keys.'],
  ['Create a new secret key', 46, 'Click Create secret key, name it with today’s date and copy it once.'],
  ['Update the key in the vault', 98, 'Paste the new key into the team vault entry and save.'],
  ['Delete the old key', 162, 'Back in API keys, open the old key’s menu and click Delete. Type the key name to confirm.'],
], [IMG.stripeFull, IMG.stripeCheckout, IMG.stripeInvoicing, IMG.stripeFull])

// Long description + two copy blocks (Figma V04), shown on its own review state
const longChapters = exportChapters.map((c) => ({ ...c, id: c.id + 'L' }))
longChapters[1] = {
  ...longChapters[1],
  desc: 'Click the date filter and choose Last month. If you need a custom period:\n\n1. Click Custom.\n2. Type the start date in From and the end date in To.\n3. Click Apply.\n\nThe preview updates right away. If the totals look off, check the time zone in Settings → Account: reports use your account’s time zone, not your browser’s.',
  copy2: { label: 'Then paste this into the export file name:', value: 'stripe-report-2026-10.csv' },
}

const exportTranscript = [
  [0, 'Let’s get last month’s financial report out of Stripe.'], [6, 'Start in the sidebar and open Reports.'], [14, 'Under Reports, choose Financial reports.'], [24, 'You’ll see every report your plan includes.'],
  [38, 'Now pick the date range.'], [44, 'Click the date filter at the top and choose Last month.'], [52, 'Need a custom period? Type the exact dates instead.'], [63, 'Then click Apply.'],
  [72, 'Next, choose the columns.'], [80, 'Open Columns and tick Fees and Payout ID.'], [96, 'Untick anything you don’t need.'], [110, 'That keeps the file small.'],
  [125, 'Finally, download the CSV.'], [132, 'Click Export, then Download CSV.'], [145, 'The file lands in Downloads as report-2026-10.csv.'], [158, 'That’s it, you’re done.'],
].map(([t, text]) => ({ t: t as number, text: text as string }))

const octTitles = ['Open the close checklist', 'Reconcile Stripe payouts', 'Send payment reminders', 'Match bank transactions', 'Flag missing receipts', 'Approve team expenses', 'Review card spend', 'Fix currency rounding', 'Lock October entries', 'Run the P&L report', 'Compare with September', 'Add notes for the board', 'Export the balance sheet', 'Check deferred revenue', 'Accrue open invoices', 'Book payroll', 'Review VAT return', 'Archive receipts', 'Share the close pack', 'Close the period']
const octStarts = [0, 61, 122, 159, 203, 259, 319, 354, 436, 501, 555, 602, 679, 748, 801, 866, 930, 991, 1043, 1080]
const octChapters = mkChapters(octTitles.map((t, i) => [t, octStarts[i]] as [string, number]))

const ssoChapters = mkChapters([
  ['Open the Okta admin', 0], ['Create a SAML app', 41], ['Paste the ACS URL', 88], ['Map user attributes', 140], ['Assign people', 201], ['Test sign-in', 250],
], [IMG.okta, IMG.okta, IMG.auth0, IMG.okta, IMG.auth0, IMG.okta])

export const comments: Comment[] = [
  { id: 'k1', who: 'daniel', at: 42, text: 'Where do I find the CSV if my plan is Starter?', ago: '2h' },
  { id: 'k2', who: 'sofia', at: 125, text: 'Exports land in Downloads as report-2026-10.csv.', ago: '1h' },
  { id: 'k3', who: 'priya', at: 0, text: 'This saved me a ticket, thanks!', ago: '30m' },
]

const seedItems: Item[] = [
  { id: 'f-onb', kind: 'folder', title: 'Onboarding', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Today', group: 'This week', count: 174, previews: [IMG.stripeReporting, IMG.okta, IMG.stripeCheckout, IMG.auth0, IMG.slackPlatform], slug: 'onboarding' },
  { id: 'f-desk', kind: 'folder', title: 'Desktop test', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Nov 21', group: 'This week', count: 3, previews: [IMG.desktop, IMG.slack, IMG.stripeReporting], slug: 'desktop-test' },
  { id: 'r-billing', kind: 'recording', title: 'Billing settings walkthrough', owner: 'marta', duration: 167, img: IMG.desktop, chapters: [], views: 24, comments: [], commentCount: 3, date: '2 days ago', group: 'This week', slug: 'billing-8f2k' },
  { id: 'r-onboard', kind: 'recording', title: 'Onboard a new teammate', owner: 'tom', duration: 252, img: IMG.slack, chapters: [], views: 118, comments: [], commentCount: 12, date: 'Yesterday', group: 'This week', slug: 'onboard-a91c' },
  { id: 'r-export', kind: 'recording', title: 'Export the monthly report', owner: 'oleh', duration: 167, img: IMG.stripeReporting, chapters: exportChapters, views: 128, comments, commentCount: 3, date: '2 days ago', group: 'This week', folder: undefined, slug: 'export-3d7e', readTime: 4, intro: 'Get last month’s financial report out of Stripe as a CSV.', clipNote: 'Each chapter has its own clip if you’d rather watch it.', articleNote: 'adds notes for Starter plans', before: 'CSV export needs the Admin or Finance role. On the Starter plan, exports cover the last 12 months only.', transcript: exportTranscript },
  { id: 'g-export', kind: 'recording', entity: 'guide', space: 'me', title: 'Monthly report export guide', owner: 'marta', duration: 167, img: IMG.stripeReporting, chapters: guideExportChapters, views: 12, comments, commentCount: 3, date: 'Today', group: 'This week', slug: 'export-guide-4k2p', skill: { state: 'draft', name: 'export-stripe-monthly-report', desc: 'Use when someone asks for last month’s Stripe financial report as a CSV. Exports it from Reports and emails it to Finance.', mode: 'screen', before: ['Signed in to Stripe with the Admin or Finance role', 'Knows which month (last month if not told)'], checks: ['report-2026-10.csv (or the chosen month) is in Downloads', 'Finance got the email with the file attached'], never: ['Never press Schedule or change the team’s report settings', 'Never send the CSV to anyone but Finance'], at: '2 min ago' }, langs: [{ name: 'Ukrainian', voice: 'Ava · warm', state: 'ready', at: 'Dec 16' }, { name: 'German', voice: 'Leo · calm', state: 'ready', at: 'Dec 12' }], langAuto: true, readTime: 4, intro: 'Get last month’s financial report out of Stripe as a CSV.', clipNote: 'Each chapter has its own clip if you’d rather watch it.', articleNote: 'adds notes for Starter plans', before: 'CSV export needs the Admin or Finance role. On the Starter plan, exports cover the last 12 months only.', transcript: exportTranscript },
  /* Rest of doc G5: two guides AI agents recorded over MCP, waiting for approval in Private (agentrec.tsx) */
  { id: 'g-agent-stripe', kind: 'recording', entity: 'guide', space: 'me', title: 'Export the monthly report from Stripe', owner: 'marta', duration: 167, img: IMG.stripeReporting, chapters: agentStripeChapters, views: 0, comments: [], commentCount: 0, date: 'Today', group: 'This week', slug: 'agent-stripe-7h2c', readTime: 3, intro: 'Last month’s Stripe financial report as a CSV, emailed to Finance.', agentRec: { by: 'Claude Code', at: '4 min ago', space: 's6', blurred: 2 }, skill: { state: 'draft', name: 'export-stripe-monthly-report', desc: 'Use when someone asks for last month’s Stripe financial report as a CSV. Exports it from Reports and emails it to Finance.', mode: 'screen', before: ['Signed in to Stripe with the Admin or Finance role'], checks: ['The CSV for the chosen month is in Downloads', 'Finance got the email with the file', 'The file name has the month in it'], never: ['Never press Schedule or change the team’s report settings', 'Never send the CSV to anyone but Finance'], at: '4 min ago' } },
  { id: 'g-agent-apikey', kind: 'recording', entity: 'guide', space: 'me', title: 'Rotate an API key in the admin console', owner: 'marta', duration: 214, img: IMG.stripeFull, chapters: agentKeyChapters, views: 0, comments: [], commentCount: 0, date: 'Yesterday', group: 'This week', slug: 'agent-apikey-3m9q', readTime: 4, intro: 'Make a new API key, swap it in, then revoke the old one.', agentRec: { by: 'Claude Desktop', at: 'yesterday', space: 's7' } },
  /* Mark as out of date (doc G4): a guide flagged by a teammate, so the banner and the Library badge show up */
  { id: 'g-sso', kind: 'recording', entity: 'guide', from: 'r-sso', space: 'me', title: 'Set up SSO with Okta guide', owner: 'marta', duration: 291, img: IMG.okta, chapters: ssoChapters, views: 41, comments: [], commentCount: 0, date: 'Dec 2', group: 'Earlier', slug: 'sso-guide-3m8q', article: true, readTime: 5, intro: 'Connect Okta so your team signs in with their work account.', stale: { by: 'oleh', at: 'Dec 12', note: 'Okta moved SAML settings under Applications › Sign On. Chapters 2–3 look different.' } },
  { id: 'r-export-long', kind: 'recording', title: 'Export the monthly report', owner: 'marta', duration: 167, img: IMG.stripeReporting, chapters: longChapters, views: 128, comments, commentCount: 3, date: '2 days ago', group: 'This week', folder: '_states', slug: 'export-long', readTime: 4, intro: 'Get last month’s financial report out of Stripe as a CSV.', clipNote: 'Each chapter has its own clip if you’d rather watch it.', articleNote: 'adds notes for Starter plans', before: 'CSV export needs the Admin or Finance role. On the Starter plan, exports cover the last 12 months only.', transcript: exportTranscript },
  /* Review state "Video · nothing yet": no chapters, no comments, no views, and nothing was said (silent) */
  { id: 'r-blank', kind: 'recording', space: 'me', title: 'Quick screen capture', owner: 'marta', duration: 48, img: IMG.desktop, chapters: [], views: 0, comments: [], commentCount: 0, date: 'Just now', group: 'This week', folder: '_states', slug: 'blank', silent: true, article: false },
  { id: 'r-sso', kind: 'recording', title: 'Set up SSO with Okta', owner: 'marta', duration: 291, img: IMG.okta, chapters: ssoChapters, views: 342, comments: [], commentCount: 27, date: 'Nov 18', group: 'Earlier', slug: 'sso-77b0' },
  /* Example article in Personal (Ihor Dec 9) */
  { id: 'a-invite', kind: 'article', space: 'me', title: 'How to invite your team', owner: 'marta', duration: 240, img: '', chapters: [], views: 24, comments: [], commentCount: 3, date: 'Today', group: 'This week', readTime: 4, slug: 'invite-your-team-7h2d',
    intro: 'Bring teammates into your workspace and give each one the right access.',
    sections: [
      { h: 'Open Members', p: 'In the sidebar, open Settings and choose Members. You see everyone who can sign in, their role and when they were last active.', img: IMG.okta },
      { h: 'Invite by email', p: 'Click Invite, paste one or more work emails separated by commas, and press Enter. Each person gets an email with a link that expires in 7 days.' },
      { h: 'Pick a role', p: 'Viewers can watch and comment. Editors can record, edit and share. Admins also manage billing and members. You can change a role at any time.', img: IMG.auth0 },
      { h: 'Resend or revoke', p: 'Pending invites stay at the top of the list. Use ··· to resend the email or revoke the invite before it is accepted.' },
    ] },
  /* Waiting for review (Version B): Tom sent it for approval in Onboarding, where approvals are on and Ihor is an admin */
  { id: 'd-weekone', kind: 'article', space: 's3', state: 'waiting', title: 'Your first week at Acme', owner: 'tom', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Today', group: 'This week', readTime: 2, slug: 'first-week-3k9a',
    body: [
      { kind: 'p', text: 'Everything you need in your first five days, in the order you’ll need it.' },
      { kind: 'h', text: 'Day one' },
      { kind: 'li', text: 'Sign in with Okta and set up two-step verification.' },
      { kind: 'li', text: 'Join #general, #help-it and your team’s channel in Slack.' },
      { kind: 'embed', itemId: 'r-tools', t: 42 },
      { kind: 'h', text: 'By Friday' },
      { kind: 'p', text: 'Book a 30-minute intro with your buddy and watch the Welcome to Acme video.' },
      { kind: 'embed', itemId: 'r-welcome' },
    ] },
  /* Drafts page (Ihor Dec 18, doc S4): documents that aren't published yet, across spaces and people */
  /* Archive (doc S7): last month's notes, archived with a pointer to December's, and an old video. Space Product (s0), Show archived */
  { id: 'd-relnotes-nov', kind: 'article', space: 's0', shared: true, title: 'Release notes: November', owner: 'marta', duration: 0, img: '', chapters: [], views: 64, comments: [], commentCount: 0, date: 'Nov 28', group: 'Earlier', readTime: 2, slug: 'release-notes-nov-8c2d',
    archived: { by: 'marta', at: 'Dec 18', newer: 'd-relnotes' },
    body: [
      { kind: 'p', text: 'What shipped in November, and what changes for your team.' },
      { kind: 'h', text: 'New' },
      { kind: 'li', text: 'Comments on documents: reply to a line, not the whole page.' },
      { kind: 'h', text: 'Fixed' },
      { kind: 'li', text: 'Long videos no longer stop processing at 90%.' },
    ] },
  { id: 'r-old-tour', kind: 'recording', space: 's0', title: 'Product tour (2025 layout)', owner: 'daniel', duration: 254, img: IMG.linear, chapters: [], views: 212, comments: [], commentCount: 4, date: 'Mar 4', group: 'Earlier', slug: 'tour-2025-1q7w',
    archived: { by: 'daniel', at: 'Nov 20' } },
  { id: 'd-relnotes', kind: 'article', space: 's0', shared: false, title: 'Release notes: December', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Today', group: 'This week', readTime: 2, slug: 'release-notes-dec-5t1q',
    body: [
      { kind: 'p', text: 'What shipped in December, and what changes for your team.' },
      { kind: 'h', text: 'New' },
      { kind: 'li', text: 'Spaces: share videos, guides and documents with a whole team at once.' },
      { kind: 'li', text: 'Find chapters: Snaplore marks the chapters of a video for you.' },
      { kind: 'h', text: 'Fixed' },
      { kind: 'li', text: 'Shared links no longer ask teammates to sign in twice.' },
    ] },
  { id: 'd-close', kind: 'article', space: 's6', from: 'r-close', shared: true, title: 'Close the books: monthly checklist', owner: 'marta', duration: 0, img: '', chapters: [], views: 31, comments: [], commentCount: 2, date: 'Today', group: 'This week', readTime: 2, slug: 'close-checklist-8m2w',
    pub: { title: 'Close the books: monthly checklist', at: 'Dec 12', body: [
      { kind: 'p', text: 'The month-end close, in the order Finance runs it.' },
      { kind: 'embed', itemId: 'r-close' },
      { kind: 'li', text: 'Reconcile the bank accounts.' },
      { kind: 'li', text: 'Book the accruals.' },
    ] },
    body: [
      { kind: 'p', text: 'The month-end close, in the order Finance runs it.' },
      { kind: 'embed', itemId: 'r-close' },
      { kind: 'li', text: 'Reconcile the bank accounts.' },
      { kind: 'li', text: 'Book the accruals and the prepaid expenses.' },
      { kind: 'li', text: 'Send the draft P&L to the CFO by the 5th.' },
    ] },
  { id: 'd-sso', kind: 'article', space: 'me', from: 'r-sso', shared: false, title: 'Set up SSO with Okta: user manual', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Yesterday', group: 'This week', readTime: 2, slug: 'sso-manual-2c7v',
    body: [
      { kind: 'p', text: 'A user manual written from “Set up SSO with Okta”, step by step.' },
      { kind: 'embed', itemId: 'r-sso' },
      { kind: 'h', text: 'Before you start' },
      { kind: 'p', text: 'You need admin rights in both Okta and Acme.' },
    ] },
  /* Nested documents (doc S6): Support's payments help is one parent document with sub-documents two levels deep,
     grouped with a plans document under "Billing" in the sidebar tree (store.docGroups) */
  { id: 'd-payhelp', kind: 'article', space: 's2', dgroup: 'g-billing', title: 'Payments help center', owner: 'priya', duration: 0, img: '', chapters: [], comments: [], commentCount: 0, views: 212, date: 'Dec 12', group: 'Earlier', readTime: 1, slug: 'payments-help-4k8w',
    body: [
      { kind: 'p', text: 'Everything Support needs to answer payment questions. Start with the page that matches the ticket.' },
      { kind: 'h', text: 'Before you reply' },
      { kind: 'p', text: 'Check the payment in the dashboard first, so you quote the right amount and date.' },
    ] },
  { id: 'd-plans', kind: 'article', space: 's2', dgroup: 'g-billing', title: 'Change a customer’s plan', owner: 'priya', duration: 0, img: '', chapters: [], comments: [], commentCount: 0, views: 88, date: 'Dec 10', group: 'Earlier', readTime: 1, slug: 'change-plan-2m9q',
    body: [
      { kind: 'p', text: 'Upgrades apply at once. Downgrades apply at the end of the billing period.' },
      { kind: 'h', text: 'Upgrade' },
      { kind: 'p', text: 'Open the customer, click Change plan and pick the new plan.' },
    ] },
  { id: 'd-refund', kind: 'article', space: 's2', parent: 'd-payhelp', state: 'waiting', title: 'Refund a card payment', owner: 'priya', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Yesterday', group: 'This week', readTime: 1, slug: 'refund-card-6p3n',
    body: [
      { kind: 'p', text: 'How to refund a customer in full or in part.' },
      { kind: 'h', text: 'Full refund' },
      { kind: 'p', text: 'Open the payment, click Refund and keep the full amount.' },
      { kind: 'h', text: 'Partial refund' },
      { kind: 'p', text: 'Type the amount to give back, add a reason and confirm.' },
    ] },
  { id: 'd-disputes', kind: 'article', space: 's2', parent: 'd-payhelp', title: 'Disputes and chargebacks', owner: 'priya', duration: 0, img: '', chapters: [], comments: [], commentCount: 0, views: 64, date: 'Dec 11', group: 'Earlier', readTime: 1, slug: 'disputes-7r2c',
    body: [
      { kind: 'p', text: 'A dispute starts when a customer asks their bank to reverse a payment.' },
      { kind: 'h', text: 'What happens to the money' },
      { kind: 'p', text: 'The amount and a dispute fee are held until the bank decides.' },
    ] },
  { id: 'd-dispute-reply', kind: 'article', space: 's2', parent: 'd-disputes', title: 'Respond to a dispute', owner: 'priya', duration: 0, img: '', chapters: [], comments: [], commentCount: 0, views: 41, date: 'Dec 11', group: 'Earlier', readTime: 1, slug: 'dispute-reply-5t1v',
    body: [
      { kind: 'p', text: 'You have 7 days to send evidence.' },
      { kind: 'li', text: 'The receipt and the customer’s email address.' },
      { kind: 'li', text: 'Proof of delivery or of use.' },
    ] },
  { id: 'd-review', kind: 'article', space: 's4', shared: false, title: 'Design review checklist', owner: 'marta', duration: 0, img: '', chapters: [], views: 0, comments: [], commentCount: 0, date: 'Dec 14', group: 'Earlier', readTime: 1, slug: 'design-review-9h4k',
    body: [
      { kind: 'p', text: 'What to check before a design goes to engineering.' },
      { kind: 'li', text: 'Every state is drawn: empty, loading, error.' },
      { kind: 'li', text: 'Copy is final and in sentence case.' },
    ] },
  { id: 'a-billing', kind: 'article', title: 'How billing works', owner: 'sofia', duration: 180, img: '', chapters: [], views: 56, comments: [], commentCount: 4, date: 'Nov 17', group: 'Earlier', readTime: 3, slug: 'how-billing-works' },
  { id: 'r-reset', kind: 'recording', title: 'Reset a customer’s password', owner: 'priya', duration: 72, img: IMG.auth0, chapters: [], views: 7, comments: [], commentCount: 1, date: 'Nov 15', group: 'Earlier', slug: 'reset-1a2b' },
  { id: 'r-slack', kind: 'recording', title: 'Connect the Slack integration', owner: 'daniel', duration: 210, img: IMG.slackPlatform, chapters: [], views: 1200, comments: [], commentCount: 38, date: 'Nov 12', group: 'Earlier', slug: 'slack-55e1' },
  { id: 'r-close', kind: 'recording', title: 'Close the books for October', owner: 'marta', duration: 1120, img: IMG.stripeFull, chapters: octChapters, views: 128, comments: [], commentCount: 0, date: 'Nov 11', group: 'Earlier', slug: 'close-oct-19', intro: 'The whole October close, start to finish. Jump to the chapter you need.' },
  { id: 'r-welcome', kind: 'recording', title: 'Welcome to Acme', owner: 'daniel', duration: 95, img: IMG.slackPlatform, chapters: [], views: 410, comments: [], commentCount: 9, date: 'Nov 8', group: 'Earlier', folder: 'onboarding', slug: 'welcome-2b1a' },
  { id: 'r-tools', kind: 'recording', title: 'Set up your tools on day one', owner: 'tom', duration: 214, img: IMG.okta, chapters: [], views: 233, comments: [], commentCount: 4, date: 'Nov 6', group: 'Earlier', folder: 'onboarding', slug: 'tools-9c0d' },
  { id: 'r-desk1', kind: 'recording', title: 'Desktop – November 21', owner: 'marta', duration: 37, img: IMG.desktop, chapters: [], views: 2, comments: [], commentCount: 0, date: 'Nov 21', group: 'Earlier', folder: 'desktop-test', slug: 'desk-21aa' },
  { id: 'r-archive', kind: 'recording', title: 'Archive old projects', owner: 'marta', duration: 58, img: IMG.linear, chapters: [], views: 81, comments: [], commentCount: 6, date: 'Nov 10', group: 'Earlier', slug: 'archive-0c3f' },
  /* Already in Trash (doc G11): shortening Trash days below how long they've been there deletes them forever */
  { id: 'r-t-q3', kind: 'recording', title: 'Q3 roadmap walkthrough (old)', owner: 'marta', duration: 412, img: IMG.linear, chapters: [], views: 54, comments: [], commentCount: 2, date: 'Oct 2', group: 'Earlier', slug: 'q3-old-5a1e', trashed: true, trashedAgo: 3 },
  { id: 'r-t-okta', kind: 'recording', title: 'Okta setup, first try', owner: 'marta', duration: 188, img: IMG.okta, chapters: [], views: 7, comments: [], commentCount: 0, date: 'Nov 3', group: 'Earlier', slug: 'okta-try-7b2c', trashed: true, trashedAgo: 12 },
  { id: 'r-t-desk', kind: 'recording', title: 'Desktop – November 14', owner: 'marta', duration: 22, img: IMG.desktop, chapters: [], views: 1, comments: [], commentCount: 0, date: 'Nov 14', group: 'Earlier', slug: 'desk-14c9', trashed: true, trashedAgo: 21 },
]

/* Recordings without chapters have only the video: no article until the owner generates one (Ihor Dec 8).
   A few of Ihor's own recordings sit in his private space. */
export const initialItems: Item[] = seedItems.map((i) => ({
  ...i,
  ...(i.kind === 'recording' && !i.chapters.length ? { article: false } : {}),
  ...(['r-billing', 'r-archive'].includes(i.id) ? { space: 'me' } : {}),
  /* Retention: a few of Ihor's recordings are close to expiring (Expiring = within 14 days), one later */
  ...(i.id === 'r-archive' ? { expiresIn: 2 } : i.id === 'r-close' ? { expiresIn: 9 } : i.id === 'r-sso' ? { expiresIn: 45 } : {}),
}))

/* Library panel (Figma P11): smart views, pinned items and the Needs attention list. Static for now. */
export const favourites = ['r-export', 'r-sso', 'a-billing', 'r-slack']
export const watchLater = ['r-onboard', 'r-close']
export const pinned = ['r-billing', 'a-billing']

/* Spoken lines for the transcript. Items without their own get a simple one built from chapters. */
export const transcriptFor = (it: Item): { t: number; text: string }[] => {
  if (it.silent) return []
  if (it.transcript) return it.transcript
  // a chapter that is still being named has no title yet: it says nothing until it's saved
  if (it.chapters.some((c) => c.title.trim())) return it.chapters.flatMap((c, i) => {
    const end = i < it.chapters.length - 1 ? it.chapters[i + 1].start : it.duration
    return [...(c.title.trim() ? [{ t: c.start, text: `${c.title}.` }] : []), { t: c.start + Math.max(1, (end - c.start) / 2), text: 'Follow along on screen, then move on to the next part.' }]
  })
  const lines = ['Here’s a quick walkthrough.', 'Open the page from the sidebar.', 'Check the settings at the top.', 'Change what you need and save.', 'That’s all there is to it.']
  return lines.map((text, i) => ({ t: Math.round((it.duration / lines.length) * i), text }))
}

export const thumbFor = (it: Item, t = 0) => {
  if (!it.chapters.length) return it.img
  let c = it.chapters[0]
  for (const ch of it.chapters) if (ch.start <= t) c = ch
  return c.img
}

/* Formats a share link includes. Guide = the video with chapters; on the watch page it counts as video. */
export type ShareRole = 'view' | 'review' | 'edit'
/* What a link recipient can do (doc G7); review is the default */
export const roleOf = (it: { shareRole?: ShareRole }): ShareRole => it.shareRole ?? 'review'
export type ShareFormats = { video: boolean; guide?: boolean; article: boolean; slides?: boolean }
