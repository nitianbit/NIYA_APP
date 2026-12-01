import type { Member } from '../lib/api';
import { initials } from './ui';

type AvatarMember = Pick<Member, 'fullName' | 'relation' | 'gender'>;

function portraitFor({ relation, gender }: AvatarMember) {
  switch (relation.trim().toLowerCase().replace(/[\s-]+/g, '')) {
    case 'self':
    case 'employee':
    case 'spouse': {
      const recordedGender = gender?.trim().toLowerCase();
      if (recordedGender === 'male') return 'man';
      if (recordedGender === 'female') return 'woman';
      return null;
    }
    case 'son':
      return 'son';
    case 'daughter':
      return 'daughter';
    case 'father':
    case 'fatherinlaw':
      return 'father';
    case 'mother':
    case 'motherinlaw':
      return 'mother';
    default:
      return null;
  }
}

export function RelationshipAvatar({ member }: { member: AvatarMember }) {
  const portrait = portraitFor(member);
  return portrait
    ? <span className={`avatar relationship-avatar relationship-avatar--${portrait}`} aria-hidden="true" />
    : <span className="avatar" aria-hidden="true">{initials(member.fullName)}</span>;
}
