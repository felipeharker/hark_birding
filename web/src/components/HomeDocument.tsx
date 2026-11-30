'use client';

/**
 * The homepage: one document, five sections.
 *
 *   Locations    — the map and every recorded location side by side, one
 *                  selection between them (LocationIndex)
 *   Species      — every species recorded: where, how often, when last
 *                  (SpeciesIndex)
 *   Media        — every Macaulay Library photo, newest first
 *   Field Notes  — Markdown trip reports from web/field-notes/
 *   Reference    — links to the project's other homes, gathered at the foot
 *
 * Nothing here is numbered. Sections, subsections, figures and references all
 * used to carry a numeral; none of them was ever referred to by number, so the
 * numbering was upkeep with no reader on the other end of it.
 *
 * A location can be selected from four places — its row, its pin, a species'
 * "seen at" link and a ?locationId= address — so the selection lives here and
 * is handed down; the address follows it.
 *
 * Observations, media and field notes arrive as props from src/app/page.tsx,
 * which reads them from the CSV and Markdown files at build time; every
 * figure is derived from them in src/lib/report.ts. The title, abstract and
 * off-site links come from src/lib/siteConfig.ts. This component holds
 * interaction state only — the selection, the photo viewer, and whether the
 * whole gallery shows.
 *
 * Styling lives entirely in src/app/hark.css (the shared standard),
 * styles_primary.css and styles_map.css; there are no inline style objects
 * here.
 */

import React, { useState, useMemo, useSyncExternalStore } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { EbirdObservation, EbirdMediaObservation } from '@/lib/parseEbird';
import { FieldNote } from '@/lib/parseFieldNotes';
import { formatDate } from '@/lib/formatDate';
import { mediaNewestFirst, plural, summarizeLocations, summarizeSpecies } from '@/lib/report';
import {
  ABSTRACT,
  SITE_AUTHOR,
  SITE_LINKS,
  SITE_SUBTITLE,
  SITE_TITLE,
  STANDARDS_URL,
  externalLinkProps,
} from '@/lib/siteConfig';
import ImageLightbox from './ImageLightbox';
import LocationIndex, { Selection, SelectSource } from './LocationIndex';
import SpeciesIndex from './SpeciesIndex';
import { MediaGrid } from './ui/MediaGrid';
import { Masthead } from './ui/Masthead';
import { Section } from './ui/Section';
import { Colophon } from './ui/Colophon';

interface HomeDocumentProps {
  data: EbirdObservation[];
  mediaData: EbirdMediaObservation[];
  fieldNotes: FieldNote[];
}

/**
 * The document's sections, in order. The table of contents and the headings
 * both read from this list, so reordering it reorders the index too.
 */
const SECTIONS = [
  { id: 'sec-locations', label: 'Locations' },
  { id: 'sec-species', label: 'Species' },
  { id: 'sec-media', label: 'Media' },
  { id: 'sec-notes', label: 'Field Notes' },
  { id: 'sec-refs', label: 'Reference' },
];

/** Photos the Media section shows before "Show all". */
const MEDIA_PREVIEW = 24;

/** Further reading, listed plainly at the foot of the page. */
const REFERENCES = [
  {
    label: 'Github Repository',
    href: SITE_LINKS.repository,
    desc: 'See underlying project codebase, contribute your own ideas, and host this site locally.',
  },
  {
    label: 'Design Standards',
    href: STANDARDS_URL,
    desc: 'Fonts, spacing, type scale and formatting conventions this site shares with every felipeharker.org site.',
  },
  {
    label: 'eBird Account',
    href: SITE_LINKS.ebirdProfile,
    desc: 'All checklists, locations, observations, and more can also be seen on eBird.',
  },
  {
    label: 'Macaulay Library',
    href: SITE_LINKS.macaulayLibrary,
    desc: 'Media such as images, audio, and video recordings are cataloged on Macaulay Library.',
  },
  {
    label: 'Merlin Bird ID',
    href: SITE_LINKS.merlin,
    desc: 'State-of-the-art visual and audio bird identification mobile app. Invaluable resource for any birder.',
  },
  {
    label: 'Dove Habitat',
    href: SITE_LINKS.doveHabitat,
    desc: 'Design documentation for a modular system of 3D-printed perches, feeders and shelters for a wire corner cage.',
  },
];

