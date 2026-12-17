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

export function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'N';
}
