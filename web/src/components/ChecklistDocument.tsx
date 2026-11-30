'use client';

import { useState } from 'react';
import { EbirdObservation, EbirdMediaObservation } from '@/lib/parseEbird';
import { plural } from '@/lib/report';
import ImageLightbox from './ImageLightbox';
import { MediaGrid } from './ui/MediaGrid';
import { Section } from './ui/Section';

interface ChecklistDocumentProps {
  species: EbirdObservation[];
  media: EbirdMediaObservation[];
}

/**
 * One checklist's species table and, when it has any, its photographs, one
 * section after the other. They used to share a section behind a View Media /
 * View List toggle, which hid half of a short page behind a click; a species
 * with a photograph now says so in its row, and the photo opens from there.
 */
export default function ChecklistDocument({ species, media }: ChecklistDocumentProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // The first photograph of each species, by its index in `media`.
  const photoIndex = new Map<string, number>();
  media.forEach((m, i) => {
    if (!photoIndex.has(m.CommonName)) photoIndex.set(m.CommonName, i);
  });

  return (
    <>
      <Section title="Species Observed">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Species</th>
                <th className="num-cell">Count</th>
              </tr>
            </thead>
            <tbody>
              {species.map((obs, idx) => {
                const photo = photoIndex.get(obs.CommonName);
                return (
                  <tr key={idx}>
                    <td>
                      <div>
                        {obs.CommonName}
                        {obs.BreedingCode && <span className="tag tag--neutral">{obs.BreedingCode}</span>}
                        {photo !== undefined && (
                          <button type="button" className="text-btn photo-link" onClick={() => setLightboxIndex(photo)}>
                            Photo
                          </button>
                        )}
                      </div>
                      <div className="sci">{obs.ScientificName}</div>
                      {obs.ObservationDetails && <div className="caption">{obs.ObservationDetails}</div>}
                    </td>
                    {/* eBird records an unspecified quantity as "X". */}
                    <td className="num-cell">{obs.Count && obs.Count !== '' ? obs.Count : 'X'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      {media.length > 0 && (
        <Section title="Media">
          <p className="caption section-lead">{plural(media.length, 'photo')} from this checklist.</p>
          <MediaGrid items={media} onSelect={setLightboxIndex} />
        </Section>
      )}

      {lightboxIndex !== null && (
        <ImageLightbox mediaList={media} initialIndex={lightboxIndex} onClose={() => setLightboxIndex(null)} />
      )}
    </>
  );
}
