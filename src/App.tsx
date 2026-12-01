import { useEffect, useState } from 'react';
import { Building2, FileText, Home, LoaderCircle, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { Brand } from './components/ui';
import { SessionProvider, useSession } from './lib/session';
import EcardsScreen from './screens/EcardsScreen';
import ClaimsScreen from './screens/ClaimsScreen';
import CoverScreen from './screens/CoverScreen';
import FamilyScreen from './screens/FamilyScreen';
import HomeScreen from './screens/HomeScreen';
import HospitalsScreen, { HOSPITAL_SEARCH_URL } from './screens/HospitalsScreen';
import LoginScreen from './screens/LoginScreen';
import ProfileScreen from './screens/ProfileScreen';
import './styles.css';

type Route = 'home' | 'cover' | 'family' | 'profile' | 'claims' | 'claims/new' | 'ecards' | 'hospitals';
const routes: Route[] = ['home', 'cover', 'family', 'profile', 'claims', 'claims/new', 'ecards', 'hospitals'];
function readRoute(): Route {
  const route = window.location.hash.replace(/^#\/?/, '');
  return routes.includes(route as Route) ? route as Route : 'home';
}

function EmployeeApp() {
  const { token, overview, loading, error, refresh, signOut } = useSession();
  const [route, setRoute] = useState<Route>(readRoute);
  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState('');
  const hasOverview = Boolean(overview);
  const claimsRoute = route === 'claims' || route === 'claims/new';
  const showClaimsTab = Boolean(overview?.claims?.enabled);

  useEffect(() => {
    const change = () => setRoute(readRoute());
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    if (!token || !hasOverview) return;
    window.scrollTo({ top: 0 });
    document.getElementById('page-title')?.focus({ preventScroll: true });
  }, [route, token, hasOverview]);

  async function reload() {
    if (refreshing) return;
    setRefreshing(true); setActionError('');
    try { await refresh(); }
    catch (cause) { setActionError((cause as Error).message); }
    finally { setRefreshing(false); }
  }

  if (loading) return <main className="loading-page" role="status"><Brand /><LoaderCircle size={24} className="spin" aria-hidden="true" /><span>Opening your NIYA account…</span></main>;
  if (!token) return <LoginScreen />;

  const message = error || actionError;
  return <div className={route === 'home' ? 'app-shell app-shell-home' : 'app-shell'}>
    <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to content</a>
    <header className="app-header"><a href="#/home" aria-label="NIYA home"><Brand /></a><button className="icon-button" aria-label="Refresh your details" title="Refresh your details" disabled={refreshing} onClick={() => { void reload(); }}><RefreshCw className={refreshing ? 'spin' : ''} size={20} aria-hidden="true" /></button></header>
    <main className="app-main" id="main-content" tabIndex={-1}>
      {message ? <div className="load-error" role="alert"><p>{message}</p><button className="text-button" disabled={refreshing} onClick={() => { void reload(); }}>{refreshing ? 'Retrying…' : 'Try again'}</button></div> : null}
      {!overview ? <section className="empty-state"><h1 id="page-title">Unable to load your details</h1><p>Check your connection and try again.</p><button className="button button-primary" disabled={refreshing} onClick={() => { void reload(); }}>{refreshing ? 'Loading…' : 'Try again'}</button><button className="text-button" onClick={() => { void signOut().catch((cause: Error) => setActionError(cause.message)); }}>Sign out</button></section>
        : route === 'hospitals' ? <HospitalsScreen /> : route === 'ecards' ? <EcardsScreen /> : claimsRoute ? <ClaimsScreen key={route} startNew={route === 'claims/new'} /> : route === 'cover' ? <CoverScreen /> : route === 'family' ? <FamilyScreen /> : route === 'profile' ? <ProfileScreen /> : <HomeScreen />}
    </main>
    {overview ? <nav className={showClaimsTab ? 'bottom-nav bottom-nav-with-claims' : 'bottom-nav'} aria-label="Main navigation"><div>
      <a href="#/home" aria-current={route === 'home' ? 'page' : undefined}><Home size={22} aria-hidden="true" /><span>Home</span></a>
      <a href="#/cover" aria-current={route === 'cover' ? 'page' : undefined}><ShieldCheck size={22} aria-hidden="true" /><span>Cover</span></a>
      {showClaimsTab && (
        <a href="#/claims" aria-current={claimsRoute ? 'page' : undefined}>
          <FileText size={22} aria-hidden="true" /><span>Claims</span>
        </a>
      )}
      <a href={HOSPITAL_SEARCH_URL} target="_blank" rel="noopener noreferrer"><Building2 size={22} aria-hidden="true" /><span>Hospitals</span></a>
      <a href="#/profile" aria-current={route === 'profile' || route === 'family' ? 'page' : undefined}><UserRound size={22} aria-hidden="true" /><span>Profile</span></a>
    </div></nav> : null}
  </div>;
}

export default function App() {
  return <SessionProvider><EmployeeApp /></SessionProvider>;
}
