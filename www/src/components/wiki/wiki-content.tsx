import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link05Icon } from '@hugeicons/core-free-icons';
import { CopyButton } from '../copy-button';
import { AgentSetup } from '../agent-setup';

// Helper to generate ID from text content
function generateId(children: React.ReactNode): string {
  const text = typeof children === 'string'
    ? children
    : Array.isArray(children)
      ? children.map(c => typeof c === 'string' ? c : '').join('')
      : '';
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

// Anchor link component for headings
function AnchorLink({ id }: { id: string }) {
  return (
    <a
      href={`#${id}`}
      onClick={() => navigator.clipboard?.writeText(`${window.location.href.split('#')[0]}#${id}`).catch(() => {})}
      className="docs-anchor"
      aria-label="Link to section"
    >
      <HugeiconsIcon icon={Link05Icon} size={14} strokeWidth={2} />
    </a>
  );
}

// Minimal reusable components
function Section({ id, children }: { id: string; children: React.ReactNode }) {
  return <section data-topic={id}>{children}</section>;
}

function H1({ children, id }: { children: React.ReactNode; id?: string }) {
  const headingId = id || generateId(children);
  return (
    <h1 id={headingId}>
      {children}
      <AnchorLink id={headingId} />
    </h1>
  );
}

function H2({ children, id }: { children: React.ReactNode; id?: string }) {
  const headingId = id || generateId(children);
  return (
    <h2 id={headingId}>
      {children}
      <AnchorLink id={headingId} />
    </h2>
  );
}

function H3({ children, id }: { children: React.ReactNode; id?: string }) {
  const headingId = id || generateId(children);
  return (
    <h3 id={headingId}>
      {children}
      <AnchorLink id={headingId} />
    </h3>
  );
}

function P({ children }: { children: React.ReactNode }) {
  return <p>{children}</p>;
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="docs-inline">{children}</code>;
}

function CodeBlock({ children, title }: { children: string; title?: string }) {
  const code = useRef<HTMLElement>(null);
  return (
    <div className="lf-code">
      <div><span className="lf-label">{title || 'Example'}</span><CopyButton text={children} source={code} /></div>
      <pre><code ref={code}>{children}</code></pre>
    </div>
  );
}

function Table({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="docs-table">
      <table>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} scope="col">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List({ items }: { items: (string | React.ReactNode)[] }) {
  return (
    <ul>
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  );
}

function Callout({ type = 'info', children }: { type?: 'info' | 'warning' | 'tip'; children: React.ReactNode }) {
  return (
    <div className="docs-callout" data-kind={type}>
      <span className="lf-label">{type === 'info' ? 'Note' : type}</span>
      {children}
    </div>
  );
}

function Steps({ items }: { items: { title: string; content: React.ReactNode }[] }) {
  return (
    <ol>
      {items.map((item, i) => (
        <li key={i}><strong>{item.title}</strong><div>{item.content}</div></li>
      ))}
    </ol>
  );
}

// Content sections
export function WikiContent({ activeSection }: { activeSection: string }) {
  const sections: Record<string, React.ReactNode> = {
    // Getting Started
    'getting-started': <GettingStartedSection />,
    'agent-setup': <AgentGuide />,
    'playground': <PlaygroundGuide />,
    'installation': <InstallationSection />,
    'quick-start': <QuickStartSection />,
    'configuration': <ConfigurationSection />,

    // CLI Reference (moved up for visibility)
    'cli': <CLISection />,
    'cli-commands': <CLICommandsSection />,
    'cli-doctor': <DoctorSection />,
    'cli-attach-mode': <CLIAttachModeSection />,
    'cli-options': <CLIOptionsSection />,
    'cli-examples': <CLIExamplesSection />,

    // D1 Database
    'd1': <D1Section />,
    'd1-overview': <D1OverviewSection />,
    'd1-sql-editor': <D1SqlEditorSection />,
    'd1-table-browser': <D1TableBrowserSection />,
    'd1-data-editing': <D1DataEditingSection />,

    // KV Storage
    'kv': <KVSection />,
    'kv-overview': <KVOverviewSection />,
    'kv-browser': <KVBrowserSection />,
    'kv-operations': <KVOperationsSection />,

    // R2 Buckets
    'r2': <R2Section />,
    'r2-overview': <R2OverviewSection />,
    'r2-file-manager': <R2FileManagerSection />,
    'r2-uploads': <R2UploadsSection />,

    // Durable Objects
    'durable-objects': <DurableObjectsSection />,
    'do-overview': <DOOverviewSection />,
    'do-instances': <DOInstancesSection />,
    'do-state': <DOStateSection />,

    // Queues
    'queues': <QueuesSection />,
    'queues-overview': <QueuesOverviewSection />,
    'queues-messages': <QueuesMessagesSection />,
    'queues-testing': <QueuesTestingSection />,

    // Cloud Mode
    'cloud-mode': <CloudModeSection />,
    'cloud-overview': <CloudOverviewSection />,
    'cloud-setup': <CloudSetupSection />,
    'cloud-supported': <CloudSupportedSection />,
    'cloud-architecture': <CloudArchitectureSection />,

    // Advanced
    'advanced': <AdvancedSection />,
    'requirements': <RequirementsSection />,
    'architecture': <ArchitectureSection />,
    'bindings': <BindingsSection />,
    'persistence': <PersistenceSection />,

    // Troubleshooting
    'troubleshooting': <TroubleshootingSection />,
    'browser-issues': <BrowserIssuesSection />,
    'common-issues': <CommonIssuesSection />,
    'faq': <FAQSection />,
  };

  return (
    <article className="docs-article">
      {sections[activeSection] || <GettingStartedSection />}
    </article>
  );
}

// ============================================
// Getting Started Sections
// ============================================

function GettingStartedSection() {
  return (
    <Section id="getting-started">
      <H1>Local development with Localflare</H1>
      <P>
        Run your Worker, inspect its bindings in Studio and repeat local tests with your coding agent.
        Start in a trusted Wrangler project or use our <Link to="/docs/playground">sample playground</Link>.
      </P>
      <AgentSetup />
      <H2>Run it yourself</H2>
      <P>In the folder with your Wrangler configuration, run:</P>
      <CodeBlock title="Terminal">npx localflare</CodeBlock>
      <P>Already running a framework dev server? Use <Link to="/docs/cli-attach-mode">attach mode</Link> instead.</P>
      <H2>Check the result</H2>
      <P>Open the printed Studio URL. Confirm the project and expected binding names before inspecting a row, key or file. A successful connection alone does not verify your application.</P>
      <Callout type="warning">A locally running Worker can still call remote resources. Check your binding targets before sending requests or changing data.</Callout>
    </Section>
  );
}

function AgentGuide() {
  return (
    <Section id="agent-setup">
      <H1>Coding agent setup</H1>
      <P>Open your project in Claude Code, Codex, Cursor, or another coding agent with terminal access. Choose a task and give it the prompt below.</P>
      <AgentSetup />
      <H2>What your agent should do</H2>
      <Steps items={[
        { title: 'Confirm the target', content: 'Identify the Worker and state directory. Stop when a binding is remote, or if more than one project could match.' },
        { title: 'Choose a local session', content: 'Start Localflare for a standard Worker. For an existing compatible dev server, use attach with matching storage.' },
        { title: 'Verify the API and the app separately', content: 'Check health and binding names, then run an approved local smoke test. Expect a summary of passed, failed and skipped checks, plus the Studio link.' },
      ]} />
      <P>Read the <a href="/llms.txt">plain-text agent guide</a>. This uses the CLI and local HTTP API, not an MCP server. A prompt is not a permission boundary: review commands and keep sensitive payloads out of the agent context.</P>
      <H2>Inspect a session without Studio</H2>
      <P>With Localflare 0.6.0 or newer, check <Link to="/docs/cli-doctor">project diagnostics</Link> first. Then use the actual loopback port printed by Localflare. For example, for a launch on port 8787:</P>
      <CodeBlock title="Terminal">{`curl -i http://127.0.0.1:8787/__localflare/health
# Only if X-Localflare-Agent is /__localflare/agent:
curl -fsS http://127.0.0.1:8787/__localflare/agent`}</CodeBlock>
      <P>The version 1 report lists the Worker, launch or attach mode, and binding names with GET paths. It omits variables and resource IDs. Verify the destination and get permission before following a data path. Older clients lack this header; do not probe the new route on them.</P>
      <H2>Remote review</H2>
      <P>This separate prompt uses your agent’s existing authorized Cloudflare tools. Confirm the exact account, Worker and environment before a read-only comparison. Do not paste credentials into a chat or treat configuration parity as proof of a working deployment.</P>
    </Section>
  );
}

function PlaygroundGuide() {
  return (
    <Section id="playground">
      <H1>Sample playground</H1>
      <P>Use the <a href="https://github.com/rohanprasadofficial/localflare">Localflare repository</a> to try Studio with local, disposable fixtures. Run these commands at the repository root.</P>
      <CodeBlock title="Terminal 1">{`pnpm install --frozen-lockfile
pnpm playground`}</CodeBlock>
      <P>Wait for the launcher to print its Studio link. Leave it running, then run the checks in another terminal.</P>
      <CodeBlock title="Terminal 2">pnpm -s playground:check</CodeBlock>
      <P>Each run sends a uniquely tagged message to the sample queue, verifies its own D1 receipt, and prints JSON. A failed check returns a nonzero exit code. Add new checks to <Code>demo-app/scripts/check.mjs</Code>.</P>
      <Table headers={['Studio view', 'What to try']} rows={[
        ['D1', 'Browse users, posts and comments. Run a join or edit a sample row.'],
        ['KV', 'Compare CACHE and SESSIONS; try a prefix search or edit a value.'],
        ['R2', 'Open a nested file, upload a new one, then compare the three buckets.'],
        ['Durable Objects', 'Open the sample counter and send /increment, then read /storage.'],
        ['Queues', 'Send a test message to TASKS and check its receipt in D1.'],
        ['Network and logs', 'Run the checks again and compare successful requests with the intentional 404.'],
        ['Workers AI', 'Try chat, streaming text, a tool call, embeddings and a simulated rate limit from the playground overview.'],
        ['Analytics', 'Use the built-in sample dashboards. These are mock results, not account metrics.'],
      ]} />
      <H2>Test AI responses without inference</H2>
      <P>Open a scenario in Studio or request a fixture directly. Only the disposable playground configuration enables these routes. The sample returns fixed responses without calling a model or executing tools.</P>
      <P>Agents can read <Code>workersAI.scenarios</Code> from the sample’s <Code>GET /api</Code> response to discover expected statuses, stream completion and invalid arguments. Require <Code>workersAI.mocked</Code> before testing.</P>
      <CodeBlock title="Terminal">{`curl http://127.0.0.1:8799/api/ai/chat
curl -N http://127.0.0.1:8799/api/ai/stream
curl http://127.0.0.1:8799/api/ai/tool
curl http://127.0.0.1:8799/api/ai/embedding
curl -i http://127.0.0.1:8799/api/ai/rate-limit
curl -i http://127.0.0.1:8799/api/ai/timeout
curl http://127.0.0.1:8799/api/ai/bad-tool
curl -N http://127.0.0.1:8799/api/ai/interrupted`}</CodeBlock>
      <P>The timeout returns an immediate 504. The invalid tool call omits the required order ID. The interrupted stream ends without a <Code>[DONE]</Code> frame, so clients should not mark the response complete.</P>
      <P>Use the two 384-element vectors to check shape, not similarity. Check <Code>Retry-After</Code> on the 429 response. Real <a href="https://developers.cloudflare.com/workers-ai/configuration/bindings/">Workers AI inference</a> is remote even during local development and can incur charges. The playground does not intercept your app’s binding calls.</P>
      <Callout type="info">Stop the launcher with Ctrl+C. Restart for fresh Worker storage. Studio preferences and analytics dashboards live in the browser separately. Cloud credentials and deployments are not part of this exercise.</Callout>
    </Section>
  );
}

function InstallationSection() {
  return (
    <Section id="installation">
      <H1>Installation</H1>
      <P>You can install Localflare globally or use npx to run it directly.</P>

      <H2>Run without a global install</H2>
      <CodeBlock title="Terminal">npx localflare</CodeBlock>
      <H2>Global installation</H2>
      <CodeBlock title="Terminal">{`# Using npm
npm install -g localflare

# Using pnpm
pnpm add -g localflare

# Using yarn
yarn global add localflare`}</CodeBlock>

      <H2>Requirements</H2>
      <Table
        headers={['Requirement', 'Version']}
        rows={[
          ['Node.js', 'Use an active LTS release supported by your Wrangler version.'],
          ['Wrangler', 'Use the version installed in your Worker project.'],
        ]}
      />
    </Section>
  );
}

function QuickStartSection() {
  return (
    <Section id="quick-start">
      <H1>Quick Start</H1>
      <P>Get up and running in seconds with these simple steps.</P>

      <Steps items={[
        {
          title: 'Navigate to your Worker project',
          content: 'Go to the directory containing wrangler.toml, wrangler.json or wrangler.jsonc.'
        },
        {
          title: 'Run Localflare',
          content: <Code>npx localflare</Code>
        },
        {
          title: 'Dashboard opens automatically',
          content: 'The dashboard opens at studio.localflare.dev'
        },
      ]} />

      <CodeBlock title="Terminal">{`cd my-worker-project
npx localflare

# Output:
# ◓ Localflare
# Local development and testing for Cloudflare Workers
#
# 👀 Detected: /path/to/wrangler.toml
# 🔗 Linking bindings:
#    - DB (D1)
#    - CACHE (KV)
#    - BUCKET (R2)
#
# ✓ Development environment is running!
# YOUR APP:   http://localhost:8787
# API:        http://localhost:8787/__localflare/*`}</CodeBlock>

      <Callout type="tip">
        Check the detected bindings against your project. See <Link to="/docs/cli-commands">CLI commands</Link> for custom dev workflows.
      </Callout>
    </Section>
  );
}

function ConfigurationSection() {
  return (
    <Section id="configuration">
      <H1>Configuration</H1>
      <P>
        Localflare looks for <Code>wrangler.toml</Code>, <Code>wrangler.json</Code>, then <Code>wrangler.jsonc</Code> in the current directory.
        For projects with only <Code>cloudflare.config.ts</Code>, use Cloudflare’s <a href="https://developers.cloudflare.com/workers/local-development/local-explorer/">Local Explorer</a>.
      </P>

      <H2>Custom Config Path</H2>
      <P>If your config file is in a different location:</P>
      <CodeBlock title="Terminal">{`localflare ./path/to/wrangler.toml`}</CodeBlock>

      <H2>Port Configuration</H2>
      <P>Change the default worker port:</P>
      <CodeBlock title="Terminal">{`# Custom worker port
localflare --port 3000`}</CodeBlock>

      <H2>Passing Wrangler Options</H2>
      <P>Use <Code>--</Code> to pass options directly to wrangler:</P>
      <CodeBlock title="Terminal">{`# Disable remote bindings
localflare -- --local

# Combine options
localflare --port 9000 -- --local`}</CodeBlock>
      <P>For named environments, use <Link to="/docs/cli-attach-mode">attach mode</Link>. Forwarding <Code>--env</Code> after the separator does not reliably select the application Worker.</P>

      <H2>Data Persistence</H2>
      <P>
        Localflare uses the standard wrangler state directory at <Code>.wrangler/state/</Code>.
        Your data persists automatically between sessions.
      </P>
      <Callout type="info">
        The <Code>.wrangler/</Code> directory is typically gitignored. Add it to your <Code>.gitignore</Code> if not already present.
      </Callout>
    </Section>
  );
}

// ============================================
// D1 Database Sections
// ============================================

function D1Section() {
  return (
    <Section id="d1">
      <H1>D1 Database</H1>
      <P>
        Localflare provides a full-featured interface for working with D1 databases locally.
        Browse tables, run SQL queries, and edit data with ease.
      </P>
      <List items={[
        'SQL editor with syntax highlighting',
        'Table browser with column information',
        'Inline data editing and CRUD operations',
        'Query history and saved queries',
      ]} />
    </Section>
  );
}

function D1OverviewSection() {
  return (
    <Section id="d1-overview">
      <H1>D1 Overview</H1>
      <P>
        D1 is Cloudflare's native serverless SQL database. Localflare provides a visual interface
        to interact with your D1 databases during local development.
      </P>

      <H2>Features</H2>
      <Table
        headers={['Feature', 'Description']}
        rows={[
          ['SQL Editor', 'Write and execute SQL queries with syntax highlighting'],
          ['Table Browser', 'View all tables, columns, and row counts'],
          ['Data Editing', 'Insert, update, and delete rows inline'],
          ['Schema Viewer', 'Inspect table schemas and indexes'],
          ['Export', 'Export query results as CSV or JSON'],
        ]}
      />

      <H2>Binding Configuration</H2>
      <P>Your D1 databases are configured in <Code>wrangler.toml</Code>:</P>
      <CodeBlock title="wrangler.toml">{`[[d1_databases]]
binding = "DB"
database_name = "my-database"
database_id = "xxxx-xxxx-xxxx-xxxx"`}</CodeBlock>
    </Section>
  );
}

function D1SqlEditorSection() {
  return (
    <Section id="d1-sql-editor">
      <H1>SQL Editor</H1>
      <P>
        The SQL editor provides a powerful interface for writing and executing queries against
        your D1 databases.
      </P>

      <H2>Features</H2>
      <List items={[
        'Syntax highlighting for SQL',
        'Auto-completion for table and column names',
        'Query history with quick access to previous queries',
        'Multiple result tabs for comparison',
        'Export results to CSV or JSON',
      ]} />

      <H2>Keyboard Shortcuts</H2>
      <Table
        headers={['Shortcut', 'Action']}
        rows={[
          ['Cmd/Ctrl + Enter', 'Execute query'],
          ['Cmd/Ctrl + S', 'Save query'],
          ['Cmd/Ctrl + /','Toggle comment'],
        ]}
      />

      <H2>Example Queries</H2>
      <CodeBlock title="SQL">{`-- List all tables
SELECT name FROM sqlite_master WHERE type='table';

-- Query with pagination
SELECT * FROM users LIMIT 10 OFFSET 0;

-- Join example
SELECT u.name, o.total
FROM users u
JOIN orders o ON u.id = o.user_id;`}</CodeBlock>
    </Section>
  );
}

function D1TableBrowserSection() {
  return (
    <Section id="d1-table-browser">
      <H1>Table Browser</H1>
      <P>
        The table browser provides a visual overview of your database structure and data.
      </P>

      <H2>Table List</H2>
      <P>View all tables in your database with:</P>
      <List items={[
        'Table name and row count',
        'Column names and types',
        'Primary key indicators',
        'Quick actions (view data, edit schema)',
      ]} />

      <H2>Column Information</H2>
      <Table
        headers={['Property', 'Description']}
        rows={[
          ['Name', 'Column identifier'],
          ['Type', 'SQLite data type (TEXT, INTEGER, REAL, BLOB)'],
          ['Nullable', 'Whether NULL values are allowed'],
          ['Default', 'Default value if any'],
          ['Primary Key', 'Part of primary key'],
        ]}
      />
    </Section>
  );
}

function D1DataEditingSection() {
  return (
    <Section id="d1-data-editing">
      <H1>Data Editing</H1>
      <P>
        Edit your D1 data directly in the dashboard without writing SQL queries.
      </P>

      <H2>Inline Editing</H2>
      <Steps items={[
        { title: 'Click on a cell', content: 'The cell becomes editable' },
        { title: 'Make your changes', content: 'Edit the value directly' },
        { title: 'Press Enter or click away', content: 'Changes are saved automatically' },
      ]} />

      <H2>Adding Rows</H2>
      <P>Click the "Add Row" button to insert a new record. Fill in the values and save.</P>

      <H2>Deleting Rows</H2>
      <P>Select rows using the checkbox and click "Delete Selected" to remove them.</P>

      <Callout type="warning">
        Deletions are permanent. Make sure you have backups of important data.
      </Callout>
    </Section>
  );
}

// ============================================
// KV Storage Sections
// ============================================

function KVSection() {
  return (
    <Section id="kv">
      <H1>KV Storage</H1>
      <P>
        Browse, edit, and manage your KV namespaces with Localflare's KV browser.
      </P>
    </Section>
  );
}

function KVOverviewSection() {
  return (
    <Section id="kv-overview">
      <H1>KV Overview</H1>
      <P>
        Workers KV is a global, low-latency key-value data store. Localflare provides a visual
        interface for managing your KV data during development.
      </P>

      <H2>Features</H2>
      <List items={[
        'Browse all keys in a namespace',
        'View and edit values (text, JSON, binary)',
        'Set expiration (TTL) on keys',
        'Bulk delete operations',
        'Search and filter keys',
      ]} />

      <H2>Binding Configuration</H2>
      <CodeBlock title="wrangler.toml">{`[[kv_namespaces]]
binding = "MY_KV"
id = "xxxx-xxxx-xxxx-xxxx"`}</CodeBlock>
    </Section>
  );
}

function KVBrowserSection() {
  return (
    <Section id="kv-browser">
      <H1>Key Browser</H1>
      <P>
        The key browser shows all keys in your KV namespace with their values and metadata.
      </P>

      <H2>Key List</H2>
      <Table
        headers={['Column', 'Description']}
        rows={[
          ['Key', 'The unique identifier for the value'],
          ['Value Preview', 'First 100 characters of the value'],
          ['Expiration', 'TTL if set, or "Never"'],
          ['Metadata', 'Custom metadata attached to the key'],
        ]}
      />

      <H2>Searching Keys</H2>
      <P>Use the search box to filter keys by prefix. KV uses prefix matching, so searching for
      "user:" will find "user:123", "user:456", etc.</P>
    </Section>
  );
}

function KVOperationsSection() {
  return (
    <Section id="kv-operations">
      <H1>KV Operations</H1>

      <H2>Create Key</H2>
      <Steps items={[
        { title: 'Click "Add Key"', content: 'Opens the create dialog' },
        { title: 'Enter key name', content: 'Must be unique in the namespace' },
        { title: 'Enter value', content: 'Text, JSON, or upload a file' },
        { title: 'Set expiration (optional)', content: 'TTL in seconds' },
        { title: 'Click Save', content: 'Key is created' },
      ]} />

      <H2>Edit Key</H2>
      <P>Click on a key to open the editor. Make changes and save.</P>

      <H2>Delete Keys</H2>
      <P>Select keys with checkboxes and click "Delete Selected", or click the delete icon on individual keys.</P>

      <Callout type="tip">
        You can store JSON objects as values. The editor will format and validate JSON automatically.
      </Callout>
    </Section>
  );
}

// ============================================
// R2 Buckets Sections
// ============================================

function R2Section() {
  return (
    <Section id="r2">
      <H1>R2 Buckets</H1>
      <P>
        Manage your R2 object storage with Localflare's file manager interface.
      </P>
    </Section>
  );
}

function R2OverviewSection() {
  return (
    <Section id="r2-overview">
      <H1>R2 Overview</H1>
      <P>
        R2 is Cloudflare's object storage service, compatible with the S3 API. Localflare provides
        a visual file manager for working with R2 buckets locally.
      </P>

      <H2>Features</H2>
      <List items={[
        'File browser with folder navigation',
        'Upload files with drag-and-drop',
        'Download files directly',
        'Preview images and text files',
        'View and edit object metadata',
      ]} />

      <H2>Binding Configuration</H2>
      <CodeBlock title="wrangler.toml">{`[[r2_buckets]]
binding = "MY_BUCKET"
bucket_name = "my-bucket"`}</CodeBlock>
    </Section>
  );
}

function R2FileManagerSection() {
  return (
    <Section id="r2-file-manager">
      <H1>File Manager</H1>
      <P>
        Navigate your R2 bucket like a file system with the visual file manager.
      </P>

      <H2>Navigation</H2>
      <List items={[
        'Click folders to navigate into them',
        'Use breadcrumbs to go back',
        'Search for files by name',
        'Sort by name, size, or modified date',
      ]} />

      <H2>File Preview</H2>
      <P>Click on a file to preview its contents:</P>
      <List items={[
        'Images: Visual preview',
        'Text/JSON/Code: Syntax-highlighted view',
        'Other: Download option',
      ]} />
    </Section>
  );
}

function R2UploadsSection() {
  return (
    <Section id="r2-uploads">
      <H1>Uploads & Downloads</H1>

      <H2>Uploading Files</H2>
      <List items={[
        'Drag and drop files onto the file manager',
        'Click "Upload" button to select files',
        'Upload multiple files at once',
        'Create folders to organize files',
      ]} />

      <H2>Downloading Files</H2>
      <P>Click the download icon on any file to download it to your computer.</P>

      <H2>Bulk Operations</H2>
      <P>Select multiple files with checkboxes to:</P>
      <List items={[
        'Download as ZIP',
        'Delete multiple files',
        'Move to another folder',
      ]} />
    </Section>
  );
}

// ============================================
// Durable Objects Sections
// ============================================

function DurableObjectsSection() {
  return (
    <Section id="durable-objects">
      <H1>Durable Objects</H1>
      <P>
        Inspect and interact with your Durable Object instances in Localflare.
      </P>
    </Section>
  );
}

function DOOverviewSection() {
  return (
    <Section id="do-overview">
      <H1>Durable Objects Overview</H1>
      <P>
        Durable Objects provide strongly consistent storage and coordination for your Workers.
        Use a known name to inspect a local instance through the routes your class implements.
      </P>

      <H2>Features</H2>
      <List items={[
        'Look up an instance by name',
        'Send a test request and inspect its response',
        'Inspect stored state if the object provides a development-only endpoint',
      ]} />

      <H2>Binding Configuration</H2>
      <CodeBlock title="wrangler.toml">{`[durable_objects]
bindings = [
  { name = "MY_DO", class_name = "MyDurableObject" }
]

[[migrations]]
tag = "v1"
new_classes = ["MyDurableObject"]`}</CodeBlock>
    </Section>
  );
}

function DOInstancesSection() {
  return (
    <Section id="do-instances">
      <H1>Instance lookup</H1>
      <P>
        Local bindings cannot enumerate every active object. Studio can show objects opened through
        this session. Use the same name to reopen an object, even if the list is empty.
      </P>

      <H2>Instance Information</H2>
      <Table
        headers={['Property', 'Description']}
        rows={[
          ['ID', 'Unique identifier (hex string)'],
          ['Name', 'Optional name if created with idFromName()'],
          ['Class', 'The DO class name'],
        ]}
      />
    </Section>
  );
}

function DOStateSection() {
  return (
    <Section id="do-state">
      <H1>State Inspection</H1>
      <P>
        Open a known local instance and choose <strong>Inspect storage</strong>. Studio calls the selected
        object’s <Code>GET /storage</Code> handler once and shows its JSON response. Choose <strong>Refresh snapshot</strong> to read it again or <strong>Hide</strong> to clear the view.
      </P>
      <P>In the sample playground, send <Code>/increment</Code> to the counter, then inspect it. Older versions of Studio can send <Code>GET /storage</Code> in the request panel. Studio does not scan database files or execute SQL against your object.</P>

      <Callout type="warning">
        This invokes application code. Only inspect a trusted local handler that returns a limited, read-only projection. Do not expose private state or a debug route in production.
      </Callout>
    </Section>
  );
}

// ============================================
// Queues Sections
// ============================================

function QueuesSection() {
  return (
    <Section id="queues">
      <H1>Queues</H1>
      <P>
        Monitor and test your Cloudflare Queues with Localflare's queue inspector.
      </P>
    </Section>
  );
}

function QueuesOverviewSection() {
  return (
    <Section id="queues-overview">
      <H1>Queues Overview</H1>
      <P>
        Cloudflare Queues enable asynchronous message processing. Localflare provides tools
        to monitor queue activity and send test messages.
      </P>

      <H2>Features</H2>
      <List items={[
        'View configured queue bindings',
        'Send test messages to queues',
        'Check your consumer logs or application data to confirm processing',
      ]} />

      <H2>Binding Configuration</H2>
      <CodeBlock title="wrangler.toml">{`[[queues.producers]]
queue = "my-queue"
binding = "MY_QUEUE"

[[queues.consumers]]
queue = "my-queue"
max_batch_size = 10
max_batch_timeout = 30`}</CodeBlock>

      <Callout type="tip">
        Use default mode to run the producer and consumer together. A separate attach process does not necessarily share the live queue.
      </Callout>
    </Section>
  );
}

function QueuesMessagesSection() {
  return (
    <Section id="queues-messages">
      <H1>Queue bindings</H1>
      <P>
        View your queue bindings and send test messages.
      </P>

      <H2>Queue Information</H2>
      <Table
        headers={['Property', 'Description']}
        rows={[
          ['Binding', 'The binding name in your code'],
          ['Queue', 'The queue name'],
          ['Type', 'Producer or Consumer'],
        ]}
      />
    </Section>
  );
}

function QueuesTestingSection() {
  return (
    <Section id="queues-testing">
      <H1>Testing Messages</H1>
      <P>
        Send test messages to your queues to verify your consumer logic.
      </P>

      <Steps items={[
        { title: 'Select a queue', content: 'Choose from your configured producer bindings' },
        { title: 'Enter message body', content: 'JSON or plain text' },
        { title: 'Click Send', content: 'Message is sent to the queue' },
        { title: 'Monitor processing', content: 'Watch your consumer handle the message' },
      ]} />

      <CodeBlock title="Example Message">{`{
  "type": "order.created",
  "orderId": "12345",
  "items": ["item1", "item2"]
}`}</CodeBlock>

      <Callout type="info">
        A send only confirms that the producer accepted the message. Check the consumer separately. The playground writes receipts to the <Code>queue_receipts</Code> table.
      </Callout>
    </Section>
  );
}

// ============================================
// CLI Reference Sections
// ============================================

function CLISection() {
  return (
    <Section id="cli">
      <H1>CLI Reference</H1>
      <P>
        Complete reference for the Localflare command-line interface.
      </P>
    </Section>
  );
}

function CLICommandsSection() {
  return (
    <Section id="cli-commands">
      <H1>Commands</H1>

      <H2>localflare (default)</H2>
      <P>Start the Localflare development server with your worker.</P>
      <CodeBlock title="Terminal">{`localflare [configPath] [options] [-- wrangler-options]`}</CodeBlock>

      <H3>Arguments</H3>
      <Table
        headers={['Argument', 'Description']}
        rows={[
          ['configPath', 'Path to wrangler.toml (optional, auto-detected)'],
          ['-- wrangler-options', 'Options to pass directly to wrangler'],
        ]}
      />

      <Callout type="info">
        This is the recommended way to use Localflare for standard Cloudflare Worker projects.
        It runs <Code>wrangler dev</Code> under the hood with both your worker and the Localflare API.
      </Callout>

      <H2>localflare attach</H2>
      <P>Run Localflare API alongside an existing dev server. See the <strong>Attach Mode</strong> section for details.</P>
      <CodeBlock title="Terminal">{`localflare attach [configPath] [options]`}</CodeBlock>
      <H2>localflare doctor</H2>
      <P>Use <Link to="/docs/cli-doctor">project diagnostics</Link> to check a target before starting Localflare.</P>
    </Section>
  );
}

function DoctorSection() {
  return (
    <Section id="cli-doctor">
      <H1>Project diagnostics</H1>
      <P>Available since Localflare 0.6.0. Run the read-only doctor from a Worker package to check expected state paths, account conflicts and remote binding risks before starting a session.</P>
      <CodeBlock title="Terminal">{`localflare doctor --json
localflare doctor --env test --persist-to ../../.wrangler/state
localflare doctor --url http://localhost:5173 --worker web --json`}</CodeBlock>
      <P>If your CLI lists <Code>--workspace</Code> in doctor help, run <Code>localflare doctor --workspace ./apps --json</Code> to list each Worker separately. It reports duplicate names and shared bindings without merging configs or starting applications.</P>
      <P>The optional URL reads the running server’s <a href="https://developers.cloudflare.com/workers/local-development/local-explorer/">Local Explorer</a> registry over loopback. This requires Wrangler 4.118.0+ or the Cloudflare Vite plugin 1.50.0+, including sessions started by <Code>cf dev</Code>. It skips peers and never executes <Code>cloudflare.config.ts</Code>. Select a single Worker if your session has multiple entries.</P>
      <Table headers={['Status', 'Meaning']} rows={[
        ['ok', 'No problem detected by these checks. This does not prove storage identity or offline operation.'],
        ['review', 'Check hints for other state roots, mismatches or remote services before proceeding.'],
        ['error', 'The check could not run. Check the file, environment and dev server URL.'],
      ]} />
      <Callout type="warning">A local Worker can call remote services. Workers AI and Vectorize have no built-in local simulation. Use the <Link to="/docs/playground">sample fixtures</Link> for offline response tests.</Callout>
    </Section>
  );
}

function CLIAttachModeSection() {
  return (
    <Section id="cli-attach-mode">
      <H1>Attach Mode</H1>
      <P>
        Attach mode runs the Localflare API as a standalone worker, separate from your main dev server.
        This is useful for projects with custom dev workflows that don't use <Code>wrangler dev</Code> directly.
      </P>

      <Callout type="warning">
        Verify the persistence directory before editing data. In a monorepo, your dev server may write to the workspace root instead of the Worker package.
      </Callout>

      <H2>Named environments</H2>
      <P>Check <Code>localflare attach --help</Code> for <Code>--env</Code> first. Start your app in the intended local environment, then attach from a second terminal. Match the persistence directory as well as the environment.</P>
      <CodeBlock title="Terminal">{`# Terminal 1
npx wrangler dev --env staging --local

# Terminal 2
localflare attach --env staging --no-open`}</CodeBlock>
      <P>Named attach uses only the selected environment’s bindings and variables. It does not start another copy of your app or select an environment for a running server.</P>

      <H2 id="vite-and-pages">Vite and Cloudflare Pages</H2>
      <P>For a Worker with built assets in <Code>assets.directory</Code>, use normal launch. With the Cloudflare Vite plugin, the source configuration may omit the directory. Keep Vite running so it can serve the app, deep links and hot updates.</P>
      <CodeBlock title="Cloudflare Vite plugin">{`# Terminal 1: use your project's dev script
pnpm dev

# Terminal 2: from the same Worker package
npx localflare attach --no-open`}</CodeBlock>
      <P>For Hono on Pages, use a Wrangler configuration with <Code>pages_build_output_dir</Code> and a built Pages app. Pages and Localflare both default to port 8788, so choose a separate API port:</P>
      <CodeBlock title="Cloudflare Pages">{`# Terminal 1
npx wrangler pages dev

# Terminal 2
npx localflare attach --port 8789 --no-open`}</CodeBlock>
      <P>Keep browsing the application at the original dev server URL. The attach port serves the Localflare API, not your app. Open the printed Studio URL. If Pages already uses 8788, newer CLIs try 8789 automatically unless you set a port. The explicit command above also works with 0.6.0.</P>
      <P>Localflare reads binding declarations from the Wrangler file, not Pages command-line flags or Vite plugin code. Match the app’s persistence directory. If bindings are missing in Pages before you attach, check that the nearest <Code>package.json</Code> belongs to the Pages app, not a parent workspace.</P>

      <H2>When to Use Attach Mode</H2>
      <List items={[
        <>Projects using <Code>opennext dev</Code> (Next.js on Workers)</>,
        <>Projects using <Code>nuxt dev</Code> (Nuxt on Workers)</>,
        'Projects with custom build/dev pipelines',
        'When you need to run your dev server separately',
        'When the default mode has compatibility issues with your setup',
      ]} />

      <H2>How It Works</H2>
      <Steps items={[
        {
          title: 'Terminal 1: Your dev server',
          content: <>Run your normal dev command: <Code>pnpm dev</Code>, <Code>opennext dev</Code>, <Code>wrangler dev</Code>, etc.</>
        },
        {
          title: 'Terminal 2: Localflare attach',
          content: <>Run <Code>npx localflare attach</Code> on a separate API port</>
        },
        {
          title: 'Shared state directory',
          content: <>Match the app’s persistence path. Use <Code>--persist-to</Code> before any <Code>--</Code> separator, relative to the directory where you run Localflare. Identical D1 IDs in different directories can contain different rows.</>
        },
        {
          title: 'Dashboard connects',
          content: 'The dashboard connects to the port in the Studio link printed by the CLI.'
        },
      ]} />

      <H2>Usage</H2>
      <CodeBlock title="Terminal">{`# Terminal 1: Start your dev server
pnpm dev
# or: opennext dev
# or: wrangler dev
# or: nuxt dev

# Terminal 2: Start Localflare API
npx localflare attach

# From apps/web when the app persists at the workspace root
npx localflare attach --persist-to ../../.wrangler/state

# With custom port
npx localflare attach --port 9000

# With specific config
npx localflare attach ./path/to/wrangler.toml`}</CodeBlock>

      <H2>Options</H2>
      <Table
        headers={['Option', 'Description', 'Default']}
        rows={[
          ['-p, --port', 'Port for Localflare API', '8788; use 8789 if Pages uses 8788'],
          ['-e, --env', 'Named local Wrangler environment, when supported', 'Top level'],
          ['--persist-to', 'Shared storage directory', '.wrangler/state'],
          ['--no-open', "Don't open browser", 'false'],
          ['--dev', 'Use local dashboard (localhost:5174)', 'false'],
        ]}
      />

      <H2>Example: OpenNext Project</H2>
      <CodeBlock title="Terminal">{`# Terminal 1
cd my-nextjs-project
opennext dev

# Terminal 2
cd my-nextjs-project
npx localflare attach

# Dashboard opens at studio.localflare.dev?port=8788
# Your Next.js app runs at localhost:8787
# Both share the same D1/KV/R2 data`}</CodeBlock>

      <Callout type="tip">
        The key requirement is that your dev server writes to <Code>.wrangler/state</Code> in the same
        location. Most wrangler-based tools do this automatically.
      </Callout>
    </Section>
  );
}

function CLIOptionsSection() {
  return (
    <Section id="cli-options">
      <H1>CLI Options</H1>

      <Table
        headers={['Option', 'Alias', 'Description', 'Default']}
        rows={[
          ['-p, --port', '-p', 'Worker port', '8787'],
          ['-v, --verbose', '-v', 'Verbose output', 'false'],
          ['--no-open', '', 'Don\'t open browser', 'false'],
          ['--no-tui', '', 'Disable TUI output', 'false'],
          ['--dev', '', 'Use local dashboard', 'false'],
          ['--persist-to', '', 'Custom persistence directory', '.wrangler/state'],
          ['-h, --help', '-h', 'Display help', ''],
          ['--version', '', 'Display version', ''],
        ]}
      />

      <H2>Passing Wrangler Options</H2>
      <P>Use <Code>--</Code> to pass options to wrangler:</P>
      <CodeBlock title="Terminal">{`# Force local binding connections
localflare -- --local --ip 127.0.0.1`}</CodeBlock>
      <P>Use <Link to="/docs/cli-attach-mode">named attach</Link> for environment selection, not Wrangler passthrough.</P>
    </Section>
  );
}

function CLIExamplesSection() {
  return (
    <Section id="cli-examples">
      <H1>CLI Examples</H1>

      <CodeBlock title="Basic usage">{`# Start with defaults
localflare

# Custom config path
localflare ./config/wrangler.toml

# Custom port
localflare --port 3000

# Verbose output
localflare -v

# Don't open browser
localflare --no-open

# Inspect the staging configuration
localflare doctor --env staging --json

# Combine options
localflare --port 9000 --no-open -- --local`}</CodeBlock>
    </Section>
  );
}

// ============================================
// Advanced Sections
// ============================================

function AdvancedSection() {
  return (
    <Section id="advanced">
      <H1>Advanced Topics</H1>
      <P>
        Deep dive into Localflare's architecture, requirements, and advanced features.
      </P>
    </Section>
  );
}

function RequirementsSection() {
  return (
    <Section id="requirements">
      <H1>Requirements & Compatibility</H1>
      <P>
        Localflare is designed for <strong>Cloudflare Workers projects</strong> that use wrangler
        for local development. Understanding the requirements helps you get the most out of Localflare.
      </P>

      <H2>Core Requirement</H2>
      <Callout type="warning">
        <strong>Localflare requires wrangler dev</strong> - Your project must use <Code>wrangler dev</Code> (directly or indirectly)
        for local development. Localflare runs alongside wrangler to access your Worker bindings.
      </Callout>

      <H2>Supported Project Types</H2>
      <Table
        headers={['Project Type', 'Support', 'Command']}
        rows={[
          ['Standard Cloudflare Workers', 'Full', 'npx localflare'],
          ['Hono on Workers', 'Full', 'npx localflare'],
          ['Cloudflare Vite plugin', 'Attach Mode', 'npx localflare attach'],
          ['Hono on Pages', 'Attach Mode', 'npx localflare attach --port 8789'],
          ['Remix on Workers', 'Full', 'npx localflare'],
          ['Astro on Workers', 'Full', 'npx localflare'],
          ['SvelteKit on Workers', 'Full', 'npx localflare'],
          ['OpenNext (Next.js)', 'Attach Mode', 'npx localflare attach'],
          ['Nuxt on Workers', 'Attach Mode', 'npx localflare attach'],
          ['Custom wrangler setups', 'Attach Mode', 'npx localflare attach'],
        ]}
      />

      <H2>Not Supported</H2>
      <List items={[
        <>Projects with only <Code>cloudflare.config.ts</Code>. Use <a href="https://developers.cloudflare.com/workers/local-development/local-explorer/">Local Explorer</a> with <Code>cf dev</Code>.</>,
        <>Pure Node.js projects without Workers (use <Code>better-sqlite3</Code> directly)</>,
        'Projects that only use Cloudflare in production (no local wrangler dev)',
        'Projects using only remote/deployed Workers (no local development)',
        <>Plain <Code>next dev</Code> or <Code>vite dev</Code> without wrangler integration</>,
      ]} />

      <H2>How to Check Compatibility</H2>
      <P>Your project is compatible if:</P>
      <List items={[
        <>You have a <Code>wrangler.toml</Code>, <Code>wrangler.json</Code>, or <Code>wrangler.jsonc</Code> file</>,
        <>Running <Code>wrangler dev</Code> starts your local development server</>,
        'Your bindings (D1, KV, R2, etc.) work locally during development',
      ]} />

      <H2>Choosing the Right Mode</H2>
      <H3>Default Mode (recommended for most projects)</H3>
      <P>
        Use default mode when your project uses <Code>wrangler dev</Code> as the main dev command,
        or when your framework's dev command wraps wrangler internally.
      </P>
      <CodeBlock title="Terminal">{`# Your dev script uses wrangler dev
npx localflare

# Or if you normally run:
# wrangler dev
# Then just use localflare instead`}</CodeBlock>

      <H3>Attach Mode (for custom dev workflows)</H3>
      <P>
        Use attach mode when your project has a custom dev command that runs wrangler differently,
        or when you need to run your dev server and Localflare separately.
      </P>
      <CodeBlock title="Terminal">{`# Terminal 1: Your custom dev command
pnpm dev  # or opennext dev, nuxt dev, etc.

# Terminal 2: Localflare API
npx localflare attach`}</CodeBlock>

      <Callout type="tip">
        If you're unsure which mode to use, try the default mode first. If it doesn't work
        with your setup, switch to attach mode.
      </Callout>
    </Section>
  );
}

function ArchitectureSection() {
  return (
    <Section id="architecture">
      <H1>Architecture</H1>
      <P>
        Localflare uses a sidecar architecture, running an API worker alongside your worker in the same wrangler process.
      </P>

      <CodeBlock title="Architecture Diagram">{`Single wrangler dev Process
├─────────────────────────────────────────┤
│                                         │
│  ┌─────────────┐    ┌─────────────────┐ │
│  │ Your Worker │    │ Localflare API  │ │
│  │  (port)     │◄───│ (/__localflare) │ │
│  └─────────────┘    └─────────────────┘ │
│         │                   │           │
│         └─────────┬─────────┘           │
│                   ▼                     │
│         ┌─────────────────┐             │
│         │ Shared Bindings │             │
│         │ D1, KV, R2, DO  │             │
│         │ Queues, Vars    │             │
│         └─────────────────┘             │
│                   │                     │
│                   ▼                     │
│         ┌─────────────────┐             │
│         │ .wrangler/state │             │
│         │ (persisted)     │             │
│         └─────────────────┘             │
└─────────────────────────────────────────┘

        ┌─────────────────────┐
        │    Dashboard UI     │
        │ studio.localflare.dev│
        │                     │
        │ Connects to:        │
        │ localhost/__localflare│
        └─────────────────────┘`}</CodeBlock>

      <H2>Key Benefits</H2>
      <List items={[
        'Shared Bindings: Both workers access the same D1, KV, R2, and Queue instances',
        'Queue Messages Work: Send messages that your consumer actually processes',
        'Zero Code Changes: Your worker code stays completely untouched',
        'Framework Agnostic: Works with any framework that runs on Workers',
      ]} />

      <H2>How It Works</H2>
      <Steps items={[
        { title: 'CLI detects wrangler.toml', content: 'Reads your binding configuration' },
        { title: 'Generates shadow config', content: 'Creates .localflare/wrangler.toml with same binding IDs' },
        { title: 'Spawns wrangler with both configs', content: 'wrangler dev -c .localflare/wrangler.toml -c wrangler.toml' },
        { title: 'Bindings are shared', content: 'Same IDs = same instances in workerd' },
        { title: 'API handles /__localflare/*', content: 'Proxies everything else to your worker' },
      ]} />
    </Section>
  );
}

function BindingsSection() {
  return (
    <Section id="bindings">
      <H1>Supported Bindings</H1>
      <P>
        Localflare supports all major Cloudflare bindings through the sidecar architecture.
      </P>

      <Table
        headers={['Binding', 'Support', 'Dashboard Features']}
        rows={[
          ['D1', 'Full', 'SQL editor, table browser, data CRUD'],
          ['KV', 'Full', 'Key browser, value editor, bulk operations'],
          ['R2', 'Full', 'File browser, upload/download, metadata'],
          ['Durable Objects', 'Partial', 'Known instances and application-defined endpoints'],
          ['Queues', 'Producer', 'Send test messages; confirm delivery separately'],
          ['Service Bindings', 'Full', 'Automatic proxying'],
        ]}
      />
    </Section>
  );
}

function PersistenceSection() {
  return (
    <Section id="persistence">
      <H1>Data Persistence</H1>
      <P>
        Localflare uses wrangler's standard state directory for persistence.
      </P>

      <H2>Storage Location</H2>
      <P>Data is stored in <Code>.wrangler/state/</Code> in your project directory by default:</P>
      <CodeBlock>{`.wrangler/
└── state/
    └── v3/
        ├── d1/           # D1 database files
        ├── kv/           # KV namespace data
        ├── r2/           # R2 bucket objects
        └── do/           # Durable Object state`}</CodeBlock>

      <H2>Custom Persistence Directory</H2>
      <P>Use the <Code>--persist-to</Code> option to specify a custom directory:</P>
      <CodeBlock title="Terminal">{`# Use relative path
localflare --persist-to ./my-data

# Use absolute path
localflare --persist-to /tmp/localflare-data
`}
</CodeBlock>

      <H2>Sharing Data with wrangler dev</H2>
      <P>
        Because Localflare uses the same state directory as wrangler, your data is shared
        between <Code>localflare</Code> and <Code>wrangler dev</Code>.
      </P>

      <H2>Testing with fresh data</H2>
      <P>Choose a new directory instead of deleting an existing database:</P>
      <CodeBlock title="Terminal">npx localflare --persist-to .wrangler/new-test</CodeBlock>

      <Callout type="tip">
        The <Code>.wrangler/</Code> directory is typically gitignored by default.
      </Callout>
    </Section>
  );
}

// ============================================
// Cloud Mode Sections
// ============================================

function CloudModeSection() {
  return (
    <Section id="cloud-mode">
      <H1>Cloud Mode</H1>
      <P>
        Cloud Mode uses live Cloudflare resources. It is separate from the local playground and the agent’s read-only configuration review.
      </P>
      <Callout type="warning">
        Hosted Studio lacks a <a href="https://github.com/rohanprasadofficial/localflare/issues/59">Cloud Mode connector</a>. Do not enter credentials there. Cloud Mode requires the Studio development server with its API proxy and a dedicated test account for any writes.
      </Callout>
    </Section>
  );
}

function CloudOverviewSection() {
  return (
    <Section id="cloud-overview">
      <H1>Cloud Mode Overview</H1>
      <P>
        The Studio development server can switch between local storage and a live Cloudflare account.
        Choose <Code>Cloud</Code> in the sidebar to connect. Hosted Studio and the sample playground do not provide this connector.
      </P>

      <H2>Why Cloud Mode?</H2>
      <List items={[
        'Inspect production D1 data without logging into the Cloudflare dashboard',
        'Browse R2 buckets and preview files directly in the Localflare UI',
        'Check KV namespace values across environments',
        'Monitor Queue configurations',
      ]} />

      <H2>Key Features</H2>
      <Table
        headers={['Feature', 'Local Mode', 'Cloud Mode']}
        rows={[
          ['D1 Databases', 'Full read/write', 'Full read/write via API'],
          ['KV Namespaces', 'Full read/write', 'Full read/write via API'],
          ['R2 Buckets', 'Full read/write', 'Full read/write via S3 API'],
          ['Queues', 'Send messages', 'View configuration'],
          ['Durable Objects', 'Known instances', 'Not available'],
          ['Network Inspector', 'Real-time', 'Not available (local only)'],
        ]}
      />
    </Section>
  );
}

function CloudSetupSection() {
  return (
    <Section id="cloud-setup">
      <H1>Setup & Authentication</H1>
      <P>
        Cloud Mode requires the Studio development server, a Cloudflare API token and the account ID. In the connection dialog, choose the token type that matches its owner. Local inspection does not require a token.
      </P>

      <H2>Creating an API Token</H2>
      <Steps items={[
        {
          title: 'Go to Cloudflare Dashboard',
          content: 'For a user token, go to My Profile > API Tokens. For an account-owned token, use the account’s API Tokens page.',
        },
        {
          title: 'Create a Custom Token',
          content: 'Click "Create Token" and select "Create Custom Token".',
        },
        {
          title: 'Add Permissions',
          content: 'Grant only the permissions needed for the specific operation and resource. Start with read-only access for inspection.',
        },
        {
          title: 'Set Account Scope',
          content: 'Under "Account Resources", select the account you want to access.',
        },
        {
          title: 'Create and Copy',
          content: 'Click "Continue to summary", then "Create Token". Copy the token immediately.',
        },
      ]} />

      <Callout type="warning">
        Never paste a token into a coding agent. If Studio returns HTML instead of a verification response, see <a href="https://github.com/rohanprasadofficial/localflare/issues/59">the hosted connector issue</a>.
      </Callout>

      <H2>Permissions for changes</H2>
      <Table
        headers={['Permission', 'Access Level', 'Used For']}
        rows={[
          ['D1', 'Edit', 'Query databases, browse tables, edit data'],
          ['Workers KV Storage', 'Edit', 'List namespaces, read/write keys'],
          ['Workers R2 Storage', 'Edit', 'List buckets, upload/download objects'],
          ['Queues', 'Read', 'List queues, view configuration'],
        ]}
      />

      <H2>Connecting in the Dashboard</H2>
      <Steps items={[
        {
          title: 'Click the Cloud button',
          content: 'Use the Cloud button in the sidebar of the Studio development server.',
        },
        {
          title: 'Enter your credentials',
          content: 'Choose the matching token type and enter the account ID and API token. This Studio origin saves credentials in browser storage until you disconnect.',
        },
        {
          title: 'Connect',
          content: 'Click Connect. Localflare will verify your token and load your resources.',
        },
      ]} />

      <H2>Finding Your Account ID</H2>
      <P>
        Your Account ID is visible in the Cloudflare dashboard URL:
      </P>
      <CodeBlock>{`https://dash.cloudflare.com/<ACCOUNT_ID>/...`}</CodeBlock>
      <P>
        You can also find it on the right sidebar of any zone's overview page.
      </P>

      <H2>R2 Access Keys (Optional)</H2>
      <P>
        For R2 file operations (upload, download, preview), you also need S3-compatible access keys:
      </P>
      <Steps items={[
        {
          title: 'Go to R2 > Manage R2 API Tokens',
          content: 'In the Cloudflare dashboard, navigate to R2 and click "Manage R2 API Tokens".',
        },
        {
          title: 'Create an API Token',
          content: 'Create a token with Object Read & Write permissions for the buckets you need.',
        },
        {
          title: 'Copy the Access Key ID',
          content: 'Enter only the Access Key ID in Cloud Mode settings. Do not enter the secret key. Studio requests temporary credentials for the selected bucket.',
        },
      ]} />
    </Section>
  );
}

function CloudSupportedSection() {
  return (
    <Section id="cloud-supported">
      <H1>Supported Services</H1>
      <P>
        Cloud Mode supports most Localflare features through the Cloudflare REST API and S3-compatible API.
      </P>

      <H2>D1 Databases</H2>
      <List items={[
        'List all databases in your account',
        'Browse tables and view schemas',
        'Run SQL queries with the SQL editor',
        'View and edit table data inline',
        'Generate dummy data for testing',
      ]} />

      <H2>KV Namespaces</H2>
      <List items={[
        'List all KV namespaces',
        'Browse keys with prefix search',
        'View and edit values',
        'Create and delete keys',
      ]} />

      <H2>R2 Buckets</H2>
      <List items={[
        'List all R2 buckets',
        'Browse objects with folder navigation',
        'Preview images, videos, and text files',
        'Upload and download files',
        'Delete objects',
        'View object metadata (size, content-type, etag)',
      ]} />
      <Callout type="info">
        R2 operations use the S3-compatible API with temporary credentials. File previews are proxied
        through the Vite dev server to avoid CORS issues.
      </Callout>

      <H2>Queues</H2>
      <List items={[
        'List all queues in your account',
        'View queue configuration and consumer settings',
      ]} />

      <H2>Not Yet Supported</H2>
      <List items={[
        'Durable Objects (requires Workers runtime)',
        'Network Inspector (local-only feature)',
        'Tail Logs (use wrangler tail instead)',
      ]} />
    </Section>
  );
}

function CloudArchitectureSection() {
  return (
    <Section id="cloud-architecture">
      <H1>How Cloud Mode Works</H1>
      <P>
        Cloud Mode uses a different data path compared to Local Mode. Instead of accessing bindings
        through the wrangler runtime, it communicates directly with Cloudflare's APIs.
      </P>

      <H2>Architecture</H2>
      <Table
        headers={['Component', 'Local Mode', 'Cloud Mode']}
        rows={[
          ['Data source', 'Wrangler local runtime', 'Cloudflare REST API'],
          ['Authentication', 'None (local)', 'API Token + Account ID'],
          ['D1 queries', 'Direct binding access', 'POST /d1/database/{id}/query'],
          ['KV operations', 'Direct binding access', 'REST API endpoints'],
          ['R2 operations', 'Direct binding access', 'S3-compatible API with SigV4 signing'],
          ['Latency', 'Instant (local)', 'Network round-trip to Cloudflare edge'],
        ]}
      />

      <H2>R2 Proxy</H2>
      <P>
        R2 S3 operations require SigV4 request signing. In the browser, the <Code>Host</Code> header
        is a forbidden header that can't be set manually, which breaks the signature. Localflare
        solves this by signing requests server-side through a Vite dev server proxy.
      </P>
      <P>
        The flow is: Browser sends credentials + target URL to <Code>/r2-s3-proxy</Code>,
        the proxy signs the request with <Code>aws4fetch</Code> and forwards it to R2,
        then returns the response to the browser.
      </P>

      <H2>Caching & Performance</H2>
      <List items={[
        'API responses are cached with React Query (configurable stale times)',
        'Bucket and namespace lists are cached for 5 minutes in remote mode',
        'Object listings are cached for 2 minutes',
        'R2 temporary credentials are cached for 15 minutes per bucket',
        'Database ID resolution is deduplicated across concurrent queries',
      ]} />

      <Callout type="tip">
        Use the refresh button in each explorer to force-refetch data when needed.
        Cached data is automatically invalidated after mutations (uploads, deletes, edits).
      </Callout>
    </Section>
  );
}

// ============================================
// Troubleshooting Sections
// ============================================

function TroubleshootingSection() {
  return (
    <Section id="troubleshooting">
      <H1>Troubleshooting</H1>
      <P>
        Solutions to common issues when using Localflare.
      </P>
    </Section>
  );
}

function BrowserIssuesSection() {
  return (
    <Section id="browser-issues">
      <H1>Browser Issues</H1>
      <P>
        Localflare Studio runs at <Code>studio.localflare.dev</Code> and connects to your
        local worker. Some browsers have security features that may block this connection.
      </P>

      <H2>Chrome / Chromium</H2>
      <P>
        Recent Chrome updates may block local network access by default. This prevents the dashboard
        from connecting to your localhost worker.
      </P>
      <Callout type="warning">
        <strong>Chrome blocks local network connections</strong> — You may see a connection error
        when opening the dashboard.
      </Callout>
      <H3>How to Fix</H3>
      <Steps items={[
        { title: 'Click the lock/info icon', content: 'In the URL bar, click the site information icon (lock or info)' },
        { title: 'Find Local Network Access', content: 'Look for "Local network access" or "Insecure content" setting' },
        { title: 'Set to Allow', content: 'Change the setting to "Allow"' },
        { title: 'Refresh the page', content: 'The dashboard should now connect to your worker' },
      ]} />
      <P>
        For more information, see the{' '}
        <a href="https://developer.chrome.com/blog/local-network-access" target="_blank" rel="noopener noreferrer" className="text-orange-600 hover:underline">
          Chrome Local Network Access documentation
        </a>.
      </P>

      <H2>Safari</H2>
      <P>
        Safari blocks access to localhost from external sites by default. You need to install
        mkcert and generate a local CA certificate.
      </P>
      <H3>Installing mkcert</H3>
      <CodeBlock title="Terminal">{`# Install mkcert (macOS)
brew install mkcert

# Install the local CA
mkcert -install

# Restart Safari`}</CodeBlock>
      <P>
        After installing, restart Safari completely. The dashboard should now connect to your local worker.
      </P>
      <Callout type="info">
        mkcert creates locally-trusted development certificates. Learn more at{' '}
        <a href="https://github.com/FiloSottile/mkcert" target="_blank" rel="noopener noreferrer" className="text-orange-600 hover:underline">
          github.com/FiloSottile/mkcert
        </a>
      </Callout>

      <H2>Brave</H2>
      <P>
        Brave also blocks access to localhost from external sites. You have two options:
      </P>
      <H3>Option 1: Install mkcert (Recommended)</H3>
      <P>Follow the same mkcert installation steps as Safari above.</P>
      <H3>Option 2: Disable Brave Shields</H3>
      <Steps items={[
        { title: 'Open studio.localflare.dev', content: 'Navigate to the dashboard' },
        { title: 'Click Brave Shields icon', content: 'In the URL bar, click the lion icon' },
        { title: 'Toggle shields off', content: 'Disable shields for this site only' },
        { title: 'Refresh the page', content: 'The dashboard should now connect' },
      ]} />
      <Callout type="tip">
        Installing mkcert is the recommended solution as it works across all browsers and doesn't
        require disabling security features.
      </Callout>

      <H2>Firefox</H2>
      <P>
        Firefox generally works without additional configuration. If you encounter issues,
        try the mkcert solution above.
      </P>
    </Section>
  );
}

function CommonIssuesSection() {
  return (
    <Section id="common-issues">
      <H1>Common Issues</H1>

      <H3>"Cannot find wrangler.toml"</H3>
      <List items={[
        'Make sure you\'re in the correct directory',
        'Specify the path explicitly: localflare ./path/to/wrangler.toml',
        'Check that wrangler.toml exists and is readable',
      ]} />

      <H3>"Port already in use"</H3>
      <List items={[
        'Another process is using port 8787',
        'Use a custom port: localflare --port 3000',
        'Kill the process using the port: lsof -i :8787',
      ]} />

      <H3>"Binding not found"</H3>
      <List items={[
        'Check your wrangler.toml configuration',
        'Ensure bindings are properly defined',
        'Restart Localflare after config changes',
      ]} />

      <H3>"Wrangler exited with error"</H3>
      <P>Start with <Code>npx localflare doctor --json</Code>. If it reports <Code>ENTRYPOINT_NOT_FOUND</Code>, check the path in <Code>main</Code> relative to the Wrangler file. For a trusted app, run <Code>npx localflare --no-tui --no-open -- --local</Code> to keep the first error visible. Remove secrets before sharing any output.</P>
      <P>Localflare launches two Workers. Some Wrangler versions log <Code>configPath.endsWith is not a function</Code> when disabling metrics, even when both Workers start. Look for a separate port, build or startup error. If the app runs on its own, keep it running and use <Link to="/docs/cli-attach-mode">attach mode</Link> in another terminal.</P>
    </Section>
  );
}

function FAQSection() {
  return (
    <Section id="faq">
      <H1>Frequently Asked Questions</H1>

      <H3>Can I use Localflare with my production Cloudflare account?</H3>
      <P>
        Only the Studio development server provides the <Link to="/docs/cloud-setup">Cloud Mode connector</Link>.
        It accesses live resources. Prefer a dedicated test account and limit permissions to the tasks you need.
      </P>

      <H3>Does Localflare modify my code?</H3>
      <P>
        No. Localflare never touches your code. It runs as a separate worker alongside yours
        using wrangler's multi-config feature. Your worker runs exactly as it would with
        <Code>wrangler dev</Code>.
      </P>

      <H3>Why can I send queue messages?</H3>
      <P>
        Localflare uses a sidecar architecture where both workers share the same binding instances.
        When you send a queue message from the dashboard, it goes to the same in-memory queue
        that your consumer is listening to.
      </P>

      <H3>Does it work with any framework?</H3>
      <P>
        Localflare works with any framework that uses <Code>wrangler dev</Code> for local development.
        This includes Remix, SvelteKit, Astro, Hono, and plain Workers. For frameworks with custom
        dev workflows like OpenNext (Next.js) or Nuxt, use <Code>localflare attach</Code> mode.
      </P>

      <H3>What is attach mode?</H3>
      <P>
        Attach mode runs the Localflare API as a separate process alongside your existing dev server.
        Use it when your project has a custom dev command (like <Code>opennext dev</Code> or <Code>nuxt dev</Code>)
        that doesn't use <Code>wrangler dev</Code> directly. Run your dev server in one terminal and
        <Code>npx localflare attach</Code> in another.
      </P>

      <H3>Why doesn't Localflare work with my project?</H3>
      <P>
        Localflare requires <Code>wrangler dev</Code> because it accesses your bindings through wrangler's
        local runtime. If your project doesn't use wrangler for local development (e.g., pure Node.js
        with <Code>next dev</Code>), Localflare won't be able to access your Cloudflare bindings.
      </P>

      <H3>How do I update Localflare?</H3>
      <CodeBlock title="Terminal">{`# If installed globally
npm update -g localflare

# Or just use npx for the latest version
npx localflare`}</CodeBlock>

      <H3>Where can I report issues?</H3>
      <P>
        Report issues on GitHub: github.com/rohanprasadofficial/localflare/issues
      </P>
    </Section>
  );
}
