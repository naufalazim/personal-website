import type { Instrumentation } from 'next';

// Database errors arrive wrapped ("Failed query: ..."), with the real reason
// in `cause`. Log the whole chain here; visitors only see a generic message.
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context
) => {
  const reasons: string[] = [];
  let current: unknown = error;
  while (current instanceof Error && reasons.length < 5) {
    const { code } = current as Error & { code?: string };
    reasons.push(`${code ? `[${code}] ` : ''}${current.message}`);
    current = current.cause;
  }
  const digest = (error as { digest?: string }).digest;

  console.error(
    `Request failed: ${request.method} ${context.routePath} (digest ${digest ?? 'none'})\n  ` +
      reasons.join('\n  caused by: ')
  );
};
