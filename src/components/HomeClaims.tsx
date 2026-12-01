import { useEffect, useState } from 'react';
import { ChevronRight, FileText } from 'lucide-react';
import { ApiError, dateLabel, type Overview } from '../lib/api';
import { claimListStatus, listEmployeeClaims, type ClaimSummary } from '../lib/claim-cases';
import { useSession } from '../lib/session';

type ClaimPreview =
  | { status: 'loading' | 'unavailable' | 'disabled' }
  | { status: 'ready'; claim: ClaimSummary | null };

export function HomeClaims({ token, overview, canStart }: {
  token: string;
  overview: Overview;
  canStart: boolean;
}) {
  const { signOut } = useSession();
  const [preview, setPreview] = useState<ClaimPreview>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(async () => {
      setPreview({ status: 'loading' });
      try {
        const result = await listEmployeeClaims(token, 1, 1);
        if (!current) return;
        setPreview(result.availability.enabled
          ? { status: 'ready', claim: result.cases[0] ?? null }
          : { status: 'disabled' });
      } catch (error) {
        if (!current) return;
        setPreview({ status: 'unavailable' });
        if (error instanceof ApiError && error.status === 401) void signOut();
      }
    }, 0);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [token, overview, signOut]);

  if (preview.status === 'disabled') return null;
  const claim = preview.status === 'ready' ? preview.claim : null;
  const start = preview.status === 'ready' && !claim && canStart;
  const claimDate = claim ? dateLabel(claim.treatmentDate) : null;

  return <section className="home-claims" aria-labelledby="home-claims-title">
    <div className="home-claims-heading">
      <h2 id="home-claims-title">{claim ? 'Recent claim' : 'Claims'}</h2>
      <a href={start ? '#/claims/new' : '#/claims'}>
        {start ? 'Start a claim' : 'View claims'} <ChevronRight size={17} aria-hidden="true" />
      </a>
    </div>

    {claim ? <div className="home-claim-record">
      <FileText size={23} aria-hidden="true" />
      <div>
        <strong>{claim.claimType === 'reimbursement' ? 'Reimbursement' : 'Hospital admission'}</strong>
        {claimDate && claimDate !== 'Not on file' && <p>{claimDate}</p>}
      </div>
      <span className={`claim-status claim-status-${claim.state}`}>{claimListStatus(claim)}</span>
    </div> : <p className="home-claim-state" role="status">
      {preview.status === 'loading' ? 'Loading claims…'
        : preview.status === 'unavailable' ? 'Recent claims are temporarily unavailable.'
          : 'No claims yet'}
    </p>}
  </section>;
}
