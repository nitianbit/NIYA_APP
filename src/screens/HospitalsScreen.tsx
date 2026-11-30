import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Building2, LoaderCircle, Search } from 'lucide-react';
import { Empty, PageHeading } from '../components/ui';
import { api, ApiError, type NetworkHospital, type NetworkHospitalList } from '../lib/api';
import { useSession } from '../lib/session';

const PAGE_SIZE = 25;

/** Provider rows repeat values across fields — Puducherry arrives as both city and state. */
function placeLine({ address, city, state, pincode }: NetworkHospital): string {
  const parts: string[] = [];
  for (const part of [address, city, state, pincode]) {
    const value = part.trim();
    if (value && !parts.some((kept) => kept.toLowerCase() === value.toLowerCase())) parts.push(value);
  }
  return parts.join(', ');
}

export function BackendHospitalsScreen() {
  const { token, signOut } = useSession();
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<NetworkHospitalList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const epoch = useRef(0);

  const load = useCallback(async () => {
    const request = ++epoch.current;
    setLoading(true); setError('');
    try {
      const result = await api<NetworkHospitalList>('/api/employee/app/hospitals',
        { token: token!, query: { page, pageSize: PAGE_SIZE, ...(query ? { query } : {}) } });
      if (request === epoch.current) setData(result);
    } catch (cause) {
      if (request !== epoch.current) return;
      if (cause instanceof ApiError && cause.status === 401) { void signOut().catch((reason: Error) => setError(reason.message)); return; }
      setError(cause instanceof Error ? cause.message : 'Could not load network hospitals. Please try again.');
    } finally { if (request === epoch.current) setLoading(false); }
  }, [token, page, query, signOut]);

  useEffect(() => {
    const requests = epoch;
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => { clearTimeout(timer); requests.current++; };
  }, [load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = term.trim();
    // Unchanged term leaves state alone, so refetch directly; Search must always do something.
    if (next === query && page === 1) { void load(); return; }
    setPage(1); setQuery(next);
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return <>
    <PageHeading title="Network hospitals" description="Cashless hospitals on your insurer’s network." back />
    <form className="hospital-search" onSubmit={search} role="search">
      <label htmlFor="hospital-query">Search by hospital, city, state or pincode</label>
      <div>
        <input id="hospital-query" value={term} onChange={(event) => setTerm(event.target.value)}
          placeholder="Bengaluru, 560001 or a hospital name" autoCapitalize="none" spellCheck={false} />
        <button className="button button-primary" type="submit" disabled={loading}>
          <Search size={17} aria-hidden="true" />Search
        </button>
      </div>
    </form>
    {error ? <div className="load-error" role="alert"><p>{error}</p><button className="text-button" disabled={loading} onClick={() => { void load(); }}>Try again</button></div> : null}
    {loading && !data ? <p role="status">Loading network hospitals…</p>
      : data && !data.ready ? <section className="empty-state" aria-live="polite">
        <LoaderCircle className="spin" size={28} aria-hidden="true" />
        <h2>Preparing the hospital list</h2>
        <p>We are fetching the current network from your insurer. This takes a moment the first time.</p>
        <button className="button button-primary" disabled={loading} onClick={() => { void load(); }}>{loading ? 'Checking…' : 'Check again'}</button>
      </section>
      : data && !data.hospitals.length ? <Empty title="No hospitals matched">{query ? 'Try a different city, pincode or hospital name.' : 'Your P&C team can help if you expected hospitals here.'}</Empty>
        : data ? <>
          <p className="muted hospital-count" role="status">{data.total.toLocaleString('en-IN')} {data.total === 1 ? 'hospital' : 'hospitals'}{query ? ` matching “${query}”` : ''}</p>
          <ul className="hospital-list">{data.hospitals.map((hospital) => <li key={hospital.id}>
            <span className="hospital-icon" aria-hidden="true"><Building2 size={20} /></span>
            <div>
              <h2>{hospital.name}</h2>
              <p className="muted">{placeLine(hospital)}</p>
              <p className="hospital-meta">{[hospital.levelOfCare, hospital.phone].filter(Boolean).join(' · ')}</p>
            </div>
          </li>)}</ul>
          {pages > 1 ? <div className="claim-toolbar claim-pager">
            <button className="text-button" disabled={loading || page === 1} onClick={() => { setPage(value => value - 1); window.scrollTo({ top: 0 }); }}>Previous</button>
            <span>Page {page} of {pages}</span>
            <button className="text-button" disabled={loading || page >= pages} onClick={() => { setPage(value => value + 1); window.scrollTo({ top: 0 }); }}>Next</button>
          </div> : null}
        </> : null}
    <p className="info-note">Cashless treatment still depends on your policy terms and the insurer’s approval at the time of admission. Confirm with the hospital before admission.</p>
  </>;
}

export const HOSPITAL_SEARCH_URL = 'https://mediassisttpa.in/network-hospital-search/';

// Keep old hospital bookmarks usable and retain BackendHospitalsScreen for restoring API search.
export default function HospitalsScreen() {
  return <>
    <a className="back-link" href="#/home">← Back</a>
    <a className="button button-primary" href={HOSPITAL_SEARCH_URL} target="_blank" rel="noopener noreferrer">Open hospital search ↗</a>
  </>;
}
