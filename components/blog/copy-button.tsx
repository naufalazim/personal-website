'use client';

import { useEffect, useRef, useState } from 'react';

const LABELS = { idle: 'Copy', copied: 'Copied', failed: 'Copy failed' };

export function CopyButton() {
  const [status, setStatus] = useState<keyof typeof LABELS>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleCopy(button: HTMLButtonElement) {
    const code = button.closest('.code-block')?.querySelector('pre');
    try {
      await navigator.clipboard.writeText(
        (code?.textContent ?? '').replace(/\n$/, '')
      );
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus('idle'), 2000);
  }

  return (
    <button
      type="button"
      aria-label={status === 'idle' ? 'Copy code' : undefined}
      onClick={(e) => handleCopy(e.currentTarget)}
    >
      <span aria-live="polite">{LABELS[status]}</span>
    </button>
  );
}
