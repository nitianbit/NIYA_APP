import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CalendarDays, Download, FileText, ShieldCheck, UserRound } from 'lucide-react';
import { Empty, PageHeading, displayName } from '../components/ui';
import { api, dateLabel, rupees } from '../lib/api';
import { ecardGeneration, openEcardFile } from '../lib/ecards';
import { useSession } from '../lib/session';

function BenefitsGuide({ policyId }: { policyId: string }) {
  const { token } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const native = Capacitor.isNativePlatform();
  const canView = native || navigator.pdfViewerEnabled !== false;

  async function open(download: boolean) {
    if (!token || busy) return;
    setBusy(true);
    setError('');
    const version = ecardGeneration();
    // Open synchronously on tap. If popups are blocked, download the same authenticated PDF.
    const tab = !native && !download ? window.open('about:blank', '_blank') : null;
    try {
      if (tab) {
        tab.opener = null;
        tab.document.body.textContent = 'Opening benefits guide…';
      }
      const blob = await api<Blob>(`/api/employee/app/covers/${policyId}/benefit-deck`, { token, response: 'blob' });
      if (!mounted.current || version !== ecardGeneration()) { tab?.close(); return; }
      const maxBytes = 10 * 1024 * 1024;
      if (blob.type !== 'application/pdf' || !blob.size || blob.size > maxBytes) throw new Error();
      if (tab) {
        if (tab.closed) return;
        const url = URL.createObjectURL(blob);
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        tab.location.replace(url);
      } else {
        await openEcardFile(blob, version, () => mounted.current, { maxBytes, fileName: 'benefits-guide.pdf' });
      }
    } catch {
      tab?.close();
      if (mounted.current) setError('Could not open this guide. Refresh your cover and try again.');
    } finally { if (mounted.current) setBusy(false); }
  }

  return <>
    <div className="benefits-guide">
      <button className="text-button" disabled={busy} onClick={() => open(!canView)}>
        <FileText size={18} aria-hidden="true" />{busy ? 'Opening guide…' : canView ? 'View benefits guide' : 'Download benefits guide PDF'}
      </button>
      {!native && canView && <button className="text-button" aria-label="Download benefits guide PDF" disabled={busy}
        onClick={() => open(true)}><Download size={18} aria-hidden="true" /> PDF</button>}
    </div>
    {error && <p className="error-message" role="alert">{error}</p>}
  </>;
}

export default function CoverScreen() {
  const { overview } = useSession();
  const covers = overview?.covers ?? [];
  return <>
    <PageHeading title="Your cover" description="Your current policies and the people covered by each one." />
    {covers.length ? <div className="cover-list">{covers.map((cover) => {
      const hasLimit = cover.parentCoverLimit !== null && cover.parentCoverLimit > 0 && cover.parentCoverLimit < cover.sumInsured;
      return <section className="policy-card" key={cover.id} aria-labelledby={`cover-${cover.id}`}>
        <div className="policy-heading"><span className="policy-icon" aria-hidden="true"><ShieldCheck size={24} /></span><div><p className="eyebrow">{cover.type === 'topup' ? 'Top-up cover' : 'Base cover'}</p><h2 id={`cover-${cover.id}`}>{cover.name}</h2></div></div>
        <div className="policy-amount"><span>Shared family sum insured</span><strong>{rupees(cover.sumInsured)}</strong><p>One amount shared by all covered members, rather than a separate amount for each person.</p></div>
        {hasLimit ? <div className="limit-note"><strong>Lower limit for parents or in-laws: {rupees(cover.parentCoverLimit!)}</strong><p>Covered parents or in-laws share this limit together within the family sum insured above. It is not extra cover or an amount per parent.</p></div> : null}
        <p className="policy-period"><CalendarDays size={16} aria-hidden="true" /><span>{dateLabel(cover.periodStart)} – {dateLabel(cover.periodEnd)}</span></p>
        {cover.hasBenefitDeck && <BenefitsGuide policyId={cover.id} />}
        <div className="policy-members"><h3>Covered members <span className="count-badge">{cover.members.length}</span></h3>
          {cover.members.length ? <ul>{cover.members.map((member, index) => <li key={member.memberId ?? member.id ?? index}><span className="member-icon" aria-hidden="true"><UserRound size={18} /></span><div><strong>{displayName(member.fullName)}</strong>{member.relation && <span>{member.relation}</span>}</div></li>)}</ul> : <p className="muted">No members currently covered.</p>}
        </div>
      </section>;
    })}</div> : <Empty title="No current cover to show">If your policy has started, please ask your P&amp;C team to check your enrolment.</Empty>}
    <p className="page-note">Cover and member details reflect completed policy changes. Contact your P&amp;C team for corrections.</p>
  </>;
}
