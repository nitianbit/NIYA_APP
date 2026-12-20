import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Detail, initials, PageHeading, displayName, SupportEmail } from '../components/ui';
import { dateLabel } from '../lib/api';
import { useSession } from '../lib/session';

export default function ProfileScreen() {
  const { overview, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!overview) return null;
  const { profile } = overview;
  const details = [
    ['Email ID', profile.email],
    ['Mobile number', profile.phone],
    ['Date of birth', dateLabel(profile.dateOfBirth, '')],
    ['Gender', profile.gender],
    ['Department', profile.department],
    ['Date of joining', dateLabel(profile.dateOfJoining, '')],
  ];

  async function leave() {
    setBusy(true); setError('');
    try { await signOut(); }
    catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }

  return <>
    <PageHeading title="Your profile" description="Your personal details and workplace information." />
    <section className="profile-card">
      <span className="avatar avatar-profile" aria-hidden="true">{initials(profile.fullName)}</span>
      <h2>{displayName(profile.fullName)}</h2>
      {profile.corporateName?.trim() && <p>{profile.corporateName}</p>}
      {profile.employeeCode?.trim() && <span className="employee-id">Employee ID · {profile.employeeCode}</span>}
    </section>
    <section className="details-card" aria-label="Employee details"><dl>
      {details.map(([label, value]) => <Detail key={label} label={label} value={value} />)}
      <div className="detail"><dt>Contact NIYA support</dt><dd><SupportEmail /></dd></div>
    </dl></section>
    <p className="page-note">To correct your details, contact your P&amp;C team.</p>
    {error ? <p className="error-message" role="alert">{error}</p> : null}
    <button className="button button-secondary signout-button" disabled={busy} onClick={() => { void leave(); }}><LogOut size={18} aria-hidden="true" />{busy ? 'Signing out…' : 'Sign out'}</button>
  </>;
}
