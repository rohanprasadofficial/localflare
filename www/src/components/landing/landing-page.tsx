import { Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown02Icon, ArrowRight02Icon, ArrowUpRight01Icon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { AgentSetup } from '../agent-setup';
import { Brand } from '../site-layout';
import { CopyButton } from '../copy-button';
import { StudioPreview } from './studio-preview';
import { WorkerStack } from './worker-stack';
import './landing.css';

const projects = [
  {
    title: 'Start a Worker',
    text: 'Run from a Wrangler project. Localflare starts the Worker and opens Studio.',
    command: 'npx localflare',
    guide: 'quick-start',
  },
  {
    title: 'Attach to a dev server',
    text: 'Keep your framework running. Use a second terminal and the same local state directory.',
    command: 'npx localflare attach',
    guide: 'cli-attach-mode',
  },
  {
    title: 'Try the sample project',
    text: 'In the Localflare repo, run the playground with disposable data and the real Studio UI.',
    command: 'pnpm playground',
    guide: 'playground',
  },
];

const questions = [
  ['What does my agent actually run?', <>It reads the <a href="/llms.txt">setup guide</a>, checks your project, starts Localflare and verifies the local API. It reports binding names and runs a safe local check when available. No MCP server is required.</>],
  ['Does it work with the new cf CLI?', <>Localflare reads Wrangler configuration files, not <code>cloudflare.config.ts</code>. For a <code>cf dev</code>-only project, use Cloudflare’s <a href="https://developers.cloudflare.com/workers/local-development/local-explorer/">Local Explorer</a>.</>],
  ['Can I use it with a deployed Worker?', <>The remote review prompt asks your agent to compare configuration with your existing authorized tools. It doesn’t run local tests against production. <Link to="/docs/cloud-mode">Cloud Mode</Link> is separate and can affect live data.</>],
  ['Why is my local database empty?', <>Studio and your app may be using different persistence paths. Pass the same directory with <code>--persist-to</code> before assuming the database needs seeding. <Link to="/docs/persistence">Compare storage paths</Link>.</>],
  ['What if Studio can’t connect?', <>Keep the CLI running and open the Studio URL it prints. Check the port and your browser’s local network permission. <Link to="/docs/browser-issues">Troubleshoot the connection</Link>.</>],
] as const;

export function LandingPage() {
  return (
    <>
      <main className="lf-frame lf-home">
        <section className="lf-hero">
          <WorkerStack />
          <span className="lf-tag">Open-source infrastructure</span>
          <h1>Local development and testing <span>for Cloudflare Workers.</span></h1>
          <p>Run your Worker locally. See what it writes to D1, KV, and R2, trace requests, and test queues before you deploy. Work in Studio or use your coding agent.</p>
          <div className="lf-actions">
            <a className="lf-btn" href="#setup">Set up with your agent <HugeiconsIcon icon={ArrowDown02Icon} size={16} /></a>
            <a className="lf-btn lf-outline" href="#demo">Explore Studio</a>
          </div>
        </section>
        <AgentSetup />

        <section id="demo">
          <div className="lf-section-head">
            <div>
              <span className="lf-tag">Studio</span>
              <h2>See what your Worker did.</h2>
            </div>
            <a className="lf-btn lf-outline" href="https://studio.localflare.dev/">Open Studio <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} /></a>
          </div>
          <StudioPreview />
        </section>

        <section id="projects">
          <div className="lf-section-head">
            <div><span className="lf-tag">Terminal</span><h2>Prefer to run it yourself?</h2></div>
            <Link className="lf-link" to="/docs/cli-options">CLI options <HugeiconsIcon icon={ArrowRight02Icon} size={16} /></Link>
          </div>
          <div className="lf-grid lf-projects">
            {projects.map(({ title, text, command, guide }, index) => (
              <div key={guide} className="lf-cell">
                <span className="lf-label">0{index + 1}</span>
                <h3><Link to={`/docs/${guide}`}>{title} <HugeiconsIcon icon={ArrowRight02Icon} size={16} /></Link></h3>
                <p>{text}</p>
                <div className="lf-command"><code>{command}</code><CopyButton text={command} /></div>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" className="lf-grid lf-faq">
          <div className="lf-cell">
            <span className="lf-tag">FAQ</span>
            <h2>How it works.</h2>
            <Link className="lf-link" to="/docs">Read the docs <HugeiconsIcon icon={ArrowRight02Icon} size={16} /></Link>
          </div>
          <div className="lf-cell">
            {questions.map(([title, answer]) => (
              <details key={title}>
                <summary>{title}<HugeiconsIcon icon={PlusSignIcon} size={18} /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="lf-frame lf-footer">
        <Brand />
        <nav aria-label="Footer">
          <a href="https://www.npmjs.com/package/localflare">300k+ npm downloads</a>
          <a href="https://github.com/rohanprasadofficial/localflare/blob/main/LICENSE">MIT</a>
          <a href="https://holdfast.localflare.dev/">Holdfast</a>
          <a href="https://x.com/rohanpdofficial">X</a>
          <a href="https://github.com/sponsors/rohanprasadofficial">Sponsor</a>
        </nav>
      </footer>
    </>
  );
}
