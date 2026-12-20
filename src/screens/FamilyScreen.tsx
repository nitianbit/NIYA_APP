import { RelationshipAvatar } from '../components/RelationshipAvatar';
import { Detail, Empty, PageHeading, displayName } from '../components/ui';
import { displayFamilyMembers, dateLabel } from '../lib/api';
import { useSession } from '../lib/session';

export default function FamilyScreen() {
  const { overview } = useSession();
  if (!overview) return null;
  const members = displayFamilyMembers(overview);

  return <>
    <PageHeading title="Your family" back />
    {!overview.covers.length && <p className="page-note">No current policy cover is shown for this family.</p>}
    {members.length ? <div className="family-list">{members.map((member, index) => {
      const dateOfBirth = dateLabel(member.dateOfBirth, '');
      return <section className="member-card" key={member.memberId ?? member.id ?? index}>
        <div className="member-heading">
          <RelationshipAvatar member={member} />
          <div><h2>{displayName(member.fullName)}</h2>{member.relation && <p>{member.relation}</p>}</div>
        </div>
        {(dateOfBirth || member.gender?.trim()) && <dl className="member-details">
          <Detail label="Date of birth" value={dateOfBirth} />
          <Detail label="Gender" value={member.gender} />
        </dl>}
      </section>;
    })}</div> : <Empty title="No family members currently covered">Contact your P&amp;C team if you expected cover.</Empty>}
  </>;
}
