'use client';

import { use } from 'react';
import { PublicVerificationCard } from '@/components/certificates/public-verification-card';
import { PublicHeader } from '@/components/public/public-site';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useVerifyCertificate } from '@/hooks/use-certificates';
import { ApiError } from '@/lib/api/backend';

export default function VerifyPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const verificationQuery = useVerifyCertificate(code);
  const notFound = verificationQuery.error instanceof ApiError && verificationQuery.error.status === 404;

  return (
    <>
      <PublicHeader />
      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        {notFound ? (
          <div className="max-w-xl space-y-4">
            <h1 className="display text-5xl sm:text-6xl">Certificate not found</h1>
            <p className="text-lg text-pretty text-muted-foreground">
              The code may be mistyped, or the certificate has not been issued yet. Check the code{' '}
              <strong className="font-semibold wrap-anywhere text-foreground">{code}</strong> against the one on the
              certificate.
            </p>
          </div>
        ) : (
          <AsyncBoundary query={verificationQuery}>
            {(verification) => <PublicVerificationCard verification={verification} />}
          </AsyncBoundary>
        )}
      </main>
    </>
  );
}
