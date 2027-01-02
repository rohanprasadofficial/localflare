import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { GithubIcon, Moon02Icon, Sun01Icon } from '@hugeicons/core-free-icons';

export function Brand() {
  return (
    <Link className="lf-brand" to="/">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <use href="/favicon.svg#mark" />
      </svg>
      Localflare
    </Link>
  );
}

function readTheme() {
  const preference = window.matchMedia('(prefers-color-scheme: dark)').matches;
  try {
    const theme = localStorage.getItem('localflare-theme');
    return theme ? theme === 'dark' : preference;
  } catch {
    return preference;
  }
}

function subscribeTheme(notify: () => void) {
  window.addEventListener('storage', notify);
  return () => window.removeEventListener('storage', notify);
}

export function SiteLayout() {
  const { pathname, hash } = useLocation();
  const docs = pathname.startsWith('/docs');
  const preferred = useSyncExternalStore(subscribeTheme, readTheme, () => false);
  const [override, setDark] = useState<boolean>();
  const dark = override ?? preferred;

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);

  function toggleTheme() {
    setDark(!dark);
    try {
      localStorage.setItem('localflare-theme', dark ? 'light' : 'dark');
    } catch {
      // Still support the switch when storage is disabled.
    }
  }

  return (
    <div className={`lf-site${dark ? ' dark' : ''}`}>
      {!docs && <title>Localflare — Local development and testing for Cloudflare Workers</title>}
      <header className="lf-header">
        <Brand />
        {docs && <Link to="/docs" className="lf-docs-name">Docs</Link>}
        <nav aria-label="Main">
          <Link className="hidden md:inline" to="/#setup">Agent setup</Link>
          <Link className="hidden sm:inline" to="/#demo">Studio</Link>
          {docs ? <Link to="/">Home</Link> : <Link to="/docs">Docs</Link>}
          <button className="lf-theme" aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`} onClick={toggleTheme}>
            <HugeiconsIcon icon={dark ? Sun01Icon : Moon02Icon} size={18} />
          </button>
          <a className="lf-btn lf-outline" href="https://github.com/rohanprasadofficial/localflare" aria-label="Localflare on GitHub">
            <HugeiconsIcon icon={GithubIcon} size={16} strokeWidth={2} />
            <span className="hidden sm:inline">GitHub</span>
          </a>
        </nav>
      </header>
      <Outlet />
    </div>
  );
}
