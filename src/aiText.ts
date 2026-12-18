/* AI on text in documents (doc S2, Dec 18): what the old editor's +AI did, simulated with prepared rewrites (no backend).
   On a selection (bubble › Ask AI): Improve writing, Fix spelling and grammar, Make shorter, Make longer, Simplify language,
   Change tone ›, Emojify, Translate ›, Summarize, Continue writing, or a free prompt. In the "/" menu: Write with AI,
   Continue writing, Generate image (with styles). */

export type AiAct = 'improve' | 'fix' | 'shorter' | 'longer' | 'simplify' | 'summarize' | 'emojify' | 'continue'
export const TONES = ['Professional', 'Friendly', 'Casual', 'Confident', 'Direct'] as const
export type Tone = (typeof TONES)[number]
export const LANGS = ['Spanish', 'French', 'German', 'Ukrainian', 'Portuguese', 'Italian'] as const
export type Lang = (typeof LANGS)[number]
export type AiJob = { act: AiAct } | { act: 'tone'; tone: Tone } | { act: 'translate'; lang: Lang } | { act: 'prompt'; prompt: string }
export const AI_MS = 900

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const endOf = (s: string) => (/[.!?]$/.test(s) ? s.slice(-1) : '')
const sub = (s: string, list: [RegExp, string][]) => list.reduce((t, [a, b]) => t.replace(a, b), s)

const SIMPLE: [RegExp, string][] = [[/\bpurchase\b/gi, 'buying'], [/\brefunded\b/gi, 'paid back'], [/\butili[sz]e\b/gi, 'use'], [/\bin order to\b/gi, 'to'], [/\bapproximately\b/gi, 'about'], [/\bcommence\b/gi, 'start'], [/\bassistance\b/gi, 'help'], [/\badditionally\b/gi, 'also'], [/\bprior to\b/gi, 'before']]
const TIDY: [RegExp, string][] = [[/\s+/g, ' '], [/\bteh\b/gi, 'the'], [/\brecieve\b/gi, 'receive'], [/\bseperat/gi, 'separat'], [/\bi\b/g, 'I'], [/\bvery\s+/gi, ''], [/\ba lot of\b/gi, 'many'], [/\s+([,.!?])/g, '$1'], [/([.!?])([A-Za-z])/g, '$1 $2']]
const CONTRACT: [RegExp, string][] = [[/\byou will\b/gi, 'you’ll'], [/\bdo not\b/gi, 'don’t'], [/\bit is\b/gi, 'it’s'], [/\bcannot\b/gi, 'can’t'], [/\bwe will\b/gi, 'we’ll'], [/\bthey are\b/gi, 'they’re'], [/\byou are\b/gi, 'you’re']]
const EXPAND: [RegExp, string][] = [[/\byou’ll\b|\byou'll\b/gi, 'you will'], [/\bdon’t\b|\bdon't\b/gi, 'do not'], [/\bit’s\b|\bit's\b/gi, 'it is'], [/\bcan’t\b|\bcan't\b/gi, 'cannot'], [/\bwe’ll\b/gi, 'we will'], [/\byou’re\b/gi, 'you are']]
const HEDGES: [RegExp, string][] = [[/\b(might|may) want to\b/gi, 'should'], [/\btry to\b/gi, ''], [/\bmaybe\b\s*/gi, ''], [/\bprobably\b\s*/gi, ''], [/\bjust\b\s*/gi, ''], [/\bsimply\b\s*/gi, ''], [/\bplease\b\s*/gi, ''], [/\s{2,}/g, ' ']]

function tone(s: string, t: Tone): string {
  if (t === 'Professional') return cap(sub(s, EXPAND).replace(/^(Click|Open|Go to|Pick|Choose)\b/, (m) => `Please ${m.toLowerCase()}`))
  if (t === 'Friendly') return `${cap(sub(s, CONTRACT)).replace(/[.!?]$/, '')}. Easy as that!`
  if (t === 'Casual') return cap(sub(s, CONTRACT).replace(/\bOpen\b/g, 'Head to').replace(/\bclick\b/gi, 'hit').replace(/\bchoose\b/gi, 'pick'))
  if (t === 'Confident') return cap(sub(s, HEDGES).replace(/\bcan\b/g, 'will'))
  return cap(sub(s, HEDGES).split(/(?<=[.!?])\s/)[0])
}

