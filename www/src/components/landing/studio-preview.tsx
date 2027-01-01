import { useState } from 'react';
import { Link } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight02Icon, CloudIcon, Database02Icon, FolderOpenIcon, LayersLogoIcon,
  QueueIcon, Wifi01Icon,
} from '@hugeicons/core-free-icons';

const examples = {
  D1: {
    title: 'D1 Databases', icon: Database02Icon, path: 'SHOP_DB / orders',
    description: 'Browse tables, edit rows, and run SQL against a local D1 database.',
    guide: 'd1-table-browser',
    columns: ['Order ID', 'Customer', 'Status', 'Total'],
    rows: [
      ['#1048', 'Aria Chen', 'Paid', '$84.00'],
      ['#1047', 'Sam Rivera', 'Pending', '$129.00'],
      ['#1046', 'Jamie Park', 'Paid', '$36.50'],
      ['#1045', 'Noah Ellis', 'Refunded', '$64.00'],
    ],
  },
  KV: {
    title: 'KV Namespaces', icon: LayersLogoIcon, path: 'CACHE',
    description: 'Find a key, check its value, or edit the cached data your Worker reads.',
    guide: 'kv-browser',
    columns: ['Key', 'Value', 'Expires'],
    rows: [
      ['cart:1048', '3 items', '30 min'],
      ['shipping:zone', 'us-west', '1 hour'],
      ['flag:pickup', 'true', 'Never'],
      ['promo:rate', '0.15', '2 days'],
    ],
  },
  R2: {
    title: 'R2 Buckets', icon: FolderOpenIcon, path: 'ASSETS / products',
    description: 'Look through folders, preview files, and upload new objects to your bucket.',
    guide: 'r2-file-manager',
    columns: ['Object', 'Content type', 'Size'],
    rows: [
      ['backpack.webp', 'image/webp', '92 KB'],
      ['catalog.pdf', 'application/pdf', '1.2 MB'],
      ['mug.png', 'image/png', '120 KB'],
      ['tote.webp', 'image/webp', '64 KB'],
    ],
  },
  'Durable Objects': {
    title: 'Durable Objects', icon: CloudIcon, path: 'CART / cart-1048',
    description: 'Look up an object by name or ID. Inspect its state when the object exposes a storage endpoint.',
    guide: 'do-state',
    columns: ['Key', 'Value', 'Type'],
    rows: [
      ['currency', 'USD', 'string'],
      ['itemCount', '3', 'number'],
      ['subtotal', '84.00', 'number'],
      ['checkedOut', 'true', 'boolean'],
    ],
  },
  Queues: {
    title: 'Queues', icon: QueueIcon, path: 'ORDERS',
    description: 'Send a test message or batch to a queue. Check your consumer logs to confirm delivery.',
    guide: 'queues-testing',
    columns: ['Consumer setting', 'Value'],
    rows: [
      ['Batch size', '10 messages'],
      ['Batch timeout', '5 seconds'],
      ['Max retries', '3'],
      ['Dead letter queue', 'orders-failed'],
    ],
  },
  Network: {
    title: 'Network', icon: Wifi01Icon, path: 'Requests',
    description: 'Inspect requests, responses, and timing when Localflare proxies your Worker.',
    guide: 'architecture',
    columns: ['Method', 'Path', 'Status', 'Time'],
    rows: [
      ['POST', '/orders', '201', '28 ms'],
      ['GET', '/cart/1048', '200', '4 ms'],
      ['GET', '/products', '200', '12 ms'],
      ['GET', '/promo', '404', '2 ms'],
    ],
  },
};

type Binding = keyof typeof examples;

export function StudioPreview() {
  const [binding, setBinding] = useState<Binding>('D1');
  const example = examples[binding];

  return (
    <div className="lf-grid lf-workspace">
      <div className="lf-sidebar lf-cell">
        <div className="lf-project">
          <svg width="21" height="21" viewBox="0 0 32 32" aria-hidden="true"><use href="/favicon.svg#mark" /></svg>
          shop-worker
          <span className="lf-label">Sample data</span>
        </div>
        <div className="lf-bindings" role="group" aria-label="Preview a binding">
          {(Object.keys(examples) as Binding[]).map((key) => (
            <button key={key} aria-pressed={key === binding} onClick={() => setBinding(key)}>
              <HugeiconsIcon icon={examples[key].icon} size={17} />
              <span className="hidden md:inline">{examples[key].title}</span>
              <span className="md:hidden">{key === 'Durable Objects' ? 'Objects' : key}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="lf-view lf-cell">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-live="polite">
          <h2>{example.title}</h2>
          <code>{example.path}</code>
        </div>
        <div className="lf-table">
          <table aria-label={`${example.title} sample data`}>
            <thead>
              <tr>{example.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
            </thead>
            <tbody>
              {example.rows.map((row) => (
                <tr key={row.join(':')}>
                  {row.map((value, index) => (
                    <td key={example.columns[index]}>
                      {example.columns[index] === 'Status'
                        ? <span className="lf-status" data-value={value}>{value}</span>
                        : value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="lf-caption">
          <p>{example.description}</p>
          <Link to={`/docs/${example.guide}`}>Read guide <HugeiconsIcon icon={ArrowRight02Icon} size={15} /></Link>
        </div>
      </div>
    </div>
  );
}
