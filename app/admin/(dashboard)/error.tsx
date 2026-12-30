'use client';

import { ErrorMessage } from '@/components/error-message';

export default function AdminError({ reset }: { reset: () => void }) {
  return <ErrorMessage title="Something went wrong" reset={reset} />;
}
