'use client';

import { ErrorMessage } from '@/components/error-message';

export default function BlogError({ reset }: { reset: () => void }) {
  return <ErrorMessage title="The blog couldn’t load" reset={reset} />;
}
