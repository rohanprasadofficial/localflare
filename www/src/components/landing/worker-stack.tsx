const connections = [
  {
    label: 'Your Worker', target: '#projects', line: 'M153 87H264',
    box: 'translate(123 87)', caption: 'translate(0 53)',
    icon: <path d="m-7-9-9 9 9 9M7-9l9 9-9 9M3-13l-6 26" />,
  },
  {
    label: 'Studio', target: '#demo', line: 'M356 87C403 87 400 42 447 42',
    box: 'translate(475 42)', caption: 'translate(72 5)',
    icon: <><rect x="-14" y="-11" width="28" height="22" rx="3" /><path d="M-14-4h28M-5-4v15M-10-7.5h1" /></>,
  },
  {
    label: 'Agent', target: '#setup', line: 'M356 87C403 87 400 132 447 132',
    box: 'translate(475 132)', caption: 'translate(72 5)',
    icon: <><rect x="-14" y="-9" width="28" height="21" rx="6" /><path d="M0-9v-5m-5 14v3m10-3v3M-17-2v6m34-6v6" /><circle cy="-15" r="1.5" /></>,
  },
];

export function WorkerStack() {
  return (
    <svg className="lf-diagram" viewBox="0 0 620 174" fill="none" aria-label="Studio and a coding agent connect to the same local Worker through Localflare">
      {connections.map(({ label, target, line, icon, box, caption }) => (
        <a key={target} href={target} aria-label={label}>
          <path d={line} className="wire" />
          <path d={line} className={`signal ${target === '#projects' ? '' : 'outgoing'}`} pathLength="100" />
          <g transform={box}>
            <rect className="node" x="-28" y="-28" width="56" height="56" rx="8" />
            <g stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">{icon}</g>
            <rect className="port" x={target === '#projects' ? 24 : -32} y="-4" width="8" height="8" rx="1.5" />
            <text transform={caption} textAnchor="middle">{label}</text>
          </g>
        </a>
      ))}
      <g transform="translate(310 87)">
        <rect x="-46" y="-46" width="92" height="92" rx="11" fill="var(--wash)" stroke="var(--orange)" strokeWidth="1.5" />
        <rect x="-38" y="-38" width="76" height="76" rx="6" stroke="var(--orange)" opacity=".65" strokeDasharray="4 4" />
        <rect x="-50" y="-4" width="8" height="8" rx="1.5" fill="var(--paper)" stroke="var(--orange)" />
        <rect x="42" y="-4" width="8" height="8" rx="1.5" fill="var(--paper)" stroke="var(--orange)" />
        <use href="/favicon.svg#mark" transform="translate(-22 -22) scale(1.375)" />
        <text textAnchor="middle" y="-60">Localflare</text>
      </g>
    </svg>
  );
}
