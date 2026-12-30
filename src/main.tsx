import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Company, parseCsv, buildIndex, search, refine } from './search'
import './style.css'

function Mark({ text, q }: { text: string; q: string }) {
  const i = q.length > 2 ? text.toLowerCase().indexOf(q.toLowerCase()) : -1
  return i < 0 ? <>{text}</> : <>{text.slice(0,i)}<mark>{text.slice(i,i+q.length)}</mark>{text.slice(i+q.length)}</>
}

function App() {
  const [data, setData] = useState<Company[]>()
  const [error, setError] = useState('')
  const [input, setInput] = useState(''); const [query, setQuery] = useState('')
  const [state, setState] = useState(''); const [status, setStatus] = useState('')
  const [sort, setSort] = useState('relevance'); const [limit, setLimit] = useState(25)
  async function load() {
    setError('')
    try {
      const r = await fetch(import.meta.env.BASE_URL + 'data/companies.csv')
      if (!r.ok) throw new Error('HTTP ' + r.status)
      setData(parseCsv(await r.text()))
    } catch (e) { setError((e as Error).message) }
  }
  useEffect(() => { load() }, [])
  useEffect(() => { const t = setTimeout(() => setQuery(input.trim()), 150); return () => clearTimeout(t) }, [input])
  useEffect(() => setLimit(25), [query, state, status, sort])
  const box = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false); const [at, setAt] = useState(-1)
  useEffect(() => {
    const slash = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || (e.target as HTMLElement).matches('input,textarea,select')) return
      e.preventDefault(); box.current?.focus()
    }
    addEventListener('keydown', slash); return () => removeEventListener('keydown', slash)
  }, [])
  const index = useMemo(() => buildIndex(data ?? []), [data])
  const found = useMemo(() => query
    ? search(index, query)
    : state || status ? index.map(r => ({c:r.c, score:0, why:''})).sort((a,b) => a.c.name.localeCompare(b.c.name)) : [], [index, query, state, status])
  const results = useMemo(() => refine(found, state, status, sort), [found, state, status, sort])
  const options = (k: 'state'|'status') => [...new Set(data?.map(c => c[k]).filter(Boolean))].sort()
  const clear = () => { setState(''); setStatus('') }
  const active = query || state || status
  const tips = open && query && input.trim() === query ? results.slice(0,6) : []
  const pick = (v: string) => { setInput(v); setQuery(v); setOpen(false); setAt(-1) }
  const sample = (k: 'name'|'company_number'|'old_name') => data?.find(c => c[k])?.[k] ?? ''
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); setAt(-1) }
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && tips.length) {
      e.preventDefault(); setAt(e.key === 'ArrowDown' ? (at+1) % tips.length : at <= 0 ? tips.length-1 : at-1)
    } else if (e.key === 'Enter' && tips[at]) { e.preventDefault(); pick(tips[at].c.company_number || tips[at].c.name) }
  }

  return <>
    <header><strong>FileSure</strong><span>Company Search</span><small>{data ? `${data.length} sample records` : error ? 'Data unavailable' : 'Loading'}</small></header>
    <main>
      <div className="hero">
      <p className="eyebrow">India's company intelligence</p>
      <h1>Every company.<span>One search away.</span></h1>
      <p className="lede">Find registered companies and LLPs by name, CIN or previous identity. Even when you don't know the exact spelling.</p>
      <form role="search" onSubmit={e => { e.preventDefault(); pick(input.trim()) }}>
        <div className="bar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
          <input ref={box} value={input} maxLength={1000} placeholder="Company name or CIN" aria-label="Company name, previous name or CIN"
            role="combobox" aria-expanded={tips.length > 0} aria-controls="tips" aria-autocomplete="list" aria-activedescendant={tips[at] ? 'tip' + at : undefined}
            onChange={e => { setInput(e.target.value); setOpen(true); setAt(-1) }} onKeyDown={onKey} onBlur={() => setOpen(false)} />
          {input ? <button type="button" className="clear" aria-label="Clear search" onClick={() => { pick(''); box.current?.focus() }}>×</button> : <kbd title="Press / to search">/</kbd>}
          <button className="go">Search</button>
        </div>
        {tips.length > 0 && <div id="tips" role="listbox">{tips.map(({c,why},i) =>
          <div key={i} id={'tip'+i} role="option" aria-selected={i === at} onMouseDown={e => { e.preventDefault(); pick(c.company_number || c.name) }}>
            <b>{c.name}</b><span>{[c.state, c.company_number, why.includes('previous') && 'was ' + c.old_name].filter(Boolean).join(', ')}</span></div>)}</div>}
      </form>
      <div className="try">{([['Search by company name','name'],['Search by CIN','company_number'],['Search by previous name','old_name']] as const).map(([label,k]) =>
        <button key={k} disabled={!data} onClick={() => pick(sample(k))}>{label}</button>)}
        {/^[ul]\d{4}/i.test(input.trim()) && <span role="status">Searching by CIN</span>}</div>
      </div>
      <div className="filters">
        {([['State','state',state,setState],['Status','status',status,setStatus]] as const).map(([label,key,value,set]) =>
          <label key={key}>{label}<select value={value} onChange={e => set(e.target.value)}><option value="">All</option>{options(key).map(o => <option key={o}>{o}</option>)}</select></label>)}
        <label>Sort<select value={sort} onChange={e => setSort(e.target.value)}><option value="relevance">{query ? 'Most relevant' : 'Default'}</option><option value="az">Name A–Z</option><option value="za">Name Z–A</option></select></label>
      </div>
      {(state || status) && <div className="chips">
        {state && <button onClick={() => setState('')} aria-label={`Remove ${state} filter`}>{state} ×</button>}
        {status && <button onClick={() => setStatus('')} aria-label={`Remove ${status} filter`}>{status} ×</button>}
        <button onClick={clear}>Clear all filters</button></div>}
      {error ? <section role="alert"><h2>The company data didn’t load</h2><p>{error}</p><button onClick={load}>Try again</button></section>
      : !data ? <section role="status">Loading companies…</section>
      : !active ? null
      : <>
        <p role="status">{results.length} {results.length === 1 ? 'company' : 'companies'}{query && ` for “${query.slice(0,60)}”`}</p>
        {!results.length && <section><h2>No companies found{query && ` for “${query.slice(0,60)}”`}.</h2>
          <p>{query.length < 3 && query ? 'Enter at least 3 characters.' : 'Check the spelling, try fewer words, or search by CIN or previous name.'}</p>
          {(state || status) && found.length > 0 && <p>Your filters hide {found.length} matches. <button onClick={clear}>Clear filters</button></p>}</section>}
        <ul>{results.slice(0,limit).map(({c,why},n) => <li key={n + c.company_number}>
          <div className="who"><h2><Mark text={c.name || 'Name not recorded'} q={query} /></h2>
            <code><Mark text={c.company_number || 'Number not recorded'} q={query} /></code>
            {c.old_name && <p>Previously <Mark text={c.old_name} q={query} /></p>}
            {why && <small>{why}</small>}</div>
          <div><span className={'status ' + c.status.replace(/ /g,'-')}>{c.status || 'Status not recorded'}</span></div>
          <div>{c.state || 'State not recorded'}<small>{c.incorporated ? 'Incorporated ' + c.incorporated : 'Date not recorded'}</small>
            <small>{c.paid_up_capital_inr ? 'Paid-up ₹' + Number(c.paid_up_capital_inr).toLocaleString('en-IN') : 'Capital not recorded'}</small></div></li>)}</ul>
        {results.length > limit && <button onClick={() => setLimit(limit+25)}>Show more</button>}
      </>}
    </main>
    <footer>FileSure company search. Source: the supplied dataset of fictional companies. These are not official MCA records.</footer>
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
