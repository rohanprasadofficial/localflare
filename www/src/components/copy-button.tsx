import { useEffect, useState, type RefObject } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Copy01Icon, Tick01Icon } from '@hugeicons/core-free-icons';

interface CopyButtonProps {
  text: string | (() => Promise<string>);
  label?: string;
  source?: RefObject<HTMLElement | null>;
  primary?: boolean;
}

export function CopyButton({ text, label = 'Copy', source, primary }: CopyButtonProps) {
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!status) return;
    const timer = window.setTimeout(() => setStatus(''), 2300);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function copy() {
    let content: string;
    try {
      content = typeof text === 'function' ? await text() : text;
    } catch {
      setStatus('Could not load');
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      setStatus('Copied');
    } catch {
      if (source?.current) {
        window.getSelection()?.selectAllChildren(source.current);
        setStatus('Copy selection');
      } else {
        window.prompt('Copy this text', content);
      }
    }
  }

  return (
    <button type="button" onClick={copy} className={`lf-btn ${primary ? '' : 'lf-outline'}`}>
      <HugeiconsIcon icon={status === 'Copied' ? Tick01Icon : Copy01Icon} size={15} />
      <span aria-live="polite">{status || label}</span>
    </button>
  );
}
