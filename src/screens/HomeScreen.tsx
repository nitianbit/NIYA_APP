import { ChevronRight, IdCard, MapPin } from 'lucide-react';
import { useState } from 'react';
import { displayName } from '../components/ui';
import { HomeClaims } from '../components/HomeClaims';
import { RelationshipAvatar } from '../components/RelationshipAvatar';
import { displayFamilyMembers, dateLabel, rupees, type Overview } from '../lib/api';
import { getApiBaseUrl } from '../lib/config';
import { useSession } from '../lib/session';
import { HOSPITAL_SEARCH_URL } from './HospitalsScreen';

export default function HomeScreen() {
  const { overview, token } = useSession();
  const [failedLogo, setFailedLogo] = useState<Overview | null>(null);
  if (!overview) return null;

  const { profile, covers, claims } = overview;
  const primary = covers.find((cover) => cover.type !== 'topup') ?? covers[0];
  const firstName = displayName(profile.fullName).split(/\s+/)[0];
  const members = displayFamilyMembers(overview);
  const familyCount = `${members.length} ${covers.length ? 'covered' : 'family'} ${members.length === 1 ? 'member' : 'members'}`;
  const canScroll = members.length > 3;
  const logoPath = profile.corporateLogoUrl ?? '';
  const logoUrl = failedLogo !== overview && /^\/api\/corporate-logos\/[a-f0-9]{24}$/i.test(logoPath)
    ? getApiBaseUrl() + logoPath : null;
  const parentLimit = primary?.parentCoverLimit;
  const coverEnd = dateLabel(primary?.periodEnd, '');

  return <div className="home-screen">
    <div className="home-welcome">
      <h1 id="page-title" tabIndex={-1}>{firstName ? `Hi, ${firstName}` : 'Welcome back'}</h1>
      {(profile.corporateName || logoUrl) && <div className="home-company">
        {logoUrl && <img className="home-company-logo" src={logoUrl} alt={profile.corporateName ? '' : 'Company logo'}
          width={34} height={34} onError={() => setFailedLogo(overview)} />}
        {profile.corporateName && <p>{profile.corporateName}</p>}
      </div>}
    </div>

    <section className="home-family" aria-labelledby="home-family-title">
      <div className="home-family-top">
        <div className="home-family-heading">
          <h2 id="home-family-title">Your family</h2>
          {members.length > 0 && <a href="#/family" aria-label={`${familyCount}. View family`}>
            {familyCount}
            <ChevronRight size={17} aria-hidden="true" />
          </a>}
        </div>
        {members.length > 0 && <ul
          className={canScroll ? 'home-family-people home-family-scroll' : 'home-family-people'}
          aria-label={covers.length ? 'Covered family members' : 'Family members'} tabIndex={canScroll ? 0 : undefined}
        >
          {members.map((member, index) => (
            <li key={member.memberId ?? member.id ?? index}>
              <RelationshipAvatar member={member} />
              <strong>{displayName(member.fullName)}</strong>
              {member.relation && <span className="home-family-relation">{member.relation}</span>}
            </li>
          ))}
        </ul>}
      </div>

      {primary ? <div className="home-cover-summary">
        <div className="home-cover-main">
          {covers.length > 1 || primary.type === 'topup' ? (
            <p className="home-cover-type">{primary.type === 'topup' ? 'Top-up policy' : 'Base policy'}</p>
          ) : null}
          <p>Shared family cover</p>
          <strong className="home-cover-amount">{rupees(primary.sumInsured)}</strong>
        </div>
        <div className="home-cover-action">
          <a href="#/cover">View cover <ChevronRight size={17} aria-hidden="true" /></a>
          {coverEnd && <p>Until {coverEnd}</p>}
        </div>
        {parentLimit != null && parentLimit > 0 && parentLimit < primary.sumInsured && (
          <p className="home-cover-limit">
            Covered parents or in-laws share up to <strong>{rupees(parentLimit)}</strong> within this cover.
          </p>
        )}
      </div> : <div className="home-cover-empty">
        <h3>No current cover to show</h3>
        <p>Your P&amp;C team can help if you expected a policy here.</p>
      </div>}
    </section>

    <div className="home-shortcuts">
      <a className="home-shortcut home-shortcut-cards" href="#/ecards" aria-label="View e-cards">
        <IdCard size={23} aria-hidden="true" />
        <span>E-cards</span>
        <ChevronRight size={15} aria-hidden="true" />
      </a>
      <a className="home-shortcut home-shortcut-hospital" href={HOSPITAL_SEARCH_URL}
        target="_blank" rel="noopener noreferrer">
        <MapPin size={23} aria-hidden="true" />
        <span>Find a hospital</span>
        <ChevronRight size={15} aria-hidden="true" />
      </a>
    </div>

    {claims?.enabled && token && (
      <HomeClaims key={profile.id} token={token} overview={overview}
        canStart={covers.length > 0 && (claims.intimation || claims.reimbursement)} />
    )}
  </div>;
}
