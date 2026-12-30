'use client';

import { useEffect, useRef, useState } from 'react';
import type { Heading } from '@/lib/markdown';

// A section becomes current once its heading is this close to the top. Just past
// the 32px scroll margin, so a jump never selects the subheading below its target.
const ACTIVE_OFFSET = 48;

function useActiveHeading(headings: Heading[]) {
  const [activeId, setActiveId] = useState<string>();

  useEffect(() => {
    let frame = 0;

    function update() {
      frame = 0;
      let current: string | undefined;
      for (const { id } of headings) {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        if (top === undefined) continue;
        if (top > ACTIVE_OFFSET) break;
        current = id;
      }
      setActiveId(current);
    }
    function schedule() {
      frame ||= requestAnimationFrame(update);
    }

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [headings]);

  return activeId;
}

export function TableOfContents({ headings }: { headings: Heading[] }) {
  const activeId = useActiveHeading(headings);
  const railRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const topLevel = Math.min(...headings.map(({ level }) => level));

  // Keep the current entry in view when the rail itself has to scroll.
  useEffect(() => {
    const rail = railRef.current;
    const link = rail?.querySelector<HTMLElement>('[aria-current]');
    if (!rail || !link || rail.scrollHeight <= rail.clientHeight) return;
    rail.scrollTop = link.offsetTop - rail.clientHeight / 2;
  }, [activeId]);

  const list = (
    <ol>
      {headings.map(({ id, text, level }) => (
        <li
          key={id}
          style={{ paddingInlineStart: `${(level - topLevel) * 0.875}rem` }}
        >
          <a
            href={`#${id}`}
            aria-current={id === activeId ? 'location' : undefined}
            onClick={() => detailsRef.current?.removeAttribute('open')}
          >
            {text}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <details ref={detailsRef} className="toc toc-inline">
        <summary>On this page</summary>
        <nav aria-label="On this page">{list}</nav>
      </details>
      <div className="toc-rail">
        <nav ref={railRef} className="toc" aria-label="On this page">
          <p>On this page</p>
          {list}
        </nav>
      </div>
    </>
  );
}
