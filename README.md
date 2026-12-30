# FileSure Company Search
React, TypeScript, Vite, PapaParse, Vitest. Client-side, no backend.

## Run
`npm install`, then `npm run dev`. `npm test` runs tests; `npm run build` outputs `dist/`.
The dataset is downloaded to `public/data/companies.csv` if absent. Commit that file so deploys don't depend on the download.

## Deploy
Import the repo into Vercel or Netlify. Build command `npm run build`, output directory `dist`.

## Architecture
`src/search.ts`: parsing, normalization, index, ranking, filters. `src/main.tsx`: UI.
Normalization folds case, accents, punctuation, and Pvt/Ltd.

## Ranking
Exact number 100, exact name 90, name prefix 80, partial number 70, all words 65, joined words 55, spelling variants up to 50. Previous-name scores lose 5.
Fuzzy matching is a small edit-distance function (an adjacent swap counts once), chosen over Fuse.js so every score can be explained.

## Limitations
- No LLPINs or company type in the data.
- Short words (under 4 letters) must match exactly or as a prefix.
- No component tests or text highlighting yet; tests use a 4-row excerpt.