const EMOJI: [RegExp, string][] = [[/\binvit\w*/i, '✉️'], [/\bteam\w*|\bteammate\w*|\bmembers?\b/i, '👥'], [/\bsettings?\b/i, '⚙️'], [/\bemails?\b/i, '📧'], [/\bbilling|invoice\w*|card\b/i, '💳'], [/\blink\w*/i, '🔗'], [/\bdays?\b|\bminutes?\b|\btime\b/i, '⏱️'], [/\bpassword\w*/i, '🔑'], [/\bexport\w*/i, '📤'], [/\breports?\b/i, '📊'], [/\brefund\w*/i, '💸'], [/\bsecure|security|sso\b/i, '🔒'], [/\bdone|success\w*/i, '✅']]
function emojify(s: string): string {
  let out = s, n = 0
  for (const [re, e] of EMOJI) { if (n < 3 && re.test(out)) { out = out.replace(re, (m) => `${m} ${e}`); n++ } }
  return n ? out : `${out.replace(/\s+$/, '')} ✨`
}

/* Continue writing: one more sentence that fits a help article */
const NEXT = [
  'It only takes a minute, and you can change it later in Settings.',
  'Everyone you add gets an email with a link to join.',
  'If something looks wrong, you can undo it from the same menu.',
  'Admins see every change in the activity log.',
  'Once it’s saved, the change shows up for the whole team right away.',
]
let nextAt = 0
export const continuation = () => NEXT[nextAt++ % NEXT.length]

