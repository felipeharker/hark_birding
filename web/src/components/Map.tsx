'use client';

/**
 * The observation map.
 *
 * DATA: one pin per eBird location, from the Latitude/Longitude columns of the
 * export in observation-data/, handed in by the location index. Nothing here
 * is hardcoded to a place: the first view is framed on the pins themselves.
 *
 * BEHAVIOUR: the map and the location list beside it share one selection.
 * Choosing a pin opens that location's row; opening a row flies the map to
 * its pin. The chosen pin carries a label with its name, and so does any pin
 * the pointer is over — or whose row in the list the pointer is over — so a
 * place can be found on the map without clicking anything. "All locations"
 * clears the selection and frames every pin again.
 *
 * The wheel scrolls the page, not the map (MapLibre's cooperative gestures):
 * the map sits beside a long list, and a page that stops scrolling whenever
 * the pointer crosses the map reads as broken. Ctrl + wheel, the zoom
 * buttons, a double click or a pinch zoom it.
 *
 * STYLING: every visual property lives in src/app/styles_map.css. The only
 * appearance decision in this file is BASEMAP_STYLE_URL below, because a
 * MapLibre basemap is described by a JSON style document rather than by CSS —
 * see the header comment in styles_map.css for where that line is drawn.
 */

import { useMemo, useRef, useEffect, useCallback } from 'react';
import Map, { Marker, Popup, NavigationControl, MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapPinIcon } from './ui/Icons';

/**
 * The basemap. This is a MapLibre Style JSON document, not CSS — point it at a
 * different style URL to change the map's own colours, labels, and detail.
 * Carto "Positron" is a pale grey basemap chosen so the pins carry the colour.
 */
const BASEMAP_STYLE_URL = 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json';

/** Camera zoom when a single location is selected. */
const DETAIL_ZOOM = 12;

/** Room left around the pins when the map frames all of them. */
const FIT_PADDING = 48;

/** The closest the map frames "all locations", for a report with one place. */
const FIT_MAX_ZOOM = 10;

const FLY_DURATION_MS = 1200;

/** How far above a pin's point its label sits: the pin's height, and a gap. */
const LABEL_OFFSET = 26;
const LABEL_OFFSET_SELECTED = 32;

/** What the map needs to know about a location. */
export interface MapPlace {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  /** The label's second line: place, visits, species. */
  caption: string;
}

interface MapViewProps {
  places: MapPlace[];
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
}

type Bounds = [[number, number], [number, number]];

function boundsOf(places: MapPlace[]): Bounds | null {
  if (places.length === 0) return null;
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of places) {
    w = Math.min(w, p.longitude);
    e = Math.max(e, p.longitude);
    s = Math.min(s, p.latitude);
    n = Math.max(n, p.latitude);
  }
  return [[w, s], [e, n]];
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function MapView({ places, selectedId, hoveredId, onSelect, onHover }: MapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const bounds = useMemo(() => boundsOf(places), [places]);

  const selected = useMemo(() => places.find((p) => p.id === selectedId) ?? null, [places, selectedId]);
  const hovered = useMemo(
    () => (hoveredId && hoveredId !== selectedId ? places.find((p) => p.id === hoveredId) ?? null : null),
    [places, hoveredId, selectedId]
  );

  // Fly to the selected location, or frame every pin when nothing is chosen.
  const frame = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const duration = prefersReducedMotion() ? 0 : FLY_DURATION_MS;
    if (selected) {
      map.flyTo({
        center: [selected.longitude, selected.latitude],
        zoom: Math.max(DETAIL_ZOOM, map.getZoom()),
        duration,
      });
    } else if (bounds) {
      map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM, duration });
    }
  }, [selected, bounds]);

  useEffect(frame, [frame]);

  return (
    <div className="map-frame">
      <Map
        ref={mapRef}
        initialViewState={
          bounds
            ? { bounds, fitBoundsOptions: { padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM } }
            : { longitude: -95, latitude: 38, zoom: 1 }
        }
        mapStyle={BASEMAP_STYLE_URL}
        cooperativeGestures
        dragRotate={false}
        touchPitch={false}
        onLoad={frame}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {places.map((p) => {
          const isSelected = p.id === selectedId;
          const isHovered = p.id === hoveredId;
          return (
            <Marker
              key={p.id}
              longitude={p.longitude}
              latitude={p.latitude}
              anchor="bottom"
              className={isSelected ? 'map-marker map-marker--selected' : isHovered ? 'map-marker map-marker--hovered' : 'map-marker'}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                onSelect(p.id);
              }}
            >
              <button
                type="button"
                className="map-pin"
                data-selected={isSelected}
                data-hovered={isHovered}
                aria-label={p.name}
                aria-pressed={isSelected}
                onMouseEnter={() => onHover(p.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(p.id)}
                onBlur={() => onHover(null)}
              >
                <MapPinIcon />
              </button>
            </Marker>
          );
        })}

        {selected && (
          <Popup
            longitude={selected.longitude}
            latitude={selected.latitude}
            anchor="bottom"
            offset={LABEL_OFFSET_SELECTED}
            closeButton={false}
            closeOnClick={false}
            focusAfterOpen={false}
            maxWidth="260px"
            className="map-label map-label--selected"
          >
            <span className="map-label-name">{selected.name}</span>
            <span className="map-label-meta">{selected.caption}</span>
          </Popup>
        )}

        {hovered && (
          <Popup
            longitude={hovered.longitude}
            latitude={hovered.latitude}
            anchor="bottom"
            offset={LABEL_OFFSET}
            closeButton={false}
            closeOnClick={false}
            focusAfterOpen={false}
            maxWidth="260px"
            className="map-label"
          >
            <span className="map-label-name">{hovered.name}</span>
            <span className="map-label-meta">{hovered.caption}</span>
          </Popup>
        )}
      </Map>

      {selected && (
        <button type="button" className="btn map-reset" onClick={() => onSelect(null)}>
          All locations
        </button>
      )}
    </div>
  );
}
