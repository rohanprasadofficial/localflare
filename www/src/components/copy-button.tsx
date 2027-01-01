import { useEffect, useState, type RefObject } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Copy01Icon, Tick01Icon } from '@hugeicons/core-free-icons';

interface CopyButtonProps {
  text: string;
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
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied');
    } catch {
      if (source?.current) {
        window.getSelection()?.selectAllChildren(source.current);
        setStatus('Copy selection');
      } else {
        window.prompt('Copy this text', text);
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
