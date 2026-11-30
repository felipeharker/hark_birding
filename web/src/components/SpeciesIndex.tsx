'use client';

/**
 * The Species section: every species recorded, one table row each — where it
 * was seen, on how many checklists, and when last — with its photograph
 * where there is one.
 *
 * Read in taxonomic order (a field guide's), by name, by how often it was
 * recorded, or by the latest sighting. A place in the "Seen at" column is a
 * button: it opens that location beside the map, one click from the species.
 * A thumbnail opens every photograph of that species.
 *
 * The list is long, so it shows its first rows until the reader asks for the
 * rest; a filter shows every match at once.
 *
 * Styling: section 5 of src/app/styles_primary.css.
 */

import { useMemo, useState } from 'react';
import { EbirdMediaObservation } from '@/lib/parseEbird';
import { formatDate } from '@/lib/formatDate';
import { SpeciesSummary, newestFirst, plural } from '@/lib/report';
import { SearchIcon } from './ui/Icons';
import { SortSwitch } from './ui/SortSwitch';
import { THUMB_SIZE_SMALL, mediaAssetUrl } from './ui/MediaGrid';

type SortKey = 'taxonomic' | 'name' | 'checklists' | 'latest';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'taxonomic', label: 'Taxonomic' },
  { value: 'name', label: 'A–Z' },
  { value: 'checklists', label: 'Most recorded' },
  { value: 'latest', label: 'Latest' },
];

const ORDER: Record<SortKey, (a: SpeciesSummary, b: SpeciesSummary) => number> = {
  taxonomic: (a, b) => a.taxonomicOrder - b.taxonomicOrder,
  name: (a, b) => a.common.localeCompare(b.common),
  checklists: (a, b) => b.checklists - a.checklists || a.common.localeCompare(b.common),
  latest: (a, b) => newestFirst(a.last, b.last) || a.common.localeCompare(b.common),
};

/** Rows shown before "Show all". */
const PREVIEW_ROWS = 25;

/** Places named in a row before the rest fold into "and N more". */
const PREVIEW_PLACES = 2;

interface SpeciesIndexProps {
  species: SpeciesSummary[];
  onSelectLocation: (id: string) => void;
  onOpenPhotos: (items: EbirdMediaObservation[], index: number) => void;
}

export default function SpeciesIndex({ species, onSelectLocation, onOpenPhotos }: SpeciesIndexProps) {
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<SortKey>('taxonomic');
  const [showAll, setShowAll] = useState(false);
  const [openPlaces, setOpenPlaces] = useState<Set<string>>(new Set());

  const matches = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return species
      .filter((s) => !q || s.common.toLowerCase().includes(q) || s.sci.toLowerCase().includes(q))
      .sort(ORDER[sort]);
  }, [species, filter, sort]);

  const filtering = filter.trim() !== '';
  const rows = showAll || filtering ? matches : matches.slice(0, PREVIEW_ROWS);

  const togglePlaces = (name: string) =>
    setOpenPlaces((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  return (
    <>
      <div className="index-tools">
        <div className="field">
          <label htmlFor="species-filter" className="visually-hidden">
            Filter species by name
          </label>
          <span className="field-icon">
            <SearchIcon size={15} />
          </span>
          <input
            id="species-filter"
            className="input"
            type="search"
            placeholder="Filter by common or scientific name…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <SortSwitch label="Sort" options={SORTS} value={sort} onChange={setSort} />
        <p className="index-count data" aria-live="polite">
          {filtering ? `${matches.length} of ${plural(species.length, 'species', 'species')}` : plural(species.length, 'species', 'species')}
        </p>
      </div>

      <div className="table-scroll species-scroll">
        <table className="table species-table">
          <thead>
            <tr>
              <th>Species</th>
              <th>Seen At</th>
              <th className="num-cell">Checklists</th>
              <th className="num-cell">Last Seen</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const expanded = openPlaces.has(s.common);
              const places = expanded ? s.locations : s.locations.slice(0, PREVIEW_PLACES);
              const more = s.locations.length - places.length;
              return (
                <tr key={s.common}>
                  <td>
                    <div className="species-name">
                      {s.photos.length > 0 ? (
                        <button
                          type="button"
                          className="media-thumb species-thumb"
                          onClick={() => onOpenPhotos(s.photos, 0)}
                          aria-label={`View ${plural(s.photos.length, 'photo')} of ${s.common}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- remote
                              Macaulay Library asset; see the note in MediaGrid. */}
                          <img src={mediaAssetUrl(s.photos[0].MLCatalogNumber, THUMB_SIZE_SMALL)} alt="" loading="lazy" />
                        </button>
                      ) : (
                        <span className="species-thumb species-thumb--empty" aria-hidden="true" />
                      )}
                      <span>
                        <span className="species-common">{s.common}</span>
                        <span className="sci">{s.sci}</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className="place-links">
                      {places.map((p) => (
                        <button key={p.id} type="button" className="place-link" onClick={() => onSelectLocation(p.id)}>
                          {p.name}
                        </button>
                      ))}
                      {more > 0 && (
                        <button type="button" className="place-more" onClick={() => togglePlaces(s.common)}>
                          and {more} more
                        </button>
                      )}
                      {expanded && s.locations.length > PREVIEW_PLACES && (
                        <button type="button" className="place-more" onClick={() => togglePlaces(s.common)}>
                          fewer
                        </button>
                      )}
                    </span>
                  </td>
                  <td className="num-cell">{s.checklists}</td>
                  <td className="num-cell">{formatDate(s.last.date)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {matches.length === 0 && <p className="empty">No species match &ldquo;{filter}&rdquo;.</p>}

      {!filtering && matches.length > PREVIEW_ROWS && (
        <p className="show-more">
          <button type="button" className="btn" onClick={() => setShowAll(!showAll)}>
            {showAll ? `Show the first ${PREVIEW_ROWS}` : `Show all ${matches.length} species`}
          </button>
        </p>
      )}
    </>
  );
}
