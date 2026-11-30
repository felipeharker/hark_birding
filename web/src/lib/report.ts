/**
 * The report's figures, derived from the parsed eBird rows.
 *
 * Every number the homepage shows — a location's visits and species, a
 * species' places and dates, the totals in the masthead — is computed here
 * from the two exports and nothing else; nothing is stored or edited by hand.
 * The functions are pure and import no Node modules, so client components may
 * call them (parseEbird.ts reads the filesystem, and may not be).
 *
 * Names, places and protocols pass through exactly as eBird wrote them.
 */

import type { EbirdObservation, EbirdMediaObservation } from './parseEbird';

/** A moment as eBird records it: a date, and a time in either export's format. */
export interface Moment {
  date: string;
  time: string;
}

/**
 * Minutes since midnight. The observation export writes "01:31 PM", the media
 * export "1331"; anything else sorts first rather than failing.
 */
export function timeKey(time: string): number {
  const twelve = time.match(/^(\d{1,2}):(\d{2})\s*([AP]M)$/i);
  if (twelve) {
    const h = parseInt(twelve[1], 10) % 12 + (twelve[3].toUpperCase() === 'PM' ? 12 : 0);
    return h * 60 + parseInt(twelve[2], 10);
  }
  const plain = time.match(/^(\d{1,2}):?(\d{2})$/);
  if (plain) return parseInt(plain[1], 10) * 60 + parseInt(plain[2], 10);
  return 0;
}

/** Newest first, by date and then by time of day. */
export function newestFirst(a: Moment, b: Moment): number {
  return b.date.localeCompare(a.date) || timeKey(b.time) - timeKey(a.time);
}

/** Photographs newest first; the media export capitalises its fields. */
export function mediaNewestFirst(a: EbirdMediaObservation, b: EbirdMediaObservation): number {
  return newestFirst({ date: a.Date, time: a.Time }, { date: b.Date, time: b.Time });
}

/** The media export's "1331" as "1:31 PM", to match the observation export. */
export function formatTime(time: string): string {
  if (/[AP]M$/i.test(time)) return time.replace(/^0/, '');
  if (!/^\d{3,4}$/.test(time)) return time;
  const minutes = timeKey(time);
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}

/** A count as eBird records it: a number, or "X" for present but not counted. */
function countOf(raw: string): number | null {
  if (!raw || raw === 'X') return null;
  const n = parseInt(raw, 10);
  return isNaN(n) ? null : n;
}

/** "45 min", "1 h 20 min". */
export function formatDuration(minutes: string | number): string {
  const n = typeof minutes === 'number' ? minutes : parseInt(minutes, 10);
  if (!n || isNaN(n)) return '';
  if (n < 60) return `${n} min`;
  return n % 60 ? `${Math.floor(n / 60)} h ${n % 60} min` : `${n / 60} h`;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
}

// -- Checklists ---------------------------------------------------------------

export interface ChecklistSummary extends Moment {
  id: string;
  locationId: string;
  durationMin: string;
  species: number;
  photos: number;
}

// -- Locations ----------------------------------------------------------------

export interface SpeciesAtLocation {
  common: string;
  sci: string;
  /** Checklists at this location that recorded it. */
  checklists: number;
  /** Individuals counted, summed over those checklists; null when only ever "X". */
  total: number | null;
}

export interface LocationSummary {
  id: string;
  name: string;
  county: string;
  state: string;
  /** "Harris, US-TX": county and state as eBird writes them. */
  place: string;
  latitude: number;
  longitude: number;
  checklists: ChecklistSummary[];
  species: SpeciesAtLocation[];
  photos: EbirdMediaObservation[];
  /** Minutes birded here, summed over the checklists that record a duration. */
  minutes: number;
  first: Moment;
  last: Moment;
}

/**
 * One entry per eBird location, each with its checklists (newest first), the
 * species recorded there (most often recorded first) and its photographs.
 * Media carry a checklist ID but no location ID; the checklist is what ties a
 * photograph to its place.
 */
