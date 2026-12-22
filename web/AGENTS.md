# Notes for coding agents

The birding report, https://birds.felipeharker.org/. Read the repository's
[`AGENTS.md`](../AGENTS.md) first; these are the rules particular to this
app.

## Architecture

Next.js App Router, exported statically (`output: 'export'`) with
served at the root of its own site. No server, no database, no CSS framework. Content comes
from files at build time — see the table in [`../README.md`](../README.md).
Cloudflare publishes `out/` (`../wrangler.jsonc`).

## Rules

- **`src/app/hark.css` is generated.** `npm run dev`, `npm run build` and
  `npm run lint` fetch it first from https://felipeharker.org/standards/hark.css
  (`scripts/standard.mjs`; `HARK_CSS` points it at a local copy instead), and git
  ignores it. Never edit it here: a change to a token or a shared component
  (masthead, sections, tables, disclosures, references, colophon) is made in
  the standard, in `hark_web`.
- **The standard's one script is linked, not copied.** `src/app/layout.tsx`
  renders `<script src="https://felipeharker.org/standards/hark.js">` in the
  `<head>`, a plain synchronous script (with the lint rule against those
  turned off on its line, and `suppressHydrationWarning` on `<html>`): it sets
  `<html data-design>` to the design the reader chose on felipeharker.org's
  front page before the first paint. Keep it there; do not move it to
  `next/script`.
- **This site's own styling lives in `src/app/styles_primary.css` and
  `src/app/styles_map.css`**, loaded after `hark.css`. Do not add inline style
  objects, and do not reintroduce Tailwind or any other CSS framework. Add a
  commented class to the relevant numbered section instead, and do not restyle
  a class `hark.css` defines.
- **Design tokens first.** Tokens are in `hark.css`; `styles_primary.css` adds
  only `--color-scrim`, `styles_map.css` its map tokens. Prefer a token over a
  hardcoded color, size, or spacing value.
- **Links inside the app are `<Link>`; links out of it are `<a>`.** The site
  links and the standards link are plain `<a>` elements with the absolute
  addresses of the other sites in the family, from `SITE_FAMILY`,
  `SITE_ROOT` and `STANDARDS_URL` in `src/lib/siteConfig.ts`;
  `externalLinkProps` keeps them in the same tab.
- **Every page opens with `<Runhead>` and ends with `<Colophon>`**
  (`src/components/ui/`): both carry the links to every site in the
  family. The running head is rendered once, by
  `src/app/layout.tsx`, above each page's `<article>`; the colophon is the
  last thing in each page, with the page's own line.
- **Observations are never hardcoded; the project's own settings always are.**
  Birds, places, counts, dates and media come from the CSVs in
  `../observation-data/`, and prose from `field-notes/`. A change that bakes one
  of those into a component is wrong. The site's title, subtitle, byline,
  abstract and off-site links are different in kind — they describe the project
  rather than record an observation — and they belong in `src/lib/siteConfig.ts`
  as plain exported constants.
- **`src/lib/parseEbird.ts` touches the filesystem, so only server components
  may import a *value* from it.** Importing the row types is fine — types are
  erased before bundling — but pulling a function out of it into a `'use client'`
  component drags `fs` into the browser bundle and fails the build. That is why
  `formatDate` sits in its own module: client components format dates too.
- **The field-name maps in `parseEbird.ts` are the only place eBird's column
  headers appear.** Touch them only when eBird changes its export format.
- **The location list is a list of native `<details>` rows**, beside a sticky
  map that shares its selection (`LocationIndex.tsx`). A row's `open` state is
  controlled, because a map pin, a species' "Seen at" link and a
  `?locationId=` address all open it, and only one location is open at a
  time. A closed row's summary carries its recorded values (`meta` on
  `<Disclosure>`), so the list can be compared without opening anything.
  Opening a row never reorders the list.
- **The homepage is pre-rendered in full.** It reads `?locationId=` with
  `useSyncExternalStore` (`useAddressLocationId` in `HomeDocument.tsx`), not
  Next's `useSearchParams`, which under a static export serves a Suspense
  fallback — the page was "Loading…" until its script ran.
- **Figures come from `src/lib/report.ts`.** Per-location and per-species
  summaries, the masthead's totals and the time helpers are pure functions
  of the parsed rows, safe in client components. Compute a new figure there,
  not in a component.
- **Species and Media are one table and one gallery**, each showing its first
  rows until "Show all"; a filter shows every match.
- **`web/standards/docs/` in `hark_web` states the design language** for
  every site in the family, and https://felipeharker.org/standards/ renders it. Before changing type, color,
  or rules, read it — a change there is a change the whole site follows.
- **Reuse the primitives in `src/components/ui/`.** `Runhead`, `Section`,
  `Disclosure`, `Masthead` and `Colophon` exist so that every page emits the
  same markup for the same thing.
- **Fonts load with a `<link>` in `src/app/layout.tsx`**, the same Google
  Fonts link every static page has. Do not reintroduce `next/font`: it
  downloads the fonts during `next build`, and a failed download (or its
  Turbopack bug) fails the deploy.
- **`tsconfig.json` is rewritten by `next build`.** It re-adds `allowJs` and
  reformats the file; edits that fight it are churn, not cleanup.

## Verifying

`npm run build` (type-checks and pre-renders every page) and `npm run lint`
both have to pass, and so does `node tools/check.mjs` from the repository
root. There is no test suite.
