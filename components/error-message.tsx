'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { Button } from '@/components/ui/button';

/** Error screen for visitors. Technical details stay in the server log. */
export function ErrorMessage({
  title,
  reset,
}: {
  title: string;
  reset: () => void;
}) {
  const router = useRouter();

  function handleRetry() {
    startTransition(() => {
      // `reset` alone re-renders the failed result; refresh fetches it again.
      router.refresh();
      reset();
    });
  }

  return (
    <section>
      <h1 className="mb-4 text-2xl font-semibold tracking-tighter">{title}</h1>
      <p className="mb-6 text-neutral-600 dark:text-neutral-400">
        This is a problem on our side. Please try again in a moment.
      </p>
      <Button onClick={handleRetry}>Try again</Button>
    </section>
  );
}