export function summarizeLocations(
  data: EbirdObservation[],
  media: EbirdMediaObservation[]
): LocationSummary[] {
  const mediaByChecklist = new Map<string, EbirdMediaObservation[]>();
  for (const m of media) {
    const list = mediaByChecklist.get(m.eBirdChecklistID) ?? [];
    list.push(m);
    mediaByChecklist.set(m.eBirdChecklistID, list);
  }

  type Building = {
    loc: Omit<LocationSummary, 'checklists' | 'species' | 'photos' | 'first' | 'last'>;
    checklists: Map<string, ChecklistSummary>;
    species: Map<string, SpeciesAtLocation & { seenOn: Set<string> }>;
  };
  const byId = new Map<string, Building>();

  for (const obs of data) {
    if (!obs.LocationID) continue;
    let b = byId.get(obs.LocationID);
    if (!b) {
      b = {
        loc: {
          id: obs.LocationID,
          name: obs.Location,
          county: obs.County,
          state: obs.StateProvince,
          place: [obs.County, obs.StateProvince].filter(Boolean).join(', '),
          latitude: obs.Latitude,
          longitude: obs.Longitude,
          minutes: 0,
        },
        checklists: new Map(),
        species: new Map(),
      };
      byId.set(obs.LocationID, b);
    }

    let cl = b.checklists.get(obs.SubmissionID);
    if (!cl) {
      cl = {
        id: obs.SubmissionID,
        locationId: obs.LocationID,
        date: obs.Date,
        time: obs.Time,
        durationMin: obs.DurationMin,
        species: 0,
        photos: mediaByChecklist.get(obs.SubmissionID)?.length ?? 0,
      };
      b.checklists.set(obs.SubmissionID, cl);
      b.loc.minutes += parseInt(obs.DurationMin, 10) || 0;
    }
    cl.species += 1;

    let sp = b.species.get(obs.CommonName);
    if (!sp) {
      sp = { common: obs.CommonName, sci: obs.ScientificName, checklists: 0, total: null, seenOn: new Set() };
      b.species.set(obs.CommonName, sp);
    }
    if (!sp.seenOn.has(obs.SubmissionID)) {
      sp.seenOn.add(obs.SubmissionID);
      sp.checklists += 1;
    }
    const n = countOf(obs.Count);
    if (n !== null) sp.total = (sp.total ?? 0) + n;
  }

  return Array.from(byId.values()).map(({ loc, checklists, species }) => {
    const visits = Array.from(checklists.values()).sort(newestFirst);
    const photos = visits.flatMap((cl) => mediaByChecklist.get(cl.id) ?? []);
    return {
      ...loc,
      checklists: visits,
      species: Array.from(species.values())
        .map((sp) => ({ common: sp.common, sci: sp.sci, checklists: sp.checklists, total: sp.total }))
        .sort(
          (a, b) =>
            b.checklists - a.checklists ||
            (b.total ?? -1) - (a.total ?? -1) ||
            a.common.localeCompare(b.common)
        ),
      photos,
      first: visits[visits.length - 1],
      last: visits[0],
    };
  });
}

// -- Species ------------------------------------------------------------------

export interface SpeciesSummary {
  common: string;
  sci: string;
  taxonomicOrder: number;
  /** Checklists that recorded it. */
  checklists: number;
  /** The places it was recorded, most recent first. */
  locations: { id: string; name: string }[];
  first: Moment;
  last: Moment;
  photos: EbirdMediaObservation[];
}

/** One entry per species recorded, with where and when, and its photographs. */
export function summarizeSpecies(
  data: EbirdObservation[],
  media: EbirdMediaObservation[]
): SpeciesSummary[] {
  const photosBySpecies = new Map<string, EbirdMediaObservation[]>();
  for (const m of [...media].sort(mediaNewestFirst)) {
    const list = photosBySpecies.get(m.CommonName) ?? [];
    list.push(m);
    photosBySpecies.set(m.CommonName, list);
  }

  const byName = new Map<string, { s: SpeciesSummary; seen: Set<string>; places: Map<string, Moment & { name: string }> }>();
  for (const obs of data) {
    if (!obs.CommonName) continue;
    let e = byName.get(obs.CommonName);
    const at: Moment = { date: obs.Date, time: obs.Time };
    if (!e) {
      e = {
        s: {
          common: obs.CommonName,
          sci: obs.ScientificName,
          taxonomicOrder: parseFloat(obs.TaxonomicOrder) || Number.MAX_SAFE_INTEGER,
          checklists: 0,
          locations: [],
          first: at,
          last: at,
          photos: photosBySpecies.get(obs.CommonName) ?? [],
        },
        seen: new Set(),
        places: new Map(),
      };
      byName.set(obs.CommonName, e);
    }
    if (!e.seen.has(obs.SubmissionID)) {
      e.seen.add(obs.SubmissionID);
      e.s.checklists += 1;
    }
    if (newestFirst(at, e.s.last) < 0) e.s.last = at;
    if (newestFirst(at, e.s.first) > 0) e.s.first = at;
    const place = e.places.get(obs.LocationID);
    if (!place || newestFirst(at, place) < 0) {
      e.places.set(obs.LocationID, { ...at, name: obs.Location });
    }
  }

  return Array.from(byName.values()).map(({ s, places }) => ({
    ...s,
    locations: Array.from(places.entries())
      .sort((a, b) => newestFirst(a[1], b[1]))
      .map(([id, p]) => ({ id, name: p.name })),
  }));
}
