'use client';

/**
 * The Locations section: the map and the list of every eBird location, side
 * by side, sharing one selection.
 *
 *   map    sticky beside the list on a wide screen, so it stays in view while
 *          the list scrolls; above the list on a narrow one
 *   list   one row per location. A closed row already reads as a record —
 *          place, last visit, checklists, species, photos — so the list can be
 *          compared without opening anything. Filter by name or place; sort
 *          by latest visit, name, place (grouped by county and state) or most
 *          species.
 *   row    opened from the list, from its pin, from a species' "seen at"
 *          link or from a ?locationId= address: its figures, its photographs,
 *          the species recorded there and its checklists.
 *
 * Only one location is open at a time, and opening one never reorders the
 * list: a row that jumps as it is clicked takes the page out from under the
 * reader. When a row opens, the page scrolls only as far as it must to keep
 * that row's heading in view.
 *
 * Styling: section 4 of src/app/styles_primary.css; the map's own in
 * styles_map.css.
 */

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { EbirdMediaObservation } from '@/lib/parseEbird';
import { formatDate } from '@/lib/formatDate';
import { LocationSummary, formatDuration, plural } from '@/lib/report';
import MapView, { MapPlace } from './Map';
import { Disclosure } from './ui/Section';
import { SearchIcon } from './ui/Icons';
import { SortSwitch } from './ui/SortSwitch';
import { THUMB_SIZE_SMALL, mediaAssetUrl } from './ui/MediaGrid';

/** Where a selection came from, which decides how the page scrolls to it. */
export type SelectSource = 'list' | 'map' | 'link' | 'address';

/**
 * The current selection. Every act of selecting makes a new object, so
 * choosing the location that is already open — from a species' "seen at"
 * link, say — still brings its row back into view.
 */
export interface Selection {
  id: string | null;
  source: SelectSource;
}

type SortKey = 'latest' | 'name' | 'place' | 'species';

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'latest', label: 'Latest' },
  { value: 'name', label: 'A–Z' },
  { value: 'place', label: 'Place' },
  { value: 'species', label: 'Most species' },
];

/** How much of an open row shows before its "Show all" buttons. */
const PREVIEW_PHOTOS = 11;
const PREVIEW_SPECIES = 12;
const PREVIEW_CHECKLISTS = 6;

interface LocationIndexProps {
  locations: LocationSummary[];
  selection: Selection | null;
  onSelect: (id: string | null, source: SelectSource) => void;
  onOpenPhotos: (items: EbirdMediaObservation[], index: number) => void;
}

/** "54 species · 19 checklists": the counts a closed row and a map label share. */
function counts(loc: LocationSummary): string {
  return `${plural(loc.checklists.length, 'checklist')} · ${plural(loc.species.length, 'species', 'species')}`;
}

