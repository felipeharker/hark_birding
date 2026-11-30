import type { Metadata } from 'next';
import Link from 'next/link';
import { getObservations, getMedia } from '@/lib/parseEbird';
import { formatDate } from '@/lib/formatDate';
import { plural } from '@/lib/report';
import { SITE_TITLE, externalLinkProps } from '@/lib/siteConfig';
import { shareMetadata } from '@/lib/shareMetadata';
import ChecklistDocument from '@/components/ChecklistDocument';
import { Masthead } from '@/components/ui/Masthead';
import { Colophon } from '@/components/ui/Colophon';

/** A checklist's own page on eBird, by its submission ID. */
const EBIRD_CHECKLIST_URL = 'https://ebird.org/checklist/';

/** One static page per submitted checklist in the observation CSV. */
export async function generateStaticParams() {
  const submissionIds = new Set(
    getObservations().map((obs) => obs.SubmissionID).filter(Boolean)
  );
  return Array.from(submissionIds).map((id) => ({ id: id as string }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id: submissionId } = await params;
  const checklistData = getObservations().filter((obs) => obs.SubmissionID === submissionId);

  if (checklistData.length === 0) {
    return { title: 'Checklist Not Found' };
  }

  const meta = checklistData[0];
  const title = `${formatDate(meta.Date)} · ${meta.Location} | ${SITE_TITLE}`;
  const description = `${checklistData.length} species recorded at ${meta.Location} on ${formatDate(meta.Date)}.`;
  return { title, description, ...shareMetadata(title, description, `/checklist/${submissionId}`) };
}

export default async function ChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: submissionId } = await params;

  const checklistData = getObservations().filter((obs) => obs.SubmissionID === submissionId);
  const checklistMedia = getMedia().filter((m) => m.eBirdChecklistID === submissionId);

  if (checklistData.length === 0) {
    return (
      <article className="doc">
        <Masthead record kicker="Not Found" title="Checklist Not Found" />
        <p className="body-text">
          The checklist ID {submissionId} could not be found in the dataset.
        </p>
        <p className="body-text">
          <Link href="/">← Return to the report</Link>
        </p>
      </article>
    );
  }

  const meta = checklistData[0];
  const place = [meta.County, meta.StateProvince].filter(Boolean).join(', ');
  const visits = new Set(
    getObservations()
      .filter((obs) => obs.LocationID === meta.LocationID)
      .map((obs) => obs.SubmissionID)
  ).size;
  const incomplete = meta.AllObsReported === '0';
  // Casual observations record neither duration nor distance; showing the bare
  // units in that case reads as a rendering bug, so the row is omitted.
  const effort = [
    meta.DurationMin && `${meta.DurationMin} min`,
    meta.DistanceTraveledKm && `${meta.DistanceTraveledKm} km`,
  ].filter(Boolean).join(' · ');

  return (
    <article className="doc">
      <Masthead
        record
        kicker="Checklist Report"
        title={meta.Location}
        dateline={`${place} · ${formatDate(meta.Date)} · ${meta.Time}`}
      >
        <dl className="facts facts--data record">
          <dt>Recorded</dt>
          <dd>
            {plural(checklistData.length, 'species', 'species')}
            {checklistMedia.length > 0 && ` · ${plural(checklistMedia.length, 'photo')}`}
          </dd>
          <dt>Protocol</dt>
          <dd>{meta.Protocol}</dd>
          {effort && (
            <>
              <dt>Effort</dt>
              <dd>{effort}</dd>
            </>
          )}
          <dt>Observers</dt>
          <dd>{meta.NumberOfObservers}</dd>
          {incomplete && (
            <>
              <dt>Status</dt>
              <dd>
                <span className="tag">Incomplete</span>
              </dd>
            </>
          )}
          {meta.ChecklistComments && (
            <>
              <dt>Comments</dt>
              <dd>{meta.ChecklistComments}</dd>
            </>
          )}
          <dt>Location</dt>
          <dd>
            {/* The report's own row for this place: its map pin, its other
                visits, every species recorded there. */}
            <Link href={`/?locationId=${meta.LocationID}`}>
              {visits > 1 ? `On the map, with its ${visits} checklists →` : 'On the map →'}
            </Link>
          </dd>
          <dt>eBird</dt>
          <dd>
            <a href={`${EBIRD_CHECKLIST_URL}${submissionId}`} {...externalLinkProps(`${EBIRD_CHECKLIST_URL}${submissionId}`)}>
              {submissionId}
            </a>
          </dd>
        </dl>
      </Masthead>

      <ChecklistDocument species={checklistData} media={checklistMedia} />

      <Colophon>
        Submission {submissionId} · recorded on eBird, rendered from the export in
        observation-data/.
      </Colophon>
    </article>
  );
}
