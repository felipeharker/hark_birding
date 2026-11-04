/**
 * Everything about the site that is a property of the project rather than a
 * record of an observation.
 *
 * Observations, media and field notes still come from files — the eBird
 * exports in `observation-data/` and the Markdown in `field-notes/` — because
 * those change whenever a new checklist is submitted. The values below change
 * when the project itself changes, which is rarely and always alongside a code
 * edit, so they live here instead of in a CSV nobody remembers to look at.
 */

/** Browser tab and masthead. */
export const SITE_TITLE = 'Harker Ornithology Report';

/** Sits under the title on the homepage. */
export const SITE_SUBTITLE = 'A Record of Field Observations, Checklists, and Media';

/** Byline under the subtitle. */
export const SITE_AUTHOR = 'Felipe Harker';

/** Used for the page description in metadata. */
export const SITE_DESCRIPTION = 'Personal birding project visualizing eBird observation data.';

/**
 * The site's own address. The metadata, the sitemap and robots.txt make
 * every address in them absolute on it, as the share card's protocol and
 * search engines need.
 */
export const SITE_URL = 'https://birds.felipeharker.org';

/**
 * The image a shared link to any page shows: plain type, the masthead's
 * kicker, title and subtitle on white, 1200 x 630, from public/assets/og.jpg.
 * Not a photograph: the report's are the Macaulay Library's, linked rather
 * than copied.
 */
export const SHARE_IMAGE = { url: '/assets/og.jpg', width: 1200, height: 630 };

/** The summary paragraph on the homepage, below the masthead. */
export const ABSTRACT =
  'This project catalogs and shares birding observations from around the world, ' +
  'with checklists and media hosted on eBird and the Macaulay Library. It began ' +
  'as an experiment merging a love of birds with web development, and remains ' +
  'under active, frequent development.';

/**
 * Off-site addresses used in more than one place — the repository URL alone
 * appears in the reference list and the colophon. The Dove Habitat site,
 * another project in the portfolio's Personal section, is linked from the
 * reference list and from SITE_NAV.
 */
export const SITE_LINKS = {
  repository: 'https://github.com/felipeharker/hark_birding',
  ebirdProfile: 'https://ebird.org/profile/ODE0ODA5NQ/world',
  macaulayLibrary:
    'https://media.ebird.org/catalog?unconfirmed=incl&mediaType=photo&userId=USER8148095',
  merlin: 'https://merlin.allaboutbirds.org/',
  doveHabitat: 'https://dove.felipeharker.org/',
} as const;

/**
 * The running head at the top of every page (Runhead) and the site links at
 * its foot (Colophon): Portfolio, then the pages of the portfolio's Personal
 * section, in the order of NAV in tools/site.mjs. Every page carries the
 * same links, a checklist as much as the front page. This report is the root
 * of its own site, so its own link is `/`; the others are absolute, written
 * as plain <a> elements, and open in the same tab. `current` marks this one.
 */
export const SITE_NAV = [
  { name: 'Portfolio', url: 'https://felipeharker.org/' },
  { name: 'Ornithology Report', url: '/', current: true },
  { name: 'Dove Habitat', url: 'https://dove.felipeharker.org/' },
  { name: 'Charmera', url: 'https://charmera.felipeharker.org/' },
] as const;

/** The name that leads the site links. */
export const SITE_OWNER = 'Felipe E. Harker';

/**
 * The front page of felipeharker.org — the portfolio — which the owner's name
 * in the running head links to. Outside this app, so it is written as a plain
 * <a>, never a <Link>.
 */
export const SITE_ROOT = 'https://felipeharker.org/';

/** The design standard every site in the family follows, served by hark_web. */
export const STANDARDS_URL = 'https://felipeharker.org/standards/';

/** The sites a link opens in the same tab from: the rest of the family, Dove Habitat and Charmera among them. */
const FAMILY_ORIGINS = new Set(
  [...SITE_NAV.map((site) => site.url), SITE_ROOT, STANDARDS_URL]
    .filter((url) => url.startsWith('http'))
    .map((url) => new URL(url).origin),
);

/**
 * Props every link needs. Collected here so no outbound link ships without
 * `rel="noopener noreferrer"`. A link to anyone else's site opens in a new
 * tab; a link within this report, or to another site in the family
 * (felipeharker.org and its standards included), does not.
 */
export function externalLinkProps(href: string) {
  return href.startsWith('http') && !FAMILY_ORIGINS.has(new URL(href).origin)
    ? { target: '_blank', rel: 'noopener noreferrer' as const }
    : {};
}
