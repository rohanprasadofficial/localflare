import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CopyButton } from './copy-button';

const prompts = [
  {
    name: 'My Worker',
    text: 'Follow https://localflare.dev/llms.txt. Use localflare doctor --json if available. Stop if the target is unclear or remote. Launch or attach without opening a browser. Verify the Worker and bindings using the health response and agent discovery guide. Run an approved local smoke test. Share the Studio URL, results and skipped checks. Do not deploy.',
  },
  {
    name: 'Sample project',
    text: 'In a fresh checkout of https://github.com/rohanprasadofficial/localflare, install with pnpm install --frozen-lockfile. Start pnpm playground, wait for the ready message, then run pnpm playground:check. Share the local Studio URL and summarize the results. Keep the playground running. Do not deploy or use cloud credentials.',
  },
  {
    name: 'Remote review',
    text: 'Review my Cloudflare Worker configuration read-only. Ask me to confirm the account, Worker and environment first. Use the project’s existing authorized Cloudflare tooling to compare deployed binding names and types with local configuration. Report differences and unknowns. Do not read records, reveal credentials, make changes or deploy.',
  },
];

export function AgentSetup() {
  const [selected, setSelected] = useState(prompts[0]);
  const source = useRef<HTMLParagraphElement>(null);

  return (
    <section id="setup" className="lf-agent lf-grid" aria-label="Coding agent setup">
      <div className="lf-cell">
        <div className="lf-label">Copy this prompt &middot; Paste into your coding agent</div>
        <div className="lf-options" role="group" aria-label="Agent task">
          {prompts.map((item) => (
            <button key={item.name} aria-pressed={selected === item} onClick={() => setSelected(item)}>
              {item.name}
            </button>
          ))}
        </div>
        <p ref={source} className="lf-prompt" aria-live="polite">{selected.text}</p>
      </div>
      <div className="lf-cell lf-copy-panel">
        <CopyButton key={selected.name} text={selected.text} source={source} label="Copy prompt" primary />
        <Link to="/docs/agent-setup">How it works</Link>
      </div>
    </section>
  );
}
