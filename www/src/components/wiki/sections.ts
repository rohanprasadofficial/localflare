import {
  Rocket01Icon,
  Database02Icon,
  LayersLogoIcon,
  FolderOpenIcon,
  CloudIcon,
  QueueIcon,
  CommandIcon,
  AlertCircleIcon,
  Settings02Icon,
  Globe02Icon,
} from '@hugeicons/core-free-icons';

export interface WikiSection {
  id: string;
  title: string;
  icon: typeof Rocket01Icon;
  children?: { id: string; title: string }[];
}

export const WIKI_SECTIONS: WikiSection[] = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    icon: Rocket01Icon,
    children: [
      { id: 'agent-setup', title: 'Coding agent setup' },
      { id: 'playground', title: 'Sample playground' },
      { id: 'installation', title: 'Installation' },
      { id: 'quick-start', title: 'Quick Start' },
      { id: 'configuration', title: 'Configuration' },
    ],
  },
  {
    id: 'cli',
    title: 'CLI Reference',
    icon: CommandIcon,
    children: [
      { id: 'cli-commands', title: 'Commands' },
      { id: 'cli-doctor', title: 'Project diagnostics' },
      { id: 'cli-attach-mode', title: 'Attach Mode' },
      { id: 'cli-options', title: 'Options' },
      { id: 'cli-examples', title: 'Examples' },
    ],
  },
  {
    id: 'd1',
    title: 'D1 Database',
    icon: Database02Icon,
    children: [
      { id: 'd1-overview', title: 'Overview' },
      { id: 'd1-sql-editor', title: 'SQL Editor' },
      { id: 'd1-table-browser', title: 'Table Browser' },
      { id: 'd1-data-editing', title: 'Data Editing' },
    ],
  },
  {
    id: 'kv',
    title: 'KV Storage',
    icon: LayersLogoIcon,
    children: [
      { id: 'kv-overview', title: 'Overview' },
      { id: 'kv-browser', title: 'Key Browser' },
      { id: 'kv-operations', title: 'Operations' },
    ],
  },
  {
    id: 'r2',
    title: 'R2 Buckets',
    icon: FolderOpenIcon,
    children: [
      { id: 'r2-overview', title: 'Overview' },
      { id: 'r2-file-manager', title: 'File Manager' },
      { id: 'r2-uploads', title: 'Uploads & Downloads' },
    ],
  },
  {
    id: 'durable-objects',
    title: 'Durable Objects',
    icon: CloudIcon,
    children: [
      { id: 'do-overview', title: 'Overview' },
      { id: 'do-instances', title: 'Instance lookup' },
      { id: 'do-state', title: 'State Inspection' },
    ],
  },
  {
    id: 'queues',
    title: 'Queues',
    icon: QueueIcon,
    children: [
      { id: 'queues-overview', title: 'Overview' },
      { id: 'queues-messages', title: 'Queue bindings' },
      { id: 'queues-testing', title: 'Testing Messages' },
    ],
  },
  {
    id: 'cloud-mode',
    title: 'Cloud Mode',
    icon: Globe02Icon,
    children: [
      { id: 'cloud-overview', title: 'Overview' },
      { id: 'cloud-setup', title: 'Setup & Authentication' },
      { id: 'cloud-supported', title: 'Supported Services' },
      { id: 'cloud-architecture', title: 'How It Works' },
    ],
  },
  {
    id: 'advanced',
    title: 'Advanced',
    icon: Settings02Icon,
    children: [
      { id: 'requirements', title: 'Requirements' },
      { id: 'architecture', title: 'Architecture' },
      { id: 'bindings', title: 'Supported Bindings' },
      { id: 'persistence', title: 'Data Persistence' },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Troubleshooting',
    icon: AlertCircleIcon,
    children: [
      { id: 'browser-issues', title: 'Browser Issues' },
      { id: 'common-issues', title: 'Common Issues' },
      { id: 'faq', title: 'FAQ' },
    ],
  },
];

export const pages = WIKI_SECTIONS.flatMap(({ id, title, children }) =>
  [{ id, title }, ...(children ?? [])].map(page => ({ ...page, group: title, groupId: id }))
);