/* Translate: a small phrase book + word list, enough to read like a translation in a demo */
const WORDS: Record<Lang, Record<string, string>> = {
  Spanish: { the: 'el', a: 'un', and: 'y', or: 'o', to: 'a', of: 'de', in: 'en', your: 'tu', you: 'tú', team: 'equipo', invite: 'invitar', invites: 'invitaciones', open: 'abre', click: 'haz clic en', settings: 'configuración', members: 'miembros', email: 'correo', emails: 'correos', link: 'enlace', every: 'cada', each: 'cada', person: 'persona', role: 'rol', who: 'quién', can: 'puede', see: 'ver', is: 'es', are: 'son', with: 'con', for: 'para', days: 'días', day: 'día', it: 'lo', on: 'en', at: 'en', time: 'tiempo', change: 'cambiar', any: 'cualquier', sidebar: 'barra lateral', choose: 'elige', gets: 'recibe', that: 'que', expires: 'caduca', after: 'después de', before: 'antes de', top: 'parte superior', list: 'lista', pending: 'pendientes', stay: 'se quedan', resend: 'reenviar', revoke: 'revocar', accepted: 'aceptada', when: 'cuando', they: 'ellos', were: 'estaban', last: 'última vez', active: 'activos', everyone: 'todos', sign: 'iniciar', their: 'su', also: 'también', manage: 'gestionar', billing: 'facturación', share: 'compartir', edit: 'editar', record: 'grabar', watch: 'ver', comment: 'comentar', viewers: 'lectores', editors: 'editores', admins: 'administradores', paste: 'pega', more: 'más', one: 'uno', press: 'pulsa', work: 'trabajo', bring: 'trae', teammates: 'compañeros', into: 'a', workspace: 'espacio de trabajo', give: 'da', right: 'correcto', access: 'acceso' },
  French: { the: 'le', a: 'un', and: 'et', or: 'ou', to: 'à', of: 'de', in: 'dans', your: 'votre', you: 'vous', team: 'équipe', invite: 'inviter', invites: 'invitations', open: 'ouvrez', click: 'cliquez sur', settings: 'paramètres', members: 'membres', email: 'e-mail', emails: 'e-mails', link: 'lien', every: 'chaque', each: 'chaque', person: 'personne', role: 'rôle', who: 'qui', can: 'peut', see: 'voir', is: 'est', are: 'sont', with: 'avec', for: 'pour', days: 'jours', day: 'jour', it: 'le', on: 'sur', at: 'à', time: 'moment', change: 'changer', any: 'tout', sidebar: 'barre latérale', choose: 'choisissez', gets: 'reçoit', that: 'qui', expires: 'expire', after: 'après', before: 'avant', top: 'haut', list: 'liste', pending: 'en attente', stay: 'restent', resend: 'renvoyer', revoke: 'révoquer', accepted: 'acceptée', when: 'quand', everyone: 'tout le monde', their: 'leur', also: 'aussi', manage: 'gérer', billing: 'facturation', share: 'partager', edit: 'modifier', record: 'enregistrer', watch: 'regarder', comment: 'commenter', paste: 'collez', more: 'plus', press: 'appuyez sur', bring: 'faites venir', teammates: 'collègues', into: 'dans', workspace: 'espace de travail', give: 'donnez', right: 'bon', access: 'accès' },
  German: { the: 'die', a: 'ein', and: 'und', or: 'oder', to: 'zu', of: 'von', in: 'in', your: 'dein', you: 'du', team: 'Team', invite: 'einladen', invites: 'Einladungen', open: 'öffne', click: 'klicke auf', settings: 'Einstellungen', members: 'Mitglieder', email: 'E-Mail', emails: 'E-Mails', link: 'Link', every: 'jede', each: 'jede', person: 'Person', role: 'Rolle', who: 'wer', can: 'kann', see: 'sehen', is: 'ist', are: 'sind', with: 'mit', for: 'für', days: 'Tage', day: 'Tag', it: 'es', on: 'auf', at: 'bei', time: 'Zeit', change: 'ändern', any: 'jeder', sidebar: 'Seitenleiste', choose: 'wähle', gets: 'bekommt', that: 'der', expires: 'abläuft', after: 'nach', before: 'bevor', top: 'oben', list: 'Liste', pending: 'offene', stay: 'bleiben', resend: 'erneut senden', revoke: 'widerrufen', accepted: 'angenommen', when: 'wann', everyone: 'alle', their: 'ihre', also: 'auch', manage: 'verwalten', billing: 'Abrechnung', share: 'teilen', edit: 'bearbeiten', record: 'aufnehmen', watch: 'ansehen', comment: 'kommentieren', paste: 'füge ein', more: 'mehr', press: 'drücke', bring: 'hole', teammates: 'Kollegen', into: 'in', workspace: 'Arbeitsbereich', give: 'gib', right: 'richtigen', access: 'Zugriff' },
  Ukrainian: { the: '', a: '', and: 'і', or: 'або', to: 'до', of: '', in: 'у', your: 'вашу', you: 'ви', team: 'команду', invite: 'запросити', invites: 'запрошення', open: 'відкрийте', click: 'натисніть', settings: 'Налаштування', members: 'Учасники', email: 'лист', emails: 'листи', link: 'посилання', every: 'кожен', each: 'кожна', person: 'людина', role: 'роль', who: 'хто', can: 'може', see: 'бачите', is: '—', are: '—', with: 'з', for: 'для', days: 'днів', day: 'день', it: 'це', on: 'на', at: 'в', time: 'час', change: 'змінити', any: 'будь-який', sidebar: 'бічній панелі', choose: 'виберіть', gets: 'отримує', that: 'яке', expires: 'спливає', after: 'через', before: 'до того, як', top: 'верху', list: 'списку', pending: 'очікувані', stay: 'залишаються', resend: 'надіслати знову', revoke: 'відкликати', accepted: 'прийняте', when: 'коли', everyone: 'усіх', their: 'їхню', also: 'також', manage: 'керують', billing: 'оплатою', share: 'ділитися', edit: 'редагувати', record: 'записувати', watch: 'дивитися', comment: 'коментувати', paste: 'вставте', more: 'більше', press: 'натисніть', bring: 'додайте', teammates: 'колег', into: 'до', workspace: 'робочого простору', give: 'надайте', right: 'потрібний', access: 'доступ' },
  Portuguese: { the: 'o', a: 'um', and: 'e', or: 'ou', to: 'para', of: 'de', in: 'em', your: 'sua', you: 'você', team: 'equipe', invite: 'convidar', invites: 'convites', open: 'abra', click: 'clique em', settings: 'configurações', members: 'membros', email: 'e-mail', emails: 'e-mails', link: 'link', every: 'cada', each: 'cada', person: 'pessoa', role: 'função', who: 'quem', can: 'pode', see: 'ver', is: 'é', are: 'são', with: 'com', for: 'para', days: 'dias', day: 'dia', it: 'isso', on: 'em', at: 'em', change: 'mudar', sidebar: 'barra lateral', choose: 'escolha', gets: 'recebe', that: 'que', expires: 'expira', after: 'depois de', before: 'antes de', list: 'lista', everyone: 'todos', also: 'também', share: 'compartilhar', edit: 'editar', press: 'pressione', bring: 'traga', teammates: 'colegas', workspace: 'espaço de trabalho', give: 'dê', right: 'certo', access: 'acesso' },
  Italian: { the: 'il', a: 'un', and: 'e', or: 'o', to: 'a', of: 'di', in: 'in', your: 'tuo', you: 'tu', team: 'team', invite: 'invitare', invites: 'inviti', open: 'apri', click: 'fai clic su', settings: 'impostazioni', members: 'membri', email: 'email', emails: 'email', link: 'link', every: 'ogni', each: 'ogni', person: 'persona', role: 'ruolo', who: 'chi', can: 'può', see: 'vedere', is: 'è', are: 'sono', with: 'con', for: 'per', days: 'giorni', day: 'giorno', it: 'lo', on: 'su', at: 'a', change: 'cambiare', sidebar: 'barra laterale', choose: 'scegli', gets: 'riceve', that: 'che', expires: 'scade', after: 'dopo', before: 'prima di', list: 'elenco', everyone: 'tutti', also: 'anche', share: 'condividere', edit: 'modificare', press: 'premi', bring: 'porta', teammates: 'colleghi', workspace: 'spazio di lavoro', give: 'dai', right: 'giusto', access: 'accesso' },
}
const PHRASES: Record<Lang, [RegExp, string][]> = {
  Spanish: [[/\bsign in\b/gi, 'iniciar sesión'], [/\bthey were last active\b/gi, 'estuvieron activos por última vez'], [/\bone or more\b/gi, 'uno o más'], [/\bseparated by commas\b/gi, 'separados por comas'], [/\bat any time\b/gi, 'en cualquier momento'], [/\bin the sidebar\b/gi, 'en la barra lateral']],
  French: [[/\bsign in\b/gi, 'se connecter'], [/\bthey were last active\b/gi, 'ils étaient actifs pour la dernière fois'], [/\bone or more\b/gi, 'un ou plusieurs'], [/\bseparated by commas\b/gi, 'séparés par des virgules'], [/\bat any time\b/gi, 'à tout moment'], [/\bin the sidebar\b/gi, 'dans la barre latérale']],
  German: [[/\bsign in\b/gi, 'sich anmelden'], [/\bthey were last active\b/gi, 'sie zuletzt aktiv waren'], [/\bone or more\b/gi, 'eine oder mehrere'], [/\bseparated by commas\b/gi, 'durch Kommas getrennt'], [/\bat any time\b/gi, 'jederzeit'], [/\bin the sidebar\b/gi, 'in der Seitenleiste']],
  Ukrainian: [[/\bsign in\b/gi, 'увійти'], [/\bthey were last active\b/gi, 'вони востаннє були активні'], [/\bone or more\b/gi, 'одну або кілька'], [/\bseparated by commas\b/gi, 'через кому'], [/\bat any time\b/gi, 'будь-коли'], [/\bin the sidebar\b/gi, 'на бічній панелі'], [/\bwho can\b/gi, 'хто може']],
  Portuguese: [[/\bsign in\b/gi, 'entrar'], [/\bthey were last active\b/gi, 'estiveram ativos pela última vez'], [/\bone or more\b/gi, 'um ou mais'], [/\bseparated by commas\b/gi, 'separados por vírgulas'], [/\bat any time\b/gi, 'a qualquer momento'], [/\bin the sidebar\b/gi, 'na barra lateral']],
  Italian: [[/\bsign in\b/gi, 'accedere'], [/\bthey were last active\b/gi, 'sono stati attivi l’ultima volta'], [/\bone or more\b/gi, 'una o più'], [/\bseparated by commas\b/gi, 'separate da virgole'], [/\bat any time\b/gi, 'in qualsiasi momento'], [/\bin the sidebar\b/gi, 'nella barra laterale']],
}
function translate(s: string, lang: Lang): string {
  const dict = WORDS[lang]
  // Phrases first (kept apart from the word pass with a marker), then word by word
  const kept: string[] = []
  const marked = PHRASES[lang].reduce((t, [re, to]) => t.replace(re, () => { kept.push(to); return `\u0000${kept.length - 1}\u0000` }), s)
  const out = marked.replace(/[A-Za-z’']+/g, (w) => {
    const t = dict[w.toLowerCase()]
    if (t === undefined) return w
    return w[0] === w[0].toUpperCase() && t ? cap(t) : t
  })
  return cap(out.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)]).replace(/\s{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim())
}

