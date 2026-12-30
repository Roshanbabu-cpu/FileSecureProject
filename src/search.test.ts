import { test, expect } from 'vitest'
import { parseCsv, buildIndex, search, refine } from './search'
const csv = `company_number,name,old_name,state,incorporated,status,paid_up_capital_inr
U42279DL2015PLC104384,Udayan Healthcare Limited,,Delhi,2015-01-12,Active,27200000
U86586MH2014PLC102740,Vasundhra Packaging Limited,Udayan Healthcare Limited,Maharashtra,2014-05-09,Under Liquidation,19400000
U33447KL1989PTC101507,Bluepeak Software India Private Limited,,Kerala,1989-04-20,Active,44600000
U91543WB1991PTC100411,Quillon Agro India Private Limited,Everline Foods Pvt Ltd,West Bengal,1991-10-04,Active,47400000`
const ix = buildIndex(parseCsv(csv))
const first = (q: string) => search(ix, q)[0]?.c.name
test('CIN, any case', () => expect(first(' u33447kl1989ptc101507 ')).toContain('Bluepeak'))
test('registered name outranks previous name', () => expect(search(ix,'udayan healthcare limited').map(h => h.c.state)).toEqual(['Delhi','Maharashtra']))
test('previous name with full suffix', () => expect(search(ix,'Everline Foods Private Limited')[0].why).toContain('previous'))
test.each(['bluepeek softwear','bluepaek software','bluepeaksoftware','software bluepeak','blue peak soft'])('fuzzy: %s', q => expect(first(q)).toContain('Bluepeak'))
test.each(['', '  ', 'ab', 'zzzzqqq', '😀😀😀', 'private limited', 'U99999XX0000PTC000000', 'x'.repeat(1000)])('no match: %s', q => expect(search(ix,q)).toEqual([]))
test('filters combine', () => expect(refine(search(ix,'udayan'),'Delhi','Under Liquidation','relevance')).toEqual([]))
test('quoted commas and missing values', () => expect(parseCsv(csv.split('\n')[0] + '\nX1,"A, B Limited",,,,,')[0].name).toBe('A, B Limited'))
test('bad CSV throws', () => expect(() => parseCsv('<html>')).toThrow())
test('CIN with a pasted label', () => expect(first('CIN: U42279DL2015PLC104384')).toBe('Udayan Healthcare Limited'))
test('header-only CSV is an error', () => expect(() => parseCsv(csv.split('\n')[0])).toThrow('no company rows'))
