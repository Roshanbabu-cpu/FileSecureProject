import { existsSync, readFileSync } from 'node:fs'
import { describe, test, expect } from 'vitest'
import { parseCsv, buildIndex, search, refine, norm } from '../src/search'
const file = 'public/data/companies.csv'
const data = existsSync(file) ? parseCsv(readFileSync(file, 'utf8')) : []
const ix = buildIndex(data)
const ids = (q: string, state = '', status = '') => refine(search(ix, q), state, status, 'relevance').map(h => h.c.company_number)

describe.skipIf(!data.length)('full dataset', () => {
  test('600 rows, unique numbers, required fields', () => {
    expect(data).toHaveLength(600)
    expect(new Set(data.map(c => c.company_number)).size).toBe(600)
    expect(data.filter(c => !c.name || !c.company_number || !c.state || !c.status)).toEqual([])
  })
  test('every CIN ranks first', () => expect(data.filter(c => ids(c.company_number.toLowerCase())[0] !== c.company_number)).toEqual([]), 120000)
  test('every registered name ranks first', () => expect(data.filter(c => norm(search(ix, '  ' + c.name.toUpperCase())[0]?.c.name ?? '') !== norm(c.name))).toEqual([]), 120000)
  test('every previous name finds its company', () => expect(data.filter(c => c.old_name && !ids(c.old_name).includes(c.company_number))).toEqual([]), 120000)
  test.each([['bluepeek softwear','Bluepeak Software'],['nilgrica foods','Nilgirica Foods'],['zephyrus helthcare','Zephyrus Healthcare'],['chandika textles','Chandika Textiles'],['manthanlogistics','Manthan Logistics']])('typo %s', (q, want) => expect(search(ix, q)[0]?.c.name).toContain(want))
  test.each(['qwertyzz','Tata Consultancy Services','U99999XX0000PTC000000','123456','😀😀😀','x'.repeat(1000)])('no match %s', q => expect(ids(q)).toEqual([]))
  test('filters', () => {
    expect(ids('Chandika Textiles', 'Karnataka')).toEqual(['U48131KA2018PTC181652'])
    expect(ids('Kaveriya Trading', 'Karnataka')).toHaveLength(2)
    expect(ids('Chandika Textiles', 'Karnataka', 'Strike Off')).toEqual([])
  })
})