/* The rewrite for one job. Keeps the selection's own leading/trailing spaces. */
export function rewrite(job: AiJob, src: string): string {
  const s = src.trim(), lead = src.match(/^\s*/)?.[0] ?? '', tail = src.match(/\s*$/)?.[0] ?? ''
  const words = s.split(/\s+/)
  let out = s
  switch (job.act) {
    case 'improve': out = cap(sub(s, TIDY)); if (out === s) out = s.replace(/\bcan be\b/i, 'is').replace(/\bWe will\b/, 'We’ll'); break
    case 'fix': out = cap(sub(s, TIDY)); break
    case 'simplify': out = sub(s, SIMPLE); break
    case 'shorter': out = words.length < 6 ? s : words.slice(0, Math.max(4, Math.ceil(words.length * 0.6))).join(' ').replace(/[,;:]$/, '') + (endOf(s) || ''); break
    case 'longer': out = `${s.replace(/[.!?]$/, '')}, so everyone knows what to expect and what to do next${endOf(s) || '.'}`; break
    case 'summarize': out = words.length < 8 ? s : `In short: ${words.slice(0, 6).join(' ').replace(/[,;:.]$/, '')}.`; break
    case 'emojify': out = emojify(s); break
    case 'continue': out = `${s}${/[.!?]$/.test(s) ? '' : '.'} ${continuation()}`; break
    case 'tone': out = tone(s, job.tone); break
    case 'translate': out = translate(s, job.lang); break
    case 'prompt': out = /short|brief|concise/i.test(job.prompt) ? rewrite({ act: 'shorter' }, s) : /long|detail|expand/i.test(job.prompt) ? rewrite({ act: 'longer' }, s)
      : /emoji/i.test(job.prompt) ? emojify(s) : /simple|plain/i.test(job.prompt) ? sub(s, SIMPLE) : cap(sub(s, TIDY)); break
  }
  return lead + out + tail
}

