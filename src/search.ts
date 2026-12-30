import Papa from 'papaparse'
export type Company = { company_number: string; name: string; old_name: string; state: string; incorporated: string; status: string; paid_up_capital_inr: string }
export type Hit = { c: Company; score: number; why: string }
const FIELDS = ['company_number','name','old_name','state','incorporated','status','paid_up_capital_inr'] as const

export function parseCsv(text: string): Company[] {
  const r = Papa.parse<Record<string,string>>(text.replace(/^\uFEFF/,''), { header: true, skipEmptyLines: 'greedy' })
  const missing = FIELDS.filter(f => !r.meta.fields?.includes(f))
  if (missing.length) throw new Error('CSV is missing columns: ' + missing.join(', '))
  if (r.errors.some(e => e.type === 'Quotes')) throw new Error('CSV has broken quoting')
  if (!r.data.length) throw new Error('CSV has no company rows')
  const seen = new Set<string>()
  return r.data.map(row => Object.fromEntries(FIELDS.map(f => [f, (row[f] ?? '').trim()])) as Company)
    .filter(c => { const k = JSON.stringify(c); if (!(c.name || c.company_number) || seen.has(k)) return false; seen.add(k); return true })
}

export const norm = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ')
  .replace(/\bpvt\b/g,'private').replace(/\bltd\b/g,'limited').trim()
const squash = (s: string) => s.replace(/ /g,'')
const GENERIC = new Set(['private','limited'])

/** Edit distance where an adjacent swap costs 1 */
export function distance(a: string, b: string): number {
  const d = Array.from({length: a.length+1}, (_, i) => Array.from({length: b.length+1}, (_, j) => i ? (j ? 0 : i) : j))
  for (let i=1;i<=a.length;i++) for (let j=1;j<=b.length;j++) {
    d[i][j] = Math.min(d[i-1][j]+1, d[i][j-1]+1, d[i-1][j-1] + +(a[i-1]!==b[j-1]))
    if (i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2]+1)
  }
  return d[a.length][b.length]
}
const allowed = (t: string) => t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0

const prep = (s: string) => { const n = norm(s); return { n, s: squash(n), t: n.split(' ').filter(Boolean) } }
export const buildIndex = (list: Company[]) => list.map(c => ({ c, id: squash(norm(c.company_number)), name: prep(c.name), old: prep(c.old_name) }))
type Field = ReturnType<typeof prep>

function scoreName(q: Field, core: string[], f: Field): [number, string] {
  if (!f.n) return [0,'']
  if (f.n === q.n || f.s === q.s) return [90,'Exact']
  if (f.n.startsWith(q.n)) return [80,'Starts with']
  let total = 0, fuzzy = false
  for (const t of core) {
    let best = 0
    for (const w of f.t) {
      if (w === t) best = 1
      else if (w.startsWith(t)) best = Math.max(best, .9)
      else if (allowed(t)) { const d = distance(t,w); if (d <= allowed(t)) best = Math.max(best, 1 - d/t.length) }
    }
    if (!best) { total = 0; break }
    if (best < .9) fuzzy = true
    total += best
  }
  if (total) return [(fuzzy ? 50 : 65) * total / core.length, fuzzy ? 'Similar spelling' : 'Words']
  // missing or extra spaces
  const s = squash(core.join(' '))
  if (s.length >= 5 && f.s.includes(s)) return [55,'Words']
  if (s.length >= 8) {
    const d = Math.min(...[-1,0,1].map(x => distance(s, f.s.slice(0, s.length+x))))
    if (d <= 2) return [40 - d*5,'Similar spelling']
  }
  return [0,'']
}

export function search(index: ReturnType<typeof buildIndex>, raw: string): Hit[] {
  const q = prep(raw.slice(0,200).replace(/^\s*(cin|llpin)\b[\s:#-]*/i,''))
  if (q.s.length < 3) return []
  const idLike = /^[ul]\d{4}/.test(q.s) || /^[a-z]{3}\d{4}$/.test(q.s)
  const core = q.t.filter(t => !GENERIC.has(t)).slice(0,8)
  const hits: Hit[] = []
  for (const r of index) {
    if (r.id === q.s) { hits.push({c:r.c, score:100, why:'Exact identification number'}); continue }
    if (idLike) { if (q.s.length >= 6 && r.id.startsWith(q.s)) hits.push({c:r.c, score:70, why:'Partial identification number'}); continue }
    if (!core.length) continue
    const [a, aw] = scoreName(q, core, r.name)
    let [b, bw] = scoreName(q, core, r.old)
    b = Math.max(0, b - 5)
    if (a || b) hits.push({ c:r.c, score: Math.max(a,b), why: a >= b ? `${aw} match on registered name` : `${bw} match on previous name` })
  }
  return hits.sort((x,y) => y.score - x.score || x.c.name.localeCompare(y.c.name) || x.c.company_number.localeCompare(y.c.company_number))
}

export function refine(hits: Hit[], state: string, status: string, sort: string): Hit[] {
  const out = hits.filter(h => (!state || h.c.state === state) && (!status || h.c.status === status))
  if (sort !== 'relevance') out.sort((a,b) => a.c.name.localeCompare(b.c.name) * (sort === 'az' ? 1 : -1))
  return out
}
