import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft02Icon, ArrowRight02Icon, Cancel01Icon, Menu01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { WIKI_SECTIONS, pages } from '@/components/wiki/sections';
import { WikiContent } from '@/components/wiki/wiki-content';
import { CopyButton } from '@/components/copy-button';
import './wiki.css';

function GuideExport({ id }: { id: string }) {
  const path = `/docs/${id}.md`;
  async function readMarkdown() {
    const response = await fetch(path, { redirect: 'error' });
    if (!response.ok) throw new Error('Guide unavailable');
    const markdown = await response.text();
    if (!markdown.startsWith('# ')) throw new Error('Expected a Markdown guide');
    return markdown;
  }
  return (
    <div className="docs-export">
      <a href={path} type="text/markdown" rel="alternate">View Markdown</a>
      <CopyButton text={readMarkdown} label="Copy Markdown" />
    </div>
  );
}

function DocsNavigation({ active }: { active: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const sidebar = useRef<HTMLElement>(null);
  const current = pages.find(page => page.id === active);
  const terms = query.toLowerCase().split(/\s+/);
  const matches = pages.filter(page => terms.every(term =>
    `${page.group} ${page.title} ${page.id}`.toLowerCase().includes(term)
  ));

  useEffect(() => {
    const nav = sidebar.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current]');
    if (nav && link && (link.offsetTop < nav.scrollTop + 60 || link.offsetTop > nav.scrollTop + nav.clientHeight - 50)) {
      nav.scrollTop = link.offsetTop - 100;
    }
  }, [active, open]);

  return (
    <aside className="docs-rail" onKeyDown={(event) => {
      if (event.key === 'Escape') setOpen(false);
    }}>
      <button className="docs-menu" aria-expanded={open} aria-controls="topics" onClick={() => setOpen(!open)}>
        <HugeiconsIcon icon={open ? Cancel01Icon : Menu01Icon} size={17} />
        {current?.title ?? 'Browse docs'}
      </button>
      <nav id="topics" ref={sidebar} aria-label="Documentation" className={open ? 'is-open' : ''}>
        <label>
          <HugeiconsIcon icon={Search01Icon} size={16} />
          <input type="search" aria-label="Find a topic" placeholder="Find a topic" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        {!matches.length && <p role="status">No matching topics</p>}
        {WIKI_SECTIONS.map(group => {
          const results = matches.filter(page => page.groupId === group.id);
          if (!results.length) return null;
          return (
            <div key={group.id}>
              {[group, ...results.filter(page => page.id !== group.id)].map(page => (
                <Link
                  key={page.id}
                  to={`/docs/${page.id}`}
                  aria-current={active === page.id ? 'page' : undefined}
                  onClick={() => { setOpen(false); setQuery(''); }}
                >
                  {page.id === group.id && <HugeiconsIcon icon={group.icon} size={16} />}
                  {page.title}
                </Link>
              ))}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

export function WikiPage() {
  const { section = 'getting-started' } = useParams();
  const index = pages.findIndex(page => page.id === section);
  const page = pages[index];
  const previous = pages[index - 1];
  const next = pages[index + 1];

  return (
    <main className="lf-frame lf-docs">
      <title>{`${page?.title ?? 'Page not found'} | Localflare Docs`}</title>
      <DocsNavigation active={section} />
      <div className="docs-main">
        {page ? (
          <>
            <div className="docs-heading">
              <div className="docs-trail">
                <Link to="/docs">Docs</Link> / <Link to={`/docs/${page.groupId}`}>{page.group}</Link>
              </div>
              {(import.meta.env.PROD || import.meta.env.SSR) && <GuideExport id={page.id} key={page.id} />}
            </div>
            <WikiContent activeSection={section} key={section} />
            {page.id === page.groupId && (
              <nav className="docs-related" aria-label="In this section">
                {pages.filter(item => item.groupId === section && item.id !== section).map(item => (
                  <Link to={`/docs/${item.id}`} key={item.id}>{item.title}<HugeiconsIcon icon={ArrowRight02Icon} size={16} /></Link>
                ))}
              </nav>
            )}
            <nav className="docs-pager" aria-label="Adjacent guides">
              {previous && <Link to={`/docs/${previous.id}`}><span>Previous</span><HugeiconsIcon icon={ArrowLeft02Icon} size={15} />{previous.title}</Link>}
              {next && <Link to={`/docs/${next.id}`}><span>Next</span>{next.title}<HugeiconsIcon icon={ArrowRight02Icon} size={15} /></Link>}
            </nav>
          </>
        ) : <><h1>Guide not found</h1><Link className="lf-link" to="/docs">Browse the documentation</Link></>}
      </div>
    </main>
  );
}