/* ---------- Generate image (in "/"): a drawn picture in the chosen style, from the prompt ---------- */
export const IMAGE_STYLES = ['Illustration', 'Flat icons', 'Diagram', 'Sketch', '3D', 'Photo-like'] as const
export type ImageStyle = (typeof IMAGE_STYLES)[number]
const PALETTES: Record<ImageStyle, { bg: [string, string]; ink: string; fills: string[] }> = {
  Illustration: { bg: ['#fdf5f3', '#eef2ff'], ink: '#191818', fills: ['#e0503a', '#2e5bff', '#0f7b6c', '#f2c48d'] },
  'Flat icons': { bg: ['#ffffff', '#f8f7f7'], ink: '#191818', fills: ['#2e5bff', '#e0503a', '#0f7b6c', '#5b3a9e'] },
  Diagram: { bg: ['#ffffff', '#ffffff'], ink: '#2b2929', fills: ['#eef2ff', '#e3f3f0', '#fcedea', '#f1edfa'] },
  Sketch: { bg: ['#fbfaf7', '#fbfaf7'], ink: '#2b2929', fills: ['none', 'none', 'none', 'none'] },
  '3D': { bg: ['#e9ecff', '#fde6e1'], ink: '#191818', fills: ['#6f8cff', '#ff8a73', '#3bb3a0', '#b49cf0'] },
  'Photo-like': { bg: ['#2b2929', '#6b6868'], ink: '#ffffff', fills: ['#908d8d', '#b9b7b7', '#dcdbdb', '#e0503a'] },
}
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export function generateImage(prompt: string, style: ImageStyle, variant = 0): string {
  const p = PALETTES[style], W = 1440, H = 766
  let seed = hash(`${prompt}|${style}|${variant}`)
  const rnd = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0; seed = Math.imul(seed ^ (seed >>> 13), 3266489909) >>> 0; return ((seed ^= seed >>> 16) >>> 0) / 4294967296 }
  const sketch = style === 'Sketch', diagram = style === 'Diagram', soft = style === '3D' || style === 'Photo-like'
  const stroke = sketch || diagram ? `stroke="${p.ink}" stroke-width="${sketch ? 4 : 3}" stroke-linecap="round" stroke-linejoin="round"` : ''
  const shapes: string[] = []
  if (diagram) {
    const n = 3 + Math.floor(rnd() * 2), bw = 260, gap = (W - 160 - n * bw) / (n - 1)
    for (let i = 0; i < n; i++) {
      const x = 80 + i * (bw + gap), y = 260 + (i % 2) * 80
      shapes.push(`<rect x="${x}" y="${y}" width="${bw}" height="150" rx="24" fill="${p.fills[i % 4]}" ${stroke}/>`)
      shapes.push(`<rect x="${x + 32}" y="${y + 48}" width="${bw - 100}" height="14" rx="7" fill="${p.ink}" opacity=".7"/><rect x="${x + 32}" y="${y + 80}" width="${bw - 140}" height="12" rx="6" fill="${p.ink}" opacity=".3"/>`)
      if (i < n - 1) shapes.push(`<path d="M${x + bw + 12} ${y + 75} L${x + bw + gap - 16} ${y + 75 + ((i + 1) % 2 ? 80 : -80)}" ${stroke} fill="none" marker-end="url(#a)"/>`)
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const x = 120 + rnd() * (W - 240), y = 120 + rnd() * (H - 240), r = 60 + rnd() * 150, f = sketch ? 'none' : p.fills[i % 4]
      const k = Math.floor(rnd() * 3)
      shapes.push(k === 0 ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${stroke} ${soft ? 'filter="url(#s)"' : ''} opacity="${style === 'Photo-like' ? 0.55 : 0.92}"/>`
        : k === 1 ? `<rect x="${x - r}" y="${y - r * 0.7}" width="${r * 2}" height="${r * 1.4}" rx="${style === 'Flat icons' ? 32 : 18}" fill="${f}" ${stroke} ${soft ? 'filter="url(#s)"' : ''} opacity=".9"/>`
          : `<path d="M${x} ${y - r} L${x + r} ${y + r * 0.8} L${x - r} ${y + r * 0.8} Z" fill="${f}" ${stroke} ${soft ? 'filter="url(#s)"' : ''} opacity=".9"/>`)
    }
  }
  const label = escXml(prompt.trim().slice(0, 60))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Geist, system-ui, sans-serif">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></linearGradient>
<filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="24" stdDeviation="24" flood-opacity=".25"/></filter>
<marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="${p.ink}"/></marker></defs>
<rect width="${W}" height="${H}" fill="url(#g)"/>${shapes.join('')}
<text x="80" y="${H - 72}" font-size="40" font-weight="600" fill="${p.ink}" opacity=".85">${label}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
