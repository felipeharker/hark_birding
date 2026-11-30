import { EbirdMediaObservation } from '@/lib/parseEbird';
import { formatDate } from '@/lib/formatDate';

/**
 * Macaulay Library serves media by catalog number at a set of long-edge
 * sizes (160, 320, 480, 640, 900, 1200, …). The lightbox asks for 1200; a
 * thumbnail asks for the smallest size that stays sharp on a 2x screen.
 */
const ML_ASSET_BASE = 'https://cdn.download.ams.birds.cornell.edu/api/v1/asset';

export const THUMB_SIZE = 480;
export const THUMB_SIZE_SMALL = 320;

export function mediaAssetUrl(catalogNumber: string, size: number = 1200): string {
  return `${ML_ASSET_BASE}/${catalogNumber}/${size}`;
}

/** A photograph's page on the Macaulay Library. */
export function mediaPageUrl(catalogNumber: string): string {
  return `https://macaulaylibrary.org/asset/${catalogNumber}`;
}

interface MediaGridProps {
  items: EbirdMediaObservation[];
  onSelect: (index: number) => void;
  /** Under each species name, the date and place it was photographed. */
  detailed?: boolean;
}

/**
 * Responsive thumbnail grid, shared by the Media section and checklist pages.
 *
 * Each caption is the species name — and, where the grid mixes places and
 * days, the date and locality under it. Figures are not numbered: nothing
 * ever cited one by number.
 */
export function MediaGrid({ items, onSelect, detailed = false }: MediaGridProps) {
  return (
    <div className="media-grid">
      {items.map((m, idx) => (
        <figure key={m.MLCatalogNumber}>
          <button
            type="button"
            className="media-thumb"
            onClick={() => onSelect(idx)}
            aria-label={`View ${m.CommonName} full size`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- remote
                Macaulay Library assets; next/image is unavailable under
                output: 'export' without a custom loader. */}
            <img src={mediaAssetUrl(m.MLCatalogNumber, THUMB_SIZE)} alt={m.CommonName} loading="lazy" />
          </button>
          <figcaption className="media-figcaption">
            {m.CommonName}
            {detailed && (
              <span className="media-figcaption-detail">
                {formatDate(m.Date)} · {m.Locality}
              </span>
            )}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
