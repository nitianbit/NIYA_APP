import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import niyaLogo from '../assets/niya-logo.jpg';

export function Brand() {
  return <img className="brand" src={niyaLogo} width={471} height={189} alt="NIYA – Insurance Redefined" />;
}

export function PageHeading({ title, description, back }: {
  title: string; description?: string; back?: boolean;
}) {
  return <div className="page-heading">
    {back ? <a className="back-link" href="#/home">← Home</a> : null}
    <h1 id="page-title" tabIndex={-1}>{title}</h1>
    {description ? <p>{description}</p> : null}
  </div>;
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return <section className="empty-state"><ShieldCheck size={30} aria-hidden="true" /><h2>{title}</h2><p>{children}</p></section>;
}

export function Detail({ label, value }: { label: string; value?: string | null }) {
  const text = value?.trim();
  return text ? <div className="detail"><dt>{label}</dt><dd>{text}</dd></div> : null;
}

export function SupportEmail() {
  const email = 'support@niyacovr.com';
  return <a href={'mailto:' + email}>{email}</a>;
}

export function displayName(name: string): string {
  return name.trim().replace(/\s+/gu, ' ').replace(/\p{L}[\p{L}\p{M}]*/gu, word => {
    // Preserve intentional capitals in names like McDonald and suffixes like II.
    if (/^(?:\p{Lu}\p{Ll}+){2,}$/u.test(word) || /^(?:II|III|IV|V|VI|VII|VIII|IX|X)$/.test(word)) return word;
    return word.toLowerCase().replace(/^\p{L}/u, first => first.toUpperCase());
  });
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'N';
}
