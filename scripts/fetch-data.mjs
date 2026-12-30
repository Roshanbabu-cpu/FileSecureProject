import { existsSync, writeFileSync } from 'node:fs'
const out = 'public/data/companies.csv'
if (!existsSync(out)) {
  const r = await fetch('https://careers.filesure.in/public/data/companies.csv')
  const text = await r.text()
  if (!r.ok || !text.startsWith('company_number,')) throw new Error('Dataset download failed: ' + r.status)
  writeFileSync(out, text)
}