export default function LocationIndex({
  locations,
  selection,
  onSelect,
  onOpenPhotos,
}: LocationIndexProps) {
  const selectedId = selection?.id ?? null;
  // The pin or row under the pointer. It lives here rather than with the
  // selection: only the map and this list draw it.
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<SortKey>('latest');
  const rowRefs = useRef<Record<string, HTMLDetailsElement | null>>({});

  const places: MapPlace[] = useMemo(
    () =>
      locations.map((l) => ({
        id: l.id,
        name: l.name,
        latitude: l.latitude,
        longitude: l.longitude,
        caption: `${l.place} · ${counts(l)}`,
      })),
    [locations]
  );

  /** The rows to show, in order, each place group headed by its name. */
  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const shown = locations.filter(
      (l) => !q || l.name.toLowerCase().includes(q) || l.place.toLowerCase().includes(q)
    );
    const byName = (a: LocationSummary, b: LocationSummary) => a.name.localeCompare(b.name);

    if (sort === 'place') {
      const map = new Map<string, LocationSummary[]>();
      for (const l of shown) map.set(l.place, [...(map.get(l.place) ?? []), l]);
      return Array.from(map.entries())
        .sort(([, [a]], [, [b]]) => a.state.localeCompare(b.state) || a.county.localeCompare(b.county))
        .map(([place, rows]) => ({ heading: place, rows: rows.sort(byName) }));
    }

    const order: Record<Exclude<SortKey, 'place'>, (a: LocationSummary, b: LocationSummary) => number> = {
      latest: (a, b) =>
        b.last.date.localeCompare(a.last.date) || b.checklists.length - a.checklists.length || byName(a, b),
      name: byName,
      species: (a, b) => b.species.length - a.species.length || byName(a, b),
    };
    return [{ heading: null, rows: [...shown].sort(order[sort]) }];
  }, [locations, filter, sort]);

  const shownCount = groups.reduce((n, g) => n + g.rows.length, 0);

  // Bring a newly selected row into view. From a pin, a species link or an
  // address, the row's heading goes to the top of the window (the map, beside
  // it, stays in view). From the list itself, the page moves only if the
  // heading would otherwise leave the window — which happens when the row
  // that closed was above the one that opened. The frame's delay lets the row
  // open first.
  //
  // Arriving at a ?locationId= address, the page is already drawn (it is
  // pre-rendered) and the selection comes in as it hydrates — before the
  // browser has finished loading and set its own scroll position, which
  // would undo ours. So that scroll waits for the load event, and jumps
  // rather than glides: the reader asked for this place, not for a tour of
  // the page above it.
  useEffect(() => {
    if (!selection?.id) return;
    const { id, source } = selection;
    let frame = 0;
    const scroll = () => {
      frame = requestAnimationFrame(() => {
        const summary = rowRefs.current[id]?.querySelector('summary');
        if (!summary) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        summary.scrollIntoView({
          behavior: reduced || source === 'address' ? 'instant' : 'smooth',
          block: source === 'list' ? 'nearest' : 'start',
        });
      });
    };
    const waitForLoad = source === 'address' && document.readyState !== 'complete';
    if (waitForLoad) window.addEventListener('load', scroll, { once: true });
    else scroll();
    return () => {
      window.removeEventListener('load', scroll);
      cancelAnimationFrame(frame);
    };
  }, [selection]);

  // A row reports its own open state, and the browser fires that event for
  // openings this component asked for too. Act only when the row and the
  // selection disagree; otherwise the echo would undo the selection.
  const onRowToggle = (id: string, open: boolean) => {
    if (open && selectedId !== id) onSelect(id, 'list');
    if (!open && selectedId === id) onSelect(null, 'list');
  };

  return (
    <>
      <div className="index-tools">
        <div className="field">
          <label htmlFor="loc-filter" className="visually-hidden">
            Filter locations by name or place
          </label>
          <span className="field-icon">
            <SearchIcon size={15} />
          </span>
          <input
            id="loc-filter"
            className="input"
            type="search"
            placeholder="Filter by name or place…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <SortSwitch label="Sort" options={SORTS} value={sort} onChange={setSort} />
        <p className="index-count data" aria-live="polite">
          {shownCount === locations.length
            ? plural(locations.length, 'location')
            : `${shownCount} of ${plural(locations.length, 'location')}`}
        </p>
      </div>

      <div className="atlas">
        <div className="atlas-map">
          <MapView
            places={places}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={(id) => onSelect(id === selectedId ? null : id, 'map')}
            onHover={setHoveredId}
          />
        </div>

        <div className="atlas-list location-list">
          {groups.map((group) => (
            <Fragment key={group.heading ?? 'all'}>
              {group.heading && (
                <p className="index-group label">
                  {group.heading}
                  <span className="index-group-count">{group.rows.length}</span>
                </p>
              )}
              {group.rows.map((loc) => (
                <div
                  key={loc.id}
                  className="location-row"
                  onMouseEnter={() => setHoveredId(loc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  <Disclosure
                    title={loc.name}
                    meta={
                      <>
                        {sort !== 'place' && <span>{loc.place}</span>}
                        <span>{formatDate(loc.last.date)}</span>
                        <span>{counts(loc)}</span>
                        {loc.photos.length > 0 && <span>{plural(loc.photos.length, 'photo')}</span>}
                      </>
                    }
                    open={loc.id === selectedId}
                    onToggle={(open) => onRowToggle(loc.id, open)}
                    ref={(el) => {
                      rowRefs.current[loc.id] = el;
                    }}
                  >
                    {/* Only the open row's body is built. */}
                    {loc.id === selectedId && <LocationDetail loc={loc} onOpenPhotos={onOpenPhotos} />}
                  </Disclosure>
                </div>
              ))}
            </Fragment>
          ))}

          {shownCount === 0 && <p className="empty">No locations match &ldquo;{filter}&rdquo;.</p>}
        </div>
      </div>
    </>
  );
}

/** An open location: its figures, photographs, species and checklists. */
function LocationDetail({
  loc,
  onOpenPhotos,
}: {
  loc: LocationSummary;
  onOpenPhotos: (items: EbirdMediaObservation[], index: number) => void;
}) {
  const [allSpecies, setAllSpecies] = useState(false);
  const [allChecklists, setAllChecklists] = useState(false);

  const oneVisit = loc.checklists.length === 1;
  const photoPreview = loc.photos.length > PREVIEW_PHOTOS + 1 ? loc.photos.slice(0, PREVIEW_PHOTOS) : loc.photos;
  const species = allSpecies ? loc.species : loc.species.slice(0, PREVIEW_SPECIES);
  const checklists = allChecklists ? loc.checklists : loc.checklists.slice(0, PREVIEW_CHECKLISTS);

  return (
    <div className="location-detail">
      <dl className="stat-strip">
        <div>
          <dt>Checklists</dt>
          <dd>{loc.checklists.length}</dd>
        </div>
        <div>
          <dt>Species</dt>
          <dd>{loc.species.length}</dd>
        </div>
        <div>
          <dt>Time Birding</dt>
          <dd>{formatDuration(loc.minutes) || '—'}</dd>
        </div>
        <div>
          <dt>Photos</dt>
          <dd>{loc.photos.length}</dd>
        </div>
        {oneVisit ? (
          <div>
            <dt>Visited</dt>
            <dd>{formatDate(loc.last.date)}</dd>
          </div>
        ) : (
          <>
            <div>
              <dt>First Visit</dt>
              <dd>{formatDate(loc.first.date)}</dd>
            </div>
            <div>
              <dt>Last Visit</dt>
              <dd>{formatDate(loc.last.date)}</dd>
            </div>
          </>
        )}
      </dl>

      {/* Where the map sits above the list rather than beside it, the row
          that opened has scrolled it away; this brings it back, already on
          this location. Hidden where the map is in view anyway. */}
      <button
        type="button"
        className="text-btn detail-map-link"
        onClick={() => document.querySelector('.atlas-map')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      >
        Show on the map ↑
      </button>

      {loc.photos.length > 0 && (
        <div className="detail-group">
          <p className="label">Photos</p>
          <div className="thumb-strip">
            {photoPreview.map((m, i) => (
              <button
                key={m.MLCatalogNumber}
                type="button"
                className="media-thumb"
                onClick={() => onOpenPhotos(loc.photos, i)}
                aria-label={`View ${m.CommonName} full size`}
                title={m.CommonName}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- remote
                    Macaulay Library asset; see the note in MediaGrid. */}
                <img src={mediaAssetUrl(m.MLCatalogNumber, THUMB_SIZE_SMALL)} alt={m.CommonName} loading="lazy" />
              </button>
            ))}
            {photoPreview.length < loc.photos.length && (
              <button
                type="button"
                className="thumb-more"
                onClick={() => onOpenPhotos(loc.photos, PREVIEW_PHOTOS)}
                aria-label={`View the other ${loc.photos.length - PREVIEW_PHOTOS} photos`}
              >
                +{loc.photos.length - PREVIEW_PHOTOS}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="detail-group">
        <p className="label">Species Observed</p>
        <table className="table table--nested">
          <thead>
            <tr>
              <th>Species</th>
              {!oneVisit && <th className="num-cell">Checklists</th>}
              <th className="num-cell">Total</th>
            </tr>
          </thead>
          <tbody>
            {species.map((sp) => (
              <tr key={sp.common}>
                <td>
                  {sp.common} <span className="sci">{sp.sci}</span>
                </td>
                {!oneVisit && (
                  <td className="num-cell">
                    {sp.checklists} of {loc.checklists.length}
                  </td>
                )}
                {/* eBird records an unspecified quantity as "X". */}
                <td className="num-cell">{sp.total ?? 'X'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loc.species.length > PREVIEW_SPECIES && (
          <button type="button" className="text-btn" onClick={() => setAllSpecies(!allSpecies)}>
            {allSpecies ? 'Show fewer species' : `Show all ${loc.species.length} species`}
          </button>
        )}
      </div>

      <div className="detail-group">
        <p className="label">Checklists</p>
        <table className="table table--nested">
          <thead>
            <tr>
              <th>Date</th>
              <th className="num-cell">Duration</th>
              <th className="num-cell">Species</th>
              <th className="num-cell">Photos</th>
            </tr>
          </thead>
          <tbody>
            {checklists.map((cl) => (
              <tr key={cl.id}>
                <td>
                  <Link className="row-link" href={`/checklist/${cl.id}`}>
                    {formatDate(cl.date)} <span className="data">{cl.time.replace(/^0/, '')}</span> →
                  </Link>
                </td>
                <td className="num-cell">{formatDuration(cl.durationMin) || '—'}</td>
                <td className="num-cell">{cl.species}</td>
                <td className="num-cell">{cl.photos || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loc.checklists.length > PREVIEW_CHECKLISTS && (
          <button type="button" className="text-btn" onClick={() => setAllChecklists(!allChecklists)}>
            {allChecklists ? 'Show fewer checklists' : `Show all ${loc.checklists.length} checklists`}
          </button>
        )}
      </div>
    </div>
  );
}