/**
 * The ?locationId= a reader arrived with, read straight from the address.
 *
 * Not Next's useSearchParams: under a static export that hook makes the page
 * render nothing at build time but a Suspense fallback, so the served HTML
 * was "Loading…" until the script ran. useSyncExternalStore renders the page
 * in full with no selection (the server snapshot), then picks up the address
 * as it hydrates, with no mismatch. Selecting afterwards rewrites the address
 * with replaceState, which fires no event; by then the selection state below
 * has taken over, so nothing needs to.
 */
function subscribeToAddress(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}

function useAddressLocationId(): string | null {
  return useSyncExternalStore(
    subscribeToAddress,
    () => new URLSearchParams(window.location.search).get('locationId'),
    () => null
  );
}

export default function HomeDocument({ data, mediaData, fieldNotes }: HomeDocumentProps) {
  const addressLocationId = useAddressLocationId();
  const addressSelection = useMemo<Selection | null>(
    () => (addressLocationId ? { id: addressLocationId, source: 'address' } : null),
    [addressLocationId]
  );

  // A choice made on the page, once there is one, wins over the address.
  const [chosen, setSelection] = useState<Selection | null>(null);
  const selection = chosen ?? addressSelection;
  const [lightbox, setLightbox] = useState<{ items: EbirdMediaObservation[]; index: number } | null>(null);
  const [allMedia, setAllMedia] = useState(false);

  /**
   * Select a location, or clear the selection with null. The address follows
   * the selection, so a selected location can be linked to — replaced rather
   * than pushed, because Back should leave the report, not step back through
   * every pin that was clicked.
   */
  const selectLocation = (id: string | null, source: SelectSource) => {
    setSelection({ id, source });
    window.history.replaceState({}, '', id ? `?locationId=${id}` : window.location.pathname);
  };

  const openPhotos = (items: EbirdMediaObservation[], index: number) => setLightbox({ items, index });

  // -- Derived data --------------------------------------------------------
  // Every figure is computed from the parsed CSV rows (src/lib/report.ts);
  // nothing is stored.

  const locations = useMemo(() => summarizeLocations(data, mediaData), [data, mediaData]);
  const species = useMemo(() => summarizeSpecies(data, mediaData), [data, mediaData]);
  const checklistCount = useMemo(() => new Set(data.map((o) => o.SubmissionID).filter(Boolean)).size, [data]);

  /** Every photograph, newest first: the Media section's one gallery. */
  const media = useMemo(() => [...mediaData].sort(mediaNewestFirst), [mediaData]);
  const mediaShown = allMedia ? media : media.slice(0, MEDIA_PREVIEW);

  const latestChecklist = useMemo(() => {
    const dates = data.map((obs) => obs.Date).filter(Boolean).sort().reverse();
    return dates.length ? formatDate(dates[0]) : '—';
  }, [data]);

  const sep = (
    <span className="sep" aria-hidden="true">
      ·
    </span>
  );

  return (
    <article className="doc">
      <Masthead
        kicker="Ornithological Report · eBird Observation Data"
        title={SITE_TITLE}
        subtitle={SITE_SUBTITLE}
        byline={SITE_AUTHOR}
        dateline={
          <>
            <span>{plural(species.length, 'species', 'species')}</span>
            {sep}
            <span>{plural(checklistCount, 'checklist')}</span>
            {sep}
            <span>{plural(locations.length, 'location')}</span>
            {sep}
            <span>{plural(media.length, 'photo')}</span>
            {sep}
            <span>Data current as of {latestChecklist}</span>
          </>
        }
      />
      <hr className="rule" />

      {/* -- Abstract (text from src/lib/siteConfig.ts) -------------------- */}
      <div className="abstract">
        <p className="abstract-label">Abstract</p>
        <p>{ABSTRACT}</p>
      </div>
      <hr className="rule-soft" />

      {/* -- Contents ------------------------------------------------------- */}
      <nav className="contents" aria-label="Contents">
        <p className="toc-label">Contents</p>
        <ul className="toc">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}>{s.label}</a>
            </li>
          ))}
        </ul>
      </nav>

      {/* -- Locations: the map and the list, one selection ----------------- */}
      <Section id="sec-locations" title="Locations">
        <LocationIndex
          locations={locations}
          selection={selection}
          onSelect={selectLocation}
          onOpenPhotos={openPhotos}
        />
      </Section>

      {/* -- Species -------------------------------------------------------- */}
      <Section id="sec-species" title="Species">
        <SpeciesIndex
          species={species}
          onSelectLocation={(id) => selectLocation(id, 'link')}
          onOpenPhotos={openPhotos}
        />
      </Section>

      {/* -- Media -----------------------------------------------------------
          One gallery, newest first, each photo captioned with its species,
          date and place; a location's own photos are also in its row above.
          The first rows show until the reader asks for the rest, and the
          viewer pages through all of them either way. */}
      <Section id="sec-media" title="Media">
        {media.length > 0 ? (
          <>
            <MediaGrid items={mediaShown} detailed onSelect={(idx) => openPhotos(media, idx)} />
            {media.length > MEDIA_PREVIEW && (
              <p className="show-more">
                <button type="button" className="btn" onClick={() => setAllMedia(!allMedia)}>
                  {allMedia ? `Show the latest ${MEDIA_PREVIEW}` : `Show all ${media.length} photos`}
                </button>
              </p>
            )}
          </>
        ) : (
          <p className="empty">No media available.</p>
        )}
      </Section>

      {/* -- Field Notes ----------------------------------------------------- */}
      <Section id="sec-notes" title="Field Notes">
        {fieldNotes.map((note) => (
          <div className="note" key={note.id}>
            <h3 className="note-title">{note.title}</h3>

            <dl className="facts facts--data note-meta">
              <dt>Date</dt>
              <dd>{note.date}</dd>
              {note.location && (
                <>
                  <dt>Location</dt>
                  <dd>{note.location}</dd>
                </>
              )}
              {note.conditions && (
                <>
                  <dt>Conditions</dt>
                  <dd>{note.conditions}</dd>
                </>
              )}
              {note.links && note.links.length > 0 && (
                <>
                  <dt>Links</dt>
                  <dd>
                    {note.links.map((link) => (
                      <a key={link} href={link} {...externalLinkProps(link)}>
                        {link}
                      </a>
                    ))}
                  </dd>
                </>
              )}
            </dl>

            {note.content && (
              <div className="note-body">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{note.content}</ReactMarkdown>
              </div>
            )}
          </div>
        ))}

        {fieldNotes.length === 0 && <p className="empty">No field notes available.</p>}
      </Section>

      {/* -- Reference --------------------------------------------------------
          Plain links with a line of description each. Nothing in the prose
          above points at them with a marker; they are further reading, not
          citations a sentence depends on. */}
      <Section id="sec-refs" title="Reference">
        <ul className="reference-list">
          {REFERENCES.map((ref) => (
            <li key={ref.href}>
              <a href={ref.href} {...externalLinkProps(ref.href)}>
                {ref.label}
              </a>
              <span className="desc">{ref.desc}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Colophon>
        Data current as of {latestChecklist}. Compiled from eBird checklist exports —{' '}
        <a href={SITE_LINKS.repository} {...externalLinkProps(SITE_LINKS.repository)}>
          source on GitHub
        </a>
        .
      </Colophon>

      {lightbox && (
        <ImageLightbox
          mediaList={lightbox.items}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </article>
  );
}
